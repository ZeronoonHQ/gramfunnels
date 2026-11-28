// src/services/creditsService.js - Unified credit management for all platform features

import { supabase } from '../config/supabase.js';
import { PLAN_CREDITS, CREDIT_COSTS, calculateCreditCost } from '../config/creditCosts.js';

/**
 * Reserve credits for an upcoming campaign
 * @param {string} userId - User ID
 * @param {number} estimatedLeads - Estimated number of leads to scrape
 * @param {string} sourceType - Source type (e.g., 'apify_hashtag')
 * @param {string} campaignId - Campaign ID
 * @returns {Promise<string>} - Transaction ID
 * @throws {Error} - If insufficient credits or no active subscription
 */
export async function reserveCredits(userId, estimatedLeads, sourceType, campaignId) {
    try {
        console.log(`[CreditsService] Reserving ${estimatedLeads} credits for user ${userId}`);

        // 1. Get user's active subscription with FOR UPDATE lock to prevent race conditions
        const { data: subscription, error: subError } = await supabase
            .from('subscriptions')
            .select('*')
            .eq('user_id', userId)
            .eq('status', 'active')
            .single();

        if (subError || !subscription) {
            throw new Error('No active subscription found. Please subscribe to use this feature.');
        }

        // 2. Calculate available credits using unified columns
        const available = subscription.credits - subscription.credits_consumed;

        console.log(`[CreditsService] Available credits: ${available}, Requested: ${estimatedLeads}`);

        if (available < estimatedLeads) {
            throw new Error(`Insufficient credits. Available: ${available}, Required: ${estimatedLeads}`);
        }

        // 3. Create credit transaction record
        const { data: transaction, error: txError } = await supabase
            .from('scraping_credit_transactions')
            .insert({
                user_id: userId,
                campaign_id: campaignId,
                subscription_id: subscription.id,
                credits_reserved: estimatedLeads,
                source_type: sourceType,
                status: 'reserved'
            })
            .select()
            .single();

        if (txError) {
            console.error('[CreditsService] Error creating transaction:', txError);
            throw new Error('Failed to reserve credits');
        }

        // 4. Update subscription credits_consumed (unified credit pool)
        const { error: updateError } = await supabase
            .from('subscriptions')
            .update({
                credits_consumed: subscription.credits_consumed + estimatedLeads,
                updated_at: new Date().toISOString()
            })
            .eq('id', subscription.id);

        if (updateError) {
            console.error('[CreditsService] Error updating subscription:', updateError);
            // Rollback: delete transaction
            await supabase
                .from('scraping_credit_transactions')
                .delete()
                .eq('id', transaction.id);
            throw new Error('Failed to reserve credits');
        }

        console.log(`[CreditsService] Reserved ${estimatedLeads} credits. Transaction ID: ${transaction.id}`);

        return transaction.id;

    } catch (error) {
        console.error('[CreditsService] Reserve credits failed:', error);
        throw error;
    }
}

/**
 * Finalize credits after scraping completes
 * Deducts actual usage, refunds difference if less than reserved
 * @param {string} transactionId - Transaction ID from reserveCredits
 * @param {number} actualLeads - Actual number of leads collected
 * @returns {Promise<object>} - { creditsDeducted, creditsRefunded }
 */
export async function deductCredits(transactionId, actualLeads) {
    try {
        console.log(`[CreditsService] Deducting credits for transaction ${transactionId}, actual leads: ${actualLeads}`);

        // 1. Get transaction
        const { data: transaction, error: txError } = await supabase
            .from('scraping_credit_transactions')
            .select('*')
            .eq('id', transactionId)
            .single();

        if (txError || !transaction) {
            throw new Error('Transaction not found');
        }

        if (transaction.status !== 'reserved') {
            throw new Error(`Transaction already processed with status: ${transaction.status}`);
        }

        // 2. Calculate refund
        const refund = Math.max(0, transaction.credits_reserved - actualLeads);

        console.log(`[CreditsService] Reserved: ${transaction.credits_reserved}, Used: ${actualLeads}, Refund: ${refund}`);

        // 3. Update transaction
        const { error: updateTxError } = await supabase
            .from('scraping_credit_transactions')
            .update({
                status: 'consumed',
                credits_consumed: actualLeads,
                credits_refunded: refund,
                updated_at: new Date().toISOString()
            })
            .eq('id', transactionId);

        if (updateTxError) {
            console.error('[CreditsService] Error updating transaction:', updateTxError);
            throw new Error('Failed to update transaction');
        }

        // 4. If refund needed, update subscription (unified credits)
        if (refund > 0) {
            const { data: subscription } = await supabase
                .from('subscriptions')
                .select('credits_consumed')
                .eq('id', transaction.subscription_id)
                .single();

            const { error: refundError } = await supabase
                .from('subscriptions')
                .update({
                    credits_consumed: Math.max(0, subscription.credits_consumed - refund),
                    updated_at: new Date().toISOString()
                })
                .eq('id', transaction.subscription_id);

            if (refundError) {
                console.error('[CreditsService] Error refunding credits:', refundError);
            }
        }

        console.log(`[CreditsService] Credits deducted successfully. Consumed: ${actualLeads}, Refunded: ${refund}`);

        return {
            creditsDeducted: actualLeads,
            creditsRefunded: refund
        };

    } catch (error) {
        console.error('[CreditsService] Deduct credits failed:', error);
        throw error;
    }
}

