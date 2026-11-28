import express from 'express';
import multer from 'multer';
import crypto from 'crypto';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { supabase } from '../../config/supabase.js';
import { requireAdminAuth, adminRoleManager } from '../middleware/adminAuth.js';
import logger, { getLogsFromBuffer, getLogsFromFile, clearLogs } from '../../utils/logger.js';
import systemMonitor from '../../utils/systemMonitor.js';
import queueMonitor from '../../utils/queueMonitor.js';
import sentryUtils from '../../utils/sentry.js';
import { submitToAllSearchEngines } from '../../services/indexingMonitor.js';
import { generateFromQueue } from '../../services/blogQueueGenerator.js';

const router = express.Router();

// Configure multer for in-memory file uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024 // 5MB max file size
  },
  fileFilter: (req, file, cb) => {
    // Only accept image files
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed'));
    }
  }
});

// Configure S3 client
const s3Client = new S3Client({
  region: process.env.AWS_REGION || 'us-east-1'
});

const S3_BUCKET = process.env.AWS_S3_BUCKET || 'gramfunnels-blog-images';

// Apply auth + admin middleware to all admin routes
router.use(requireAdminAuth);

// Dashboard overview stats
router.get('/stats', async (req, res) => {
  try {
    // Log admin activity
    await adminRoleManager.logAdminActivity(
      req.user.id, 
      'dashboard_access', 
      { endpoint: '/stats', ip: req.ip }
    );
    // Get user stats
    const { data: userStats } = await supabase
      .from('user_profiles')
      .select('subscription_status');

    const users = {
      total: userStats?.length || 0,
      active: userStats?.filter(u => u.subscription_status === 'active').length || 0,
      trial: userStats?.filter(u => u.subscription_status === 'trial').length || 0,
      paid: userStats?.filter(u => ['active', 'past_due'].includes(u.subscription_status)).length || 0,
    };

    // Get campaign stats
    const { data: campaignStats } = await supabase
      .from('campaigns')
      .select('status');

    const campaigns = {
      total: campaignStats?.length || 0,
      active: campaignStats?.filter(c => c.status === 'running').length || 0,
      paused: campaignStats?.filter(c => c.status === 'paused').length || 0,
      completed: campaignStats?.filter(c => c.status === 'completed').length || 0,
    };

    // Get social account stats
    const { data: accountStats } = await supabase
      .from('social_accounts')
      .select('status, warmup_phase');

    const accounts = {
      total: accountStats?.length || 0,
      verified: accountStats?.filter(a => a.status === 'verified').length || 0,
      warming: accountStats?.filter(a => a.warmup_phase > 0).length || 0,
      flagged: accountStats?.filter(a => a.status === 'flagged').length || 0,
    };

    // Get real system stats
    const system = await systemMonitor.getDashboardMetrics();

    res.json({ users, campaigns, accounts, system });
  } catch (error) {
    console.error('Error fetching admin stats:', error);
    res.status(500).json({ error: error.message });
  }
});

// Recent activity
router.get('/recent-activity', async (req, res) => {
  try {
    // Get recent DM logs as activity
    const { data: dmLogs } = await supabase
      .from('dm_logs')
      .select(`
        id,
        status,
        sent_at,
        campaigns!inner(name),
        social_accounts!inner(username)
      `)
      .order('sent_at', { ascending: false })
      .limit(20);

    const activities = dmLogs?.map(log => ({
      id: log.id,
      type: 'message',
      description: `Message sent from @${log.social_accounts.username} in campaign "${log.campaigns.name}"`,
      timestamp: log.sent_at,
      status: log.status
    })) || [];

    res.json(activities);
  } catch (error) {
    console.error('Error fetching recent activity:', error);
    res.status(500).json({ error: error.message });
  }
});

