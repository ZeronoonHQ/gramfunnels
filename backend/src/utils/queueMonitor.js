import Bull from 'bull';
import redis from 'redis';
import logger from './logger.js';

// Initialize Redis client for queue monitoring
let redisClient;
try {
  redisClient = redis.createClient(process.env.REDIS_URL);
  redisClient.on('error', (err) => {
    logger.error('Redis connection error:', err);
  });
} catch (error) {
  logger.error('Failed to create Redis client:', error);
}

// Queue instances (these should match your existing queues)
const queueInstances = new Map();

// Initialize queue connections
export const initializeQueues = () => {
  const queueNames = [
    'twitter-dm-queue',
    'twitter-scraping-queue', 
    'instagram-dm-queue',
    'instagram-scraping-queue',
    'warmup-actions-queue',
    'message-scheduling',
    'lead-collection-queue'
  ];

  queueNames.forEach(queueName => {
    try {
      const queue = new Bull(queueName, process.env.REDIS_URL);
      queueInstances.set(queueName, queue);
      
      // Add event listeners for monitoring
      queue.on('error', (error) => {
        logger.error(`Queue ${queueName} error:`, error);
      });

      queue.on('waiting', (jobId) => {
        logger.debug(`Job ${jobId} waiting in queue ${queueName}`);
      });

      queue.on('active', (job, jobPromise) => {
        logger.info(`Job ${job.id} started in queue ${queueName}`, {
          service: 'queue',
          metadata: { queueName, jobId: job.id, jobType: job.name }
        });
      });

      queue.on('completed', (job, result) => {
        logger.info(`Job ${job.id} completed in queue ${queueName}`, {
          service: 'queue', 
          metadata: { queueName, jobId: job.id, jobType: job.name }
        });
      });

      queue.on('failed', (job, err) => {
        logger.error(`Job ${job.id} failed in queue ${queueName}: ${err.message}`, {
          service: 'queue',
          metadata: { queueName, jobId: job.id, jobType: job.name, error: err.message }
        });
      });

      queue.on('stalled', (job) => {
        logger.warn(`Job ${job.id} stalled in queue ${queueName}`, {
          service: 'queue',
          metadata: { queueName, jobId: job.id, jobType: job.name }
        });
      });

    } catch (error) {
      logger.error(`Failed to initialize queue ${queueName}:`, error);
    }
  });
};

// Get real queue statistics
export const getQueueStats = async () => {
  try {
    const stats = {
      totalJobs: 0,
      activeJobs: 0,
      failedJobs: 0,
      completedJobs: 0,
      waitingJobs: 0,
      delayedJobs: 0,
      retryingJobs: 0,
      jobsPerHour: 0
    };

    const queueDetails = [];
    const now = Date.now();
    const oneHourAgo = now - (60 * 60 * 1000);

    for (const [queueName, queue] of queueInstances) {
      try {
        const [waiting, active, completed, failed, delayed] = await Promise.all([
          queue.getWaiting(),
          queue.getActive(),
          queue.getCompleted(),
          queue.getFailed(),
          queue.getDelayed()
        ]);

        // Calculate jobs per hour for this queue
        const recentCompleted = completed.filter(job => 
          job.finishedOn && job.finishedOn > oneHourAgo
        );

        // Count retrying jobs (failed jobs with attempts < maxAttempts that are in delayed state)
        const retryingJobs = delayed.filter(job => {
          return job.opts && job.opts.attempts > 0 && 
                 job.attemptsMade < job.opts.attempts && 
                 job.delay > 0;
        }).length;

        const queueJobsPerHour = recentCompleted.length;
        const queueStats = {
          name: queueName,
          status: queue.client.connected ? 'active' : 'inactive',
          pending: waiting.length,
          active: active.length,
          completed: completed.length,
          failed: failed.length,
          delayed: delayed.length,
          retrying: retryingJobs,
          rate: Math.round(queueJobsPerHour),
          workers: await getQueueWorkerCount(queueName),
          paused: await queue.isPaused()
        };

        queueDetails.push(queueStats);

        // Aggregate stats
        stats.totalJobs += waiting.length + active.length + completed.length + failed.length;
        stats.activeJobs += active.length;
        stats.failedJobs += failed.length;
        stats.completedJobs += completed.length;
        stats.waitingJobs += waiting.length;
        stats.delayedJobs += delayed.length;
        stats.retryingJobs += retryingJobs;
        stats.jobsPerHour += queueJobsPerHour;

      } catch (error) {
        logger.error(`Error getting stats for queue ${queueName}:`, error);
        
        // Add queue with error status
        queueDetails.push({
          name: queueName,
          status: 'error',
          pending: 0,
          active: 0,
          completed: 0,
          failed: 0,
          delayed: 0,
          retrying: 0,
          rate: 0,
          workers: 0,
          paused: false,
          error: error.message
        });
      }
    }

    return {
      overview: stats,
      queues: queueDetails
    };

  } catch (error) {
    logger.error('Error getting queue stats:', error);
    throw error;
  }
};

