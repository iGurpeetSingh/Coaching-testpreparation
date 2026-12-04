import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim();
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();

export const isSupabaseConfigured = Boolean(supabaseUrl && supabasePublishableKey);

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabasePublishableKey, {
      auth: {
        autoRefreshToken: true,
        detectSessionInUrl: false,
        persistSession: true,
      },
      global: {
        headers: {
          'x-application-name': 'aliens-coaching-platform',
        },
      },
    })
  : null;

export async function checkDatabaseConnection() {
  if (!supabase) {
    return {
      connected: false,
      reason: 'missing_environment',
      message: 'Supabase URL or publishable key is missing.',
    };
  }

  const { data, error } = await supabase.rpc('health_check');

  if (error) {
    return {
      connected: false,
      reason: 'database_or_migration',
      message: error.message,
    };
  }

  return {
    connected: Boolean(data?.ok),
    reason: data?.ok ? 'connected' : 'unavailable',
    message: data?.ok ? 'Supabase database is responding.' : 'Supabase health check did not return OK.',
  };
}