// System processes
router.get('/processes', async (req, res) => {
  try {
    await adminRoleManager.logAdminActivity(
      req.user.id, 
      'system_monitor', 
      { endpoint: '/processes', ip: req.ip }
    );

    const processes = await systemMonitor.getRunningProcesses();
    res.json(processes);
  } catch (error) {
    logger.error('Error fetching processes:', error);
    sentryUtils.trackError(error, { component: 'admin_processes' });
    res.status(500).json({ error: error.message });
  }
});

// System information
router.get('/system-info', async (req, res) => {
  try {
    const systemInfo = await systemMonitor.getSystemInfo();
    res.json(systemInfo);
  } catch (error) {
    logger.error('Error fetching system info:', error);
    sentryUtils.trackError(error, { component: 'admin_system_info' });
    res.status(500).json({ error: error.message });
  }
});

// Logs endpoint
router.get('/logs', async (req, res) => {
  try {
    const { level = 'all', service = 'all', limit = 100, source = 'buffer' } = req.query;
    
    let logs;
    if (source === 'file') {
      // Get historical logs from file
      logs = await getLogsFromFile({ level, service, limit: parseInt(limit) });
    } else {
      // Get recent logs from buffer (real-time)
      logs = getLogsFromBuffer({ level, service, limit: parseInt(limit) });
    }
    
    res.json(logs);
  } catch (error) {
    logger.error('Error fetching logs:', error);
    sentryUtils.trackError(error, { component: 'admin_logs' });
    res.status(500).json({ error: error.message });
  }
});

// Clear logs
router.post('/logs/clear', async (req, res) => {
  try {
    await adminRoleManager.logAdminActivity(
      req.user.id, 
      'logs_clear', 
      { ip: req.ip }
    );
    
    const success = await clearLogs();
    
    if (success) {
      res.json({ success: true, message: 'Logs cleared and archived successfully' });
    } else {
      res.status(500).json({ success: false, message: 'Failed to clear logs' });
    }
  } catch (error) {
    logger.error('Error clearing logs:', error);
    sentryUtils.trackError(error, { component: 'admin_logs_clear' });
    res.status(500).json({ error: error.message });
  }
});

// Queue monitoring
router.get('/queues', async (req, res) => {
  try {
    const queueData = await queueMonitor.getQueueStats();
    res.json(queueData.queues);
  } catch (error) {
    logger.error('Error fetching queues:', error);
    sentryUtils.trackError(error, { component: 'admin_queues' });
    res.status(500).json({ error: error.message });
  }
});

// Queue stats
router.get('/queue-stats', async (req, res) => {
  try {
    const queueData = await queueMonitor.getQueueStats();
    res.json(queueData.overview);
  } catch (error) {
    logger.error('Error fetching queue stats:', error);
    sentryUtils.trackError(error, { component: 'admin_queue_stats' });
    res.status(500).json({ error: error.message });
  }
});

// Pause queue
router.post('/queues/:queueName/pause', async (req, res) => {
  try {
    const { queueName } = req.params;
    
    // Log admin activity
    await adminRoleManager.logAdminActivity(
      req.user.id, 
      'queue_manage', 
      { action: 'pause', queue: queueName, ip: req.ip }
    );
    
    await queueMonitor.pauseQueue(queueName);
    res.json({ success: true, message: `Queue ${queueName} paused` });
  } catch (error) {
    logger.error('Error pausing queue:', error);
    sentryUtils.trackError(error, { component: 'admin_queue_pause', extra: { queueName } });
    res.status(500).json({ error: error.message });
  }
});

// Resume queue
router.post('/queues/:queueName/resume', async (req, res) => {
  try {
    const { queueName } = req.params;
    
    // Log admin activity
    await adminRoleManager.logAdminActivity(
      req.user.id, 
      'queue_manage', 
      { action: 'resume', queue: queueName, ip: req.ip }
    );
    
    await queueMonitor.resumeQueue(queueName);
    res.json({ success: true, message: `Queue ${queueName} resumed` });
  } catch (error) {
    logger.error('Error resuming queue:', error);
    sentryUtils.trackError(error, { component: 'admin_queue_resume', extra: { queueName } });
    res.status(500).json({ error: error.message });
  }
});

