import { getServiceSupabase } from './supabase';

export interface AmbassadorRecord {
  code: string;
  name: string;
  tracking_id?: string;
  clicks: number;
  quiz_plays: number;
  registrations: number;
  verified_enrolments: number;
  created_at: string;
}

export interface DailyLeaderboardEntry {
  id: string;
  date_key: string;
  player_name: string;
  score: number;
  total_points: number;
  percent: number;
  correct_count: number;
  total_questions: number;
  created_at: string;
}

export interface GrowthAnalytics {
  page_views: Record<string, number>;
  returning_visitors: number;
  ide_runs: number;
  quiz_starts: number;
  quiz_completions: number;
  quiz_shares: number;
  daily_plays: number;
  stage_plays: Record<string, number>;
  topic_misses: Record<string, number>;
  registration_starts: number;
  registration_completions: number;
  referral_clicks: number;
  updated_at: string;
}

export interface GrowthState {
  analytics: GrowthAnalytics;
  ambassadors: Record<string, AmbassadorRecord>;
  referral_attributions: Record<string, { code: string; verified: boolean; created_at: string }>;
  daily_leaderboard: DailyLeaderboardEntry[];
  daily_override_ids?: number[];
}

const DEFAULT_GROWTH_STATE: GrowthState = {
  analytics: {
    page_views: {},
    returning_visitors: 0,
    ide_runs: 0,
    quiz_starts: 0,
    quiz_completions: 0,
    quiz_shares: 0,
    daily_plays: 0,
    stage_plays: { '1': 0, '2': 0, '3': 0, '4': 0 },
    topic_misses: {},
    registration_starts: 0,
    registration_completions: 0,
    referral_clicks: 0,
    updated_at: new Date().toISOString(),
  },
  ambassadors: {},
  referral_attributions: {},
  daily_leaderboard: [],
};

export async function getGrowthState(): Promise<GrowthState> {
  try {
    const supabase = getServiceSupabase();
    const { data: signed } = await supabase.storage
      .from('receipts')
      .createSignedUrl('growth_state.json', 60);

    if (signed?.signedUrl) {
      const res = await fetch(`${signed.signedUrl}&_cb=${Date.now()}`, { cache: 'no-store' });
      if (res.ok) {
        const parsed = await res.json();
        if (parsed && parsed.analytics) {
          return {
            ...DEFAULT_GROWTH_STATE,
            ...parsed,
            analytics: { ...DEFAULT_GROWTH_STATE.analytics, ...parsed.analytics },
            ambassadors: parsed.ambassadors || {},
            referral_attributions: parsed.referral_attributions || {},
            daily_leaderboard: Array.isArray(parsed.daily_leaderboard) ? parsed.daily_leaderboard : [],
          };
        }
      }
    }
  } catch (err) {
    console.warn('Initializing default growth state:', err);
  }
  return JSON.parse(JSON.stringify(DEFAULT_GROWTH_STATE));
}

export async function saveGrowthState(state: GrowthState): Promise<boolean> {
  try {
    const supabase = getServiceSupabase();
    state.analytics.updated_at = new Date().toISOString();
    const buffer = Buffer.from(JSON.stringify(state, null, 2), 'utf-8');
    const { error } = await supabase.storage.from('receipts').upload('growth_state.json', buffer, {
      contentType: 'application/json',
      cacheControl: '0',
      upsert: true,
    });
    return !error;
  } catch (err) {
    console.error('Error saving growth state:', err);
    return false;
  }
}

export function getAmbassadorTier(verifiedEnrolments: number): {
  title: string;
  badgeColor: string;
  nextTarget: number | null;
} {
  if (verifiedEnrolments >= 10) {
    return { title: 'Gold Code Ambassador', badgeColor: 'amber', nextTarget: null };
  }
  if (verifiedEnrolments >= 5) {
    return { title: 'Silver Ambassador', badgeColor: 'sky', nextTarget: 10 };
  }
  if (verifiedEnrolments >= 2) {
    return { title: 'Bronze Ambassador', badgeColor: 'emerald', nextTarget: 5 };
  }
  return { title: 'Starter Ambassador', badgeColor: 'slate', nextTarget: 2 };
}

export function sanitizeAmbassadorCode(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '')
    .slice(0, 20);
}

export function getTodayDateKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export async function creditAmbassadorRegistration(trackingId: string, referralCode?: string | null) {
  if (!referralCode || !trackingId) return;
  const code = sanitizeAmbassadorCode(referralCode);
  if (!code) return;
  const state = await getGrowthState();
  if (!state.ambassadors[code]) {
    state.ambassadors[code] = {
      code,
      name: code,
      clicks: 0,
      quiz_plays: 0,
      registrations: 0,
      verified_enrolments: 0,
      created_at: new Date().toISOString(),
    };
  }
  if (!state.referral_attributions[trackingId]) {
    state.referral_attributions[trackingId] = {
      code,
      verified: false,
      created_at: new Date().toISOString(),
    };
    state.ambassadors[code].registrations += 1;
    state.analytics.registration_completions += 1;
    await saveGrowthState(state);
  }
}

export async function creditAmbassadorVerifiedEnrolment(trackingId: string) {
  if (!trackingId) return;
  const state = await getGrowthState();
  const attr = state.referral_attributions[trackingId];
  if (attr && !attr.verified) {
    attr.verified = true;
    const amb = state.ambassadors[attr.code];
    if (amb) {
      amb.verified_enrolments += 1;
    }
    await saveGrowthState(state);
  }
}
