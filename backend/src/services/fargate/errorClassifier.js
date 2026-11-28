/**
 * Error Classifier
 *
 * Centralized error classification and retry strategy determination for Fargate jobs.
 * Classifies errors into types and determines appropriate retry behavior.
 *
 * Features:
 * - Pattern matching for 9 error types
 * - Error-specific retry strategies (linear vs exponential backoff)
 * - Jitter to prevent thundering herd
 * - Non-retryable error detection
 */

class ErrorClassifier {
  constructor() {
    // Error patterns for classification
    this.patterns = {
      LOCK_TIMEOUT: [
        /Failed to acquire lock/i,
        /Lock acquisition timeout/i,
        /Account.*is locked/i,
        /after \d+ attempts/i
      ],
      LOCK_CONTENTION: [
        /ConditionalCheckFailedException/i,
        /Lock already held/i,
        /Lock held by/i
      ],
      RATE_LIMIT: [
        /rate limit/i,
        /too many requests/i,
        /429/,
        /try again later/i,
        /temporarily blocked/i,
        /slow down/i
      ],
      BROWSER_CRASH: [
        /Target closed/i,
        /Browser has been closed/i,
        /Protocol error/i,
        /Session closed/i,
        /Execution context was destroyed/i,
        /browser\.newPage/i,
        /browser\.close/i,
        /Target page.*destroyed/i,
        /Navigation failed/i
      ],
      AUTH_FAILED: [
        /Authentication failed/i,
        /Login failed/i,
        /Invalid credentials/i,
        /Cookie.*expired/i,
        /challenge required/i,
        /suspended/i,
        /password.*incorrect/i,
        /unauthorized/i,
        /403/
      ],
      NETWORK_ERROR: [
        /ECONNREFUSED/i,
        /ETIMEDOUT/i,
        /ENOTFOUND/i,
        /net::ERR_/i,
        /Navigation timeout/i,
        /timeout of \d+ms exceeded/i,
        /socket hang up/i,
        /ECONNRESET/i
      ],
      RESOURCE_EXHAUSTED: [
        /Out of memory/i,
        /JavaScript heap/i,
        /ENOMEM/i,
        /memory limit/i,
        /OOM/i
      ],
      VALIDATION_ERROR: [
        /Invalid.*parameter/i,
        /Missing required/i,
        /Validation failed/i,
        /is required/i
      ],
      ACCOUNT_SUSPENDED: [
        /account.*suspended/i,
        /account.*banned/i,
        /account.*restricted/i,
        /account.*locked/i,
        /violated.*terms/i
      ]
    };

    // Retry strategies per error type
    this.retryStrategies = {
      LOCK_TIMEOUT: {
        baseDelay: 60,      // 1 minute
        maxDelay: 300,      // 5 minutes
        backoff: 'linear'
      },
      LOCK_CONTENTION: {
        baseDelay: 30,      // 30 seconds
        maxDelay: 180,      // 3 minutes
        backoff: 'linear'
      },
      RATE_LIMIT: {
        baseDelay: 1800,    // 30 minutes
        maxDelay: 7200,     // 2 hours
        backoff: 'exponential'
      },
      BROWSER_CRASH: {
        baseDelay: 120,     // 2 minutes
        maxDelay: 600,      // 10 minutes
        backoff: 'exponential'
      },
      NETWORK_ERROR: {
        baseDelay: 60,      // 1 minute
        maxDelay: 300,      // 5 minutes
        backoff: 'exponential'
      },
      RESOURCE_EXHAUSTED: {
        baseDelay: 300,     // 5 minutes
        maxDelay: 1800,     // 30 minutes
        backoff: 'exponential'
      },
      UNKNOWN: {
        baseDelay: 300,     // 5 minutes
        maxDelay: 3600,     // 1 hour
        backoff: 'exponential'
      }
    };

    // Non-retryable error types (require user intervention)
    this.nonRetryableErrors = [
      'AUTH_FAILED',
      'VALIDATION_ERROR',
      'ACCOUNT_SUSPENDED'
    ];
  }