// Retry monitoring
router.get('/retries', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 50;
    const retries = await queueMonitor.getFailedJobs(limit);
    res.json(retries);
  } catch (error) {
    logger.error('Error fetching retries:', error);
    sentryUtils.trackError(error, { component: 'admin_retries' });
    res.status(500).json({ error: error.message });
  }
});

// Retry stats
router.get('/retry-stats', async (req, res) => {
  try {
    const queueData = await queueMonitor.getQueueStats();
    const failedJobs = await queueMonitor.getFailedJobs();
    
    const stats = {
      failedJobs: queueData.overview.failedJobs,
      retryingJobs: queueData.overview.retryingJobs,
      maxRetriesJobs: failedJobs.filter(job => job.attempts >= job.maxAttempts).length,
      successRate: Math.round((queueData.overview.completedJobs / (queueData.overview.completedJobs + queueData.overview.failedJobs)) * 100) || 100
    };

    res.json(stats);
  } catch (error) {
    logger.error('Error fetching retry stats:', error);
    sentryUtils.trackError(error, { component: 'admin_retry_stats' });
    res.status(500).json({ error: error.message });
  }
});

// Retry a job
router.post('/retries/:jobId/retry', async (req, res) => {
  try {
    const { jobId } = req.params;
    const { queueName } = req.body; // Queue name should be provided in request body
    
    if (!queueName) {
      return res.status(400).json({ error: 'Queue name is required' });
    }
    
    await adminRoleManager.logAdminActivity(
      req.user.id, 
      'job_retry', 
      { jobId, queueName, ip: req.ip }
    );
    
    await queueMonitor.retryJob(queueName, jobId);
    res.json({ success: true, message: `Job ${jobId} queued for retry` });
  } catch (error) {
    logger.error('Error retrying job:', error);
    sentryUtils.trackError(error, { component: 'admin_job_retry', extra: { jobId: req.params.jobId } });
    res.status(500).json({ error: error.message });
  }
});

// Delete failed job
router.delete('/retries/:jobId', async (req, res) => {
  try {
    const { jobId } = req.params;
    const { queueName } = req.body; // Queue name should be provided in request body
    
    if (!queueName) {
      return res.status(400).json({ error: 'Queue name is required' });
    }
    
    await adminRoleManager.logAdminActivity(
      req.user.id, 
      'job_delete', 
      { jobId, queueName, ip: req.ip }
    );
    
    await queueMonitor.removeJob(queueName, jobId);
    res.json({ success: true, message: `Job ${jobId} deleted` });
  } catch (error) {
    logger.error('Error deleting job:', error);
    sentryUtils.trackError(error, { component: 'admin_job_delete', extra: { jobId: req.params.jobId } });
    res.status(500).json({ error: error.message });
  }
});

// User management
router.get('/users', async (req, res) => {
  try {
    // Get all users with their role
    const { data: users, error } = await supabase
      .from('user_profiles')
      .select(`
        id,
        email,
        full_name,
        role,
        subscription_status,
        subscription_plan,
        created_at
      `)
      .order('created_at', { ascending: false })
      .limit(100);

    if (error) {
      console.error('Error fetching users from Supabase:', error);
      throw error;
    }

    // Get counts separately for each user
    const usersWithCounts = await Promise.all(
      (users || []).map(async (user) => {
        // Get account count
        const { count: accountCount } = await supabase
          .from('social_accounts')
          .select('*', { count: 'exact', head: true })
          .eq('user_id', user.id);

        // Get campaign count
        const { count: campaignCount } = await supabase
          .from('campaigns')
          .select('*', { count: 'exact', head: true })
          .eq('user_id', user.id);

        return {
          ...user,
          account_count: accountCount || 0,
          campaign_count: campaignCount || 0,
          status: user.subscription_status || 'inactive'
        };
      })
    );

    res.json(usersWithCounts);
  } catch (error) {
    console.error('Error fetching users:', error);
    res.status(500).json({ error: error.message });
  }
});

