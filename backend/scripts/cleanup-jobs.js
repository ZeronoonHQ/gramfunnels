import Bull from 'bull';
import { createClient } from 'redis';
import { supabase } from '../src/config/supabase.js';

const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';

async function cleanupJobs() {
    console.log('🧹 Job Cleanup Tool\n');

    const queues = {
        'twitter-scraping-queue': new Bull('twitter-scraping-queue', REDIS_URL),
        'twitter-dm-queue': new Bull('twitter-dm-queue', REDIS_URL),
        'message-scheduling': new Bull('message-scheduling', REDIS_URL)
    };

    try {
        console.log('📊 Current Queue Status:\n');

        // Display current status
        for (const [name, queue] of Object.entries(queues)) {
            const [waiting, active, delayed, failed, completed] = await Promise.all([
                queue.getWaitingCount(),
                queue.getActiveCount(),
                queue.getDelayedCount(),
                queue.getFailedCount(),
                queue.getCompletedCount()
            ]);

            console.log(`${name}:`);
            console.log(`  Waiting:   ${waiting}`);
            console.log(`  Active:    ${active}`);
            console.log(`  Delayed:   ${delayed}`);
            console.log(`  Failed:    ${failed}`);
            console.log(`  Completed: ${completed}`);
            console.log('');
        }

        // Get user input for what to clean
        console.log('Options:');
        console.log('1. Clean only failed jobs');
        console.log('2. Clean failed + delayed jobs');
        console.log('3. Clean all waiting/delayed jobs (keep active)');
        console.log('4. Clean everything (nuclear option)');
        console.log('5. Cancel stuck scraping campaigns in database');
        console.log('6. Full cleanup (option 4 + 5)');
        console.log('');

        const option = process.argv[2] || '1';
        console.log(`Selected option: ${option}\n`);

        switch (option) {
            case '1':
                await cleanFailedJobs(queues);
                break;
            case '2':
                await cleanFailedAndDelayed(queues);
                break;
            case '3':
                await cleanWaitingAndDelayed(queues);
                break;
            case '4':
                await cleanEverything(queues);
                break;
            case '5':
                await cancelStuckCampaigns();
                break;
            case '6':
                await cleanEverything(queues);
                await cancelStuckCampaigns();
                break;
            default:
                console.log('Invalid option, cleaning failed jobs only');
                await cleanFailedJobs(queues);
        }

        // Show final status
        console.log('\n📊 Final Queue Status:\n');
        for (const [name, queue] of Object.entries(queues)) {
            const [waiting, active, delayed, failed] = await Promise.all([
                queue.getWaitingCount(),
                queue.getActiveCount(),
                queue.getDelayedCount(),
                queue.getFailedCount()
            ]);

            console.log(`${name}: ${waiting} waiting, ${active} active, ${delayed} delayed, ${failed} failed`);
        }

        console.log('\n✅ Cleanup complete!');

        // Close queues
        await Promise.all(Object.values(queues).map(q => q.close()));
        process.exit(0);

    } catch (error) {
        console.error('❌ Error during cleanup:', error);
        process.exit(1);
    }
}

async function cleanFailedJobs(queues) {
    console.log('🗑️  Cleaning failed jobs...');
    let totalCleaned = 0;

    for (const [name, queue] of Object.entries(queues)) {
        const cleaned = await queue.clean(0, 'failed');
        console.log(`  ${name}: Removed ${cleaned.length} failed jobs`);
        totalCleaned += cleaned.length;
    }

    console.log(`✅ Total failed jobs removed: ${totalCleaned}`);
}

async function cleanFailedAndDelayed(queues) {
    console.log('🗑️  Cleaning failed and delayed jobs...');
    let totalCleaned = 0;

    for (const [name, queue] of Object.entries(queues)) {
        const [failedCleaned, delayedCleaned] = await Promise.all([
            queue.clean(0, 'failed'),
            queue.clean(0, 'delayed')
        ]);
        console.log(`  ${name}: Removed ${failedCleaned.length} failed, ${delayedCleaned.length} delayed jobs`);
        totalCleaned += failedCleaned.length + delayedCleaned.length;
    }

    console.log(`✅ Total jobs removed: ${totalCleaned}`);
}

