#!/usr/bin/env node

/**
 * Migration Script: Upload existing EC2 sessions to S3
 *
 * This script migrates browser sessions from local EC2 disk storage to S3,
 * required for Fargate mode where containers don't have persistent local storage.
 *
 * Usage:
 *   node src/scripts/migrateSessionsToS3.js [--dry-run] [--force]
 *
 * Options:
 *   --dry-run: Show what would be migrated without actually uploading
 *   --force: Overwrite existing S3 sessions
 */

import dotenv from 'dotenv';
import fs from 'fs/promises';
import path from 'path';
import { supabase } from '../config/supabase.js';
import S3SessionManager from '../services/fargate/s3SessionManager.js';

dotenv.config();

class SessionMigrator {
  constructor(options = {}) {
    this.dryRun = options.dryRun || false;
    this.force = options.force || false;
    this.sessionPath = process.env.SHARED_SESSION_PATH || path.join(process.cwd(), 'sessions');
    this.s3Manager = new S3SessionManager();
    this.stats = {
      total: 0,
      migrated: 0,
      skipped: 0,
      failed: 0
    };
  }

  async run() {
    console.log('=== Session Migration to S3 ===\n');
    console.log(`Source path: ${this.sessionPath}`);
    console.log(`S3 bucket: ${this.s3Manager.bucket}`);
    console.log(`Dry run: ${this.dryRun}`);
    console.log(`Force overwrite: ${this.force}\n`);

    try {
      // Check if session directory exists
      const exists = await fs.stat(this.sessionPath).then(() => true).catch(() => false);
      if (!exists) {
        console.log(`❌ Session directory not found: ${this.sessionPath}`);
        process.exit(1);
      }

      // Get all session directories
      const sessionDirs = await this.findSessionDirectories();
      this.stats.total = sessionDirs.length;

      console.log(`Found ${sessionDirs.length} session(s) to migrate\n`);

      if (sessionDirs.length === 0) {
        console.log('✅ No sessions to migrate');
        return;
      }

      // Confirm if not dry run
      if (!this.dryRun) {
        console.log('This will upload sessions to S3. Press Ctrl+C to cancel...');
        await this.sleep(3000);
        console.log('Starting migration...\n');
      }

      // Migrate each session
      for (const sessionDir of sessionDirs) {
        await this.migrateSession(sessionDir);
      }

      // Print summary
      this.printSummary();

    } catch (error) {
      console.error('Fatal error:', error);
      process.exit(1);
    }
  }

  async findSessionDirectories() {
    const sessionDirs = [];

    try {
      const entries = await fs.readdir(this.sessionPath, { withFileTypes: true });

      for (const entry of entries) {
        if (!entry.isDirectory()) continue;

        const fullPath = path.join(this.sessionPath, entry.name);

        // Check if it's a valid session directory (contains chrome-profile)
        const chromeProfile = path.join(fullPath, 'chrome-profile');
        const hasProfile = await fs.stat(chromeProfile).then(() => true).catch(() => false);

        if (hasProfile) {
          sessionDirs.push({
            name: entry.name,
            path: fullPath
          });
        }
      }
    } catch (error) {
      console.error('Error reading session directories:', error);
    }

    return sessionDirs;
  }

  async migrateSession(sessionDir) {
    console.log(`\nMigrating: ${sessionDir.name}`);

    try {
      // Parse session info from directory name
      const sessionInfo = await this.parseSessionInfo(sessionDir);

      if (!sessionInfo) {
        console.log(`  ⚠️  Skipped: Could not parse session info from directory name`);
        this.stats.skipped++;
        return;
      }

      console.log(`  Account ID: ${sessionInfo.accountId}`);
      console.log(`  User ID: ${sessionInfo.userId}`);
      console.log(`  Platform: ${sessionInfo.platform}`);

      // Check if session already exists in S3
      if (!this.force) {
        const metadata = await this.s3Manager.getMetadata(
          sessionInfo.accountId,
          sessionInfo.userId,
          sessionInfo.platform
        );

        if (metadata) {
          console.log(`  ⏭️  Skipped: Session already exists in S3 (uploaded ${metadata.uploadedAt})`);
          console.log(`     Use --force to overwrite`);
          this.stats.skipped++;
          return;
        }
      }

      if (this.dryRun) {
        console.log(`  ✓ Would upload session to S3`);
        this.stats.migrated++;
        return;
      }

      // Upload to S3
      await this.s3Manager.uploadSession(
        sessionInfo.accountId,
        sessionInfo.userId,
        sessionDir.path,
        sessionInfo.platform
      );

      // Update database
      await this.updateDatabase(sessionInfo);

      console.log(`  ✅ Migrated successfully`);
      this.stats.migrated++;

    } catch (error) {
      console.error(`  ❌ Failed: ${error.message}`);
      this.stats.failed++;
    }
  }

