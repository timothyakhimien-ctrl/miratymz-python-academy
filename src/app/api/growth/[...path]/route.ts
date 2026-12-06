import { NextResponse } from 'next/server';
import { verifyAdminRequest } from '@/lib/adminAuth';
import {
  getGrowthState,
  saveGrowthState,
  sanitizeAmbassadorCode,
  getAmbassadorTier,
  getTodayDateKey,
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
      const state = await getGrowthState();
      const a = state.analytics;

      if (event === 'page_view') {
        const route = String(body.route || '/').slice(0, 60);
        a.page_views[route] = (a.page_views[route] || 0) + 1;
        if (body.returning) a.returning_visitors += 1;
      } else if (event === 'ide_run') {
        a.ide_runs += 1;
      } else if (event === 'quiz_start') {
        a.quiz_starts += 1;
        if (body.mode === 'daily') {
          a.daily_plays += 1;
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
      return NextResponse.json({ success: true });
    }

    // 2. PUBLIC DAILY CHALLENGE LEADERBOARD: GET/POST /api/growth/daily
    if (subpath === 'daily') {
      const todayKey = getTodayDateKey();
      const state = await getGrowthState();

      if (method === 'GET') {
        const entries = state.daily_leaderboard
          .filter((e) => e.date_key === todayKey)
          .sort((a, b) => b.score - a.score || b.percent - a.percent)
          .slice(0, 15);
        return NextResponse.json(
          { success: true, date_key: todayKey, leaderboard: entries },
          { headers: { 'Cache-Control': 'no-store' } }
        );
      }

      if (method === 'POST') {
        const body = await request.json();
        const playerName = String(body.player_name || 'Python Challenger').trim().slice(0, 32) || 'Python Challenger';
        const score = Math.max(0, Number(body.score) || 0);
        const totalPoints = Math.max(1, Number(body.total_points) || 50);
        const percent = Math.min(100, Math.max(0, Math.round((score / totalPoints) * 100)));

        state.daily_leaderboard.unshift({
          id: `${todayKey}-${Date.now()}`,
          date_key: todayKey,
          player_name: playerName,
          score,
          total_points: totalPoints,
          percent,
          correct_count: Math.max(0, Number(body.correct_count) || 0),
          total_questions: Math.max(1, Number(body.total_questions) || 5),
          created_at: new Date().toISOString(),
        });
        // Keep last 120 daily entries
        if (state.daily_leaderboard.length > 120) {
          state.daily_leaderboard = state.daily_leaderboard.slice(0, 120);
        }
        await saveGrowthState(state);

        const entries = state.daily_leaderboard
          .filter((e) => e.date_key === todayKey)
          .sort((a, b) => b.score - a.score || b.percent - a.percent)
          .slice(0, 15);
        return NextResponse.json({ success: true, date_key: todayKey, leaderboard: entries });
      }
    }

    // 3. PUBLIC AMBASSADOR HUB: GET/POST /api/growth/ambassador
    if (subpath === 'ambassador') {
      const state = await getGrowthState();

      if (method === 'GET') {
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
            created_at: new Date().toISOString(),
          };
          await saveGrowthState(state);
        } else if (name && state.ambassadors[code].name === code) {
          state.ambassadors[code].name = name;
          await saveGrowthState(state);
        }

        const amb = state.ambassadors[code];
        return NextResponse.json({
          success: true,
          ambassador: {
            ...amb,
            tier: getAmbassadorTier(amb.verified_enrolments),
          },
        });
      }
    }

    // 4. ADMIN GROWTH INTELLIGENCE: GET /api/growth/admin/summary
    if (method === 'GET' && subpath === 'admin/summary') {
      if (!verifyAdminRequest(request)) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      }
      const state = await getGrowthState();
      const ambassadors = Object.values(state.ambassadors)
        .map((amb) => ({ ...amb, tier: getAmbassadorTier(amb.verified_enrolments) }))
        .sort((a, b) => b.verified_enrolments - a.verified_enrolments || b.registrations - a.registrations || b.clicks - a.clicks)
        .slice(0, 25);

      const topMissedTopics = Object.entries(state.analytics.topic_misses || {})
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8)
        .map(([topic, misses]) => ({ topic, misses }));

      const todayKey = getTodayDateKey();
      const todayDailyCount = state.daily_leaderboard.filter((e) => e.date_key === todayKey).length;

      return NextResponse.json(
        {
          success: true,
          analytics: state.analytics,
          ambassadors,
          top_missed_topics: topMissedTopics,
          today_daily_entries: todayDailyCount,
          total_attributions: Object.keys(state.referral_attributions).length,
        },
        { headers: { 'Cache-Control': 'no-store' } }
      );
    }

    return NextResponse.json({ error: 'Growth endpoint not found.' }, { status: 404 });
  } catch (err: any) {
    console.error('Growth API Error:', err);
    return NextResponse.json({ error: err.message || 'Internal growth error' }, { status: 500 });
  }
}

export const GET = handleRequest;
export const POST = handleRequest;