// Get failed jobs for retry monitoring
export const getFailedJobs = async (limit = 50) => {
  try {
    const failedJobs = [];
    
    for (const [queueName, queue] of queueInstances) {
      try {
        const failed = await queue.getFailed(0, limit);
        
        for (const job of failed) {
          failedJobs.push({
            id: job.id,
            queue: queueName,
            jobType: job.name || 'unknown',
            data: job.data,
            error: job.failedReason || 'Unknown error',
            failedAt: new Date(job.processedOn || job.timestamp).toISOString(),
            attempts: job.attemptsMade || 0,
            maxAttempts: job.opts?.attempts || 3,
            stackTrace: job.stacktrace,
            delay: job.opts?.delay || 0
          });
        }
      } catch (error) {
        logger.error(`Error getting failed jobs for queue ${queueName}:`, error);
      }
    }
    
    // Sort by failed date (newest first)
    failedJobs.sort((a, b) => new Date(b.failedAt) - new Date(a.failedAt));
    
    return failedJobs.slice(0, limit);
    
  } catch (error) {
    logger.error('Error getting failed jobs:', error);
    throw error;
  }
};

// Retry a specific failed job
export const retryJob = async (queueName, jobId) => {
  try {
    const queue = queueInstances.get(queueName);
    if (!queue) {
      throw new Error(`Queue ${queueName} not found`);
    }

    const job = await Bull.Job.fromId(queue, jobId);
    if (!job) {
      throw new Error(`Job ${jobId} not found in queue ${queueName}`);
    }

    await job.retry();
    
    logger.info(`Job ${jobId} retried in queue ${queueName}`, {
      service: 'admin',
      metadata: { queueName, jobId, action: 'retry' }
    });
    
    return true;
  } catch (error) {
    logger.error(`Error retrying job ${jobId} in queue ${queueName}:`, error);
    throw error;
  }
};

// Remove a failed job
export const removeJob = async (queueName, jobId) => {
  try {
    const queue = queueInstances.get(queueName);
    if (!queue) {
      throw new Error(`Queue ${queueName} not found`);
    }

    const job = await Bull.Job.fromId(queue, jobId);
    if (!job) {
      throw new Error(`Job ${jobId} not found in queue ${queueName}`);
    }

    await job.remove();
    
    logger.info(`Job ${jobId} removed from queue ${queueName}`, {
      service: 'admin',
      metadata: { queueName, jobId, action: 'remove' }
    });
    
    return true;
  } catch (error) {
    logger.error(`Error removing job ${jobId} from queue ${queueName}:`, error);
    throw error;
  }
};

// Pause a queue
export const pauseQueue = async (queueName) => {
  try {
    const queue = queueInstances.get(queueName);
    if (!queue) {
      throw new Error(`Queue ${queueName} not found`);
    }

    await queue.pause();
    
    logger.info(`Queue ${queueName} paused`, {
      service: 'admin',
      metadata: { queueName, action: 'pause' }
    });
    
    return true;
  } catch (error) {
    logger.error(`Error pausing queue ${queueName}:`, error);
    throw error;
  }
};

// Resume a queue
export const resumeQueue = async (queueName) => {
  try {
    const queue = queueInstances.get(queueName);
    if (!queue) {
      throw new Error(`Queue ${queueName} not found`);
    }

    await queue.resume();
    
    logger.info(`Queue ${queueName} resumed`, {
      service: 'admin',
      metadata: { queueName, action: 'resume' }
    });
    
    return true;
  } catch (error) {
    logger.error(`Error resuming queue ${queueName}:`, error);
    throw error;
  }
};

// Clear completed jobs from a queue
export const clearCompletedJobs = async (queueName) => {
  try {
    const queue = queueInstances.get(queueName);
    if (!queue) {
      throw new Error(`Queue ${queueName} not found`);
    }

    const completed = await queue.clean(0, 'completed');
    
    logger.info(`Cleared ${completed.length} completed jobs from queue ${queueName}`, {
      service: 'admin',
      metadata: { queueName, action: 'clear_completed', count: completed.length }
    });
    
    return completed.length;
  } catch (error) {
    logger.error(`Error clearing completed jobs from queue ${queueName}:`, error);
    throw error;
  }
};

// Get detailed job information
export const getJobDetails = async (queueName, jobId) => {
  try {
    const queue = queueInstances.get(queueName);
    if (!queue) {
      throw new Error(`Queue ${queueName} not found`);
    }

    const job = await Bull.Job.fromId(queue, jobId);
    if (!job) {
      throw new Error(`Job ${jobId} not found in queue ${queueName}`);
    }

    return {
      id: job.id,
      name: job.name,
      data: job.data,
      opts: job.opts,
      progress: job.progress,
      delay: job.delay,
      timestamp: job.timestamp,
      attemptsMade: job.attemptsMade,
      failedReason: job.failedReason,
      stacktrace: job.stacktrace,
      returnvalue: job.returnvalue,
      finishedOn: job.finishedOn,
      processedOn: job.processedOn
    };
  } catch (error) {
    logger.error(`Error getting job details for ${jobId} in queue ${queueName}:`, error);
    throw error;
  }
};

// Get worker count for a queue (approximation)
const getQueueWorkerCount = async (queueName) => {
  try {
    if (!redisClient) return 0;
    
    // Get worker info from Redis (this is a simplified approach)
    const workers = await redisClient.smembers(`bull:${queueName}:workers`);
    return workers ? workers.length : 0;
  } catch (error) {
    return 0; // Return 0 if can't determine
  }
};

// Close all queue connections
export const closeAllQueues = async () => {
  try {
    for (const [queueName, queue] of queueInstances) {
      await queue.close();
      logger.info(`Queue ${queueName} closed`);
    }
    queueInstances.clear();
    
    if (redisClient) {
      await redisClient.quit();
    }
  } catch (error) {
    logger.error('Error closing queues:', error);
  }
};

export default {
  initializeQueues,
  getQueueStats,
  getFailedJobs,
  retryJob,
  removeJob,
  pauseQueue,
  resumeQueue,
  clearCompletedJobs,
  getJobDetails,
  closeAllQueues
};