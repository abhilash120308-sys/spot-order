import { createClient } from '@supabase/supabase-js';

// Read Vite environment variables directly from root .env
const envUrl = import.meta.env.VITE_SUPABASE_URL;
const envKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

// Clean and normalize URLs (strip any accidental quotes or trailing slashes)
const clean = (val) => (val && typeof val === 'string' ? val.trim().replace(/^["']|["']$/g, '').replace(/\/+$/, '') : '');

export const supabaseUrl = clean(envUrl) || 'https://kywpjrwqwpeeiygmutbe.supabase.co';
export const supabaseAnonKey = clean(envKey) || 'sb_publishable_S4VPReUV4BpRrZTlANcWDQ_57CaX0DY';

/**
 * Checks if Supabase credentials are valid and ready to use.
 * No placeholder checks blocking real credentials - verifies valid URL & Anon Key.
 */
export const isSupabaseConfigured = () => {
  return Boolean(supabaseUrl && supabaseAnonKey && supabaseUrl.startsWith('http'));
};

/**
 * Initialized Supabase client with auto-refresh and session detection
 */
export const supabase = isSupabaseConfigured()
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

export default supabase;
