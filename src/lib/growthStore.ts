import { getServiceSupabase } from './supabase';

export interface AmbassadorRecord {
  code: string;
  name: string;
  tracking_id?: string;
  clicks: number;
  quiz_plays: number;
  registrations: number;
  verified_enrolments: number;
  reward_status?: 'None' | 'Eligible' | 'Rewarded';
  reward_note?: string;
  created_at: string;
}

export interface DailyLeaderboardEntry {
  id: string;
  date_key: string;
  user_id?: string;
  player_name: string;
  score: number;
  total_points: number;
  percent: number;
  correct_count: number;
  total_questions: number;
  created_at: string;
}

export interface LeadCaptureEntry {
  id: string;
  name: string;
  contact: string;
  interest: string;
  ref_code?: string;
  created_at: string;
}

export interface ClassScheduleItem {
  id: string;
  title: string;
  week_label: string;
  day_time: string;
  mode: string;
}

export interface WeeklyChallengeConfig {
  week_key: string;
  title: string;
  subtitle: string;
  stage: number;
}

export interface GrowthAnalytics {
  page_views: Record<string, number>;
  returning_visitors: number;
  ide_runs: number;
  mini_lesson_passes: number;
  quiz_starts: number;
  quiz_completions: number;
  quiz_shares: number;
  daily_plays: number;
  weekly_plays: number;
  stage_plays: Record<string, number>;
  topic_misses: Record<string, number>;
  registration_starts: number;
  registration_completions: number;
  referral_clicks: number;
  updated_at: string;
}

export interface ArenaPlayerProfile {
  credits: number;
  solved_tasks: string[];
  unlocked_reveals: Record<string, ('hint' | 'partial' | 'solution')[]>;
  updated_at: string;
}

export interface ArenaLeaderboardEntry {
  id: string;
  player_id: string;
  player_name: string;
  task_id: string;
  score: number;
  time_sec: number;
  passed_count: number;
  total_count: number;
  assisted: boolean;
  created_at: string;
}

export interface GrowthState {
  analytics: GrowthAnalytics;
  ambassadors: Record<string, AmbassadorRecord>;
  referral_attributions: Record<string, { code: string; verified: boolean; created_at: string }>;
  daily_leaderboard: DailyLeaderboardEntry[];
  weekly_leaderboard: DailyLeaderboardEntry[];
  weekly_config: WeeklyChallengeConfig;
  leads: LeadCaptureEntry[];
  class_schedule: ClassScheduleItem[];
  daily_override_ids?: number[];
  arena_profiles?: Record<string, ArenaPlayerProfile>;
  arena_leaderboard?: ArenaLeaderboardEntry[];
}

export function getTodayDateKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export function getCurrentWeekKey(): string {
  const now = new Date();
  const start = new Date(now.getFullYear(), 0, 1);
  const days = Math.floor((now.getTime() - start.getTime()) / 86400000);
  const week = Math.ceil((days + start.getDay() + 1) / 7);
  return `${now.getFullYear()}-W${String(week).padStart(2, '0')}`;
}

const DEFAULT_GROWTH_STATE: GrowthState = {
  analytics: {
    page_views: {},
    returning_visitors: 0,
    ide_runs: 0,
    mini_lesson_passes: 0,
    quiz_starts: 0,
    quiz_completions: 0,
    quiz_shares: 0,
    daily_plays: 0,
    weekly_plays: 0,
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
  weekly_leaderboard: [],
  weekly_config: {
    week_key: getCurrentWeekKey(),
    title: 'Weekly Python Mastery Cup',
    subtitle: '10 mixed questions across Python Foundations, Loops, OOP & Real-World APIs',
    stage: 0,
  },
  leads: [],
  class_schedule: [
    {
      id: 'sched-1',
      title: 'Live Onboarding & Python Logic Lab',
      week_label: 'Week 1–2',
      day_time: 'Saturdays • 4:00 PM WAT',
      mode: 'Live Interactive + Portal Recording',
    },
    {
      id: 'sched-2',
      title: 'Functions, OOP & Project Code Review',
      week_label: 'Week 3–6',
      day_time: 'Wednesdays • 6:00 PM WAT',
      mode: 'Mentor Feedback Session',
    },
  ],
};

// In-process mutex to prevent concurrent read-modify-write races within an instance
let writeQueue: Promise<unknown> = Promise.resolve();

export function withGrowthLock<T>(fn: () => Promise<T>): Promise<T> {
  const next = writeQueue.then(fn, fn);
  writeQueue = next.catch(() => {});
  return next;
}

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
            weekly_leaderboard: Array.isArray(parsed.weekly_leaderboard) ? parsed.weekly_leaderboard : [],
            weekly_config: { ...DEFAULT_GROWTH_STATE.weekly_config, ...(parsed.weekly_config || {}) },
            leads: Array.isArray(parsed.leads) ? parsed.leads : [],
            class_schedule:
              Array.isArray(parsed.class_schedule) && parsed.class_schedule.length > 0
                ? parsed.class_schedule
                : DEFAULT_GROWTH_STATE.class_schedule,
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
  rewardSummary: string;
} {
  if (verifiedEnrolments >= 10) {
    return {
      title: 'Gold Code Ambassador',
      badgeColor: 'amber',
      nextTarget: null,
      rewardSummary: 'Top Mentor Recognition + Priority Internship/Project Spotlight',
    };
  }
  if (verifiedEnrolments >= 5) {
    return {
      title: 'Silver Ambassador',
      badgeColor: 'sky',
      nextTarget: 10,
      rewardSummary: 'Bonus Course Track Access + Official Certificate Highlight',
    };
  }
  if (verifiedEnrolments >= 2) {
    return {
      title: 'Bronze Ambassador',
      badgeColor: 'emerald',
      nextTarget: 5,
      rewardSummary: 'Unlocked: Special Ambassador Tuition Perk / Bonus Study Pack',
    };
  }
  return {
    title: 'Starter Ambassador',
    badgeColor: 'slate',
    nextTarget: 2,
    rewardSummary: 'Refer 2 verified students to unlock Bronze Ambassador rewards',
  };
}

export function sanitizeAmbassadorCode(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '')
    .slice(0, 20);
}

export async function creditAmbassadorRegistration(trackingId: string, referralCode?: string | null) {
  if (!referralCode || !trackingId) return;
  const code = sanitizeAmbassadorCode(referralCode);
  if (!code) return;
  await withGrowthLock(async () => {
    const state = await getGrowthState();
    if (!state.ambassadors[code]) {
      state.ambassadors[code] = {
        code,
        name: code,
        clicks: 0,
        quiz_plays: 0,
        registrations: 0,
        verified_enrolments: 0,
        reward_status: 'None',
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
  });
}

export async function creditAmbassadorVerifiedEnrolment(trackingId: string) {
  if (!trackingId) return;
  await withGrowthLock(async () => {
    const state = await getGrowthState();
    const attr = state.referral_attributions[trackingId];
    if (attr && !attr.verified) {
      attr.verified = true;
      const amb = state.ambassadors[attr.code];
      if (amb) {
        amb.verified_enrolments += 1;
        if (amb.verified_enrolments >= 2 && (!amb.reward_status || amb.reward_status === 'None')) {
          amb.reward_status = 'Eligible';
        }
      }
      await saveGrowthState(state);
    }
  });
}
