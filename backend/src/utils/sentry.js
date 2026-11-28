import * as Sentry from '@sentry/node';
import { httpIntegration, expressIntegration, expressErrorHandler } from '@sentry/node';
import logger from './logger.js';

// NOTE: Profiling disabled due to native module incompatibility with Node.js v25
// To re-enable: npm install @sentry/profiling-node and add nodeProfilingIntegration()

// Initialize Sentry
export const initSentry = () => {
  if (!process.env.SENTRY_DSN) {
    logger.warn('SENTRY_DSN not configured - Sentry monitoring disabled');
    return;
  }

  Sentry.init({
    dsn: process.env.SENTRY_DSN,
    environment: process.env.NODE_ENV || 'development',
    release: process.env.npm_package_version || '1.0.0',

    // Performance Monitoring
    tracesSampleRate: process.env.NODE_ENV === 'production' ? 0.1 : 1.0,

    integrations: [
      // HTTP integration for API monitoring
      httpIntegration({ tracing: true }),

      // Express integration for request tracking
      expressIntegration(),
    ],

    beforeSend(event) {
      // Filter out sensitive data
      if (event.exception) {
        event.exception.values?.forEach(exception => {
          if (exception.stacktrace?.frames) {
            exception.stacktrace.frames.forEach(frame => {
              // Remove sensitive data from stack traces
              if (frame.vars) {
                delete frame.vars.password;
                delete frame.vars.token;
                delete frame.vars.apiKey;
                delete frame.vars.auth_data;
              }
            });
          }
        });
      }

      // Filter sensitive request data
      if (event.request) {
        delete event.request.cookies;
        if (event.request.data && typeof event.request.data === 'object') {
          delete event.request.data.password;
          delete event.request.data.token;
          delete event.request.data.auth_data;
        }
      }

      return event;
    },
  });

  logger.info('Sentry initialized successfully', { 
    service: 'monitoring',
    metadata: { environment: process.env.NODE_ENV, version: process.env.npm_package_version }
  });
};

// Custom error tracking for specific domains
export const trackError = (error, context = {}) => {
  Sentry.withScope((scope) => {
    // Set context
    scope.setTag('component', context.component || 'unknown');
    scope.setLevel(context.level || 'error');
    
    if (context.user) {
      scope.setUser({
        id: context.user.id,
        email: context.user.email
      });
    }
    
    if (context.campaign) {
      scope.setContext('campaign', {
        id: context.campaign.id,
        name: context.campaign.name,
        status: context.campaign.status
      });
    }
    
    if (context.account) {
      scope.setContext('social_account', {
        id: context.account.id,
        username: context.account.username,
        platform: context.account.platform
      });
    }
    
    if (context.extra) {
      Object.keys(context.extra).forEach(key => {
        scope.setExtra(key, context.extra[key]);
      });
    }
    
    Sentry.captureException(error);
  });

  // Also log to our custom logger
  logger.error(`${context.component || 'Unknown'} error: ${error.message}`, {
    service: context.component || 'system',
    metadata: { 
      error: error.message,
      stack: error.stack,
      ...context.extra 
    }
  });
};

// Track performance metrics
export const trackPerformance = (operation, duration, context = {}) => {
  Sentry.withScope((scope) => {
    scope.setTag('operation', operation);
    scope.setContext('performance', {
      operation,
      duration,
      ...context
    });
    
    if (duration > 1000) { // Slow operations (>1s)
      scope.setLevel('warning');
      Sentry.captureMessage(`Slow operation: ${operation} took ${duration}ms`);
    }
  });
};

// Track Instagram-specific events
export const trackInstagramEvent = (event, username, metadata = {}) => {
  Sentry.withScope((scope) => {
    scope.setTag('platform', 'instagram');
    scope.setTag('event_type', event);
    scope.setContext('instagram', {
      username,
      event,
      ...metadata
    });
    
    if (metadata.error) {
      scope.setLevel('error');
      Sentry.captureMessage(`Instagram ${event} failed for @${username}: ${metadata.error}`);
    } else {
      scope.setLevel('info');
      Sentry.addBreadcrumb({
        message: `Instagram ${event} for @${username}`,
        level: 'info',
        data: metadata
      });
    }
  });
};

// Track Twitter-specific events
export const trackTwitterEvent = (event, username, metadata = {}) => {
  Sentry.withScope((scope) => {
    scope.setTag('platform', 'twitter');
    scope.setTag('event_type', event);
    scope.setContext('twitter', {
      username,
      event,
      ...metadata
    });
    
    if (metadata.error) {
      scope.setLevel('error');
      Sentry.captureMessage(`Twitter ${event} failed for @${username}: ${metadata.error}`);
    } else {
      scope.setLevel('info');
      Sentry.addBreadcrumb({
        message: `Twitter ${event} for @${username}`,
        level: 'info',
        data: metadata
      });
    }
  });
};

// Track campaign events
export const trackCampaignEvent = (event, campaignId, metadata = {}) => {
  Sentry.withScope((scope) => {
    scope.setTag('feature', 'campaign');
    scope.setTag('event_type', event);
    scope.setContext('campaign', {
      id: campaignId,
      event,
      ...metadata
    });
    
    if (metadata.error) {
      scope.setLevel('error');
      Sentry.captureMessage(`Campaign ${event} failed for ${campaignId}: ${metadata.error}`);
    } else {
      Sentry.addBreadcrumb({
        message: `Campaign ${event} for ${campaignId}`,
        level: 'info',
        data: metadata
      });
    }
  });
};

// Track queue events
export const trackQueueEvent = (event, queueName, jobId, metadata = {}) => {
  Sentry.withScope((scope) => {
    scope.setTag('feature', 'queue');
    scope.setTag('queue_name', queueName);
    scope.setTag('event_type', event);
    scope.setContext('queue', {
      name: queueName,
      jobId,
      event,
      ...metadata
    });
    
    if (event === 'job_failed') {
      scope.setLevel('error');
      Sentry.captureMessage(`Queue job failed: ${queueName}/${jobId}`);
    } else {
      Sentry.addBreadcrumb({
        message: `Queue ${event}: ${queueName}/${jobId}`,
        level: 'info',
        data: metadata
      });
    }
  });
};

// Middleware for Express error handling
export const sentryErrorHandler = expressErrorHandler({
  shouldHandleError(error) {
    // Only capture 500 errors, not 4xx
    return error.status >= 500;
  }
});

export const sentryRequestHandler = (req, res, next) => {
  // Request handler is now built into expressIntegration
  // Just pass through
  next()
};

// Get Sentry dashboard stats
export const getSentryStats = async () => {
  try {
    // This would require Sentry API integration
    // For now, return basic stats
    return {
      errors_24h: 0,
      performance_issues: 0,
      release_health: 100,
      last_deploy: null
    };
  } catch (error) {
    logger.error('Error getting Sentry stats:', error);
    return null;
  }
};

export default {
  initSentry,
  trackError,
  trackPerformance,
  trackInstagramEvent,
  trackTwitterEvent,
  trackCampaignEvent,
  trackQueueEvent,
  sentryErrorHandler,
  sentryRequestHandler,
  getSentryStats
};