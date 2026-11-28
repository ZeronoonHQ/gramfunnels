-- Migration: Add credit tracking to subscriptions table for Apify lead scraping
-- Date: 2025-01-22
-- Description: Extends subscriptions table with lead credits, adds credit transactions table, and updates scraping_campaigns

-- Add credit fields to subscriptions table
ALTER TABLE public.subscriptions
ADD COLUMN IF NOT EXISTS lead_credits INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS credits_used INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS credits_renewed_at TIMESTAMP WITH TIME ZONE DEFAULT now();

-- Create index for credit queries
CREATE INDEX IF NOT EXISTS idx_subscriptions_credits
ON public.subscriptions(user_id, lead_credits, credits_used);

-- Create credit transactions table for audit trail
CREATE TABLE IF NOT EXISTS public.scraping_credit_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    campaign_id UUID REFERENCES scraping_campaigns(id) ON DELETE SET NULL,
    subscription_id UUID NOT NULL REFERENCES subscriptions(id) ON DELETE CASCADE,
    credits_reserved INTEGER NOT NULL,
    credits_consumed INTEGER DEFAULT 0,
    credits_refunded INTEGER DEFAULT 0,
    source_type TEXT NOT NULL,
    status TEXT DEFAULT 'reserved' CHECK (status IN ('reserved', 'consumed', 'refunded', 'failed')),
    error_message TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
    CONSTRAINT credits_reserved_positive CHECK (credits_reserved >= 0),
    CONSTRAINT credits_consumed_positive CHECK (credits_consumed >= 0),
    CONSTRAINT credits_refunded_positive CHECK (credits_refunded >= 0)
);

-- Create indexes for credit transactions
CREATE INDEX IF NOT EXISTS idx_credit_transactions_user
ON scraping_credit_transactions(user_id);

CREATE INDEX IF NOT EXISTS idx_credit_transactions_campaign
ON scraping_credit_transactions(campaign_id);

CREATE INDEX IF NOT EXISTS idx_credit_transactions_status
ON scraping_credit_transactions(status);

CREATE INDEX IF NOT EXISTS idx_credit_transactions_subscription
ON scraping_credit_transactions(subscription_id);

-- Add Apify-related fields to scraping_campaigns table
ALTER TABLE public.scraping_campaigns
ADD COLUMN IF NOT EXISTS source_provider TEXT DEFAULT 'unipile' CHECK (source_provider IN ('unipile', 'apify')),
ADD COLUMN IF NOT EXISTS apify_actor_id TEXT,
ADD COLUMN IF NOT EXISTS apify_dataset_id TEXT,
ADD COLUMN IF NOT EXISTS credits_reserved INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS credits_consumed INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS credit_transaction_id UUID REFERENCES scraping_credit_transactions(id) ON DELETE SET NULL;

-- Create index for source provider filtering
CREATE INDEX IF NOT EXISTS idx_scraping_campaigns_provider
ON public.scraping_campaigns(source_provider);

-- Add comment to document credit allocation by plan
COMMENT ON COLUMN public.subscriptions.lead_credits IS 'Total credits allocated per billing cycle. Allocation: monthly=1000, yearly=5000, lifetime=10000';
COMMENT ON COLUMN public.subscriptions.credits_used IS 'Credits consumed in current billing cycle. Reset on renewal.';
COMMENT ON COLUMN public.subscriptions.credits_renewed_at IS 'Last date credits were reset/renewed';
COMMENT ON TABLE public.scraping_credit_transactions IS 'Audit trail for all credit operations (reserve, consume, refund)';
