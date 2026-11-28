import { createClient, type SupabaseClient } from '@supabase/supabase-js';

declare global {
  var __blogSupabaseClient: SupabaseClient | undefined;
}

const getEnv = (key: string) => {
  const value = process.env[key];
  return typeof value === 'string' && value.length > 0 ? value : undefined;
};

export function getSupabaseServerClient(): SupabaseClient {
  if (globalThis.__blogSupabaseClient) {
    return globalThis.__blogSupabaseClient;
  }

  const supabaseUrl =
    getEnv('SUPABASE_URL') ||
    getEnv('NEXT_PUBLIC_SUPABASE_URL') ||
    getEnv('VITE_SUPABASE_URL');
  const supabaseKey =
    getEnv('SUPABASE_SERVICE_ROLE_KEY') ||
    getEnv('SUPABASE_ANON_KEY') ||
    getEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY');

  if (!supabaseUrl || !supabaseKey) {
    throw new Error(
      'Missing Supabase configuration. Please set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (or anon key) env variables.'
    );
  }

  globalThis.__blogSupabaseClient = createClient(supabaseUrl, supabaseKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  return globalThis.__blogSupabaseClient;
}