  async parseSessionInfo(sessionDir) {
    try {
      // Try to match pattern: session-{sessionId} or {platform}_{username}
      const dirName = sessionDir.name;

      // Look for account in database by checking session contents
      // The session directory should match: sessions/{userId}/{accountId}/{platform}/
      // But EC2 sessions are stored as: sessions/session-{hash}/ or sessions/{platform}_{username}/

      // Try to find account by searching database for sessions matching this path
      const { data: accounts } = await supabase
        .from('social_accounts')
        .select('id, user_id, platform_id, username, session_path')
        .or(`session_path.eq.${sessionDir.path},session_path.ilike.%${dirName}%`);

      if (accounts && accounts.length > 0) {
        const account = accounts[0];
        return {
          accountId: account.id,
          userId: account.user_id,
          platform: account.platform_id,
          username: account.username
        };
      }

      // If not found in database, try to parse from directory name
      // Pattern: {platform}_{username}
      const match = dirName.match(/^(twitter|instagram)_(.+)$/);
      if (match) {
        const [, platform, username] = match;

        // Look up account by username and platform
        const { data: account } = await supabase
          .from('social_accounts')
          .select('id, user_id, platform_id')
          .eq('username', username)
          .eq('platform_id', platform)
          .single();

        if (account) {
          return {
            accountId: account.id,
            userId: account.user_id,
            platform: account.platform_id,
            username: username
          };
        }
      }

      return null;
    } catch (error) {
      console.error(`Error parsing session info:`, error);
      return null;
    }
  }

  async updateDatabase(sessionInfo) {
    try {
      const s3Key = `sessions/${sessionInfo.userId}/${sessionInfo.accountId}/${sessionInfo.platform}/chrome-profile.tar.gz`;

      await supabase
        .from('social_accounts')
        .update({
          session_s3_key: s3Key,
          session_last_uploaded_at: new Date().toISOString()
        })
        .eq('id', sessionInfo.accountId);
    } catch (error) {
      console.warn('Failed to update database:', error.message);
    }
  }

  printSummary() {
    console.log('\n=== Migration Summary ===');
    console.log(`Total sessions: ${this.stats.total}`);
    console.log(`✅ Migrated: ${this.stats.migrated}`);
    console.log(`⏭️  Skipped: ${this.stats.skipped}`);
    console.log(`❌ Failed: ${this.stats.failed}`);

    if (this.dryRun) {
      console.log('\n💡 This was a dry run. Use without --dry-run to actually migrate.');
    }
  }

  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// Parse command line arguments
const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const force = args.includes('--force');
const help = args.includes('--help') || args.includes('-h');

if (help) {
  console.log(`
Usage: node src/scripts/migrateSessionsToS3.js [options]

Options:
  --dry-run    Show what would be migrated without actually uploading
  --force      Overwrite existing S3 sessions
  --help, -h   Show this help message

Environment Variables:
  SHARED_SESSION_PATH  Path to EC2 sessions directory (default: ./sessions)
  SESSION_BUCKET       S3 bucket name (default: gramfunnels-sessions)
  AWS_REGION           AWS region (default: us-east-1)
  AWS_ACCESS_KEY_ID    AWS credentials
  AWS_SECRET_ACCESS_KEY AWS credentials

Examples:
  # Dry run to see what would be migrated
  node src/scripts/migrateSessionsToS3.js --dry-run

  # Migrate all sessions
  node src/scripts/migrateSessionsToS3.js

  # Force overwrite existing S3 sessions
  node src/scripts/migrateSessionsToS3.js --force
`);
  process.exit(0);
}

// Run migration
const migrator = new SessionMigrator({ dryRun, force });
migrator.run().catch(error => {
  console.error('Migration failed:', error);
  process.exit(1);
});
