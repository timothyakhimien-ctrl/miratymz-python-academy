import { NextResponse } from 'next/server';
import { verifyAdminRequest } from '@/lib/adminAuth';
import { getLmsState } from '@/lib/lmsStore';
import {
  getGrowthState,
  saveGrowthState,
  withGrowthLock,
  sanitizeAmbassadorCode,
  getAmbassadorTier,
  getTodayDateKey,
  getCurrentWeekKey,
} from '@/lib/growthStore';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

async function handleRequest(request: Request, context: { params: { path: string[] } }) {
  const pathParts = context.params.path || [];
  const subpath = pathParts.join('/');
  const method = request.method.toUpperCase();

  try {
    // 1. PUBLIC ANALYTICS TRACKING: POST /api/growth/track
    if (method === 'POST' && subpath === 'track') {
      const body = await request.json();
      const event = String(body.event || '');

      await withGrowthLock(async () => {
        const state = await getGrowthState();
        const a = state.analytics;

        if (event === 'page_view') {
          const route = String(body.route || '/').slice(0, 60);
          a.page_views[route] = (a.page_views[route] || 0) + 1;
          if (body.returning) a.returning_visitors += 1;
        } else if (event === 'ide_run') {
          a.ide_runs += 1;
        } else if (event === 'mini_lesson_pass') {
          a.mini_lesson_passes += 1;
        } else if (event === 'quiz_start') {
          a.quiz_starts += 1;
          if (body.mode === 'daily') {
            a.daily_plays += 1;
          } else if (body.mode === 'weekly') {
            a.weekly_plays += 1;
          } else if (body.stage) {
            const st = String(body.stage);
            a.stage_plays[st] = (a.stage_plays[st] || 0) + 1;
          }
        } else if (event === 'quiz_complete') {
          a.quiz_completions += 1;
          if (Array.isArray(body.missed_topics)) {
            for (const t of body.missed_topics.slice(0, 20)) {
              const topic = String(t || '').trim();
              if (topic) {
                a.topic_misses[topic] = (a.topic_misses[topic] || 0) + 1;
              }
            }
          }
          if (body.ref_code) {
            const code = sanitizeAmbassadorCode(String(body.ref_code));
            if (code && state.ambassadors[code]) {
              state.ambassadors[code].quiz_plays += 1;
            }
          }
        } else if (event === 'quiz_share') {
          a.quiz_shares += 1;
        } else if (event === 'registration_start') {
          a.registration_starts += 1;
        } else if (event === 'referral_click') {
          const code = sanitizeAmbassadorCode(String(body.ref_code || ''));
          if (code) {
            a.referral_clicks += 1;
            if (state.ambassadors[code]) {
              state.ambassadors[code].clicks += 1;
            }
          }
        }

        await saveGrowthState(state);
      });

      return NextResponse.json({ success: true });
    }

    // 2. PUBLIC DAILY & WEEKLY LEADERBOARDS: GET/POST /api/growth/daily or /api/growth/weekly
    if (subpath === 'daily' || subpath === 'weekly') {
      const isWeekly = subpath === 'weekly';
      const periodKey = isWeekly ? getCurrentWeekKey() : getTodayDateKey();

      if (method === 'GET') {
        const state = await getGrowthState();
        const list = isWeekly ? state.weekly_leaderboard : state.daily_leaderboard;
        const entries = list
          .filter((e) => e.date_key === periodKey)
          .sort((a, b) => b.score - a.score || b.percent - a.percent)
          .slice(0, 15);
        return NextResponse.json(
          {
            success: true,
            date_key: periodKey,
            leaderboard: entries,
            weekly_config: isWeekly ? state.weekly_config : undefined,
          },
          { headers: { 'Cache-Control': 'no-store' } }
        );
      }

      if (method === 'POST') {
        const body = await request.json();
        const playerName = String(body.player_name || 'Python Challenger').trim().slice(0, 32) || 'Python Challenger';
        const userId = body.user_id ? String(body.user_id).trim().slice(0, 80) : undefined;
        const submittedAnswers: Array<{ id: number; picked: number }> = Array.isArray(body.submitted_answers)
          ? body.submitted_answers
          : [];

        if (submittedAnswers.length === 0) {
          return NextResponse.json(
            { error: 'Quiz answers are required for verified leaderboard scoring.' },
            { status: 400 }
          );
        }

        // Server-side answer grading against the canonical quiz bank (prevents score spoofing)
        const lmsState = await getLmsState();
        const questionMap = new Map((lmsState.quiz_questions || []).map((q) => [q.id, q]));
        const seenQids = new Set<number>();
        let score = 0;
        let totalPoints = 0;
        let correctCount = 0;
        let totalQuestions = 0;

        for (const ans of submittedAnswers.slice(0, 50)) {
          const qid = Number(ans?.id);
          const picked = Number(ans?.picked);
          if (!Number.isFinite(qid) || seenQids.has(qid)) continue;
          const q = questionMap.get(qid);
          if (!q) continue;
          seenQids.add(qid);
          totalQuestions += 1;
          const pts = Math.max(1, Number(q.points) || 10);
          totalPoints += pts;
          if (picked === q.correct_index) {
            score += pts;
            correctCount += 1;
          }
        }

        if (totalQuestions === 0) {
          return NextResponse.json(
            { error: 'No valid quiz questions found in submission.' },
            { status: 400 }
          );
        }

        const percent = Math.min(100, Math.max(0, Math.round((score / Math.max(1, totalPoints)) * 100)));
        const identityKey = userId || `name:${playerName.toLowerCase()}`;

        const entries = await withGrowthLock(async () => {
          const state = await getGrowthState();
          const targetList = isWeekly ? state.weekly_leaderboard : state.daily_leaderboard;
          const existingIdx = targetList.findIndex(
            (e) =>
              e.date_key === periodKey &&
              (e.user_id ? e.user_id === userId : `name:${e.player_name.toLowerCase()}` === identityKey)
          );

          const nextEntry = {
            id: `${periodKey}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            date_key: periodKey,
            user_id: userId,
            player_name: playerName,
            score,
            total_points: totalPoints,
            percent,
            correct_count: correctCount,
            total_questions: totalQuestions,
            created_at: new Date().toISOString(),
          };

          if (existingIdx >= 0) {
            if (score >= targetList[existingIdx].score) {
              targetList[existingIdx] = nextEntry;
            }
          } else {
            targetList.unshift(nextEntry);
          }

          if (targetList.length > 150) {
            if (isWeekly) state.weekly_leaderboard = targetList.slice(0, 150);
            else state.daily_leaderboard = targetList.slice(0, 150);
          }
          await saveGrowthState(state);
          return (isWeekly ? state.weekly_leaderboard : state.daily_leaderboard)
            .filter((e) => e.date_key === periodKey)
            .sort((a, b) => b.score - a.score || b.percent - a.percent)
            .slice(0, 25);
        });

        return NextResponse.json({ success: true, date_key: periodKey, leaderboard: entries });
      }
    }

    // 3. PUBLIC LEAD CAPTURE (Free Python Starter Guide / Syllabus): POST /api/growth/lead
    if (method === 'POST' && subpath === 'lead') {
      const body = await request.json();
      const name = String(body.name || '').trim().slice(0, 60);
      const contact = String(body.contact || '').trim().slice(0, 80);
      const interest = String(body.interest || 'Python 8-Week Mastery').trim().slice(0, 80);
      const refCode = body.ref_code ? sanitizeAmbassadorCode(String(body.ref_code)) : undefined;

      if (!name || !contact || contact.length < 5) {
        return NextResponse.json({ error: 'Please enter your name and WhatsApp number or email.' }, { status: 400 });
      }

      await withGrowthLock(async () => {
        const state = await getGrowthState();
        const duplicate = state.leads.find((l) => l.contact.toLowerCase() === contact.toLowerCase());
        if (!duplicate) {
          state.leads.unshift({
            id: `lead-${Date.now()}`,
            name,
            contact,
            interest,
            ref_code: refCode,
            created_at: new Date().toISOString(),
          });
          if (state.leads.length > 200) state.leads = state.leads.slice(0, 200);
          await saveGrowthState(state);
        }
      });

      return NextResponse.json({
        success: true,
        message: 'Thank you! Your Python Starter Roadmap is unlocked below and our admissions desk can reach out with cohort updates.',
      });
    }

    // 4. PUBLIC PORTAL EXTRAS (Class Schedule): GET /api/growth/schedule
    if (method === 'GET' && subpath === 'schedule') {
      const state = await getGrowthState();
      return NextResponse.json(
        { success: true, class_schedule: state.class_schedule },
        { headers: { 'Cache-Control': 'no-store' } }
      );
    }

    // 5. PUBLIC AMBASSADOR HUB: GET/POST /api/growth/ambassador
    if (subpath === 'ambassador') {
      if (method === 'GET') {
        const state = await getGrowthState();
        const url = new URL(request.url);
        const code = sanitizeAmbassadorCode(url.searchParams.get('code') || '');
        if (!code) {
          return NextResponse.json({ error: 'Provide an ambassador code.' }, { status: 400 });
        }
        const amb = state.ambassadors[code];
        if (!amb) {
          return NextResponse.json({ exists: false, code });
        }
        return NextResponse.json({
          exists: true,
          ambassador: {
            ...amb,
            tier: getAmbassadorTier(amb.verified_enrolments),
          },
        });
      }

      if (method === 'POST') {
        const body = await request.json();
        const name = String(body.name || '').trim().slice(0, 40);
        const trackingId = body.tracking_id ? String(body.tracking_id).trim().toUpperCase() : undefined;
        let code = sanitizeAmbassadorCode(String(body.code || ''));

        const amb = await withGrowthLock(async () => {
          const state = await getGrowthState();
          if (!code) {
            const base = (name.replace(/[^A-Za-z]/g, '').slice(0, 4) || 'MIRA').toUpperCase();
            const rand = Math.floor(100 + Math.random() * 899);
            code = `MIRA-${base}${rand}`;
          }

          if (!state.ambassadors[code]) {
            state.ambassadors[code] = {
              code,
              name: name || code,
              tracking_id: trackingId,
              clicks: 0,
              quiz_plays: 0,
              registrations: 0,
              verified_enrolments: 0,
              reward_status: 'None',
              created_at: new Date().toISOString(),
            };
            await saveGrowthState(state);
          } else if (name && state.ambassadors[code].name === code) {
            state.ambassadors[code].name = name;
            await saveGrowthState(state);
          }
          return state.ambassadors[code];
        });

        return NextResponse.json({
          success: true,
          ambassador: {
            ...amb,
            tier: getAmbassadorTier(amb.verified_enrolments),
          },
        });
      }
    }

    // 6. ADMIN GROWTH INTELLIGENCE & MANAGEMENT: /api/growth/admin/*
    if (pathParts[0] === 'admin') {
      if (!verifyAdminRequest(request)) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      }

      if (method === 'GET' && subpath === 'admin/summary') {
        const state = await getGrowthState();
        const ambassadors = Object.values(state.ambassadors)
          .map((amb) => ({ ...amb, tier: getAmbassadorTier(amb.verified_enrolments) }))
          .sort((a, b) => b.verified_enrolments - a.verified_enrolments || b.registrations - a.registrations || b.clicks - a.clicks)
          .slice(0, 30);

        const topMissedTopics = Object.entries(state.analytics.topic_misses || {})
          .sort((a, b) => b[1] - a[1])
          .slice(0, 8)
          .map(([topic, misses]) => ({ topic, misses }));

        const todayKey = getTodayDateKey();
        const weekKey = getCurrentWeekKey();
        const todayDailyCount = state.daily_leaderboard.filter((e) => e.date_key === todayKey).length;
        const weekCompCount = state.weekly_leaderboard.filter((e) => e.date_key === weekKey).length;

        return NextResponse.json(
          {
            success: true,
            analytics: state.analytics,
            ambassadors,
            top_missed_topics: topMissedTopics,
            today_daily_entries: todayDailyCount,
            weekly_competition_entries: weekCompCount,
            weekly_config: state.weekly_config,
            leads: state.leads.slice(0, 50),
            class_schedule: state.class_schedule,
            total_attributions: Object.keys(state.referral_attributions).length,
          },
          { headers: { 'Cache-Control': 'no-store' } }
        );
      }

      // Admin: update Ambassador reward status
      if (method === 'POST' && subpath === 'admin/ambassador-reward') {
        const body = await request.json();
        const code = sanitizeAmbassadorCode(String(body.code || ''));
        const rewardStatus = body.reward_status === 'Rewarded' ? 'Rewarded' : body.reward_status === 'Eligible' ? 'Eligible' : 'None';
        const rewardNote = String(body.reward_note || '').trim().slice(0, 120);

        await withGrowthLock(async () => {
          const state = await getGrowthState();
          if (state.ambassadors[code]) {
            state.ambassadors[code].reward_status = rewardStatus;
            state.ambassadors[code].reward_note = rewardNote;
            await saveGrowthState(state);
          }
        });
        return NextResponse.json({ success: true, message: `Updated reward status for ${code}.` });
      }

      // Admin: update Weekly Competition config or reset Daily/Weekly leaderboard
      if (method === 'POST' && subpath === 'admin/competition') {
        const body = await request.json();
        await withGrowthLock(async () => {
          const state = await getGrowthState();
          if (body.action === 'reset_daily') {
            const todayKey = getTodayDateKey();
            state.daily_leaderboard = state.daily_leaderboard.filter((e) => e.date_key !== todayKey);
          } else if (body.action === 'reset_weekly') {
            const weekKey = getCurrentWeekKey();
            state.weekly_leaderboard = state.weekly_leaderboard.filter((e) => e.date_key !== weekKey);
          } else if (body.weekly_config) {
            state.weekly_config = {
              week_key: getCurrentWeekKey(),
              title: String(body.weekly_config.title || 'Weekly Python Mastery Cup').trim(),
              subtitle: String(body.weekly_config.subtitle || '').trim(),
              stage: Number(body.weekly_config.stage) || 0,
            };
          }
          await saveGrowthState(state);
        });
        return NextResponse.json({ success: true, message: 'Competition settings updated!' });
      }

      // Admin: save Upcoming Class Schedule for /portal
      if (method === 'POST' && subpath === 'admin/schedule') {
        const body = await request.json();
        if (!Array.isArray(body.class_schedule)) {
          return NextResponse.json({ error: 'Invalid schedule list.' }, { status: 400 });
        }
        await withGrowthLock(async () => {
          const state = await getGrowthState();
          state.class_schedule = body.class_schedule.slice(0, 8).map((s: any, i: number) => ({
            id: String(s.id || `sched-${Date.now()}-${i}`),
            title: String(s.title || 'Live Python Session').trim(),
            week_label: String(s.week_label || 'All Weeks').trim(),
            day_time: String(s.day_time || 'TBD').trim(),
            mode: String(s.mode || 'Live Interactive').trim(),
          }));
          await saveGrowthState(state);
        });
        return NextResponse.json({ success: true, message: 'Upcoming class schedule synced to Student Portal!' });
      }
    }

    // 7. CODING ARENA STATE, CREDITS, HINTS & LEADERBOARD
    if (pathParts[0] === 'arena') {
      const action = pathParts[1] || '';
      const urlObj = new URL(request.url);
      const HINT_COSTS = { hint: 10, partial: 20, solution: 35 } as const;

      if (method === 'GET' && action === 'state') {
        const playerId = String(urlObj.searchParams.get('player_id') || 'guest').trim().slice(0, 64) || 'guest';
        const taskId = String(urlObj.searchParams.get('task_id') || '').trim();
        const state = await getGrowthState();
        const profile = state.arena_profiles?.[playerId] || {
          credits: 40,
          solved_tasks: [],
          unlocked_reveals: {},
          updated_at: new Date().toISOString(),
        };
        const leaderboard = (state.arena_leaderboard || [])
          .filter((e) => !taskId || e.task_id === taskId)
          .sort((a, b) => Number(a.assisted) - Number(b.assisted) || b.score - a.score || a.time_sec - b.time_sec)
          .slice(0, 15);
        return NextResponse.json({ success: true, profile, leaderboard }, { headers: { 'Cache-Control': 'no-store' } });
      }

      if (method === 'POST' && action === 'unlock') {
        const body = await request.json();
        const playerId = String(body.player_id || '').trim().slice(0, 64);
        const taskId = String(body.task_id || '').trim().slice(0, 40);
        const tier = String(body.tier || '') as 'hint' | 'partial' | 'solution';
        if (!playerId || !taskId || !(tier in HINT_COSTS)) {
          return NextResponse.json({ error: 'Invalid unlock request.' }, { status: 400 });
        }
        const cost = HINT_COSTS[tier];
        const result = await withGrowthLock(async () => {
          const state = await getGrowthState();
          if (!state.arena_profiles) state.arena_profiles = {};
          const profile = state.arena_profiles[playerId] || {
            credits: 40,
            solved_tasks: [],
            unlocked_reveals: {},
            updated_at: new Date().toISOString(),
          };
          const existing = profile.unlocked_reveals[taskId] || [];
          if (existing.includes(tier)) {
            return { ok: true as const, profile, alreadyUnlocked: true };
          }
          if (profile.credits < cost) {
            return { ok: false as const, error: `Not enough credits (need ${cost}, have ${profile.credits}).` };
          }
          profile.credits -= cost;
          profile.unlocked_reveals[taskId] = [...existing, tier];
          profile.updated_at = new Date().toISOString();
          state.arena_profiles[playerId] = profile;
          await saveGrowthState(state);
          return { ok: true as const, profile, alreadyUnlocked: false };
        });

        if (!result.ok) {
          return NextResponse.json({ error: result.error }, { status: 400 });
        }
        return NextResponse.json({ success: true, profile: result.profile });
      }

      if (method === 'POST' && action === 'submit') {
        const body = await request.json();
        const playerId = String(body.player_id || 'guest').trim().slice(0, 64) || 'guest';
        const playerName = String(body.player_name || 'Python Challenger').trim().slice(0, 32) || 'Python Challenger';
        const taskId = String(body.task_id || '').trim().slice(0, 40);
        const score = Math.max(0, Math.min(100, Math.round(Number(body.score) || 0)));
        const timeSec = Math.max(1, Math.min(3600, Math.round(Number(body.time_sec) || 60)));
        const passedCount = Math.max(0, Math.round(Number(body.passed_count) || 0));
        const totalCount = Math.max(1, Math.round(Number(body.total_count) || 4));
        const execCount = Math.max(1, Math.round(Number(body.exec_count) || 1));

        if (!taskId) {
          return NextResponse.json({ error: 'Task ID is required.' }, { status: 400 });
        }

        const out = await withGrowthLock(async () => {
          const state = await getGrowthState();
          if (!state.arena_profiles) state.arena_profiles = {};
          if (!state.arena_leaderboard) state.arena_leaderboard = [];

          const profile = state.arena_profiles[playerId] || {
            credits: 40,
            solved_tasks: [],
            unlocked_reveals: {},
            updated_at: new Date().toISOString(),
          };
          const reveals = profile.unlocked_reveals[taskId] || [];
          const assisted = reveals.includes('solution');

          let creditsEarned = 0;
          if (passedCount === totalCount && !profile.solved_tasks.includes(taskId) && !assisted) {
            creditsEarned = 25;
            profile.credits += creditsEarned;
            profile.solved_tasks.push(taskId);
          }
          profile.updated_at = new Date().toISOString();
          state.arena_profiles[playerId] = profile;

          // Record leaderboard entry (keep best unassisted or assisted entry per player per task)
          const existingIdx = state.arena_leaderboard.findIndex(
            (e) => e.task_id === taskId && e.player_id === playerId
          );
          const nextEntry = {
            id: `arena-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            player_id: playerId,
            player_name: playerName,
            task_id: taskId,
            score: assisted ? Math.min(score, 65) : score,
            time_sec: timeSec,
            passed_count: passedCount,
            total_count: totalCount,
            assisted: assisted || execCount < 1,
            created_at: new Date().toISOString(),
          };
          if (existingIdx >= 0) {
            const prev = state.arena_leaderboard[existingIdx];
            if (nextEntry.score > prev.score || (nextEntry.score === prev.score && nextEntry.time_sec < prev.time_sec)) {
              state.arena_leaderboard[existingIdx] = nextEntry;
            }
          } else {
            state.arena_leaderboard.unshift(nextEntry);
          }
          if (state.arena_leaderboard.length > 200) {
            state.arena_leaderboard = state.arena_leaderboard.slice(0, 200);
          }

          await saveGrowthState(state);
          const leaderboard = state.arena_leaderboard
            .filter((e) => e.task_id === taskId)
            .sort((a, b) => Number(a.assisted) - Number(b.assisted) || b.score - a.score || a.time_sec - b.time_sec)
            .slice(0, 15);
          return { profile, leaderboard, creditsEarned };
        });

        return NextResponse.json({ success: true, ...out });
      }
    }

    return NextResponse.json({ error: 'Growth endpoint not found.' }, { status: 404 });
  } catch (err: any) {
    console.error('Growth API Error:', err);
    return NextResponse.json({ error: err.message || 'Internal growth error' }, { status: 500 });
  }
}

export const GET = handleRequest;
export const POST = handleRequest;
