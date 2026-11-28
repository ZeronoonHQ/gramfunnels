// src/services/multiPlatform/warmup.js - Multi-platform warmup service

import { supabase } from '../../config/supabase.js';

/**
 * Multi-Platform Account Warm-up Service
 * Supports different platforms with platform-specific limits and behaviors
 */
export class MultiPlatformWarmupService {
    constructor() {
        // Default platform configurations (can be overridden by database config)
        this.defaultConfigs = {
            instagram: {
                phases: [
                    { phase: 1, name: 'New Account', dayRange: [1, 3], dailyMessages: 5, maxDelayMs: 900000 },
                    { phase: 2, name: 'Early Warm-up', dayRange: [4, 7], dailyMessages: 10, maxDelayMs: 600000 },
                    { phase: 3, name: 'Mid Warm-up', dayRange: [8, 14], dailyMessages: 20, maxDelayMs: 480000 },
                    { phase: 4, name: 'Advanced Warm-up', dayRange: [15, 30], dailyMessages: 35, maxDelayMs: 360000 },
                    { phase: 5, name: 'Fully Warmed', dayRange: [31, Infinity], dailyMessages: 50, maxDelayMs: 300000 }
                ],
                trustMultipliers: {
                    newAccount: 1.0,    // Base rate for new accounts
                    agedAccount: 2.0    // 2x for aged accounts with good history
                }
            },
            twitter: {
                phases: [
                    { phase: 1, name: 'New Account', dayRange: [1, 7], dailyMessages: 50, maxDelayMs: 300000 },
                    { phase: 2, name: 'Established', dayRange: [8, 30], dailyMessages: 75, maxDelayMs: 240000 },
                    { phase: 3, name: 'Fully Trusted', dayRange: [31, Infinity], dailyMessages: 125, maxDelayMs: 180000 }
                ],
                trustMultipliers: {
                    newAccount: 1.0,    // 50-125 DMs for new accounts
                    agedAccount: 3.6    // 180-450 DMs for aged accounts (125 * 3.6 = 450)
                }
            }
        };
    }

    // Get platform configuration from database or use defaults
    async getPlatformConfig(platformName) {
        try {
            // Get platform ID
            const { data: platform, error: platformError } = await supabase
                .from('platforms')
                .select('id')
                .eq('name', platformName)
                .single();

            if (platformError || !platform) {
                console.log(`Using default config for platform: ${platformName}`);
                return this.defaultConfigs[platformName] || this.defaultConfigs.twitter;
            }

            // Get warmup configuration from database
            const { data: warmupConfig, error: configError } = await supabase
                .from('platform_warmup_config')
                .select('*')
                .eq('platform_id', platform.id)
                .order('phase');

            if (configError || !warmupConfig || warmupConfig.length === 0) {
                console.log(`No database config found for ${platformName}, using defaults`);
                return this.defaultConfigs[platformName] || this.defaultConfigs.twitter;
            }

            // Convert database config to internal format
            const phases = warmupConfig.map(config => ({
                phase: config.phase,
                name: `Phase ${config.phase}`,
                dayRange: [
                    config.phase === 1 ? 1 : (config.phase - 1) * config.phase_duration_days + 1,
                    config.phase * config.phase_duration_days
                ],
                dailyMessages: config.max_daily_messages_new,
                dailyMessagesAged: config.max_daily_messages_aged,
                dailyFollows: config.max_daily_follows,
                dailyLikes: config.max_daily_likes,
                minDelayMs: config.min_delay_between_actions_ms,
                maxDelayMs: config.max_delay_between_actions_ms
            }));

            return {
                phases,
                trustMultipliers: {
                    newAccount: 1.0,
                    agedAccount: platformName === 'twitter' ? 3.6 : 2.0
                }
            };

        } catch (error) {
            console.error(`Error getting platform config for ${platformName}:`, error);
            return this.defaultConfigs[platformName] || this.defaultConfigs.twitter;
        }
    }