// Campaign management
router.get('/campaigns', async (req, res) => {
  try {
    const { data: campaigns } = await supabase
      .from('campaigns')
      .select(`
        id,
        name,
        status,
        messages_sent,
        target_count,
        response_count,
        started_at,
        user_profiles!inner(email)
      `)
      .order('started_at', { ascending: false })
      .limit(100);

    const formattedCampaigns = campaigns?.map(campaign => ({
      ...campaign,
      user_email: campaign.user_profiles.email
    })) || [];

    res.json(formattedCampaigns);
  } catch (error) {
    console.error('Error fetching campaigns:', error);
    res.status(500).json({ error: error.message });
  }
});

// User impersonation
router.post('/impersonate', async (req, res) => {
  try {
    const { userId } = req.body;

    if (!userId) {
      return res.status(400).json({ error: 'userId is required' });
    }

    // Get target user profile
    const { data: targetProfile, error: profileError } = await supabase
      .from('user_profiles')
      .select('role, email')
      .eq('id', userId)
      .single();

    if (profileError || !targetProfile) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Prevent impersonating admins
    if (targetProfile.role === 'admin') {
      return res.status(403).json({ error: 'Cannot impersonate admin users' });
    }

    // Generate a magic link for the user using Supabase Admin API
    // Note: You need to use the service role client for this
    const { data, error } = await supabase.auth.admin.generateLink({
      type: 'magiclink',
      email: targetProfile.email,
      options: {
        redirectTo: `${process.env.FRONTEND_URL || 'http://localhost:5173'}/dashboard`
      }
    });

    if (error) {
      console.error('Error generating magic link:', error);
      throw error;
    }

    // Log the impersonation
    await adminRoleManager.logAdminActivity(
      req.user.id,
      'user_impersonation',
      {
        target_user_id: userId,
        target_user_email: targetProfile.email,
        ip: req.ip
      }
    );

    // Extract the tokens from the hashed_token URL
    const url = new URL(data.properties.action_link);
    const token = url.searchParams.get('token');
    const type = url.searchParams.get('type');

    // Use Supabase to verify the token and get a session
    const { data: sessionData, error: sessionError } = await supabase.auth.verifyOtp({
      token_hash: token,
      type: type === 'magiclink' ? 'magiclink' : 'email'
    });

    if (sessionError || !sessionData?.session) {
      console.error('Error creating session:', sessionError);
      return res.status(500).json({ error: 'Failed to create impersonation session' });
    }

    res.json({
      success: true,
      session: {
        access_token: sessionData.session.access_token,
        refresh_token: sessionData.session.refresh_token
      }
    });
  } catch (error) {
    console.error('Error impersonating user:', error);
    res.status(500).json({ error: error.message });
  }
});

// Social accounts management
router.get('/social-accounts', async (req, res) => {
  try {
    const { data: accounts } = await supabase
      .from('social_accounts')
      .select(`
        id,
        username,
        status,
        warmup_phase,
        trust_score,
        last_login,
        user_profiles!inner(email),
        platforms!inner(display_name)
      `)
      .order('last_login', { ascending: false })
      .limit(100);

    const formattedAccounts = accounts?.map(account => ({
      ...account,
      user_email: account.user_profiles.email,
      platform_name: account.platforms.display_name
    })) || [];

    res.json(formattedAccounts);
  } catch (error) {
    console.error('Error fetching social accounts:', error);
    res.status(500).json({ error: error.message });
  }
});

// Add process management endpoints
router.post('/processes/:pid/kill', async (req, res) => {
  try {
    const { pid } = req.params;
    const { signal = 'SIGTERM' } = req.body;
    
    await adminRoleManager.logAdminActivity(
      req.user.id, 
      'process_kill', 
      { pid, signal, ip: req.ip }
    );
    
    await systemMonitor.killProcess(pid, signal);
    res.json({ success: true, message: `Process ${pid} killed with signal ${signal}` });
  } catch (error) {
    logger.error('Error killing process:', error);
    sentryUtils.trackError(error, { component: 'admin_process_kill', extra: { pid: req.params.pid } });
    res.status(500).json({ error: error.message });
  }
});

