// Platform and Social Account related Supabase queries
// Direct database queries to replace slow API calls

import { supabase } from '../lib/supabase';
import { API_BASE_URL } from '../config/api';

export interface Platform {
    id: string;
    name: string;
    display_name: string;
    is_active: boolean;
    coming_soon: boolean;
    created_at: string;
}

export interface SocialAccount {
    id: string;
    user_id: string;
    platform_id: string;
    username: string;
    auth_data: any;
    status: string;
    error_message: string | null;
    last_login: string | null;
    created_at: string;
    updated_at: string;
    profile_verified: boolean;
    profile_data: any;
    warmup_enabled: boolean;
    warmup_phase: number;
    trust_score: number;
    first_login_at: string | null;
    proxy_url: string | null;
    session_id: string | null;
    session_path: string | null;
    // Joined data
    platform?: Platform;
}

export interface LeadCollectionSource {
    id: string;
    platform_id: string;
    source_type: string;
    display_name: string;
    description: string | null;
    is_active: boolean;
    created_at: string;
}

export interface PlatformCampaignFilter {
    id: string;
    platform_id: string;
    filter_type: string;
    display_name: string;
    input_type: string;
    is_active: boolean;
    sort_order: number;
    created_at: string;
}

// Fetch all platforms (including coming soon)
export async function fetchPlatforms(): Promise<Platform[]> {
    try {
        const { data, error } = await supabase
            .from('platforms')
            .select('*')
            .order('created_at', { ascending: false });

        if (error) {
            console.error('Error fetching platforms:', error);
            throw error;
        }

        return data || [];
    } catch (error) {
        console.error('Error in fetchPlatforms:', error);
        throw error;
    }
}

// Fetch social accounts for the current user
export async function fetchUserSocialAccounts(): Promise<SocialAccount[]> {
    try {
        const { data: { user } } = await supabase.auth.getUser();
        
        if (!user) {
            throw new Error('User not authenticated');
        }

        const { data, error } = await supabase
            .from('social_accounts')
            .select(`
                id,
                user_id,
                platform_id,
                username,
                auth_data,
                status,
                error_message,
                last_login,
                created_at,
                updated_at,
                profile_verified,
                profile_data,
                warmup_enabled,
                warmup_phase,
                trust_score,
                first_login_at,
                proxy_url,
                session_id,
                session_path,
                daily_connection_limit,
                daily_message_limit,
                connection_count_today,
                message_count_today,
                usage_reset_at,
                outreach_health_score,
                consecutive_errors,
                last_error_at,
                last_used_at,
                next_available_at,
                cooldown_until,
                send_window_start,
                send_window_end,
                outreach_timezone,
                checkpoint_state,
                checkpoint_started_at,
                platforms!social_accounts_platform_id_fkey (
                    id,
                    name,
                    display_name,
                    is_active,
                    coming_soon
                )
            `)
            .eq('user_id', user.id)
            .order('created_at', { ascending: false });

        if (error) {
            console.error('Error fetching social accounts:', error);
            throw error;
        }

        return data || [];
    } catch (error) {
        console.error('Error in fetchUserSocialAccounts:', error);
        throw error;
    }
}

// Fetch lead sources for a specific platform
export async function fetchPlatformLeadSources(platformName: string): Promise<LeadCollectionSource[]> {
    try {
        const { data, error } = await supabase
            .from('lead_collection_sources')
            .select(`
                *,
                platforms!lead_collection_sources_platform_id_fkey (
                    name
                )
            `)
            .eq('platforms.name', platformName)
            .eq('is_active', true)
            .order('display_name', { ascending: true });

        if (error) {
            console.error('Error fetching platform lead sources:', error);
            throw error;
        }

        return data || [];
    } catch (error) {
        console.error('Error in fetchPlatformLeadSources:', error);
        throw error;
    }
}