  /**
   * Classify an error into a typed category
   * @param {Error} error - The error to classify
   * @returns {Object} - { errorType, isRetryable, retryStrategy }
   */
  classify(error) {
    const errorMessage = error.message || error.toString();
    const errorStack = error.stack || '';
    const combinedText = `${errorMessage}\n${errorStack}`;

    // Try to match against known patterns
    for (const [errorType, patterns] of Object.entries(this.patterns)) {
      if (patterns.some(pattern => pattern.test(combinedText))) {
        return {
          errorType,
          isRetryable: this.isRetryable(errorType),
          retryStrategy: this.getRetryStrategy(errorType)
        };
      }
    }

    // Default to UNKNOWN (retryable by default for safety)
    return {
      errorType: 'UNKNOWN',
      isRetryable: true,
      retryStrategy: this.getRetryStrategy('UNKNOWN')
    };
  }

  /**
   * Check if an error type is retryable
   * @param {string} errorType - The error type
   * @returns {boolean}
   */
  isRetryable(errorType) {
    return !this.nonRetryableErrors.includes(errorType);
  }

  /**
   * Get retry strategy for an error type
   * @param {string} errorType - The error type
   * @returns {Object} - { baseDelay, maxDelay, backoff }
   */
  getRetryStrategy(errorType) {
    return this.retryStrategies[errorType] || this.retryStrategies.UNKNOWN;
  }

  /**
   * Calculate next retry time for a given error type and attempt number
   * @param {string} errorType - The error type
   * @param {number} attemptNumber - The attempt number (1, 2, 3...)
   * @returns {Date} - Next retry timestamp
   */
  calculateNextRetry(errorType, attemptNumber) {
    const strategy = this.getRetryStrategy(errorType);
    let delaySeconds;

    if (strategy.backoff === 'exponential') {
      // Exponential: baseDelay * 2^(attemptNumber - 1)
      delaySeconds = Math.min(
        strategy.baseDelay * Math.pow(2, attemptNumber - 1),
        strategy.maxDelay
      );
    } else {
      // Linear: baseDelay * attemptNumber
      delaySeconds = Math.min(
        strategy.baseDelay * attemptNumber,
        strategy.maxDelay
      );
    }

    // Add jitter (±15%) to prevent thundering herd
    const jitter = delaySeconds * 0.15 * (Math.random() * 2 - 1);
    delaySeconds = Math.round(delaySeconds + jitter);

    // Calculate timestamp
    const nextRetryDate = new Date(Date.now() + delaySeconds * 1000);
    return nextRetryDate;
  }

  /**
   * Format error for logging
   * @param {Error} error - The error to format
   * @returns {Object} - { type, message, stack, isRetryable }
   */
  formatErrorForLogging(error) {
    const classification = this.classify(error);

    return {
      type: classification.errorType,
      message: error.message || error.toString(),
      stack: error.stack || null,
      isRetryable: classification.isRetryable,
      retryStrategy: classification.retryStrategy
    };
  }

  /**
   * Get human-readable error description
   * @param {string} errorType - The error type
   * @returns {string} - Human-readable description
   */
  getErrorDescription(errorType) {
    const descriptions = {
      LOCK_TIMEOUT: 'Failed to acquire account lock after multiple attempts',
      LOCK_CONTENTION: 'Account is currently locked by another job',
      RATE_LIMIT: 'Platform rate limit exceeded, need to slow down',
      BROWSER_CRASH: 'Browser process crashed or became unresponsive',
      AUTH_FAILED: 'Authentication failed - credentials may be invalid',
      NETWORK_ERROR: 'Network connection failed or timed out',
      RESOURCE_EXHAUSTED: 'System resources exhausted (memory/CPU)',
      VALIDATION_ERROR: 'Invalid job parameters or configuration',
      ACCOUNT_SUSPENDED: 'Social media account is suspended or banned',
      UNKNOWN: 'Unclassified error occurred'
    };

    return descriptions[errorType] || descriptions.UNKNOWN;
  }

  /**
   * Should retry be attempted based on retry count?
   * @param {number} retryCount - Current retry count
   * @param {number} maxRetries - Maximum retries allowed
   * @returns {boolean}
   */
  shouldRetry(retryCount, maxRetries = 5) {
    return retryCount < maxRetries;
  }

  /**
   * Check if job is too old to retry (prevent infinite retries)
   * @param {Date} createdAt - Job creation timestamp
   * @param {number} maxAgeHours - Maximum age in hours (default 24)
   * @returns {boolean}
   */
  isJobTooOldToRetry(createdAt, maxAgeHours = 24) {
    const ageMs = Date.now() - new Date(createdAt).getTime();
    const ageHours = ageMs / (1000 * 60 * 60);
    return ageHours > maxAgeHours;
  }
}

export default ErrorClassifier;