    // Calculate trust score based on account data
    async calculateTrustScore(accountId, platformName) {
        try {
            const { data: account, error: accountError } = await supabase
                .from('social_accounts_with_platform')
                .select('*')
                .eq('id', accountId)
                .single();

            if (accountError || !account) {
                return 0.1; // Minimum trust score for new accounts
            }

            let trustScore = 0.1; // Base score
            const profileData = account.profile_data || {};

            // Account age factor (most important for Twitter as specified)
            if (account.first_login_at) {
                const accountAgeMs = Date.now() - new Date(account.first_login_at).getTime();
                const accountAgeDays = accountAgeMs / (1000 * 60 * 60 * 24);
                
                if (platformName === 'twitter') {
                    // Twitter: Significant bonus for aged accounts
                    if (accountAgeDays > 365) {
                        trustScore += 0.6; // Very aged account
                    } else if (accountAgeDays > 180) {
                        trustScore += 0.4; // Moderately aged
                    } else if (accountAgeDays > 30) {
                        trustScore += 0.2; // Somewhat aged
                    }
                } else {
                    // Instagram: More gradual trust increase
                    if (accountAgeDays > 90) {
                        trustScore += 0.3;
                    } else if (accountAgeDays > 30) {
                        trustScore += 0.2;
                    } else if (accountAgeDays > 7) {
                        trustScore += 0.1;
                    }
                }
            }

            // Profile completion factors
            if (profileData.isVerified) trustScore += 0.15;
            if (profileData.profileImage) trustScore += 0.05;
            if (profileData.bio && profileData.bio.length > 10) trustScore += 0.05;
            if (profileData.followersCount > 100) trustScore += 0.1;
            if (profileData.followingCount > 50) trustScore += 0.05;

            // Check for recent flags/issues
            const { data: recentFlags, error: flagsError } = await supabase
                .from('warmup_flags')
                .select('*')
                .eq('account_id', accountId)
                .eq('resolved', false)
                .gte('created_at', new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString());

            if (!flagsError && recentFlags && recentFlags.length === 0) {
                trustScore += 0.1; // No recent flags bonus
            } else if (recentFlags && recentFlags.length > 0) {
                trustScore -= 0.2; // Penalty for recent flags
            }

            // Activity consistency bonus
            const { data: recentActivity, error: activityError } = await supabase
                .from('dm_logs')
                .select('sent_at')
                .eq('account_id', accountId)
                .eq('status', 'sent')
                .gte('sent_at', new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString())
                .order('sent_at');

            if (!activityError && recentActivity && recentActivity.length > 0) {
                // Check for consistent activity (messages spread across multiple days)
                const activityDays = new Set(
                    recentActivity.map(activity => 
                        new Date(activity.sent_at).toDateString()
                    )
                ).size;

                if (activityDays >= 7) {
                    trustScore += 0.15; // Very consistent
                } else if (activityDays >= 3) {
                    trustScore += 0.08; // Somewhat consistent
                }
            }

            // Ensure trust score stays within bounds
            trustScore = Math.max(0.1, Math.min(1.0, trustScore));

            // Update trust score in database
            await supabase
                .from('social_accounts')
                .update({ trust_score: trustScore })
                .eq('id', accountId);

            return trustScore;

        } catch (error) {
            console.error('Error calculating trust score:', error);
            return 0.1; // Return minimum on error
        }
    }

    // Get current warmup phase based on account age and activity
    async getCurrentWarmupPhase(accountId, platformName) {
        try {
            const { data: warmupData, error: warmupError } = await supabase
                .from('account_warmup')
                .select('*')
                .eq('account_id', accountId)
                .single();

            if (warmupError && warmupError.code !== 'PGRST116') { // Not found error
                throw warmupError;
            }

            const { data: account, error: accountError } = await supabase
                .from('social_accounts')
                .select('first_login_at')
                .eq('id', accountId)
                .single();

            if (accountError || !account) {
                throw new Error('Account not found');
            }

            // Calculate days since account was first used
            const firstLoginDate = account.first_login_at ? 
                new Date(account.first_login_at) : new Date();
            const daysSinceStart = Math.floor(
                (Date.now() - firstLoginDate.getTime()) / (1000 * 60 * 60 * 24)
            );

            // Get platform configuration
            const platformConfig = await this.getPlatformConfig(platformName);
            
            // Find appropriate phase based on account age
            let currentPhase = platformConfig.phases.find(phase => 
                daysSinceStart >= phase.dayRange[0] && 
                daysSinceStart <= phase.dayRange[1]
            ) || platformConfig.phases[platformConfig.phases.length - 1]; // Default to last phase

            return {
                ...currentPhase,
                daysSinceStart,
                warmupData: warmupData || null
            };

        } catch (error) {
            console.error('Error getting current warmup phase:', error);
            // Return default phase 1 on error
            const platformConfig = await this.getPlatformConfig(platformName);
            return {
                ...platformConfig.phases[0],
                daysSinceStart: 0,
                warmupData: null
            };
        }
    }