router.post('/processes/:name/restart', async (req, res) => {
  try {
    const { name } = req.params;
    
    await adminRoleManager.logAdminActivity(
      req.user.id, 
      'process_restart', 
      { processName: name, ip: req.ip }
    );
    
    await systemMonitor.restartProcess(name);
    res.json({ success: true, message: `Process ${name} restarted` });
  } catch (error) {
    logger.error('Error restarting process:', error);
    sentryUtils.trackError(error, { component: 'admin_process_restart', extra: { processName: req.params.name } });
    res.status(500).json({ error: error.message });
  }
});

// ============================================================
// Blog Keyword Queue Endpoints
// ============================================================

// Submit keyword to queue and immediately trigger generation
router.post('/blog-queue', async (req, res) => {
  try {
    const { primaryKeyword, secondaryKeywords, outline, questions, instructions } = req.body;

    if (!primaryKeyword || !primaryKeyword.trim()) {
      return res.status(400).json({ error: 'primaryKeyword is required' });
    }

    await adminRoleManager.logAdminActivity(
      req.user.id,
      'blog_queue_submit',
      { primaryKeyword, ip: req.ip }
    );

    // Parse secondary keywords (comma-separated string or array)
    let parsedSecondary = [];
    if (secondaryKeywords) {
      parsedSecondary = Array.isArray(secondaryKeywords)
        ? secondaryKeywords
        : secondaryKeywords.split(',').map(k => k.trim()).filter(Boolean);
    }

    // Insert queue item (generation happens via cron, not immediately)
    const { data: queueItem, error: insertError } = await supabase
      .from('blog_keyword_queue')
      .insert({
        primary_keyword: primaryKeyword.trim(),
        secondary_keywords: parsedSecondary,
        outline: outline || null,
        questions: questions || null,
        instructions: instructions || null,
        status: 'pending',
        created_by: req.user.id
      })
      .select()
      .single();

    if (insertError) {
      throw new Error(`Failed to create queue item: ${insertError.message}`);
    }

    res.json({
      success: true,
      message: 'Keyword added to queue',
      queueItem
    });
  } catch (error) {
    console.error('Error submitting to blog queue:', error);
    res.status(500).json({ error: error.message });
  }
});