// Fetch campaign filters for a specific platform
export async function fetchPlatformCampaignFilters(platformName: string): Promise<PlatformCampaignFilter[]> {
    try {
        const { data, error } = await supabase
            .from('platform_campaign_filters')
            .select(`
                *,
                platforms!platform_campaign_filters_platform_id_fkey (
                    name
                )
            `)
            .eq('platforms.name', platformName)
            .eq('is_active', true)
            .order('sort_order', { ascending: true });

        if (error) {
            console.error('Error fetching platform campaign filters:', error);
            throw error;
        }

        return data || [];
    } catch (error) {
        console.error('Error in fetchPlatformCampaignFilters:', error);
        throw error;
    }
}

// Create a new social account
export async function createSocialAccount(accountData: any): Promise<SocialAccount> {
    try {
        const { data: { session } } = await supabase.auth.getSession();
        const token = session?.access_token;
        
        if (!token) {
            throw new Error('User not authenticated');
        }

        const response = await fetch(`${API_BASE_URL}/social-accounts`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(accountData)
        });

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error || 'Failed to create social account');
        }

        const data = await response.json();
        return data;
    } catch (error) {
        console.error('Error in createSocialAccount:', error);
        throw error;
    }
}

// Update social account
export async function updateSocialAccount(accountId: string, updates: Partial<SocialAccount>): Promise<void> {
    try {
        const { data: { user } } = await supabase.auth.getUser();
        
        if (!user) {
            throw new Error('User not authenticated');
        }

        const { error } = await supabase
            .from('social_accounts')
            .update({
                ...updates,
                updated_at: new Date().toISOString()
            })
            .eq('id', accountId)
            .eq('user_id', user.id);

        if (error) {
            console.error('Error updating social account:', error);
            throw error;
        }
    } catch (error) {
        console.error('Error in updateSocialAccount:', error);
        throw error;
    }
}

// Delete social account
export async function deleteSocialAccount(accountId: string): Promise<void> {
    try {
        const { data: { user } } = await supabase.auth.getUser();
        
        if (!user) {
            throw new Error('User not authenticated');
        }

        const { error } = await supabase
            .from('social_accounts')
            .delete()
            .eq('id', accountId)
            .eq('user_id', user.id);

        if (error) {
            console.error('Error deleting social account:', error);
            throw error;
        }
    } catch (error) {
        console.error('Error in deleteSocialAccount:', error);
        throw error;
    }
}

// Test social account connection
export async function testSocialAccountConnection(accountId: string): Promise<{ status: string; message?: string }> {
    try {
        const { data: { user } } = await supabase.auth.getUser();
        
        if (!user) {
            throw new Error('User not authenticated');
        }

        // For now, we'll just check if the account exists and has valid auth data
        const { data: account, error } = await supabase
            .from('social_accounts')
            .select('status, auth_data, error_message')
            .eq('id', accountId)
            .eq('user_id', user.id)
            .single();

        if (error) {
            console.error('Error testing social account connection:', error);
            throw error;
        }

        if (!account) {
            return { status: 'error', message: 'Account not found' };
        }

        // Basic validation - in a real implementation you'd test the actual connection
        if (account.status === 'active' && account.auth_data) {
            return { status: 'success', message: 'Account connection is active' };
        } else {
            return { 
                status: 'error', 
                message: account.error_message || 'Account connection failed' 
            };
        }
    } catch (error) {
        console.error('Error in testSocialAccountConnection:', error);
        return { status: 'error', message: 'Failed to test connection' };
    }
}

