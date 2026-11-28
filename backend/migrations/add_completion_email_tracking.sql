-- Add completion email tracking to prevent duplicate notifications
-- This ensures completion emails are only sent once per campaign

-- Add completion_email_sent column to campaigns table
ALTER TABLE campaigns
ADD COLUMN IF NOT EXISTS completion_email_sent BOOLEAN DEFAULT FALSE;

-- Add completion_email_sent column to scraping_campaigns table
ALTER TABLE scraping_campaigns
ADD COLUMN IF NOT EXISTS completion_email_sent BOOLEAN DEFAULT FALSE;

-- Add comments to document the purpose
COMMENT ON COLUMN campaigns.completion_email_sent IS
'Tracks whether a completion email notification has been sent for this campaign.
Set to TRUE when completion email is successfully sent.
Set to FALSE if email sending fails to allow retry.
Prevents duplicate completion emails from being sent.';

COMMENT ON COLUMN scraping_campaigns.completion_email_sent IS
'Tracks whether a completion email notification has been sent for this scraping campaign.
Set to TRUE when completion email is successfully sent.
Set to FALSE if email sending fails to allow retry.
Prevents duplicate completion emails from being sent.';

-- Create indexes for faster queries
CREATE INDEX IF NOT EXISTS idx_campaigns_email_tracking
ON campaigns (completion_email_sent)
WHERE completion_email_sent = FALSE;

CREATE INDEX IF NOT EXISTS idx_scraping_campaigns_email_tracking
ON scraping_campaigns (completion_email_sent)
WHERE completion_email_sent = FALSE;