    // Get daily limits for an account
    async getDailyLimits(accountId) {
        try {
            // Get account with platform info
            const { data: account, error: accountError } = await supabase
                .from('social_accounts_with_platform')
                .select('*')
                .eq('id', accountId)
                .single();

            if (accountError || !account) {
                throw new Error('Account not found');
            }

            const platformName = account.platform_name;
            const platformConfig = await this.getPlatformConfig(platformName);
            const currentPhase = await this.getCurrentWarmupPhase(accountId, platformName);
            const trustScore = await this.calculateTrustScore(accountId, platformName);

            // Determine if this is a "new" or "aged" account
            const isAgedAccount = trustScore > 0.6 && currentPhase.daysSinceStart > 30;
            
            let baseDailyMessages = currentPhase.dailyMessages;
            if (isAgedAccount && currentPhase.dailyMessagesAged) {
                baseDailyMessages = currentPhase.dailyMessagesAged;
            }

            // Apply trust score multiplier
            const trustMultiplier = isAgedAccount ? 
                platformConfig.trustMultipliers.agedAccount : 
                platformConfig.trustMultipliers.newAccount;

            const dailyMessageLimit = Math.floor(baseDailyMessages * trustMultiplier);

            // Platform-specific adjustments
            let adjustedLimits = {
                dailyMessages: dailyMessageLimit,
                dailyFollows: currentPhase.dailyFollows || 0,
                dailyLikes: currentPhase.dailyLikes || 0,
                minDelayMs: currentPhase.minDelayMs || 30000, // 30 seconds default
                maxDelayMs: currentPhase.maxDelayMs || 300000, // 5 minutes default
                trustScore: trustScore,
                isAgedAccount: isAgedAccount,
                phase: currentPhase.phase,
                phaseName: currentPhase.name
            };

            // Apply platform-specific rules as mentioned in requirements
            if (platformName === 'twitter') {
                // New accounts can safely send 50-100 DMs per day
                // Older accounts with good history can send 200-500+
                if (isAgedAccount) {
                    adjustedLimits.dailyMessages = Math.min(Math.max(200, dailyMessageLimit), 500);
                } else {
                    adjustedLimits.dailyMessages = Math.min(Math.max(50, dailyMessageLimit), 100);
                }
            }

            return adjustedLimits;

        } catch (error) {
            console.error('Error getting daily limits:', error);
            // Return conservative defaults
            return {
                dailyMessages: 10,
                dailyFollows: 5,
                dailyLikes: 10,
                minDelayMs: 60000, // 1 minute
                maxDelayMs: 600000, // 10 minutes
                trustScore: 0.1,
                isAgedAccount: false,
                phase: 1,
                phaseName: 'New Account'
            };
        }
    }

    // Check if account can send more messages today
    async canSendMessage(accountId) {
        try {
            // Check if warmup is bypassed
            const { data: account, error: accountError } = await supabase
                .from('social_accounts')
                .select('warmup_enabled')
                .eq('id', accountId)
                .single();

            if (!accountError && !account.warmup_enabled) {
                return {
                    canSend: true,
                    remaining: 10000,
                    dailyLimit: 10000,
                    sentToday: 0,
                    trustScore: 1.0,
                    isAgedAccount: false,
                    isBypassed: true,
                    nextResetAt: new Date().getTime() + (24 * 60 * 60 * 1000)
                };
            }

            const limits = await this.getDailyLimits(accountId);
            
            // Count messages sent today
            const today = new Date().toISOString().split('T')[0];
            const { data: todayMessages, error: countError } = await supabase
                .from('dm_logs')
                .select('id')
                .eq('account_id', accountId)
                .gte('sent_at', `${today}T00:00:00.000Z`)
                .eq('status', 'sent');

            if (countError) {
                console.error('Error checking daily message count:', countError);
                return { canSend: false, reason: 'Error checking limits' };
            }

            const messagesSentToday = todayMessages?.length || 0;
            const remainingMessages = limits.dailyMessages - messagesSentToday;

            return {
                canSend: remainingMessages > 0,
                remaining: Math.max(0, remainingMessages),
                dailyLimit: limits.dailyMessages,
                sentToday: messagesSentToday,
                trustScore: limits.trustScore,
                isAgedAccount: limits.isAgedAccount,
                nextResetAt: new Date(`${today}T00:00:00.000Z`).getTime() + (24 * 60 * 60 * 1000)
            };

        } catch (error) {
            console.error('Error checking message limits:', error);
            return { canSend: false, reason: error.message };
        }
    }

