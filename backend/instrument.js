// Import Sentry before everything else
import * as Sentry from "@sentry/node";
import { httpIntegration, expressIntegration } from "@sentry/node";
// import { Logtail } from "@logtail/node";

// NOTE: Profiling disabled due to native module incompatibility with Node.js v25
// To re-enable: npm install @sentry/profiling-node and add nodeProfilingIntegration()

// DISABLED: Logtail (BetterStack) logging - authorization issues
// TODO: Get valid API key from https://logs.betterstack.com/team/YOUR_TEAM/sources
// const logtailApiKey = process.env.LOGTAIL_SOURCE_TOKEN;
// let logtail = null;
// let logtailEnabled = false;

// try {
//     logtail = new Logtail(logtailApiKey);
//     logtailEnabled = true;
// } catch (error) {
//     console.error('Failed to initialize Logtail:', error.message);
// }

// Initialize Sentry
Sentry.init({
  dsn: process.env.SENTRY_DSN, // Sentry stays disabled when unset

  // Environment and release tracking
  environment: process.env.NODE_ENV || 'development',
  release: process.env.RELEASE_VERSION || process.env.npm_package_version || '1.0.0',

  integrations: [
    // HTTP integration for tracing requests
    httpIntegration({ tracing: true }),

    // Express integration (will be set up in orchestrator)
    expressIntegration(),
  ],

  // Send structured logs to Sentry
  enableLogs: true,

  // Tracing - adjust for production
  tracesSampleRate: process.env.NODE_ENV === 'production' ? 0.1 : 1.0,
  
  // Enable default PII data collection (be careful in production)
  sendDefaultPii: process.env.NODE_ENV !== 'production',
  
  // Additional configuration
  maxBreadcrumbs: 100,
  
  // Custom error filtering
  beforeSend(event, hint) {
    // Filter out sensitive data
    if (event.exception) {
      event.exception.values?.forEach(exception => {
        if (exception.stacktrace?.frames) {
          exception.stacktrace.frames.forEach(frame => {
            if (frame.vars) {
              // Remove sensitive variables from stack traces
              delete frame.vars.password;
              delete frame.vars.token;
              delete frame.vars.apiKey;
              delete frame.vars.auth_data;
              delete frame.vars.session_data;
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
        delete event.request.data.session_data;
      }
    }

    return event;
  },

  // Set up tags for better filtering
  initialScope: {
    tags: {
      component: 'gramfunnels-backend',
      server: process.env.SERVER_NAME || 'unknown'
    }
  }
});

// Set up global context
Sentry.setContext("runtime", {
  name: "node",
  version: process.version
});

Sentry.setContext("os", {
  name: process.platform,
  version: process.release?.name || 'unknown'
});

// Add global error handlers
process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error);
  Sentry.captureException(error);
  // Don't exit the process in production - let PM2 handle restarts
  if (process.env.NODE_ENV !== 'production') {
    process.exit(1);
  }
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
  Sentry.captureException(reason);
});

// DISABLED: Console override for BetterStack
// const originalConsoleLog = console.log;
// const originalConsoleError = console.error;

// console.log = (...args) => {
//     // Send to Logtail if enabled
//     if (logtailEnabled && logtail) {
//         try {
//             logtail.info(args.map(a => typeof a === 'object' ? JSON.stringify(a) : String(a)).join(' '));
//         } catch (err) {
//             // Silently fail to avoid spam
//         }
//     }
//     // Always keep original console output for local debugging
//     originalConsoleLog(...args);
// };

// console.error = (...args) => {
//     // Send to Logtail if enabled
//     if (logtailEnabled && logtail) {
//         try {
//             logtail.error(args.map(a => typeof a === 'object' ? JSON.stringify(a) : String(a)).join(' '));
//         } catch (err) {
//             // Silently fail to avoid spam
//         }
//     }
//     // Always keep original console output for local debugging
//     originalConsoleError(...args);
// };

// Export Sentry for use in other modules
export default Sentry;

console.log(`✅ Sentry initialized for ${process.env.NODE_ENV || 'development'} environment`);
// BetterStack logging disabled - uncomment Logtail section above to re-enable