// List queue items (with optional ?status filter)
router.get('/blog-queue', async (req, res) => {
  try {
    const { status } = req.query;

    let query = supabase
      .from('blog_keyword_queue')
      .select(`
        id,
        primary_keyword,
        secondary_keywords,
        outline,
        questions,
        instructions,
        status,
        blog_post_id,
        generation_job_id,
        error_message,
        created_at,
        updated_at
      `)
      .order('created_at', { ascending: false })
      .limit(100);

    if (status) {
      query = query.eq('status', status);
    }

    const { data, error } = await query;

    if (error) throw error;

    // Fetch linked blog post titles and generation job metadata (for costs)
    const postIds = (data || []).filter(q => q.blog_post_id).map(q => q.blog_post_id);
    const jobIds = (data || []).filter(q => q.generation_job_id).map(q => q.generation_job_id);

    let postTitles = {};
    if (postIds.length > 0) {
      const { data: posts } = await supabase
        .from('blog_posts')
        .select('id, title, slug')
        .in('id', postIds);

      (posts || []).forEach(p => {
        postTitles[p.id] = { title: p.title, slug: p.slug };
      });
    }

    let jobMetadata = {};
    if (jobIds.length > 0) {
      const { data: jobs } = await supabase
        .from('blog_generation_jobs')
        .select('id, metadata')
        .in('id', jobIds);

      (jobs || []).forEach(j => {
        jobMetadata[j.id] = j.metadata;
      });
    }

    const enriched = (data || []).map(item => ({
      ...item,
      blog_post: item.blog_post_id ? postTitles[item.blog_post_id] || null : null,
      generation_cost: item.generation_job_id ? jobMetadata[item.generation_job_id] : null
    }));

    res.json(enriched);
  } catch (error) {
    console.error('Error fetching blog queue:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get single queue item
router.get('/blog-queue/:id', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('blog_keyword_queue')
      .select('*')
      .eq('id', req.params.id)
      .single();

    if (error) throw error;
    if (!data) return res.status(404).json({ error: 'Queue item not found' });

    res.json(data);
  } catch (error) {
    console.error('Error fetching queue item:', error);
    res.status(500).json({ error: error.message });
  }
});

// Delete/cancel queue item
router.delete('/blog-queue/:id', async (req, res) => {
  try {
    await adminRoleManager.logAdminActivity(
      req.user.id,
      'blog_queue_delete',
      { queueId: req.params.id, ip: req.ip }
    );

    const { error } = await supabase
      .from('blog_keyword_queue')
      .delete()
      .eq('id', req.params.id);

    if (error) throw error;

    res.json({ success: true, message: 'Queue item deleted' });
  } catch (error) {
    console.error('Error deleting queue item:', error);
    res.status(500).json({ error: error.message });
  }
});

// Run queue item immediately (bypass cron)
router.post('/blog-queue/:id/run', async (req, res) => {
  try {
    await adminRoleManager.logAdminActivity(
      req.user.id,
      'blog_queue_run',
      { queueId: req.params.id, ip: req.ip }
    );

    // Fetch the queue item
    const { data: queueItem, error: fetchError } = await supabase
      .from('blog_keyword_queue')
      .select('*')
      .eq('id', req.params.id)
      .single();

    if (fetchError) throw fetchError;
    if (!queueItem) {
      return res.status(404).json({ error: 'Queue item not found' });
    }

    // Check if it's in a valid state to run
    if (queueItem.status === 'processing') {
      return res.status(400).json({ error: 'Already processing this item' });
    }

    if (queueItem.status === 'generated') {
      return res.status(400).json({ error: 'Item already generated. Delete or regenerate instead.' });
    }

    // Mark as processing immediately
    await supabase
      .from('blog_keyword_queue')
      .update({ status: 'processing', updated_at: new Date().toISOString() })
      .eq('id', req.params.id);

    // Trigger generation asynchronously (don't wait for it)
    generateFromQueue(queueItem).catch(err => {
      console.error('[Admin Run Now] Generation error:', err.message);
    });

    res.json({
      success: true,
      message: 'Generation started. Check back in a few minutes.'
    });
  } catch (error) {
    console.error('Error running queue item:', error);
    res.status(500).json({ error: error.message });
  }
});

// ============================================================
// Blog Review Endpoints
// ============================================================

// List posts needing review
router.get('/blog-review', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('blog_posts')
      .select('id, title, slug, word_count, status, generation_source, validation_notes, created_at')
      .eq('status', 'needs_review')
      .order('created_at', { ascending: false })
      .limit(50);

    if (error) throw error;
    res.json(data || []);
  } catch (error) {
    console.error('Error fetching blog review list:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get full post content for review
router.get('/blog-review/:id', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('blog_posts')
      .select('*')
      .eq('id', req.params.id)
      .single();

    if (error) throw error;
    if (!data) return res.status(404).json({ error: 'Post not found' });

    res.json(data);
  } catch (error) {
    console.error('Error fetching post for review:', error);
    res.status(500).json({ error: error.message });
  }
});

// Update post content (from editor)
router.put('/blog-review/:id', async (req, res) => {
  try {
    const { title, metaTitle, metaDescription, excerpt, bodyHtml } = req.body;

    await adminRoleManager.logAdminActivity(
      req.user.id,
      'blog_review_edit',
      { postId: req.params.id, ip: req.ip }
    );

    const updates = { updated_at: new Date().toISOString() };
    if (title !== undefined) updates.title = title;
    if (metaTitle !== undefined) updates.meta_title = metaTitle;
    if (metaDescription !== undefined) updates.meta_description = metaDescription;
    if (excerpt !== undefined) updates.excerpt = excerpt;
    if (bodyHtml !== undefined) {
      updates.body_html = bodyHtml;
      // Recalculate word count
      const textContent = bodyHtml.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
      updates.word_count = textContent.trim().split(/\s+/).length;
      updates.reading_time_minutes = Math.ceil(updates.word_count / 225);
    }

    const { data, error } = await supabase
      .from('blog_posts')
      .update(updates)
      .eq('id', req.params.id)
      .select()
      .single();

    if (error) throw error;

    res.json({ success: true, post: data });
  } catch (error) {
    console.error('Error updating post:', error);
    res.status(500).json({ error: error.message });
  }
});

// Approve post (publish + trigger indexing)
router.post('/blog-review/:id/approve', async (req, res) => {
  try {
    await adminRoleManager.logAdminActivity(
      req.user.id,
      'blog_review_approve',
      { postId: req.params.id, ip: req.ip }
    );

    const { data: post, error } = await supabase
      .from('blog_posts')
      .update({
        status: 'published',
        published_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      })
      .eq('id', req.params.id)
      .select()
      .single();

    if (error) throw error;

    // Trigger search engine indexing in background
    submitToAllSearchEngines(post.slug, post.id).catch(err => {
      console.error('[Admin] Indexing error:', err.message);
    });

    res.json({ success: true, message: 'Post published', post });
  } catch (error) {
    console.error('Error approving post:', error);
    res.status(500).json({ error: error.message });
  }
});

// Reject post (archive)
router.post('/blog-review/:id/reject', async (req, res) => {
  try {
    await adminRoleManager.logAdminActivity(
      req.user.id,
      'blog_review_reject',
      { postId: req.params.id, ip: req.ip }
    );

    const { data, error } = await supabase
      .from('blog_posts')
      .update({
        status: 'draft',
        updated_at: new Date().toISOString()
      })
      .eq('id', req.params.id)
      .select()
      .single();

    if (error) throw error;

    res.json({ success: true, message: 'Post rejected and archived as draft', post: data });
  } catch (error) {
    console.error('Error rejecting post:', error);
    res.status(500).json({ error: error.message });
  }
});

// Regenerate post (re-queue with same keywords)
router.post('/blog-review/:id/regenerate', async (req, res) => {
  try {
    await adminRoleManager.logAdminActivity(
      req.user.id,
      'blog_review_regenerate',
      { postId: req.params.id, ip: req.ip }
    );

    // Find the original queue item for this post
    const { data: queueItem } = await supabase
      .from('blog_keyword_queue')
      .select('*')
      .eq('blog_post_id', req.params.id)
      .single();

    if (!queueItem) {
      return res.status(404).json({ error: 'No queue item found for this post. Use Blog Queue to submit a new keyword.' });
    }

    // Delete the old generated post
    await supabase
      .from('blog_posts')
      .delete()
      .eq('id', req.params.id);

    // Reset queue item and re-trigger generation
    await supabase
      .from('blog_keyword_queue')
      .update({
        status: 'pending',
        blog_post_id: null,
        generation_job_id: null,
        error_message: null,
        updated_at: new Date().toISOString()
      })
      .eq('id', queueItem.id);

    res.json({ success: true, message: 'Re-queued for regeneration. Cron will pick it up shortly.' });
  } catch (error) {
    console.error('Error regenerating post:', error);
    res.status(500).json({ error: error.message });
  }
});

// Upload featured image for blog post
router.post('/blog-review/:id/upload-image', upload.single('image'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No image file provided' });
    }

    await adminRoleManager.logAdminActivity(
      req.user.id,
      'blog_image_upload',
      { postId: req.params.id, fileName: req.file.originalname, ip: req.ip }
    );

    // Generate unique filename
    const fileExtension = req.file.originalname.split('.').pop();
    const imageHash = crypto.createHash('md5').update(req.file.buffer).digest('hex');
    const timestamp = Date.now();
    const s3Key = `blog-images/${timestamp}-${imageHash}.${fileExtension}`;

    // Upload to S3
    console.log('[Admin] Uploading image to S3...');
    const uploadCommand = new PutObjectCommand({
      Bucket: S3_BUCKET,
      Key: s3Key,
      Body: req.file.buffer,
      ContentType: req.file.mimetype,
      CacheControl: 'max-age=31536000', // Cache for 1 year
      Metadata: {
        postId: req.params.id,
        uploadedBy: req.user.id,
        uploadedAt: new Date().toISOString()
      }
    });

    await s3Client.send(uploadCommand);

    // Construct public URL
    const imageUrl = `https://${S3_BUCKET}.s3.${process.env.AWS_REGION || 'us-east-1'}.amazonaws.com/${s3Key}`;

    // Update blog post with new featured image
    const { data, error } = await supabase
      .from('blog_posts')
      .update({
        featured_image: imageUrl,
        featured_image_s3_key: s3Key,
        featured_image_width: null, // Could extract from image metadata if needed
        featured_image_height: null,
        updated_at: new Date().toISOString()
      })
      .eq('id', req.params.id)
      .select()
      .single();

    if (error) throw error;

    console.log('[Admin] Image uploaded successfully:', imageUrl);
    res.json({
      success: true,
      imageUrl,
      s3Key,
      post: data
    });
  } catch (error) {
    console.error('Error uploading image:', error);
    res.status(500).json({ error: error.message });
  }
});

