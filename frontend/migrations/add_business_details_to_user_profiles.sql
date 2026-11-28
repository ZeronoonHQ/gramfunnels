-- Add business details and ICP fields to user_profiles table
-- These fields will be used for lead scoring and personalization

ALTER TABLE public.user_profiles
ADD COLUMN IF NOT EXISTS icp_description TEXT,
ADD COLUMN IF NOT EXISTS business_description TEXT,
ADD COLUMN IF NOT EXISTS target_industry TEXT,
ADD COLUMN IF NOT EXISTS target_company_size TEXT,
ADD COLUMN IF NOT EXISTS target_job_titles JSONB DEFAULT '[]'::jsonb,
ADD COLUMN IF NOT EXISTS pain_points TEXT,
ADD COLUMN IF NOT EXISTS value_proposition TEXT;

-- Add comment to document the purpose of new columns
COMMENT ON COLUMN public.user_profiles.icp_description IS 'Ideal Customer Profile description for lead scoring';
COMMENT ON COLUMN public.user_profiles.business_description IS 'Description of the user business';
COMMENT ON COLUMN public.user_profiles.target_industry IS 'Target industry for outreach';
COMMENT ON COLUMN public.user_profiles.target_company_size IS 'Target company size (e.g., 1-10, 11-50, 51-200, 201-500, 500+)';
COMMENT ON COLUMN public.user_profiles.target_job_titles IS 'Array of target job titles in JSON format';
COMMENT ON COLUMN public.user_profiles.pain_points IS 'Main pain points the business solves';
COMMENT ON COLUMN public.user_profiles.value_proposition IS 'Value proposition of the business';
