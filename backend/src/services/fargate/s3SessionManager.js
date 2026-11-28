import AWS from 'aws-sdk';
import fs from 'fs/promises';
import path from 'path';
import tar from 'tar';
import crypto from 'crypto';
import { createReadStream, createWriteStream } from 'fs';
import { pipeline } from 'stream/promises';
import zlib from 'zlib';

class S3SessionManager {
  constructor(options = {}) {
    this.s3Client = new AWS.S3({
      region: process.env.AWS_REGION || 'us-east-1',
      httpOptions: {
        timeout: 60000,
        connectTimeout: 10000
      },
      maxRetries: 3
    });

    this.bucket = options.bucket || process.env.SESSION_BUCKET || 'gramfunnels-sessions';
    this.localCachePath = options.cachePath || '/tmp/sessions';
    this.maxRetries = options.maxRetries || 3;
  }

  /**
   * Download session from S3 to local cache
   * @param {string} accountId - Account UUID
   * @param {string} userId - User UUID
   * @param {string} platform - Platform ID (twitter, instagram)
   * @returns {Promise<string>} - Local session path
   */
  async downloadSession(accountId, userId, platform = 'twitter') {
    const cacheKey = `${userId}/${accountId}/${platform}`;
    const localPath = path.join(this.localCachePath, cacheKey);

    // Check if already cached locally
    if (await this.cacheExists(localPath)) {
      console.log(`[S3SessionManager] Using cached session: ${localPath}`);
      return localPath;
    }

    // Download from S3
    const s3Key = `sessions/${cacheKey}/chrome-profile.tar.gz`;

    for (let attempt = 1; attempt <= this.maxRetries; attempt++) {
      try {
        console.log(`[S3SessionManager] Downloading session from S3: ${s3Key} (attempt ${attempt})`);

        // Check if object exists
        await this.s3Client.headObject({
          Bucket: this.bucket,
          Key: s3Key
        }).promise();

        // Create local directory
        await fs.mkdir(localPath, { recursive: true });

        // Download and extract
        const tarPath = path.join('/tmp', `session-${accountId}.tar.gz`);
        await this.downloadToFile(s3Key, tarPath);
        await this.extractTarGz(tarPath, localPath);

        // Clean up tar file
        await fs.unlink(tarPath).catch(() => {});

        console.log(`[S3SessionManager] Session downloaded successfully: ${localPath}`);
        return localPath;

      } catch (error) {
        if (error.code === 'NotFound' || error.code === 'NoSuchKey') {
          // First time - create empty session
          console.log(`[S3SessionManager] Session not found in S3, creating new session: ${localPath}`);
          await fs.mkdir(localPath, { recursive: true });
          return localPath;
        }

        if (attempt < this.maxRetries) {
          console.warn(`[S3SessionManager] Download failed (attempt ${attempt}), retrying...`, error.message);
          await this.sleep(attempt * 2000);
          continue;
        }

        throw new Error(`Failed to download session after ${this.maxRetries} attempts: ${error.message}`);
      }
    }
  }

  /**
   * Upload session to S3
   * @param {string} accountId - Account UUID
   * @param {string} userId - User UUID
   * @param {string} sessionPath - Local session path
   * @param {string} platform - Platform ID
   */
  async uploadSession(accountId, userId, sessionPath, platform = 'twitter') {
    const cacheKey = `${userId}/${accountId}/${platform}`;
    const s3Key = `sessions/${cacheKey}/chrome-profile.tar.gz`;

    try {
      console.log(`[S3SessionManager] Uploading session to S3: ${s3Key}`);

      // Check if session directory exists and has content
      const exists = await this.cacheExists(sessionPath);
      if (!exists) {
        console.warn(`[S3SessionManager] Session path does not exist, skipping upload: ${sessionPath}`);
        return;
      }

      // Create tar.gz file
      const tarPath = path.join('/tmp', `session-${accountId}-upload.tar.gz`);
      await this.createTarGz(sessionPath, tarPath);

      // Get file stats
      const stats = await fs.stat(tarPath);
      const fileStream = createReadStream(tarPath);

      // Calculate checksum
      const checksum = await this.calculateChecksum(tarPath);

      // Upload to S3 with managed upload (handles multipart automatically)
      const upload = new AWS.S3.ManagedUpload({
        params: {
          Bucket: this.bucket,
          Key: s3Key,
          Body: fileStream,
          ServerSideEncryption: 'AES256',
          Metadata: {
            accountId: accountId,
            userId: userId,
            platform: platform,
            uploadedAt: new Date().toISOString(),
            taskId: process.env.ECS_TASK_ID || 'local',
            checksum: checksum,
            sizeBytes: stats.size.toString()
          }
        },
        partSize: 10 * 1024 * 1024, // 10 MB parts
        queueSize: 4
      });

      upload.on('httpUploadProgress', (progress) => {
        const percent = Math.round((progress.loaded / progress.total) * 100);
        console.log(`[S3SessionManager] Upload progress: ${percent}% (${progress.loaded}/${progress.total} bytes)`);
      });

      await upload.promise();

      // Upload metadata file
      await this.uploadMetadata(accountId, userId, platform, {
        uploadedAt: new Date().toISOString(),
        sizeBytes: stats.size,
        checksum: checksum,
        taskId: process.env.ECS_TASK_ID || 'local'
      });

      // Clean up tar file
      await fs.unlink(tarPath).catch(() => {});

      console.log(`[S3SessionManager] Session uploaded successfully: ${s3Key} (${stats.size} bytes)`);

    } catch (error) {
      console.error(`[S3SessionManager] Failed to upload session:`, error);
      // Don't fail the task if upload fails - session will be stale for next run
      // This is acceptable trade-off for reliability
      await this.recordMetric('SessionUploadFailure', 1, { accountId, platform });
    }
  }