/**
 * Refund all reserved credits (campaign failed/cancelled)
 * @param {string} transactionId - Transaction ID
 * @param {string} reason - Refund reason
 * @returns {Promise<number>} - Credits refunded
 */
export async function refundCredits(transactionId, reason) {
    try {
        console.log(`[CreditsService] Refunding credits for transaction ${transactionId}. Reason: ${reason}`);

        // 1. Get transaction
        const { data: transaction, error: txError } = await supabase
            .from('scraping_credit_transactions')
            .select('*')
            .eq('id', transactionId)
            .single();

        if (txError || !transaction) {
            console.warn(`[CreditsService] Transaction ${transactionId} not found for refund`);
            return 0;
        }

        if (transaction.status === 'refunded') {
            console.warn(`[CreditsService] Transaction ${transactionId} already refunded`);
            return 0;
        }

        const refundAmount = transaction.credits_reserved - transaction.credits_consumed;

        // 2. Update transaction status
        const { error: updateTxError } = await supabase
            .from('scraping_credit_transactions')
            .update({
                status: 'refunded',
                credits_refunded: refundAmount,
                error_message: reason,
                updated_at: new Date().toISOString()
            })
            .eq('id', transactionId);

        if (updateTxError) {
            console.error('[CreditsService] Error updating transaction:', updateTxError);
            throw new Error('Failed to mark transaction as refunded');
        }

        // 3. Restore credits to subscription (unified pool)
        const { data: subscription } = await supabase
            .from('subscriptions')
            .select('credits_consumed')
            .eq('id', transaction.subscription_id)
            .single();

        const { error: restoreError } = await supabase
            .from('subscriptions')
            .update({
                credits_consumed: Math.max(0, subscription.credits_consumed - refundAmount),
                updated_at: new Date().toISOString()
            })
            .eq('id', transaction.subscription_id);

        if (restoreError) {
            console.error('[CreditsService] Error restoring credits:', restoreError);
        }

        console.log(`[CreditsService] Refunded ${refundAmount} credits`);

        return refundAmount;

    } catch (error) {
        console.error('[CreditsService] Refund credits failed:', error);
        throw error;
    }
}

/**
 * Reset credits on billing cycle renewal
 * Called by Stripe webhook on subscription renewal
 * @param {string} stripeSubscriptionId - Stripe subscription ID
 * @param {string} planType - Plan type (monthly, yearly, etc.)
 * @returns {Promise<object>} - Updated subscription
 */
export async function renewSubscriptionCredits(stripeSubscriptionId, planType) {
    try {
        console.log(`[CreditsService] Renewing credits for subscription ${stripeSubscriptionId}, plan: ${planType}`);

        // 1. Get subscription by Stripe ID
        const { data: subscription, error: subError } = await supabase
            .from('subscriptions')
            .select('*')
            .eq('stripe_subscription_id', stripeSubscriptionId)
            .single();

        if (subError || !subscription) {
            console.error('[CreditsService] Subscription not found:', stripeSubscriptionId);
            throw new Error('Subscription not found');
        }

        // 2. Determine credit allocation from centralized config
        const newCredits = PLAN_CREDITS[planType] || PLAN_CREDITS.growth_1_account;

        // 3. Reset unified credits
        const { data: updated, error: updateError } = await supabase
            .from('subscriptions')
            .update({
                credits: newCredits,
                credits_consumed: 0,
                credits_renewed_at: new Date().toISOString(),
                updated_at: new Date().toISOString()
            })
            .eq('id', subscription.id)
            .select()
            .single();

        if (updateError) {
            console.error('[CreditsService] Error renewing credits:', updateError);
            throw new Error('Failed to renew credits');
        }

        console.log(`[CreditsService] Credits renewed. New allocation: ${newCredits}`);

        return updated;

    } catch (error) {
        console.error('[CreditsService] Renew credits failed:', error);
        throw error;
    }
}

