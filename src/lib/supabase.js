import { createClient } from '@supabase/supabase-js';

// Canonical project credentials for Raja Foods (serves as guaranteed fallback)
const CANONICAL_SUPABASE_URL = 'https://kywpjrwqwpeeiygmutbe.supabase.co';
const CANONICAL_SUPABASE_ANON_KEY = 'sb_publishable_S4VPReUV4BpRrZTlANcWDQ_57CaX0DY';

// Read Vite environment variables safely
const envUrl = typeof import.meta !== 'undefined' ? import.meta.env?.VITE_SUPABASE_URL : '';
const envKey = typeof import.meta !== 'undefined' ? import.meta.env?.VITE_SUPABASE_ANON_KEY : '';

// Helper to sanitize URL (remove surrounding quotes, trailing /rest/v1, trailing slashes)
const cleanUrl = (val) => {
  if (!val || typeof val !== 'string') return '';
  return val
    .trim()
    .replace(/^["']|["']$/g, '')
    .replace(/\/rest\/v1\/?$/, '')
    .replace(/\/+$/, '');
};

// Helper to sanitize API Key
const cleanKey = (val) => {
  if (!val || typeof val !== 'string') return '';
  return val.trim().replace(/^["']|["']$/g, '');
};

// Resolve active credentials: prefer environment variables, fallback to canonical
export const supabaseUrl = cleanUrl(envUrl) || CANONICAL_SUPABASE_URL;
export const supabaseAnonKey = cleanKey(envKey) || CANONICAL_SUPABASE_ANON_KEY;

/**
 * Checks if Supabase credentials are valid and ready to use
 */
export const isSupabaseConfigured = () => {
  return Boolean(
    supabaseUrl &&
    supabaseAnonKey &&
    supabaseUrl.startsWith('http') &&
    !supabaseUrl.includes('your-project-ref') &&
    !supabaseAnonKey.includes('your-supabase-anon-key')
  );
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

if (typeof window !== 'undefined' && isSupabaseConfigured()) {
  console.log('[Supabase] Client initialized successfully for:', supabaseUrl);
}

export default supabase;
