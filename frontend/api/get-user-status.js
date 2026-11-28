import { createClient } from '@supabase/supabase-js';
import dotenv from "dotenv"

dotenv.config()

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { userId } = req.query;

    if (!userId) {
      return res.status(400).json({ error: 'Missing userId parameter' });
    }

    // Get user profile data including onboarding status
    const { data: profile, error } = await supabase
      .from('user_profiles')
      .select('onboarding_completed, subscription_status, subscription_plan')
      .eq('id', userId)
      .single();

    if (error) {
      console.error('Database error:', error);
      return res.status(500).json({ error: 'Failed to fetch user status' });
    }

    if (!profile) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.status(200).json({
      onboardingCompleted: profile.onboarding_completed || false,
      subscriptionStatus: profile.subscription_status || 'inactive',
      subscriptionPlan: profile.subscription_plan || null
    });

  } catch (error) {
    console.error('Get user status error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
}