async function cleanWaitingAndDelayed(queues) {
    console.log('🗑️  Cleaning waiting and delayed jobs (keeping active)...');
    let totalCleaned = 0;

    for (const [name, queue] of Object.entries(queues)) {
        const [waitingCleaned, delayedCleaned] = await Promise.all([
            queue.clean(0, 'wait'),
            queue.clean(0, 'delayed')
        ]);
        console.log(`  ${name}: Removed ${waitingCleaned.length} waiting, ${delayedCleaned.length} delayed jobs`);
        totalCleaned += waitingCleaned.length + delayedCleaned.length;
    }

    console.log(`✅ Total jobs removed: ${totalCleaned}`);
}

async function cleanEverything(queues) {
    console.log('💥 Nuclear option - cleaning everything...');

    // First, pause all queues
    console.log('⏸️  Pausing all queues...');
    await Promise.all(Object.values(queues).map(q => q.pause()));

    let totalCleaned = 0;

    for (const [name, queue] of Object.entries(queues)) {
        const states = ['wait', 'active', 'delayed', 'failed', 'completed'];
        const cleaned = await Promise.all(states.map(state => queue.clean(0, state)));
        const count = cleaned.reduce((sum, arr) => sum + arr.length, 0);
        console.log(`  ${name}: Removed ${count} jobs`);
        totalCleaned += count;
    }

    console.log(`✅ Total jobs removed: ${totalCleaned}`);
}

async function cancelStuckCampaigns() {
    console.log('🔍 Finding stuck scraping campaigns...');

    // Find campaigns that are stuck in 'running' or 'queued' status for more than 30 minutes
    const thirtyMinsAgo = new Date(Date.now() - 30 * 60 * 1000).toISOString();

    const { data: stuckCampaigns, error } = await supabase
        .from('scraping_campaigns')
        .select('id, name, status, created_at, updated_at')
        .in('status', ['running', 'queued'])
        .lt('updated_at', thirtyMinsAgo);

    if (error) {
        console.error('Error fetching stuck campaigns:', error);
        return;
    }

    if (!stuckCampaigns || stuckCampaigns.length === 0) {
        console.log('✅ No stuck campaigns found');
        return;
    }

    console.log(`Found ${stuckCampaigns.length} stuck campaigns:`);
    stuckCampaigns.forEach(c => {
        const age = Math.round((Date.now() - new Date(c.updated_at).getTime()) / 1000 / 60);
        console.log(`  - ${c.id}: "${c.name}" (${c.status}, stuck for ${age} minutes)`);
    });

    console.log('\n🛑 Cancelling stuck campaigns...');

    const { error: updateError } = await supabase
        .from('scraping_campaigns')
        .update({
            status: 'error',
            error_message: 'Campaign stuck/timed out - cancelled by cleanup script',
            completed_at: new Date().toISOString()
        })
        .in('id', stuckCampaigns.map(c => c.id));

    if (updateError) {
        console.error('Error updating stuck campaigns:', updateError);
        return;
    }

    console.log(`✅ Cancelled ${stuckCampaigns.length} stuck campaigns`);
}

// Show usage if --help
if (process.argv.includes('--help') || process.argv.includes('-h')) {
    console.log(`
Job Cleanup Tool

Usage: node scripts/cleanup-jobs.js [option]

Options:
  1  Clean only failed jobs
  2  Clean failed + delayed jobs
  3  Clean all waiting/delayed jobs (keep active)
  4  Clean everything (nuclear option)
  5  Cancel stuck scraping campaigns in database
  6  Full cleanup (option 4 + 5)

Examples:
  node scripts/cleanup-jobs.js 1      # Clean only failed jobs
  node scripts/cleanup-jobs.js 6      # Full cleanup
  node scripts/cleanup-jobs.js        # Default: clean failed jobs
    `);
    process.exit(0);
}

cleanupJobs();
