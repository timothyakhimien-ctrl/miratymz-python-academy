import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://snzrlptwqswaviweehbh.supabase.co';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

// Safe server-side client creator (no persistent session)
function safeCreateClient(key: string) {
  if (!supabaseUrl || !key) {
    throw new Error('Supabase client initialization failed: Missing Supabase URL or Key.');
  }
  return createClient(supabaseUrl, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

// Public non-persisting client (for server-safe public reads)
export const supabase = supabaseAnonKey
  ? safeCreateClient(supabaseAnonKey)
  : (null as unknown as ReturnType<typeof createClient>);

// Singleton browser Supabase Auth client for General Website User Accounts
// Uses ONLY NEXT_PUBLIC_SUPABASE_URL + NEXT_PUBLIC_SUPABASE_ANON_KEY (never service-role).
let browserClient: SupabaseClient | null = null;

export function getBrowserSupabase(): SupabaseClient | null {
  if (typeof window === 'undefined' || !supabaseUrl || !supabaseAnonKey) {
    return null;
  }
  if (!browserClient) {
    browserClient = createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }
  return browserClient;
}

// Privileged server client (strictly uses server-side SUPABASE_SERVICE_ROLE_KEY)
export function getServiceSupabase() {
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceKey) {
    throw new Error(
      'SUPABASE_SERVICE_ROLE_KEY is not defined in environment variables. ' +
      'Please ensure this secret is configured in Vercel or your server environment.'
    );
  }
  return safeCreateClient(serviceKey);
}
