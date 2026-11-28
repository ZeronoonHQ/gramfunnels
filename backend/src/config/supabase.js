import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config();

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_KEY;

// Service role client (for server-side operations)
export const supabase = createClient(supabaseUrl, supabaseServiceKey);

// Auth client (for verifying user tokens)
export const supabaseAuth = createClient(supabaseUrl, process.env.SUPABASE_ANON_KEY);

// Database schema initialization
export const initDatabase = async () => {
    // User profiles table (extends Supabase auth.users)
    await supabase.rpc('create_table_if_not_exists', {
        table_name: 'user_profiles',
        table_schema: `
      id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
      email TEXT,
      full_name TEXT,
      business_name TEXT,
      subscription_status TEXT DEFAULT 'inactive',
      subscription_plan TEXT,
      trial_ends_at TIMESTAMP,
      created_at TIMESTAMP DEFAULT NOW(),
      updated_at TIMESTAMP DEFAULT NOW()
    `
    });

    // Instagram accounts table
    await supabase.rpc('create_table_if_not_exists', {
        table_name: 'instagram_accounts',
        table_schema: `
      id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
      user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
      username TEXT NOT NULL,
      password_encrypted TEXT,
      secret_key_encrypted TEXT,
      cookies TEXT,
      proxy_id UUID,
      status TEXT DEFAULT 'pending',
      last_login TIMESTAMP,
      created_at TIMESTAMP DEFAULT NOW()
    `
    });

    // Campaigns table
    await supabase.rpc('create_table_if_not_exists', {
        table_name: 'campaigns',
        table_schema: `
      id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
      user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
      account_id UUID REFERENCES instagram_accounts(id),
      name TEXT NOT NULL,
      status TEXT DEFAULT 'queued',
      target_count INTEGER DEFAULT 50,
      messages_sent INTEGER DEFAULT 0,
      response_count INTEGER DEFAULT 0,
      message_template TEXT,
      filters JSONB,
      created_at TIMESTAMP DEFAULT NOW(),
      started_at TIMESTAMP,
      completed_at TIMESTAMP
    `
    });

    // DM logs table
    await supabase.rpc('create_table_if_not_exists', {
        table_name: 'dm_logs',
        table_schema: `
      id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
      campaign_id UUID REFERENCES campaigns(id) ON DELETE CASCADE,
      account_id UUID REFERENCES instagram_accounts(id),
      target_username TEXT NOT NULL,
      message_sent TEXT,
      status TEXT,
      error_message TEXT,
      sent_at TIMESTAMP DEFAULT NOW()
    `
    });

    // Proxies table
    await supabase.rpc('create_table_if_not_exists', {
        table_name: 'proxies',
        table_schema: `
      id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
      user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
      url TEXT NOT NULL,
      type TEXT DEFAULT 'mobile',
      status TEXT DEFAULT 'active',
      last_used TIMESTAMP,
      created_at TIMESTAMP DEFAULT NOW()
    `
    });
};