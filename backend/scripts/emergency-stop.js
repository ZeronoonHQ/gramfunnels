import Bull from 'bull';
import { createClient } from 'redis';

const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';

async function emergencyStop() {
    console.log('🚨 EMERGENCY STOP - Stopping all jobs and clearing queues...\n');

    // Create Bull queues
    const queues = {
        scrapingQueue: new Bull('twitter-scraping-queue', REDIS_URL),
        dmQueue: new Bull('twitter-dm-queue', REDIS_URL),
        messageQueue: new Bull('message-scheduling', REDIS_URL)
    };

    try {
        // 1. PAUSE all queues immediately to stop processing
        console.log('⏸️  STEP 1: Pausing all queues...');
        await Promise.all([
            queues.scrapingQueue.pause(),
            queues.dmQueue.pause(),
            queues.messageQueue.pause()
        ]);
        console.log('✅ All queues paused\n');

        // 2. Get job counts
        console.log('📊 STEP 2: Queue status...');
        for (const [name, queue] of Object.entries(queues)) {
            const [waiting, active, delayed, failed, completed] = await Promise.all([
                queue.getWaitingCount(),
                queue.getActiveCount(),
                queue.getDelayedCount(),
                queue.getFailedCount(),
                queue.getCompletedCount()
            ]);

            console.log(`${name}:
  - Waiting: ${waiting}
  - Active: ${active}
  - Delayed: ${delayed}
  - Failed: ${failed}
  - Completed: ${completed}`);
        }
        console.log('');

        // 3. Get and fail all active jobs
        console.log('🛑 STEP 3: Failing all active jobs...');
        for (const [name, queue] of Object.entries(queues)) {
            const activeJobs = await queue.getActive();
            console.log(`${name}: Found ${activeJobs.length} active jobs`);

            for (const job of activeJobs) {
                try {
                    await job.moveToFailed({ message: 'Emergency stop - manual intervention' }, true);
                } catch (err) {
                    console.log(`  Could not fail job ${job.id}: ${err.message}`);
                }
            }
        }
        console.log('✅ All active jobs failed\n');

        // 4. Clean all job states
        console.log('🧹 STEP 4: Cleaning all job states...');
        for (const [name, queue] of Object.entries(queues)) {
            await queue.clean(0, 'wait');
            await queue.clean(0, 'active');
            await queue.clean(0, 'delayed');
            await queue.clean(0, 'failed');
            await queue.clean(0, 'completed');
            console.log(`✅ Cleaned ${name}`);
        }
        console.log('');

        // 5. Obliterate - completely remove all jobs
        console.log('💥 STEP 5: Obliterating queues...');
        await Promise.all([
            queues.scrapingQueue.obliterate({ force: true }),
            queues.dmQueue.obliterate({ force: true }),
            queues.messageQueue.obliterate({ force: true })
        ]);
        console.log('✅ All queues obliterated\n');

        // 6. Final status check
        console.log('📊 STEP 6: Final status...');
        for (const [name, queue] of Object.entries(queues)) {
            const [waiting, active, delayed, failed] = await Promise.all([
                queue.getWaitingCount(),
                queue.getActiveCount(),
                queue.getDelayedCount(),
                queue.getFailedCount()
            ]);

            console.log(`${name}: ${waiting} waiting, ${active} active, ${delayed} delayed, ${failed} failed`);
        }

        console.log('\n✅ EMERGENCY STOP COMPLETE!');
        console.log('\n⚠️  IMPORTANT: You must fix the authentication issues before restarting services.');
        console.log('    The jobs were failing due to "Target page, context or browser has been closed" errors.');

        // Close queues
        await Promise.all([
            queues.scrapingQueue.close(),
            queues.dmQueue.close(),
            queues.messageQueue.close()
        ]);

        process.exit(0);
    } catch (error) {
        console.error('❌ Error during emergency stop:', error);
        process.exit(1);
    }
}

emergencyStop();