  /**
   * Download S3 object to local file
   */
  async downloadToFile(s3Key, localPath) {
    const fileStream = createWriteStream(localPath);
    const s3Stream = this.s3Client.getObject({
      Bucket: this.bucket,
      Key: s3Key
    }).createReadStream();

    await pipeline(s3Stream, fileStream);
  }

  /**
   * Extract tar.gz to destination
   */
  async extractTarGz(tarPath, destPath) {
    await tar.extract({
      file: tarPath,
      cwd: destPath,
      strip: 0
    });
  }

  /**
   * Create tar.gz from source directory
   */
  async createTarGz(sourcePath, tarPath) {
    await tar.create(
      {
        gzip: true,
        file: tarPath,
        cwd: sourcePath
      },
      ['.']
    );
  }

  /**
   * Check if local cache exists
   */
  async cacheExists(localPath) {
    try {
      const stats = await fs.stat(localPath);
      return stats.isDirectory();
    } catch (error) {
      return false;
    }
  }

  /**
   * Upload metadata file
   */
  async uploadMetadata(accountId, userId, platform, metadata) {
    const cacheKey = `${userId}/${accountId}/${platform}`;
    const metadataKey = `sessions/${cacheKey}/metadata.json`;

    try {
      await this.s3Client.putObject({
        Bucket: this.bucket,
        Key: metadataKey,
        Body: JSON.stringify(metadata, null, 2),
        ContentType: 'application/json',
        ServerSideEncryption: 'AES256'
      }).promise();
    } catch (error) {
      console.warn(`[S3SessionManager] Failed to upload metadata:`, error.message);
    }
  }

  /**
   * Validate session structure
   */
  async validateSessionStructure(sessionPath) {
    try {
      // Check if chrome-profile directory exists
      const chromeProfilePath = path.join(sessionPath, 'chrome-profile');
      const stats = await fs.stat(chromeProfilePath);

      if (!stats.isDirectory()) {
        return false;
      }

      // Basic validation - check for key Chrome files
      const defaultPath = path.join(chromeProfilePath, 'Default');
      const defaultExists = await fs.stat(defaultPath).then(() => true).catch(() => false);

      return defaultExists;
    } catch (error) {
      return false;
    }
  }

  /**
   * Calculate file checksum
   */
  async calculateChecksum(filePath) {
    return new Promise((resolve, reject) => {
      const hash = crypto.createHash('md5');
      const stream = createReadStream(filePath);

      stream.on('data', (data) => hash.update(data));
      stream.on('end', () => resolve(hash.digest('hex')));
      stream.on('error', reject);
    });
  }

  /**
   * Get session metadata from S3
   */
  async getMetadata(accountId, userId, platform = 'twitter') {
    const cacheKey = `${userId}/${accountId}/${platform}`;
    const metadataKey = `sessions/${cacheKey}/metadata.json`;

    try {
      const response = await this.s3Client.getObject({
        Bucket: this.bucket,
        Key: metadataKey
      }).promise();

      return JSON.parse(response.Body.toString());
    } catch (error) {
      if (error.code === 'NoSuchKey') {
        return null;
      }
      throw error;
    }
  }

  /**
   * Delete session from S3
   */
  async deleteSession(accountId, userId, platform = 'twitter') {
    const cacheKey = `${userId}/${accountId}/${platform}`;
    const prefix = `sessions/${cacheKey}/`;

    try {
      // List all objects with prefix
      const objects = await this.s3Client.listObjectsV2({
        Bucket: this.bucket,
        Prefix: prefix
      }).promise();

      if (objects.Contents.length === 0) {
        console.log(`[S3SessionManager] No objects found to delete for: ${prefix}`);
        return;
      }

      // Delete all objects
      await this.s3Client.deleteObjects({
        Bucket: this.bucket,
        Delete: {
          Objects: objects.Contents.map(obj => ({ Key: obj.Key }))
        }
      }).promise();

      console.log(`[S3SessionManager] Deleted ${objects.Contents.length} objects for: ${prefix}`);
    } catch (error) {
      console.error(`[S3SessionManager] Failed to delete session:`, error);
      throw error;
    }
  }

  /**
   * Clean up corrupted session
   */
  async cleanupCorruptedSession(sessionPath) {
    try {
      console.log(`[S3SessionManager] Cleaning up corrupted session: ${sessionPath}`);
      await fs.rm(sessionPath, { recursive: true, force: true });
      await fs.mkdir(sessionPath, { recursive: true });
    } catch (error) {
      console.error(`[S3SessionManager] Failed to cleanup corrupted session:`, error);
    }
  }

  /**
   * Record CloudWatch metric (stub - implement if needed)
   */
  async recordMetric(metricName, value, dimensions = {}) {
    // TODO: Implement CloudWatch metrics if needed
    console.log(`[S3SessionManager] Metric: ${metricName} = ${value}`, dimensions);
  }

  /**
   * Sleep helper
   */
  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

export default S3SessionManager;
