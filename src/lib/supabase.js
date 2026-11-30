import { createClient } from '@supabase/supabase-js';

// Read and sanitize Vite environment variables
const rawUrl = import.meta.env.VITE_SUPABASE_URL || '';
const rawKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

// Clean up url (strip trailing /rest/v1 and trailing slashes if accidentally pasted)
const supabaseUrl = typeof rawUrl === 'string'
  ? rawUrl.trim().replace(/\/rest\/v1\/?$/, '').replace(/\/+$/, '')
  : '';

const supabaseAnonKey = typeof rawKey === 'string'
  ? rawKey.trim()
  : '';

/**
 * Checks if Supabase credentials are configured and valid (not empty or default placeholders)
 */
export const isSupabaseConfigured = () => {
  return Boolean(
    supabaseUrl &&
    supabaseAnonKey &&
    typeof supabaseUrl === 'string' &&
    typeof supabaseAnonKey === 'string' &&
    supabaseUrl.trim() !== '' &&
    supabaseAnonKey.trim() !== '' &&
    !supabaseUrl.includes('your-project-ref') &&
    !supabaseAnonKey.includes('your-supabase-anon-key')
  );
};

/**
 * Export initialized Supabase client if configured, otherwise null
 * Components and services gracefully fallback if null.
 */
export const supabase = isSupabaseConfigured()
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    })
  : null;

export default supabase;
