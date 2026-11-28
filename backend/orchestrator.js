// IMPORTANT: Import Sentry instrumentation first
import './instrument.js';
import * as Sentry from '@sentry/node';
import { expressErrorHandler } from '@sentry/node';

import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import Bull from 'bull';
import { router as bullBoardRouter, BullAdapter, setQueues } from 'bull-board';
import rateLimit from 'express-rate-limit';

// Config imports
import { initDatabase } from './src/config/supabase.js';
import { supabase } from './src/config/supabase.js';

// Route imports
import authRoutes from './src/api/routes/auth.js';
// import campaignRoutes from './src/api/routes/campaigns.js'; // LEGACY: Moved to campaigns.js.legacy
import accountRoutes from './src/api/routes/accounts.js';
import socialAccountRoutes from './src/api/routes/socialAccounts.js';
import multiPlatformCampaignsRoutes from './src/api/routes/multiPlatformCampaigns.js';
import leadScrapingRoutes from './src/api/routes/leadScraping.js';
import leadsAliasRoutes from './src/api/routes/leadsAlias.js';
import stripeRoutes from './src/api/routes/stripe.js';
import leadListsRoutes from './src/api/routes/leadLists.js';
// import scrapingCampaignsRoutes from './src/api/routes/scrapingCampaigns.js'; // LEGACY: Moved to scrapingCampaigns.js.legacy
import userCreditsRoutes from './src/api/routes/userCredits.js';
import adminRoutes from './src/api/routes/admin.js';
import proxiesRoutes from './src/api/routes/proxies.js';
import workflowRoutes from './src/api/routes/workflows.js';
import monitoringRoutes from './src/api/routes/monitoring.js';
import workflowRulesRoutes from './src/api/routes/workflowRules.js';
import jobExecutionsRoutes from './src/api/routes/jobExecutions.js';
import accountVerificationRoutes from './src/api/routes/accountVerification.js';
import inboxRoutes from './src/api/routes/inbox.js';
import calendarRoutes from './src/api/routes/calendar.js';
import infiniteOutreachRoutes from './src/api/routes/infiniteOutreach.js';
import dashboardRoutes from './src/api/routes/dashboard.js';
import contactListsRoutes from './src/api/routes/contactLists.js';
import linkedinIntentRoutes from './src/api/routes/linkedinIntent.js';
import websiteAnalysisRoutes from './src/api/routes/websiteAnalysis.js';
import competitorAnalysisRoutes from './src/api/routes/competitorAnalysis.js';
import linkedinProfileRoutes from './src/api/routes/linkedinProfile.js';
import linkedinPostsRoutes from './src/api/routes/linkedinPosts.js';
import apiTokensRoutes from './src/api/routes/apiTokens.js';
import externalLinkedInRoutes from './src/api/routes/external/linkedin.js';

// Service imports for containerized system
import { JobRouter } from './src/services/multiPlatform/jobRouter.js';
import { OrchestratorService } from './src/services/multiPlatform/orchestratorService.js';
import { loopCoordinator } from './src/services/infiniteOutreach/index.js';

// Workflow services
import workflowScheduler from './src/services/workflows/scheduler.js';
import rulesEngine from './src/services/workflows/rulesEngine.js';

// Monitoring and logging imports
import logger from './src/utils/logger.js';
import queueMonitor from './src/utils/queueMonitor.js';

// Blog generation cron (REMOVED: replaced by manual queue system)
// import { startBlogGenerationCron, manualTriggerBlogGeneration } from './src/services/blogGenerationCron.js';

// Blog queue cron - processes pending keyword queue items
import { startBlogQueueCron } from './src/services/blogQueueGenerator.js';

// Proxy sync cron
import { startProxySyncCron } from './src/services/proxy/proxySyncCron.js';

// AI Qualification cron
import { startAIQualificationCron } from './src/services/infiniteOutreach/aiQualificationCron.js';