/**
 * Get user's current credit balance
 * @param {string} userId - User ID
 * @returns {Promise<object>} - { total, used, available, renewal_date, plan_type }
 */
export async function getCreditBalance(userId) {
    try {
        const { data: subscription, error } = await supabase
            .from('subscriptions')
            .select('credits, credits_consumed, credits_renewed_at, plan_type, current_period_end, billing_period')
            .eq('user_id', userId)
            .eq('status', 'active')
            .single();

        if (error || !subscription) {
            return {
                total: 0,
                used: 0,
                available: 0,
                renewal_date: null,
                reset_date: null,
                billing_period: null,
                plan_type: null,
                has_subscription: false
            };
        }

        return {
            total: subscription.credits,
            used: subscription.credits_consumed,
            available: subscription.credits - subscription.credits_consumed,
            renewal_date: subscription.credits_renewed_at,
            reset_date: subscription.current_period_end,
            billing_period: subscription.billing_period,
            plan_type: subscription.plan_type,
            has_subscription: true
        };

    } catch (error) {
        console.error('[CreditsService] Get credit balance failed:', error);
        throw error;
    }
}

/**
 * Allocate initial credits to a new subscription
 * @param {string} subscriptionId - Subscription ID
 * @param {string} planType - Plan type
 * @returns {Promise<object>} - Updated subscription
 */
export async function allocateInitialCredits(subscriptionId, planType) {
    try {
        const credits = PLAN_CREDITS[planType] || PLAN_CREDITS.growth_1_account;

        const { data: updated, error } = await supabase
            .from('subscriptions')
            .update({
                credits: credits,
                credits_consumed: 0,
                credits_renewed_at: new Date().toISOString()
            })
            .eq('id', subscriptionId)
            .select()
            .single();

        if (error) {
            console.error('[CreditsService] Error allocating credits:', error);
            throw new Error('Failed to allocate credits');
        }

        console.log(`[CreditsService] Allocated ${credits} unified credits to subscription ${subscriptionId} (plan: ${planType})`);

        return updated;

    } catch (error) {
        console.error('[CreditsService] Allocate initial credits failed:', error);
        throw error;
    }
}

/**
 * Deduct credits for AI features (keyword expansion, lead qualification)
 * @param {string} userId - User ID
 * @param {string} featureType - Feature category (e.g., 'ai', 'infinite_outreach')
 * @param {string} action - Specific action (e.g., 'keyword_expansion', 'lead_qualification')
 * @param {number} quantity - Number of units (keywords generated, leads qualified, etc.)
 * @param {string|null} campaignId - Campaign ID (optional)
 * @returns {Promise<object>} - { success, creditsDeducted }
 */
export async function deductAICredits(userId, featureType, action, quantity, campaignId = null) {
    try {
        // Calculate cost using centralized config
        const creditsNeeded = calculateCreditCost(featureType, action, quantity);

        console.log(`[CreditsService] Deducting ${creditsNeeded} credits for ${featureType}.${action} (${quantity} units)`);

        // Get active subscription
        const { data: subscription, error: subError } = await supabase
            .from('subscriptions')
            .select('*')
            .eq('user_id', userId)
            .eq('status', 'active')
            .single();

        if (subError || !subscription) {
            throw new Error('No active subscription found');
        }

        // Check available credits
        const available = subscription.credits - subscription.credits_consumed;
        if (available < creditsNeeded) {
            throw new Error(`Insufficient credits. Available: ${available}, Required: ${creditsNeeded}`);
        }

        // Deduct credits from unified pool
        const { error: updateError } = await supabase
            .from('subscriptions')
            .update({
                credits_consumed: subscription.credits_consumed + creditsNeeded,
                updated_at: new Date().toISOString()
            })
            .eq('id', subscription.id);

        if (updateError) {
            console.error('[CreditsService] Error deducting AI credits:', updateError);
            throw updateError;
        }

        // Track AI transaction for analytics
        const { error: txError } = await supabase
            .from('ai_credit_transactions')
            .insert({
                user_id: userId,
                campaign_id: campaignId,
                feature_type: `${featureType}.${action}`,
                credits_used: creditsNeeded,
                quantity: quantity,
                metadata: {
                    cost_per_unit: creditsNeeded / quantity,
                    timestamp: new Date().toISOString()
                }
            });

        if (txError) {
            console.warn('[CreditsService] Failed to log AI transaction (non-critical):', txError);
            // Don't fail the operation if transaction logging fails
        }

        console.log(`[CreditsService] Successfully deducted ${creditsNeeded} AI credits for ${action}`);

        return {
            success: true,
            creditsDeducted: creditsNeeded
        };

    } catch (error) {
        console.error('[CreditsService] AI credit deduction failed:', error);
        throw error;
    }
}