// Validate cookies for social account
export async function validateSocialAccountCookies(cookies: any, platform?: string): Promise<{ valid: boolean; message?: string }> {
    try {
        if (!cookies || Object.keys(cookies).length === 0) {
            return { valid: false, message: 'No cookies provided' };
        }

        // Parse cookies if they're a JSON string
        let parsedCookies = cookies;
        if (typeof cookies === 'string') {
            try {
                parsedCookies = JSON.parse(cookies);
            } catch (e) {
                return { valid: false, message: 'Invalid cookie format' };
            }
        }

        // Convert array of cookie objects to a map by name for easier checking
        let cookieMap: Record<string, any> = {};
        if (Array.isArray(parsedCookies)) {
            cookieMap = parsedCookies.reduce((acc: Record<string, any>, cookie: any) => {
                if (cookie.name && cookie.value) {
                    acc[cookie.name] = cookie.value;
                }
                return acc;
            }, {});
        } else {
            cookieMap = parsedCookies;
        }

        // Platform-specific validation
        let requiredFields: string[] = [];
        if (platform === 'twitter') {
            requiredFields = ['auth_token', 'ct0'];
        } else if (platform === 'instagram') {
            requiredFields = ['sessionid', 'csrftoken'];
        } else {
            // Fallback - try to detect platform from cookies
            if (cookieMap['auth_token'] && cookieMap['ct0']) {
                requiredFields = ['auth_token', 'ct0'];
            } else if (cookieMap['sessionid'] && cookieMap['csrftoken']) {
                requiredFields = ['sessionid', 'csrftoken'];
            } else {
                return { valid: false, message: 'Cannot determine platform or missing required cookies' };
            }
        }

        // Check for required fields
        const missingFields = requiredFields.filter(field => !cookieMap[field]);
        if (missingFields.length > 0) {
            return { valid: false, message: `Missing required cookie fields: ${missingFields.join(', ')}` };
        }

        return { valid: true, message: 'Cookies appear valid' };
    } catch (error) {
        console.error('Error in validateSocialAccountCookies:', error);
        return { valid: false, message: 'Failed to validate cookies' };
    }
}

// Checkpoint-related types
export interface CheckpointStatus {
    has_checkpoint: boolean;
    type?: string;
    challenge_data?: any;
    attempts?: number;
    max_attempts?: number;
    remaining_seconds?: number;
    expired?: boolean;
}

export interface SolveCheckpointResponse {
    success: boolean;
    message?: string;
    provider_account_id?: string;
    checkpoint_required?: boolean;
    checkpoint_type?: string;
    challenge_data?: any;
    error?: string;
    attempts_remaining?: number;
}

// Solve a checkpoint by submitting the verification code (or TRY_ANOTHER_WAY to switch)
export async function solveCheckpoint(accountId: string, code: string): Promise<SolveCheckpointResponse> {
    try {
        const { data: { session } } = await supabase.auth.getSession();
        const token = session?.access_token;

        if (!token) {
            throw new Error('User not authenticated');
        }

        const response = await fetch(`${API_BASE_URL}/account-verification/solve`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ accountId, code })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || 'Failed to solve checkpoint');
        }

        return data;
    } catch (error) {
        console.error('Error in solveCheckpoint:', error);
        throw error;
    }
}

// Resend checkpoint notification (2FA, OTP, IN_APP_VALIDATION)
export async function resendCheckpoint(accountId: string): Promise<{ success: boolean; message?: string }> {
    try {
        const { data: { session } } = await supabase.auth.getSession();
        const token = session?.access_token;

        if (!token) {
            throw new Error('User not authenticated');
        }

        const response = await fetch(`${API_BASE_URL}/account-verification/resend`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ accountId })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || 'Failed to resend checkpoint notification');
        }

        return data;
    } catch (error) {
        console.error('Error in resendCheckpoint:', error);
        throw error;
    }
}

// Get current checkpoint status for an account
export async function getCheckpointStatus(accountId: string): Promise<CheckpointStatus> {
    try {
        const { data: { session } } = await supabase.auth.getSession();
        const token = session?.access_token;

        if (!token) {
            throw new Error('User not authenticated');
        }

        const response = await fetch(`${API_BASE_URL}/account-verification/status/${accountId}`, {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            }
        });

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error || 'Failed to get checkpoint status');
        }

        const data = await response.json();
        return data;
    } catch (error) {
        console.error('Error in getCheckpointStatus:', error);
        throw error;
    }
}

// Cancel an active checkpoint
export async function cancelCheckpoint(accountId: string): Promise<void> {
    try {
        const { data: { session } } = await supabase.auth.getSession();
        const token = session?.access_token;

        if (!token) {
            throw new Error('User not authenticated');
        }

        const response = await fetch(`${API_BASE_URL}/account-verification/cancel/${accountId}`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            }
        });

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error || 'Failed to cancel checkpoint');
        }
    } catch (error) {
        console.error('Error in cancelCheckpoint:', error);
        throw error;
    }
}