import winston from 'winston';
import path from 'path';
import fs from 'fs';

// Ensure logs directory exists
const logsDir = path.join(process.cwd(), 'logs');
if (!fs.existsSync(logsDir)) {
  fs.mkdirSync(logsDir, { recursive: true });
}

// Custom format for logs
const logFormat = winston.format.combine(
  winston.format.timestamp({
    format: 'YYYY-MM-DD HH:mm:ss'
  }),
  winston.format.errors({ stack: true }),
  winston.format.json(),
  winston.format.printf(({ timestamp, level, message, service, metadata, ...rest }) => {
    let logEntry = `${timestamp} [${level.toUpperCase()}]`;
    if (service) logEntry += ` [${service}]`;
    logEntry += `: ${message}`;
    if (metadata && Object.keys(metadata).length > 0) {
      logEntry += ` | ${JSON.stringify(metadata)}`;
    }
    return logEntry;
  })
);

// Create winston logger
const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: logFormat,
  transports: [
    // Write all logs to console
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        logFormat
      )
    }),
    
    // Write all logs to combined.log
    new winston.transports.File({
      filename: path.join(logsDir, 'combined.log'),
      maxsize: 10 * 1024 * 1024, // 10MB
      maxFiles: 5,
      tailable: true
    }),
    
    // Write error logs to error.log
    new winston.transports.File({
      filename: path.join(logsDir, 'error.log'),
      level: 'error',
      maxsize: 10 * 1024 * 1024, // 10MB
      maxFiles: 5,
      tailable: true
    }),
    
    // Write access logs to access.log
    new winston.transports.File({
      filename: path.join(logsDir, 'access.log'),
      level: 'http',
      maxsize: 10 * 1024 * 1024, // 10MB
      maxFiles: 5,
      tailable: true
    })
  ]
});

// In-memory log buffer for real-time dashboard (last 1000 entries)
const logBuffer = [];
const MAX_BUFFER_SIZE = 1000;

// Custom transport to capture logs in memory for dashboard
class DashboardTransport extends winston.Transport {
  constructor(opts) {
    super(opts);
  }

  log(info, callback) {
    const logEntry = {
      timestamp: info.timestamp,
      level: info.level,
      service: info.service || 'system',
      message: info.message,
      metadata: info.metadata || null,
      userId: info.userId || null,
      campaignId: info.campaignId || null
    };

    // Add to buffer
    logBuffer.push(logEntry);
    
    // Keep buffer size manageable
    if (logBuffer.length > MAX_BUFFER_SIZE) {
      logBuffer.shift(); // Remove oldest entry
    }

    callback();
  }
}

// Add dashboard transport
logger.add(new DashboardTransport());

// Helper functions for structured logging
export const logWithService = (level, service, message, metadata = {}) => {
  logger.log(level, message, { service, metadata });
};

export const logAPI = (method, path, status, responseTime, userId = null) => {
  logger.http(`${method} ${path} - ${status} (${responseTime}ms)`, {
    service: 'api',
    metadata: { method, path, status, responseTime, userId }
  });
};

export const logInstagram = (action, username, status, metadata = {}) => {
  logger.info(`Instagram ${action} - ${username}: ${status}`, {
    service: 'instagram',
    metadata: { action, username, status, ...metadata }
  });
};

export const logTwitter = (action, username, status, metadata = {}) => {
  logger.info(`Twitter ${action} - ${username}: ${status}`, {
    service: 'twitter',
    metadata: { action, username, status, ...metadata }
  });
};

export const logWarmup = (accountId, phase, action, status, metadata = {}) => {
  logger.info(`Warmup Phase ${phase} - ${action}: ${status}`, {
    service: 'warmup',
    metadata: { accountId, phase, action, status, ...metadata }
  });
};

export const logCampaign = (campaignId, action, status, metadata = {}) => {
  logger.info(`Campaign ${action}: ${status}`, {
    service: 'campaign',
    metadata: { campaignId, action, status, ...metadata }
  });
};

export const logScheduler = (jobType, jobId, status, metadata = {}) => {
  logger.info(`Scheduler ${jobType} - ${jobId}: ${status}`, {
    service: 'scheduler',
    metadata: { jobType, jobId, status, ...metadata }
  });
};

// Get logs from buffer (for dashboard)
export const getLogsFromBuffer = (options = {}) => {
  const { level = 'all', service = 'all', limit = 100 } = options;
  
  let filteredLogs = logBuffer;
  
  // Filter by level
  if (level !== 'all') {
    filteredLogs = filteredLogs.filter(log => log.level === level);
  }
  
  // Filter by service
  if (service !== 'all') {
    filteredLogs = filteredLogs.filter(log => log.service === service);
  }
  
  // Sort by timestamp (newest first)
  filteredLogs.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
  
  // Limit results
  return filteredLogs.slice(0, parseInt(limit));
};

// Get logs from file (for historical data)
export const getLogsFromFile = async (options = {}) => {
  const { level = 'all', service = 'all', limit = 100, since } = options;
  
  try {
    const logFile = path.join(logsDir, 'combined.log');
    const logs = await fs.promises.readFile(logFile, 'utf-8');
    
    const lines = logs.split('\n').filter(line => line.trim());
    const parsedLogs = [];
    
    for (const line of lines.reverse()) { // Newest first
      try {
        const logEntry = JSON.parse(line);
        
        // Apply filters
        if (level !== 'all' && logEntry.level !== level) continue;
        if (service !== 'all' && logEntry.service !== service) continue;
        if (since && new Date(logEntry.timestamp) < new Date(since)) continue;
        
        parsedLogs.push({
          timestamp: logEntry.timestamp,
          level: logEntry.level,
          service: logEntry.service || 'system',
          message: logEntry.message,
          metadata: logEntry.metadata || null
        });
        
        if (parsedLogs.length >= limit) break;
      } catch (e) {
        // Skip malformed log entries
        continue;
      }
    }
    
    return parsedLogs;
  } catch (error) {
    console.error('Error reading log file:', error);
    return [];
  }
};

// Clear logs
export const clearLogs = async () => {
  try {
    // Clear buffer
    logBuffer.length = 0;
    
    // Archive current log files
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const archiveDir = path.join(logsDir, 'archive');
    
    if (!fs.existsSync(archiveDir)) {
      fs.mkdirSync(archiveDir, { recursive: true });
    }
    
    const logFiles = ['combined.log', 'error.log', 'access.log'];
    
    for (const file of logFiles) {
      const sourcePath = path.join(logsDir, file);
      const archivePath = path.join(archiveDir, `${timestamp}-${file}`);
      
      if (fs.existsSync(sourcePath)) {
        await fs.promises.rename(sourcePath, archivePath);
      }
    }
    
    logger.info('Logs cleared and archived', { service: 'admin' });
    return true;
  } catch (error) {
    logger.error('Error clearing logs:', error);
    return false;
  }
};

export default logger;