    // Get comprehensive warmup status
    async getAccountWarmupStatus(accountId) {
        try {
            const { data: account, error: accountError } = await supabase
                .from('social_accounts_with_platform')
                .select('*')
                .eq('id', accountId)
                .single();

            if (accountError || !account) {
                throw new Error('Account not found');
            }

            // Check if warmup is bypassed
            if (!account.warmup_enabled) {
                return {
                    phase: 0,
                    phaseName: 'Warmup Disabled',
                    trustScore: 1.0,
                    dailyLimits: {
                        messages: 10000, // Very high limit when bypassed
                        follows: 10000,
                        likes: 10000
                    },
                    remainingLimits: {
                        messages: 10000,
                        canSendMore: true
                    },
                    todayActivity: {
                        messagesSent: 0,
                        messagesFailed: 0
                    },
                    isAgedAccount: false,
                    isBypassed: true,
                    bypassWarning: 'Warmup protection is disabled. Account may be at higher risk of being flagged.'
                };
            }

            const platformName = account.platform_name;
            const currentPhase = await this.getCurrentWarmupPhase(accountId, platformName);
            const limits = await this.getDailyLimits(accountId);
            const messageStatus = await this.canSendMessage(accountId);

            // Get today's activity stats
            const today = new Date().toISOString().split('T')[0];
            const { data: todayActivity, error: activityError } = await supabase
                .from('dm_logs')
                .select('status')
                .eq('account_id', accountId)
                .gte('sent_at', `${today}T00:00:00.000Z`);

            const todayStats = {
                messagesSent: 0,
                messagesFailed: 0
            };

            if (!activityError && todayActivity) {
                todayStats.messagesSent = todayActivity.filter(a => a.status === 'sent').length;
                todayStats.messagesFailed = todayActivity.filter(a => a.status === 'failed').length;
            }

            // Check for recent flags
            const { data: recentFlags, error: flagsError } = await supabase
                .from('warmup_flags')
                .select('*')
                .eq('account_id', accountId)
                .eq('resolved', false)
                .gte('created_at', new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString());

            return {
                accountId: accountId,
                platform: platformName,
                phase: currentPhase.phase,
                phaseName: currentPhase.name,
                daysSinceStart: currentPhase.daysSinceStart,
                trustScore: limits.trustScore,
                isAgedAccount: limits.isAgedAccount,
                
                // Daily limits and usage
                dailyLimits: {
                    messages: limits.dailyMessages,
                    follows: limits.dailyFollows,
                    likes: limits.dailyLikes
                },
                
                // Today's activity
                todayActivity: todayStats,
                
                // Remaining capacity
                remainingLimits: {
                    messages: messageStatus.remaining,
                    canSendMore: messageStatus.canSend
                },
                
                // Timing constraints
                delayConstraints: {
                    minDelayMs: limits.minDelayMs,
                    maxDelayMs: limits.maxDelayMs,
                    recommendedDelayMs: Math.floor((limits.minDelayMs + limits.maxDelayMs) / 2)
                },
                
                // Flags and warnings
                flags: !flagsError ? (recentFlags || []) : [],
                hasActiveFlags: !flagsError && recentFlags && recentFlags.length > 0,
                
                // Status
                isWarmupComplete: currentPhase.phase >= 3, // Phase 3+ considered warmed up
                lastUpdated: new Date().toISOString()
            };

        } catch (error) {
            console.error('Error getting warmup status:', error);
            return {
                accountId: accountId,
                error: error.message,
                phase: 1,
                phaseName: 'New Account',
                trustScore: 0.1,
                isAgedAccount: false,
                dailyLimits: { messages: 10, follows: 5, likes: 10 },
                todayActivity: { messagesSent: 0, messagesFailed: 0 },
                remainingLimits: { messages: 0, canSendMore: false },
                delayConstraints: { minDelayMs: 60000, maxDelayMs: 300000, recommendedDelayMs: 180000 },
                flags: [],
                hasActiveFlags: false,
                isWarmupComplete: false,
                lastUpdated: new Date().toISOString()
            };
        }
    }

    // Initialize warmup for new account
    async initializeWarmup(accountId) {
        try {
            // Check if warmup already exists
            const { data: existing, error: existingError } = await supabase
                .from('account_warmup')
                .select('id')
                .eq('account_id', accountId)
                .single();

            if (!existingError && existing) {
                console.log(`Warmup already exists for account ${accountId}`);
                return;
            }

            // Create new warmup record
            const { error: insertError } = await supabase
                .from('account_warmup')
                .insert({
                    account_id: accountId,
                    phase: 1,
                    started_at: new Date().toISOString(),
                    trust_score: 0.1
                });

            if (insertError) {
                throw insertError;
            }

            console.log(`Initialized warmup for account ${accountId}`);

        } catch (error) {
            console.error('Error initializing warmup:', error);
            throw error;
        }
    }

    // Flag account for suspicious activity
    async flagAccount(accountId, flagType, details = {}) {
        try {
            const { error } = await supabase
                .from('warmup_flags')
                .insert({
                    account_id: accountId,
                    flag_type: flagType,
                    details: details,
                    resolved: false
                });

            if (error) {
                throw error;
            }

            // Reduce trust score
            await supabase
                .from('social_accounts')
                .update({ 
                    trust_score: supabase.raw('GREATEST(trust_score - 0.2, 0.1)')
                })
                .eq('id', accountId);

            console.log(`Flagged account ${accountId} for ${flagType}`);

        } catch (error) {
            console.error('Error flagging account:', error);
            throw error;
        }
    }
}

export const multiPlatformWarmupService = new MultiPlatformWarmupService();

// For backward compatibility, also export as warmupService
export const warmupService = multiPlatformWarmupService;