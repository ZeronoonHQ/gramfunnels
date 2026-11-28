import { supabase } from '../lib/supabase';
import { fetchUserSocialAccounts } from './platformQueries';

export interface SubscriptionLimits {
    user_id: string;
    plan_type: string;
    status: string;
    accounts_purchased: number;
    current_period_start: string;
    current_period_end: string;
}

export interface AccountLimitCheck {
    canAddAccount: boolean;
    currentCount: number;
    limit: number;
    planType: string;
    error?: string;
}

export interface TrialDMStatus {
    trialDmsRemaining: number;
    trialDmsUsed: number;
    trialStartedAt: string | null;
    hasActiveSubscription: boolean;
    planType: string;
    isTrialUser: boolean;
    needsUpgrade: boolean;
}

export async function getUserSubscription(): Promise<SubscriptionLimits | null> {
    try {
        const { data: { user } } = await supabase.auth.getUser();
        
        if (!user) {
            throw new Error('User not authenticated');
        }

        const { data: subscriptions, error } = await supabase
            .from('subscriptions')
            .select('*')
            .eq('user_id', user.id)
            .order('created_at', { ascending: false })
            .limit(1);

        if (error) {
            console.error('Error fetching subscription:', error);
            return null;
        }

        // Take the first (most recent) subscription
        const subscription = subscriptions && subscriptions.length > 0 ? subscriptions[0] : null;

        return subscription;
    } catch (error) {
        console.error('Error in getUserSubscription:', error);
        return null;
    }
}

export async function checkAccountLimits(): Promise<AccountLimitCheck> {
    try {
        const subscription = await getUserSubscription();
        const socialAccounts = await fetchUserSocialAccounts();
        
        const currentCount = socialAccounts.length;
        
        if (!subscription || subscription.status !== 'active') {
            return {
                canAddAccount: currentCount < 1, // Free users get 1 account
                currentCount,
                limit: 1,
                planType: 'free',
                error: !subscription ? 'No subscription found' : 'Subscription is not active'
            };
        }

        const limit = subscription.accounts_purchased || 0;
        const canAddAccount = currentCount < limit;

        return {
            canAddAccount,
            currentCount,
            limit,
            planType: subscription.plan_type,
            error: canAddAccount ? undefined : `Account limit reached. You have ${currentCount}/${limit} accounts.`
        };
    } catch (error) {
        console.error('Error in checkAccountLimits:', error);
        return {
            canAddAccount: false,
            currentCount: 0,
            limit: 0,
            planType: 'unknown',
            error: 'Failed to check account limits'
        };
    }
}

export function getAccountLimitMessage(limitCheck: AccountLimitCheck): string {
    if (limitCheck.canAddAccount) {
        return `You can add ${limitCheck.limit - limitCheck.currentCount} more account(s). Currently using ${limitCheck.currentCount}/${limitCheck.limit}.`;
    }

    if (limitCheck.planType === 'free') {
        return 'You are are currently limited to 1 social media account. Upgrade your plan to add more accounts.';
    }

    return limitCheck.error || 'Account limit reached. Please upgrade your plan to add more accounts.';
}

/**
 * Get trial DM status for the current user
 */
export async function getTrialDMStatus(): Promise<TrialDMStatus | null> {
    try {
        const { data: { session } } = await supabase.auth.getSession();

        if (!session) {
            throw new Error('User not authenticated');
        }

        const response = await fetch(`${import.meta.env.VITE_MY_API_URL}/auth/trial-status`, {
            headers: {
                'Authorization': `Bearer ${session.access_token}`
            }
        });

        if (!response.ok) {
            throw new Error('Failed to fetch trial status');
        }

        const data = await response.json();
        return data;

    } catch (error) {
        console.error('Error getting trial DM status:', error);
        return null;
    }
}

/**
 * Initialize trial for new users
 */
export async function initializeTrial(): Promise<boolean> {
    try {
        const { data: { session } } = await supabase.auth.getSession();

        if (!session) {
            throw new Error('User not authenticated');
        }

        const response = await fetch(`${import.meta.env.VITE_MY_API_URL}/auth/initialize-trial`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${session.access_token}`,
                'Content-Type': 'application/json'
            }
        });

        if (!response.ok) {
            throw new Error('Failed to initialize trial');
        }

        return true;

    } catch (error) {
        console.error('Error initializing trial:', error);
        return false;
    }
}

/**
 * Get a user-friendly message about trial DM status
 */
export function getTrialDMMessage(trialStatus: TrialDMStatus): string {
    if (trialStatus.hasActiveSubscription) {
        return `You have unlimited DMs with your ${trialStatus.planType} plan.`;
    }

    if (trialStatus.trialDmsRemaining > 0) {
        return `You have ${trialStatus.trialDmsRemaining} free trial DMs remaining (${trialStatus.trialDmsUsed}/50 used).`;
    }

    return 'Your free trial DMs have been used. Upgrade to continue sending messages!';
}

/**
 * Check if user can send DMs (has trial DMs or subscription)
 */
export async function canSendDMs(): Promise<{ canSend: boolean; message: string; status: TrialDMStatus | null }> {
    const status = await getTrialDMStatus();

    if (!status) {
        return {
            canSend: false,
            message: 'Unable to check DM availability',
            status: null
        };
    }

    if (status.hasActiveSubscription) {
        return {
            canSend: true,
            message: 'Unlimited DMs with active subscription',
            status
        };
    }

    if (status.trialDmsRemaining > 0) {
        return {
            canSend: true,
            message: `${status.trialDmsRemaining} trial DMs remaining`,
            status
        };
    }

    return {
        canSend: false,
        message: 'Trial DMs exhausted - upgrade required',
        status
    };
}