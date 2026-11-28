/**
 * Reactivate Suspended Sender Account
 *
 * This script manually reactivates a suspended sender account by:
 * - Setting status to 'active'
 * - Resetting consecutive_errors to 0
 * - Clearing error_message
 */

import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

const supabase = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function reactivateAccount() {
    const accountId = 'd94f3e68-be47-47cb-ad0d-3aade98e0f08';

    try {
        console.log('=== Reactivating Sender Account ===\n');
        console.log(`Account ID: ${accountId}`);

        // Fetch current account state
        const { data: before, error: fetchError } = await supabase
            .from('social_accounts')
            .select('username, status, consecutive_errors, error_message, outreach_health_score, last_error_at')
            .eq('id', accountId)
            .single();

        if (fetchError) {
            throw new Error(`Failed to fetch account: ${fetchError.message}`);
        }

        console.log('\n📋 Current State:');
        console.log(`  Username: ${before.username}`);
        console.log(`  Status: ${before.status}`);
        console.log(`  Health Score: ${before.outreach_health_score}`);
        console.log(`  Consecutive Errors: ${before.consecutive_errors}`);
        console.log(`  Error Message: ${before.error_message}`);
        console.log(`  Last Error At: ${before.last_error_at}`);

        // Reactivate account
        const { data: updated, error: updateError } = await supabase
            .from('social_accounts')
            .update({
                status: 'active',
                consecutive_errors: 0,
                error_message: null,
                updated_at: new Date().toISOString()
            })
            .eq('id', accountId)
            .select('username, status, consecutive_errors, error_message, outreach_health_score')
            .single();

        if (updateError) {
            throw new Error(`Failed to update account: ${updateError.message}`);
        }

        console.log('\n✅ Account Reactivated Successfully!');
        console.log('\n📋 New State:');
        console.log(`  Username: ${updated.username}`);
        console.log(`  Status: ${updated.status}`);
        console.log(`  Health Score: ${updated.outreach_health_score}`);
        console.log(`  Consecutive Errors: ${updated.consecutive_errors}`);
        console.log(`  Error Message: ${updated.error_message || 'null'}`);

        console.log('\n🎉 Done! Account is now active and ready for outreach.');

    } catch (error) {
        console.error('\n❌ Error:', error.message);
        process.exit(1);
    }
}

// Run the script
reactivateAccount();