// LinkedIn Intent Tracking System
import { startLinkedInIntentServices, intentQueue as linkedinIntentQueue } from './src/services/linkedinIntent/index.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;
const RESUME_RUNNING_CAMPAIGNS_ON_STARTUP =
    process.env.RESUME_RUNNING_CAMPAIGNS_ON_STARTUP !== 'false';

// Initialize containerized services
const jobRouter = new JobRouter();
const orchestratorService = new OrchestratorService();

// Initialize containerized queues for Bull Board monitoring
const twitterDMQueue = new Bull('twitter-dm-queue', process.env.REDIS_URL);
const twitterScrapingQueue = new Bull('twitter-scraping-queue', process.env.REDIS_URL);
const instagramDMQueue = new Bull('instagram-dm-queue', process.env.REDIS_URL);
const instagramScrapingQueue = new Bull('instagram-scraping-queue', process.env.REDIS_URL);

// Bull Board for queue management - set up containerized queues
setQueues([
    new BullAdapter(twitterDMQueue),
    new BullAdapter(twitterScrapingQueue),
    new BullAdapter(instagramDMQueue),
    new BullAdapter(instagramScrapingQueue),
    new BullAdapter(linkedinIntentQueue),
]);

// Sentry middleware is now built into the expressIntegration
// No need for separate request handler

// CORS Configuration - Allow all origins
const corsOptions = {
    origin: function (origin, callback) {
        // Log for debugging
        console.log(`[CORS] Allowing origin: ${origin || 'no-origin'}`);
        // Always allow all origins (for development flexibility)
        callback(null, true);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
    exposedHeaders: ['Content-Range', 'X-Content-Range'],
    maxAge: 86400 // 24 hours
};

// Standard middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cors(corsOptions));

// Rate limiting
const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 200,
    message: 'Too many requests from this IP, please try again later.'
});
app.use('/api/', limiter);

// Routes
app.get("/", (req, res) => {
    res.json({ message: "GramFunnels Orchestrator 1 🚀 (Auto-restarting)" });
});

