import Bull from 'bull';
import { createClient } from 'redis';

const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';

async function clearQueues() {
    console.log('Connecting to Redis...');

    // Create Bull queues
    const scrapingQueue = new Bull('twitterScraping', REDIS_URL);
    const dmQueue = new Bull('twitterDM', REDIS_URL);
    const messageQueue = new Bull('message-scheduling', REDIS_URL);

    try {
        // Get counts before clearing
        const [scrapingWaiting, scrapingActive, scrapingDelayed, scrapingFailed] = await Promise.all([
            scrapingQueue.getWaitingCount(),
            scrapingQueue.getActiveCount(),
            scrapingQueue.getDelayedCount(),
            scrapingQueue.getFailedCount()
        ]);

        console.log('\n=== Queue Status Before Clearing ===');
        console.log(`twitterScraping: ${scrapingWaiting} waiting, ${scrapingActive} active, ${scrapingDelayed} delayed, ${scrapingFailed} failed`);

        const [dmWaiting, dmActive, dmDelayed, dmFailed] = await Promise.all([
            dmQueue.getWaitingCount(),
            dmQueue.getActiveCount(),
            dmQueue.getDelayedCount(),
            dmQueue.getFailedCount()
        ]);

        console.log(`twitterDM: ${dmWaiting} waiting, ${dmActive} active, ${dmDelayed} delayed, ${dmFailed} failed`);

        const [msgWaiting, msgActive, msgDelayed, msgFailed] = await Promise.all([
            messageQueue.getWaitingCount(),
            messageQueue.getActiveCount(),
            messageQueue.getDelayedCount(),
            messageQueue.getFailedCount()
        ]);

        console.log(`message-scheduling: ${msgWaiting} waiting, ${msgActive} active, ${msgDelayed} delayed, ${msgFailed} failed`);

        // Clear all jobs
        console.log('\n=== Clearing All Jobs ===');

        await scrapingQueue.clean(0, 'wait');
        await scrapingQueue.clean(0, 'active');
        await scrapingQueue.clean(0, 'delayed');
        await scrapingQueue.clean(0, 'failed');
        await scrapingQueue.clean(0, 'completed');
        console.log('✅ Cleared twitterScraping queue');

        await dmQueue.clean(0, 'wait');
        await dmQueue.clean(0, 'active');
        await dmQueue.clean(0, 'delayed');
        await dmQueue.clean(0, 'failed');
        await dmQueue.clean(0, 'completed');
        console.log('✅ Cleared twitterDM queue');

        await messageQueue.clean(0, 'wait');
        await messageQueue.clean(0, 'active');
        await messageQueue.clean(0, 'delayed');
        await messageQueue.clean(0, 'failed');
        await messageQueue.clean(0, 'completed');
        console.log('✅ Cleared message-scheduling queue');

        // Get counts after clearing
        const [scrapingWaitingAfter, scrapingActiveAfter, scrapingDelayedAfter, scrapingFailedAfter] = await Promise.all([
            scrapingQueue.getWaitingCount(),
            scrapingQueue.getActiveCount(),
            scrapingQueue.getDelayedCount(),
            scrapingQueue.getFailedCount()
        ]);

        console.log('\n=== Queue Status After Clearing ===');
        console.log(`twitterScraping: ${scrapingWaitingAfter} waiting, ${scrapingActiveAfter} active, ${scrapingDelayedAfter} delayed, ${scrapingFailedAfter} failed`);

        const [dmWaitingAfter, dmActiveAfter, dmDelayedAfter, dmFailedAfter] = await Promise.all([
            dmQueue.getWaitingCount(),
            dmQueue.getActiveCount(),
            dmQueue.getDelayedCount(),
            dmQueue.getFailedCount()
        ]);

        console.log(`twitterDM: ${dmWaitingAfter} waiting, ${dmActiveAfter} active, ${dmDelayedAfter} delayed, ${dmFailedAfter} failed`);

        const [msgWaitingAfter, msgActiveAfter, msgDelayedAfter, msgFailedAfter] = await Promise.all([
            messageQueue.getWaitingCount(),
            messageQueue.getActiveCount(),
            messageQueue.getDelayedCount(),
            messageQueue.getFailedCount()
        ]);

        console.log(`message-scheduling: ${msgWaitingAfter} waiting, ${msgActiveAfter} active, ${msgDelayedAfter} delayed, ${msgFailedAfter} failed`);

        console.log('\n✅ All queues cleared successfully!');

        // Close queues
        await scrapingQueue.close();
        await dmQueue.close();
        await messageQueue.close();

        process.exit(0);
    } catch (error) {
        console.error('Error clearing queues:', error);
        process.exit(1);
    }
}

clearQueues();