// ─── AI SDR Account Management ───────────────────────────────────────────────

// List all SDR accounts with basic user info
router.get('/sdr-accounts', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('ai_sdr_accounts')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw error;

    const enriched = await Promise.all((data || []).map(async (account) => {
      const { data: profile } = await supabase
        .from('user_profiles')
        .select('email, full_name, subscription_plan, subscription_status')
        .eq('id', account.user_id)
        .single();
      return { ...account, user_profile: profile || null };
    }));

    res.json(enriched);
  } catch (error) {
    console.error('Error fetching SDR accounts:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get single SDR account with full details + all accounts for that user
router.get('/sdr-accounts/:id', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('ai_sdr_accounts')
      .select('*')
      .eq('id', req.params.id)
      .single();

    if (error || !data) return res.status(404).json({ error: 'Not found' });

    const [{ data: profile }, { data: allAccounts }] = await Promise.all([
      supabase
        .from('user_profiles')
        .select('email, full_name, subscription_plan, subscription_status')
        .eq('id', data.user_id)
        .single(),
      supabase
        .from('ai_sdr_accounts')
        .select('id, status, headline, created_at, login_email')
        .eq('user_id', data.user_id)
        .order('created_at', { ascending: false }),
    ]);

    res.json({ ...data, user_profile: profile || null, all_user_accounts: allAccounts || [] });
  } catch (error) {
    console.error('Error fetching SDR account detail:', error);
    res.status(500).json({ error: error.message });
  }
});

// Update SDR account (status, login credentials, notes)
router.patch('/sdr-accounts/:id', async (req, res) => {
  try {
    const { status, login_email, login_password, email_password, profile_link, notes } = req.body;
    const updates = { updated_at: new Date().toISOString() };

    if (status !== undefined) updates.status = status;
    if (login_email !== undefined) updates.login_email = login_email;
    if (login_password !== undefined) updates.login_password = login_password;
    if (email_password !== undefined) updates.email_password = email_password;
    if (profile_link !== undefined) updates.profile_link = profile_link;
    if (notes !== undefined) updates.notes = notes;
    if (status === 'active') updates.activated_at = new Date().toISOString();

    const { data, error } = await supabase
      .from('ai_sdr_accounts')
      .update(updates)
      .eq('id', req.params.id)
      .select()
      .single();

    if (error) throw error;
    res.json(data);
  } catch (error) {
    console.error('Error updating SDR account:', error);
    res.status(500).json({ error: error.message });
  }
});

export default router;
