-- Add linkedin_intent_campaign_limit to subscriptions table
-- Controls how many active LinkedIn Intent campaigns a user can have simultaneously

ALTER TABLE public.subscriptions
ADD COLUMN IF NOT EXISTS linkedin_intent_campaign_limit integer NOT NULL DEFAULT 1;

COMMENT ON COLUMN public.subscriptions.linkedin_intent_campaign_limit IS 'Maximum number of active LinkedIn Intent campaigns allowed for this subscription';