// API Routes
app.use('/api/stripe/webhook', stripeRoutes);
app.use('/api/stripe', stripeRoutes);
app.use('/api/auth', authRoutes);
// app.use('/api/campaigns', campaignRoutes); // LEGACY: Instagram campaigns deprecated
app.use('/api/v2/campaigns', multiPlatformCampaignsRoutes);
app.use('/api/lead-scraping', leadScrapingRoutes);
app.use('/api/leads', leadsAliasRoutes); // Alias for leads API
app.use('/api/accounts', accountRoutes);
app.use('/api/social-accounts', socialAccountRoutes);
app.use('/api/lead-lists', leadListsRoutes);
app.use('/api/proxies', proxiesRoutes); // Proxy management routes
// app.use('/api/scraping-campaigns', scrapingCampaignsRoutes); // LEGACY: Instagram scraping deprecated
app.use('/api/user/credits', userCreditsRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/workflows', workflowRoutes); // AI-powered workflow automation
app.use('/api/monitoring', monitoringRoutes); // Monitoring dashboard APIs
app.use('/api/workflow-rules', workflowRulesRoutes); // Workflow rules engine APIs
app.use('/api/jobs', jobExecutionsRoutes); // Job execution tracking and monitoring
app.use('/api/account-verification', accountVerificationRoutes); // Social account verification management
app.use('/api/inbox', inboxRoutes); // Unified inbox for Instagram & LinkedIn messages
app.use('/api/calendar', calendarRoutes); // Calendar events and scheduled activities
app.use('/api/infinite-outreach', infiniteOutreachRoutes); // Infinite Outreach V1 - Self-renewing DM campaigns
app.use('/api/dashboard', dashboardRoutes); // Dashboard data endpoints (hero lead, stats, etc.)
app.use('/api/contact-lists', contactListsRoutes); // Contact lists management (leads organization)
app.use('/api/linkedin-intent', linkedinIntentRoutes); // LinkedIn Intent Tracking System
app.use('/api/website-analysis', websiteAnalysisRoutes); // Website analysis for onboarding
app.use('/api/competitor-analysis', competitorAnalysisRoutes); // Competitor Analysis Tool
app.use('/api/linkedin-profile', linkedinProfileRoutes); // LinkedIn profile editing
app.use('/api/linkedin-posts', linkedinPostsRoutes); // LinkedIn post creation
app.use('/api/api-tokens', apiTokensRoutes); // API token management for external agents
app.use('/api/external/linkedin', externalLinkedInRoutes); // External API for LinkedIn (OpenClaw, automation)


// Queue management dashboard
app.use('/admin/queues', bullBoardRouter);

// Protected dashboard data endpoint
app.get('/api/dashboard', async (req, res) => {
    try {
        // Get all dashboard data in parallel
        const [
            campaignsResult,
            accountsResult,
            leadListsResult,
            scrapingCampaignsResult,
            creditsResult
        ] = await Promise.allSettled([
            supabase.from('campaigns').select('*').eq('user_id', req.user.id),
            supabase.from('social_accounts').select('*').eq('user_id', req.user.id),
            supabase.from('lead_lists').select('*').eq('user_id', req.user.id).eq('status', 'active'),
            supabase.from('scraping_campaigns').select('*').eq('user_id', req.user.id),
            supabase.from('user_credits').select('*').eq('user_id', req.user.id).single()
        ]);

        const campaigns = campaignsResult.status === 'fulfilled' ? campaignsResult.value.data || [] : [];
        const accounts = accountsResult.status === 'fulfilled' ? accountsResult.value.data || [] : [];
        const leadLists = leadListsResult.status === 'fulfilled' ? leadListsResult.value.data || [] : [];
        const scrapingCampaigns = scrapingCampaignsResult.status === 'fulfilled' ? scrapingCampaignsResult.value.data || [] : [];
        const credits = creditsResult.status === 'fulfilled' ? creditsResult.value.data : null;

        // Calculate statistics
        const stats = {
            campaigns: {
                total: campaigns.length,
                active: campaigns.filter(c => c.status === 'running').length,
                draft: campaigns.filter(c => c.is_draft).length,
                completed: campaigns.filter(c => c.status === 'completed').length
            },
            accounts: {
                total: accounts.length,
                active: accounts.filter(a => a.status === 'active').length,
                pending: accounts.filter(a => a.status === 'pending').length,
                error: accounts.filter(a => a.status === 'error').length
            },
            leadLists: {
                total: leadLists.length,
                totalLeads: leadLists.reduce((sum, list) => sum + (list.lead_count || 0), 0)
            },
            scrapingCampaigns: {
                total: scrapingCampaigns.length,
                running: scrapingCampaigns.filter(c => c.status === 'running').length,
                completed: scrapingCampaigns.filter(c => c.status === 'completed').length
            },
            credits: {
                total: credits?.credits || 0,
                used: credits?.credits_used || 0,
                available: (credits?.credits || 0) - (credits?.credits_used || 0)
            },
            messages: {
                sent: campaigns.reduce((sum, c) => sum + (c.messages_sent || 0), 0),
                responses: campaigns.reduce((sum, c) => sum + (c.response_count || 0), 0)
            }
        };

        res.json({
            stats,
            recent: {
                campaigns: campaigns.slice(0, 5),
                leadLists: leadLists.slice(0, 5),
                scrapingCampaigns: scrapingCampaigns.slice(0, 3)
            }
        });
    } catch (error) {
        console.error('Error fetching dashboard data:', error);
        res.status(500).json({ error: 'Failed to fetch dashboard data' });
    }
});

// User profile endpoint
app.get('/api/user/profile', async (req, res) => {
    try {
        const { data: user, error } = await supabase
            .from('users')
            .select('id, email, full_name, business_name, created_at')
            .eq('id', req.user.id)
            .single();

        if (error) throw error;

        res.json(user);
    } catch (error) {
        console.error('Error fetching user profile:', error);
        res.status(500).json({ error: 'Failed to fetch user profile' });
    }
});

// Update user profile endpoint
app.put('/api/user/profile', async (req, res) => {
    try {
        const { full_name, business_name } = req.body;

        const updateData = {
            updated_at: new Date().toISOString()
        };

        if (full_name !== undefined) updateData.full_name = full_name;
        if (business_name !== undefined) updateData.business_name = business_name;

        const { data: user, error } = await supabase
            .from('users')
            .update(updateData)
            .eq('id', req.user.id)
            .select('id, email, full_name, business_name, created_at')
            .single();

        if (error) throw error;

        res.json(user);
    } catch (error) {
        console.error('Error updating user profile:', error);
        res.status(500).json({ error: 'Failed to update user profile' });
    }
});

// System status endpoint
app.get('/api/system/status', async (req, res) => {
    try {
        // Test database connection
        const { data: dbTest, error: dbError } = await supabase
            .from('users')
            .select('id')
            .limit(1);

        // Check Redis connection
        let redisStatus = 'unknown';
        try {
            redisStatus = process.env.REDIS_URL ? 'configured' : 'not_configured';
        } catch (redisError) {
            redisStatus = 'error';
        }

        const status = {
            database: dbError ? 'error' : 'connected',
            redis: redisStatus,
            uptime: process.uptime(),
            memory: process.memoryUsage(),
            timestamp: new Date().toISOString()
        };

        res.json(status);
    } catch (error) {
        console.error('Error checking system status:', error);
        res.status(500).json({ error: 'Failed to check system status' });
    }
});

// Queue management endpoints
app.get('/api/queue/stats', async (req, res) => {
    try {
        const queueStats = await jobRouter.getQueueStats();

        res.json({
            ...queueStats,
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        console.error('Error fetching queue stats:', error);
        res.status(500).json({ error: 'Failed to fetch queue stats' });
    }
});

// Containerized job producers using JobRouter

// Add DM job to queue using containerized system
export const queueDM = async (data) => {
    const { userId, accountId, targetUsername, messageTemplate, variables, campaignId } = data;
    
    const result = await jobRouter.routeDMJob(
        userId,
        accountId, 
        targetUsername,
        messageTemplate,
        variables,
        campaignId
    );
    
    console.log(`DM job routed: ${result.jobId} to queue: ${result.queue}`);
    return result;
};

// Add scraping job to queue using containerized system
export const queueScraping = async (data) => {
    const { userId, accountId, scrapingParams, scrapingCampaignId } = data;
    
    const result = await jobRouter.routeScrapingJob(
        userId,
        accountId,
        scrapingParams,
        scrapingCampaignId
    );
    
    console.log(`Scraping job routed: ${result.jobId} to queue: ${result.queue}`);
    return result;
};

// Campaign management endpoints using containerized system
app.post('/api/campaigns/:id/queue-messages', async (req, res) => {
    try {
        const campaignId = req.params.id;
        const { runImmediately = false } = req.body;

        const result = await orchestratorService.processCampaign(campaignId, runImmediately);

        res.json({ 
            success: true, 
            result,
            message: `Campaign ${campaignId} ${runImmediately ? 'queued immediately' : 'scheduled'}` 
        });
    } catch (error) {
        console.error('Error queueing campaign messages:', error);
        res.status(500).json({ error: 'Failed to queue campaign messages' });
    }
});

// Session Management Endpoints for containerized system

// Get queue statistics (replaces session stats for now)
app.get('/api/sessions', async (req, res) => {
    try {
        const queueStats = await jobRouter.getQueueStats();
        res.json({
            queueStats,
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        console.error('Error fetching queue stats:', error);
        res.status(500).json({ error: 'Failed to fetch queue stats' });
    }
});

// Get session details for a specific account
app.get('/api/sessions/account/:accountId', async (req, res) => {
    try {
        const { accountId } = req.params;
        
        // Get account to find session
        const { data: account, error } = await supabase
            .from('social_accounts')
            .select('session_id, session_path, updated_at, user_id')
            .eq('id', accountId)
            .single();

        if (error || !account) {
            return res.status(404).json({ error: 'Account not found' });
        }

        res.json({
            accountId,
            userId: account.user_id,
            sessionId: account.session_id,
            sessionPath: account.session_path,
            lastSessionUpdate: account.updated_at,
            message: 'Containerized session management - sessions handled by workers'
        });
    } catch (error) {
        console.error('Error fetching account session:', error);
        res.status(500).json({ error: 'Failed to fetch account session' });
    }
});

// Session cleanup for containerized system
app.post('/api/sessions/cleanup', async (req, res) => {
    try {
        res.json({
            success: true,
            message: 'Containerized system - sessions managed by workers automatically'
        });
    } catch (error) {
        console.error('Error with cleanup request:', error);
        res.status(500).json({ error: 'Failed to process cleanup request' });
    }
});

// Session stats for containerized system
app.get('/api/sessions/stats', async (req, res) => {
    try {
        const queueStats = await jobRouter.getQueueStats();
        
        res.json({
            ...queueStats,
            message: 'Containerized system - sessions managed by workers',
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        console.error('Error fetching containerized stats:', error);
        res.status(500).json({ error: 'Failed to fetch stats' });
    }
});




// Blog generation manual trigger endpoint (REMOVED: replaced by admin blog queue system)
// Use POST /api/admin/blog-queue instead

// Health check
app.get('/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Sentry debug endpoint for testing
app.get('/debug-sentry', (req, res) => {
    // Send a log before throwing the error
    Sentry.withScope((scope) => {
        scope.setTag('endpoint', 'debug');
        scope.setUser({ id: 'admin', email: 'admin@gramfunnels.com' });
        scope.setLevel('info');
        
        Sentry.captureMessage('Admin triggered test error endpoint', 'info');
    });
    
    logger.info('Admin triggered Sentry test error', {
        service: 'sentry_test',
        metadata: { action: 'test_error_endpoint', ip: req.ip }
    });
    
    throw new Error("Sentry test error - everything is working!");
});

// Sentry error handler - must be after all routes and before other error middleware
app.use(expressErrorHandler({
    shouldHandleError(error) {
        // Only capture 500 errors, not 4xx client errors
        return error.status >= 500;
    }
}));

// Optional fallthrough error handler
app.use(function onError(err, req, res, next) {
    // The error id is attached to `res.sentry` to be returned
    logger.error(`Unhandled error: ${err.message}`, {
        service: 'express_error',
        metadata: { 
            error: err.message,
            stack: err.stack,
            url: req.url,
            method: req.method,
            sentryId: res.sentry
        }
    });
    
    res.statusCode = err.status || 500;
    res.json({
        error: process.env.NODE_ENV === 'production' ? 'Internal Server Error' : err.message,
        sentryId: res.sentry
    });
});

// Graceful shutdown handling
const gracefulShutdown = async () => {
    logger.info('Gracefully shutting down orchestrator...', { service: 'shutdown' });
    
    try {
        // Close monitoring systems and containerized queues
        await Promise.all([
            twitterDMQueue.close(),
            twitterScrapingQueue.close(),
            instagramDMQueue.close(),
            instagramScrapingQueue.close(),
            jobRouter.shutdown(),
            orchestratorService.shutdown(),
            queueMonitor.closeAllQueues()
        ]);
        
        logger.info('All systems shut down successfully', { service: 'shutdown' });
        
        // Close Sentry connection
        await Sentry.close(2000);
        
    } catch (error) {
        logger.error('Error during shutdown:', error);
        Sentry.captureException(error);
    }
    
    process.exit(0);
};

process.on('SIGTERM', gracefulShutdown);
process.on('SIGINT', gracefulShutdown);

// Initialize database and start server
const start = async () => {
    try {
        // Initialize database
        await initDatabase();
        logger.info('Database initialized', { service: 'startup' });

        // Initialize queue monitoring
        queueMonitor.initializeQueues();
        logger.info('Queue monitoring initialized', { service: 'startup' });

        // DISABLED: Legacy Instagram functionality
        // startBlogGenerationCron();
        // logger.info('Blog generation cron initialized', { service: 'startup' });

        // DISABLED: Legacy Instagram functionality
        // startProxySyncCron();
        // logger.info('Proxy sync cron initialized', { service: 'startup' });

        // DISABLED: Legacy Instagram functionality
        // startAIQualificationCron();
        // logger.info('AI qualification cron initialized', { service: 'startup' });

        // Start LinkedIn Intent Tracking System
        startLinkedInIntentServices();
        logger.info('LinkedIn Intent Tracking System initialized', { service: 'startup' });

        // Start Blog Queue Cron (processes pending keyword queue items every 15 min)
        startBlogQueueCron();
        logger.info('Blog queue cron initialized', { service: 'startup' });

        // Start workflow scheduler
        // DISABLED: workflowScheduler.start();
        // logger.info('Workflow scheduler initialized', { service: 'startup' });

        // Start rules engine (1-minute interval for self-healing)
        // DISABLED: await rulesEngine.start();
        // logger.info('Workflow rules engine initialized', { service: 'startup' });

        if (RESUME_RUNNING_CAMPAIGNS_ON_STARTUP) {
            try {
                const resumeResult = await loopCoordinator.resumeAllRunningCampaigns();
                logger.info('Infinite outreach campaigns resumed', {
                    service: 'startup',
                    metadata: {
                        resumed: resumeResult.resumedCount,
                        errors: resumeResult.errors.length
                    }
                });
            } catch (resumeError) {
                logger.warn('Infinite outreach campaign resume failed; continuing startup without campaign recovery', {
                    service: 'startup',
                    metadata: {
                        error: resumeError instanceof Error ? resumeError.message : String(resumeError)
                    }
                });

                Sentry.captureException(resumeError, {
                    tags: {
                        service: 'startup',
                        subsystem: 'infinite-outreach'
                    },
                    extra: {
                        nonFatal: true
                    }
                });
            }
        } else {
            logger.info('Infinite outreach campaign resume skipped by env', {
                service: 'startup'
            });
        }

        // Start server
        app.listen(PORT, () => {
            logger.info(`GramFunnels Orchestrator started`, {
                service: 'startup',
                metadata: {
                    port: PORT,
                    environment: process.env.NODE_ENV,
                    nodeVersion: process.version
                }
            });

            console.log(`🚀 Orchestrator running on port ${PORT}`);
            console.log(`📊 Queue dashboard: http://localhost:${PORT}/admin/queues`);
            console.log(`🔧 Admin dashboard: http://localhost:5173/admin`);
            console.log(`🧪 Sentry test: http://localhost:${PORT}/debug-sentry`);
            console.log(`📝 Blog generation: Manual queue via admin dashboard`);
            console.log(`🎯 LinkedIn Intent: Running (Task Generator: 5min, Scoring: 10min, Outreach: 5min, Personalization Prep: 10min, Sender Maintenance: 1hr, Watcher Maintenance: 1hr)`);
            console.log(`⚡ Workflow automation: DISABLED`);
            console.log(`🛡️  Rules engine: DISABLED`);

            // Track successful startup in Sentry
            Sentry.addBreadcrumb({
                message: 'GramFunnels Orchestrator started successfully',
                level: 'info',
                data: {
                    port: PORT,
                    environment: process.env.NODE_ENV
                }
            });
        });
    } catch (error) {
        logger.error('Failed to start orchestrator:', error);
        Sentry.captureException(error);
        process.exit(1);
    }
};

start();
