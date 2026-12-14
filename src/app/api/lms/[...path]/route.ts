import { NextResponse } from 'next/server';
import { getServiceSupabase } from '@/lib/supabase';
import {
  verifyAdminRequest,
  createStudentToken,
  verifyStudentRequest,
  STUDENT_COOKIE_NAME,
} from '@/lib/adminAuth';
import { getLmsState, saveLmsState, extractYouTubeId, normalizeQuizQuestions, QUIZ_STAGES } from '@/lib/lmsStore';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const FASTAPI_URL = (process.env.FASTAPI_URL || process.env.NEXT_PUBLIC_FASTAPI_URL || '').replace(/\/$/, '');

async function tryProxyToFastApi(request: Request, subpath: string) {
  if (!FASTAPI_URL) return null;
  try {
    const urlObj = new URL(request.url);
    const targetUrl = `${FASTAPI_URL}/api/${subpath}${urlObj.search}`;
    const headers: Record<string, string> = {};
    const auth = request.headers.get('authorization');
    if (auth) headers['Authorization'] = auth;
    const ct = request.headers.get('content-type');
    if (ct) headers['Content-Type'] = ct;

    const init: RequestInit = { method: request.method, headers, cache: 'no-store' };
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      init.body = await request.text();
    }
    const res = await fetch(targetUrl, init);
    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch {
    return null;
  }
}

async function verifyApprovedStudent(trackingId: string, contact: string) {
  const supabase = getServiceSupabase();
  const cleanId = trackingId.trim().toUpperCase();
  const cleanContact = contact.trim().toLowerCase();

  const { data: rows, error } = await supabase
    .from('registrations')
    .select('tracking_id, full_name, email, phone, category, institution, status')
    .eq('tracking_id', cleanId);

  if (error || !rows || rows.length === 0) {
    return { ok: false as const, status: 401, error: 'Invalid Tracking ID or Email/Phone. Please verify your details on /status.' };
  }

  const reg = rows[0];
  const emailMatch = (reg.email || '').trim().toLowerCase() === cleanContact;
  const phoneDigits = (reg.phone || '').replace(/\D/g, '');
  const contactDigits = cleanContact.replace(/\D/g, '');
  const phoneMatch = Boolean(contactDigits) && phoneDigits.endsWith(contactDigits.slice(-10));

  if (!emailMatch && !phoneMatch) {
    return { ok: false as const, status: 401, error: 'Email or Phone number does not match this Tracking ID.' };
  }

  if (reg.status !== 'Approved' && reg.status !== 'Added to VIP Group') {
    return {
      ok: false as const,
      status: 403,
      error: `Portal access unlocks once your payment is approved. Current status: ${reg.status}.`,
    };
  }

  return { ok: true as const, student: reg };
}

async function handleRequest(request: Request, context: { params: { path: string[] } }) {
  const pathParts = context.params.path || [];
  const subpath = pathParts.join('/');

  const proxied = await tryProxyToFastApi(request, subpath);
  if (proxied) return proxied;

  try {
    const method = request.method.toUpperCase();
    const url = new URL(request.url);

    // 1. PUBLIC: GET /api/lms/courses
    if (method === 'GET' && subpath === 'courses') {
      const state = await getLmsState();
      const courses = state.courses.map((c) => ({
        ...c,
        lesson_count: state.lessons.filter((l) => l.course_id === c.id && l.is_published).length,
      }));
      return NextResponse.json({ success: true, courses }, { headers: { 'Cache-Control': 'no-store' } });
    }

    // 1B. PUBLIC QUIZ POLLS: GET /api/lms/quiz
    if (method === 'GET' && subpath === 'quiz') {
      const state = await getLmsState();
      const questions = normalizeQuizQuestions(state.quiz_questions);
      const questionsPerRound = Number(state.quiz_questions_per_round) || 20;
      return NextResponse.json(
        { success: true, questions, stages: QUIZ_STAGES, questions_per_round: questionsPerRound },
        { headers: { 'Cache-Control': 'no-store' } }
      );
    }

    // 2. PUBLIC: POST /api/lms/waitlist
    if (method === 'POST' && subpath === 'waitlist') {
      const body = await request.json();
      const courseId = Number(body.course_id);
      const fullName = String(body.full_name || '').trim();
      const email = String(body.email || '').trim().toLowerCase();
      const phone = String(body.phone || '').trim();

      if (!courseId || !fullName || !email.includes('@')) {
        return NextResponse.json({ detail: 'Please provide your full name and a valid email address.' }, { status: 400 });
      }

      const state = await getLmsState();
      const course = state.courses.find((c) => c.id === courseId);
      if (!course) return NextResponse.json({ detail: 'Course not found.' }, { status: 404 });
      if (course.is_available) return NextResponse.json({ detail: 'This course is already open for enrollment!' }, { status: 400 });

      const exists = state.waitlist.find((w) => w.course_id === courseId && w.email === email);
      if (exists) {
        return NextResponse.json({ success: true, message: `You are already on the priority waitlist for ${course.title}.` });
      }

      state.waitlist.unshift({
        id: Date.now(),
        course_id: courseId,
        course_title: course.title,
        full_name: fullName,
        email,
        phone,
        created_at: new Date().toISOString(),
      });
      await saveLmsState(state);
      return NextResponse.json({
        success: true,
        message: `Added to priority waitlist for ${course.title}! We will notify you as soon as enrollment opens.`,
      });
    }

    // 3. PORTAL LOGIN: POST /api/lms/portal/login (Issues HttpOnly signed session cookie)
    if (method === 'POST' && subpath === 'portal/login') {
      const body = await request.json();
      const check = await verifyApprovedStudent(String(body.tracking_id || ''), String(body.contact || ''));
      if (!check.ok) {
        return NextResponse.json({ detail: check.error }, { status: check.status });
      }
      const studentToken = createStudentToken(check.student.tracking_id, check.student.full_name || '');
      const res = NextResponse.json({
        success: true,
        student: {
          tracking_id: check.student.tracking_id,
          full_name: check.student.full_name,
          email: check.student.email,
          category: check.student.category || 'uniben',
          institution: check.student.institution || '',
          status: check.student.status,
        },
      });
      res.cookies.set(STUDENT_COOKIE_NAME, studentToken, {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        path: '/',
        maxAge: 60 * 60 * 24 * 7, // 7 days
      });
      return res;
    }

    // 3B. PORTAL LOGOUT: POST /api/lms/portal/logout
    if (method === 'POST' && subpath === 'portal/logout') {
      const res = NextResponse.json({ success: true });
      res.cookies.set(STUDENT_COOKIE_NAME, '', {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        path: '/',
        maxAge: 0,
      });
      return res;
    }

    // 3C. PORTAL SESSION CHECK: GET /api/lms/portal/session
    if (method === 'GET' && subpath === 'portal/session') {
      const auth = verifyStudentRequest(request);
      if (!auth.valid || !auth.trackingId) {
        return NextResponse.json({ authenticated: false, error: 'Unauthorized: Please sign in.' }, { status: 401 });
      }
      const supabase = getServiceSupabase();
      const { data: rows } = await supabase
        .from('registrations')
        .select('tracking_id, full_name, email, category, institution, status')
        .eq('tracking_id', auth.trackingId);
      const reg = rows?.[0];
      if (!reg || (reg.status !== 'Approved' && reg.status !== 'Added to VIP Group')) {
        return NextResponse.json(
          { authenticated: false, error: 'Student portal access is not active for this account.' },
          { status: 403 }
        );
      }
      const lmsState = await getLmsState();
      return NextResponse.json({
        authenticated: true,
        student: {
          tracking_id: reg.tracking_id,
          full_name: reg.full_name,
          email: reg.email,
          category: reg.category || 'uniben',
          institution: reg.institution || '',
          status: reg.status,
          avatar_url: lmsState.student_avatars?.[reg.tracking_id] || null,
        },
      });
    }

    // Enforce signed student session on ALL protected /api/lms/portal/* endpoints
    if (pathParts[0] === 'portal') {
      const studentAuth = verifyStudentRequest(request);
      if (!studentAuth.valid || !studentAuth.trackingId) {
        return NextResponse.json(
          { error: 'Unauthorized: Valid Student Portal session required.' },
          { status: 401 }
        );
      }
      const authedTrackingId = studentAuth.trackingId;
      const queryTrackingId = (url.searchParams.get('tracking_id') || '').trim().toUpperCase();
      if (queryTrackingId && queryTrackingId !== authedTrackingId) {
        return NextResponse.json(
          { error: 'Forbidden: You can only access your own student records.' },
          { status: 403 }
        );
      }

      // 4. PORTAL DASHBOARD: GET /api/lms/portal/dashboard
      if (method === 'GET' && subpath === 'portal/dashboard') {
        const trackingId = authedTrackingId;
        const state = await getLmsState();
        const publishedLessons = state.lessons
          .filter((l) => l.is_published)
          .sort((a, b) => a.week_number - b.week_number || a.lesson_order - b.lesson_order);
        const studentProg = state.progress[trackingId] || {};
        const completedCount = publishedLessons.filter((l) => studentProg[l.id]).length;
        const totalLessons = publishedLessons.length;
        const progressPercent = totalLessons > 0 ? Math.round((completedCount / totalLessons) * 100) : 0;

        let currentWeek = publishedLessons[publishedLessons.length - 1]?.week_number || 1;
        for (const l of publishedLessons) {
          if (!studentProg[l.id]) {
            currentWeek = l.week_number;
            break;
          }
        }

        const lessonMap = new Map(state.lessons.map((l) => [l.id, l]));
        const recentFeedback = state.submissions
          .filter((s) => s.tracking_id === trackingId && s.instructor_feedback)
          .sort((a, b) => (b.reviewed_at || '').localeCompare(a.reviewed_at || ''))
          .slice(0, 5)
          .map((s) => ({
            lesson_id: s.lesson_id,
            lesson_title: lessonMap.get(s.lesson_id)?.title || `Lesson ${s.lesson_id}`,
            week_number: lessonMap.get(s.lesson_id)?.week_number || 1,
            status: s.status,
            instructor_feedback: s.instructor_feedback,
            reviewed_at: s.reviewed_at,
          }));

        return NextResponse.json({
          success: true,
          summary: {
            total_lessons: totalLessons,
            completed_lessons: completedCount,
            progress_percent: progressPercent,
            current_week: currentWeek,
          },
          cohort_settings: state.cohort_settings || { batch_name: 'Cohort 2026 • Batch A', unlocked_weeks: 8 },
          avatar_url: state.student_avatars?.[trackingId] || null,
          announcements: state.announcements.filter((a) => a.is_active).slice(0, 10),
          recent_feedback: recentFeedback,
        });
      }

      // 4B. STUDENT PROFILE PICTURE UPLOAD: POST /api/lms/portal/avatar
      if (method === 'POST' && subpath === 'portal/avatar') {
        const formData = await request.formData();
        const file = formData.get('file') as File | null;
        if (!file || !(file instanceof File) || file.size === 0) {
          return NextResponse.json({ error: 'Please select an image file to upload.' }, { status: 400 });
        }
        const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
        if (file.size > MAX_AVATAR_BYTES) {
          return NextResponse.json({ error: 'Image exceeds the 2MB limit.' }, { status: 400 });
        }
        const mime = (file.type || '').toLowerCase();
        const allowed = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
        if (!allowed.includes(mime)) {
          return NextResponse.json(
            { error: 'Unsupported image format. Please upload JPG, PNG or WebP.' },
            { status: 400 }
          );
        }

        const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
        const supabase = getServiceSupabase();
        const bucketName = 'student-avatars';
        await supabase.storage.createBucket(bucketName, { public: true }).catch(() => {});

        const filePath = `${authedTrackingId}/${authedTrackingId}-${Date.now()}.${ext}`;
        const bytes = new Uint8Array(await file.arrayBuffer());
        const { error: upErr } = await supabase.storage.from(bucketName).upload(filePath, bytes, {
          contentType: mime === 'image/jpg' ? 'image/jpeg' : mime,
          upsert: true,
        });
        if (upErr) {
          return NextResponse.json({ error: 'Upload failed. Please try again.' }, { status: 500 });
        }
        const { data: pubData } = supabase.storage.from(bucketName).getPublicUrl(filePath);
        const avatarUrl = pubData.publicUrl;

        const state = await getLmsState();
        if (!state.student_avatars) state.student_avatars = {};
        const prevUrl = state.student_avatars[authedTrackingId];
        state.student_avatars[authedTrackingId] = avatarUrl;
        await saveLmsState(state);

        // Safely remove the previous avatar object after the new one is persisted
        if (prevUrl && prevUrl !== avatarUrl && prevUrl.includes(`/${bucketName}/`)) {
          const oldPath = prevUrl.split(`/${bucketName}/`)[1]?.split('?')[0];
          if (oldPath) {
            await supabase.storage.from(bucketName).remove([oldPath]).catch(() => {});
          }
        }

        return NextResponse.json({ success: true, avatar_url: avatarUrl });
      }

      // 5. PORTAL CURRICULUM: GET /api/lms/portal/curriculum
      if (method === 'GET' && subpath === 'portal/curriculum') {
        const trackingId = authedTrackingId;
        const state = await getLmsState();
        const studentProg = state.progress[trackingId] || {};
        const studentNotes = state.notes[trackingId] || {};

        const lessons = state.lessons
          .filter((l) => l.is_published)
          .sort((a, b) => a.week_number - b.week_number || a.lesson_order - b.lesson_order)
          .map((l) => {
            const sub = state.submissions.find((s) => s.tracking_id === trackingId && s.lesson_id === l.id);
            return {
              ...l,
              completed: Boolean(studentProg[l.id]),
              student_note: studentNotes[l.id] || '',
              code_state: {
                draft_code: sub?.draft_code || l.starter_code || '',
                submitted_code: sub?.submitted_code || null,
                execution_output: sub?.execution_output || null,
                execution_error: sub?.execution_error || null,
                status: sub?.status || 'Not Started',
                instructor_feedback: sub?.instructor_feedback || null,
                submitted_at: sub?.submitted_at || null,
                reviewed_at: sub?.reviewed_at || null,
              },
            };
          });

        return NextResponse.json({ success: true, lessons }, { headers: { 'Cache-Control': 'no-store' } });
      }

      // 6. PROGRESS TOGGLE: POST /api/lms/portal/progress/:lessonId/toggle
      if (method === 'POST' && pathParts[1] === 'progress' && pathParts[3] === 'toggle') {
        const lessonId = Number(pathParts[2]);
        const body = await request.json();
        const bodyTrackingId = String(body.tracking_id || '').trim().toUpperCase();
        if (bodyTrackingId && bodyTrackingId !== authedTrackingId) {
          return NextResponse.json({ error: 'Forbidden: Cannot modify another student.' }, { status: 403 });
        }
        const trackingId = authedTrackingId;
        const state = await getLmsState();
        if (!state.progress[trackingId]) state.progress[trackingId] = {};
        state.progress[trackingId][lessonId] = Boolean(body.completed);
        await saveLmsState(state);
        return NextResponse.json({ success: true, lesson_id: lessonId, completed: Boolean(body.completed) });
      }

      // 7. STUDENT NOTEPAD: PUT /api/lms/portal/notes/:lessonId
      if (method === 'PUT' && pathParts[1] === 'notes') {
        const lessonId = Number(pathParts[2]);
        const body = await request.json();
        const bodyTrackingId = String(body.tracking_id || '').trim().toUpperCase();
        if (bodyTrackingId && bodyTrackingId !== authedTrackingId) {
          return NextResponse.json({ error: 'Forbidden: Cannot modify another student.' }, { status: 403 });
        }
        const trackingId = authedTrackingId;
        const state = await getLmsState();
        if (!state.notes[trackingId]) state.notes[trackingId] = {};
        state.notes[trackingId][lessonId] = String(body.content || '');
        await saveLmsState(state);
        return NextResponse.json({ success: true, message: 'Study note saved.' });
      }

      // 7B. INDEPENDENT STUDENT PROJECTS WORKSPACE (separate from weekly assignments)
      if (pathParts[1] === 'projects') {
        const state = await getLmsState();
        if (!Array.isArray(state.student_projects)) state.student_projects = [];

        if (method === 'GET' && pathParts.length === 2) {
          const mine = state.student_projects
            .filter((p) => p.tracking_id === authedTrackingId)
            .sort((a, b) => (b.updated_at || '').localeCompare(a.updated_at || ''));
          return NextResponse.json({ success: true, projects: mine }, { headers: { 'Cache-Control': 'no-store' } });
        }

        if (method === 'POST' && pathParts.length === 2) {
          const body = await request.json();
          const title = String(body.title || 'Untitled Python Project').trim().slice(0, 80) || 'Untitled Python Project';
          const description = String(body.description || '').trim().slice(0, 400);
          const code = String(body.code || '');
          const wantsSubmit = Boolean(body.submit);
          const now = new Date().toISOString();

          if (body.id) {
            const projId = Number(body.id);
            const existing = state.student_projects.find((p) => p.id === projId);
            if (!existing) {
              return NextResponse.json({ error: 'Project not found.' }, { status: 404 });
            }
            if (existing.tracking_id !== authedTrackingId) {
              return NextResponse.json({ error: 'Forbidden: Cannot edit another student project.' }, { status: 403 });
            }
            existing.title = title;
            existing.description = description;
            existing.code = code;
            existing.updated_at = now;
            if (wantsSubmit) {
              existing.status = 'Submitted';
              existing.submitted_at = now;
            }
            await saveLmsState(state);
            return NextResponse.json({ success: true, project: existing, message: wantsSubmit ? 'Project submitted for instructor review!' : 'Project saved.' });
          }

          const created = {
            id: Date.now(),
            tracking_id: authedTrackingId,
            student_name: studentAuth.fullName || authedTrackingId,
            title,
            description,
            code,
            status: (wantsSubmit ? 'Submitted' : 'Draft') as 'Draft' | 'Submitted',
            instructor_feedback: null,
            created_at: now,
            updated_at: now,
            submitted_at: wantsSubmit ? now : null,
            reviewed_at: null,
          };
          state.student_projects.unshift(created);
          await saveLmsState(state);
          return NextResponse.json({ success: true, project: created, message: wantsSubmit ? 'Project submitted for instructor review!' : 'New project created.' });
        }

        if (method === 'DELETE' && pathParts[2]) {
          const projId = Number(pathParts[2]);
          const target = state.student_projects.find((p) => p.id === projId);
          if (!target) {
            return NextResponse.json({ error: 'Project not found.' }, { status: 404 });
          }
          if (target.tracking_id !== authedTrackingId) {
            return NextResponse.json({ error: 'Forbidden: Cannot delete another student project.' }, { status: 403 });
          }
          state.student_projects = state.student_projects.filter((p) => p.id !== projId);
          await saveLmsState(state);
          return NextResponse.json({ success: true, message: 'Project deleted.' });
        }
      }

      // 8. PYODIDE CODE AUTOSAVE: PUT /api/lms/portal/code/:lessonId
      if (method === 'PUT' && pathParts[1] === 'code' && pathParts.length === 3) {
        const lessonId = Number(pathParts[2]);
        const body = await request.json();
        const bodyTrackingId = String(body.tracking_id || '').trim().toUpperCase();
        if (bodyTrackingId && bodyTrackingId !== authedTrackingId) {
          return NextResponse.json({ error: 'Forbidden: Cannot modify another student.' }, { status: 403 });
        }
        const trackingId = authedTrackingId;
        const state = await getLmsState();
        let sub = state.submissions.find((s) => s.tracking_id === trackingId && s.lesson_id === lessonId);
        const now = new Date().toISOString();
        if (!sub) {
          sub = {
            id: Date.now(),
            tracking_id: trackingId,
            student_name: studentAuth.fullName || body.student_name || trackingId,
            lesson_id: lessonId,
            draft_code: String(body.draft_code || ''),
            submitted_code: null,
            execution_output: null,
            execution_error: null,
            status: 'Draft',
            instructor_feedback: null,
            submitted_at: null,
            reviewed_at: null,
            updated_at: now,
          };
          state.submissions.unshift(sub);
        } else {
          sub.draft_code = String(body.draft_code || '');
          if (studentAuth.fullName || body.student_name) {
            sub.student_name = studentAuth.fullName || body.student_name;
          }
          sub.updated_at = now;
        }
        await saveLmsState(state);
        return NextResponse.json({ success: true, message: 'Draft auto-saved.' });
      }

      // 9. PYODIDE CODE SUBMIT: POST /api/lms/portal/code/:lessonId/submit
      if (method === 'POST' && pathParts[1] === 'code' && pathParts[3] === 'submit') {
        const lessonId = Number(pathParts[2]);
        const body = await request.json();
        const bodyTrackingId = String(body.tracking_id || '').trim().toUpperCase();
        if (bodyTrackingId && bodyTrackingId !== authedTrackingId) {
          return NextResponse.json({ error: 'Forbidden: Cannot submit for another student.' }, { status: 403 });
        }
        const trackingId = authedTrackingId;
        const state = await getLmsState();
        let sub = state.submissions.find((s) => s.tracking_id === trackingId && s.lesson_id === lessonId);
        const now = new Date().toISOString();
        if (!sub) {
          sub = {
            id: Date.now(),
            tracking_id: trackingId,
            student_name: studentAuth.fullName || body.student_name || trackingId,
            lesson_id: lessonId,
            draft_code: String(body.code || ''),
            submitted_code: String(body.code || ''),
            execution_output: String(body.execution_output || ''),
            execution_error: String(body.execution_error || ''),
            status: 'Submitted',
            instructor_feedback: null,
            submitted_at: now,
            reviewed_at: null,
            updated_at: now,
          };
          state.submissions.unshift(sub);
        } else {
          sub.draft_code = String(body.code || '');
          sub.submitted_code = String(body.code || '');
          sub.execution_output = String(body.execution_output || '');
          sub.execution_error = String(body.execution_error || '');
          if (studentAuth.fullName || body.student_name) {
            sub.student_name = studentAuth.fullName || body.student_name;
          }
          sub.status = 'Submitted';
          sub.submitted_at = now;
          sub.updated_at = now;
        }
        await saveLmsState(state);
        return NextResponse.json({
          success: true,
          message: 'Code & execution output pushed to your instructor for review!',
          status: sub.status,
          submitted_at: now,
        });
      }
    }

    // ===============================================================
    // ADMIN ENDPOINTS (Require valid admin Bearer token)
    // ===============================================================
    if (pathParts[0] === 'admin') {
      if (!verifyAdminRequest(request)) {
        return NextResponse.json({ error: 'Unauthorized access.' }, { status: 401 });
      }

      const state = await getLmsState();

      if (method === 'PATCH' && pathParts[1] === 'courses' && pathParts[3] === 'toggle') {
        const courseId = Number(pathParts[2]);
        const course = state.courses.find((c) => c.id === courseId);
        if (!course) return NextResponse.json({ error: 'Course not found.' }, { status: 404 });
        course.is_available = !course.is_available;
        course.badge_text = course.is_available ? 'Cohort Open' : 'Coming Soon';
        await saveLmsState(state);
        return NextResponse.json({ success: true, course });
      }

      if (method === 'GET' && pathParts[1] === 'lessons') {
        return NextResponse.json({
          success: true,
          lessons: [...state.lessons].sort((a, b) => a.week_number - b.week_number || a.lesson_order - b.lesson_order),
        });
      }

      if (method === 'PUT' && pathParts[1] === 'lessons') {
        const lessonId = Number(pathParts[2]);
        const body = await request.json();
        const lesson = state.lessons.find((l) => l.id === lessonId);
        if (!lesson) return NextResponse.json({ error: 'Lesson not found.' }, { status: 404 });
        if (body.title !== undefined) lesson.title = body.title;
        if (body.summary !== undefined) lesson.summary = body.summary;
        if (body.youtube_url !== undefined) {
          lesson.youtube_url = String(body.youtube_url || '').trim();
          lesson.youtube_video_id = extractYouTubeId(lesson.youtube_url);
        }
        if (body.lesson_notes !== undefined) lesson.lesson_notes = body.lesson_notes;
        if (body.assignment_title !== undefined) lesson.assignment_title = body.assignment_title;
        if (body.assignment_prompt !== undefined) lesson.assignment_prompt = body.assignment_prompt;
        if (body.starter_code !== undefined) lesson.starter_code = body.starter_code;
        if (body.is_published !== undefined) lesson.is_published = Boolean(body.is_published);
        await saveLmsState(state);
        return NextResponse.json({
          success: true,
          message: `Week ${lesson.week_number} lesson updated and synced to Student Portal!`,
          youtube_video_id: lesson.youtube_video_id,
        });
      }

      if (method === 'GET' && pathParts[1] === 'submissions') {
        const lessonMap = new Map(state.lessons.map((l) => [l.id, l]));
        const submissions = [...state.submissions]
          .sort((a, b) => (b.updated_at || '').localeCompare(a.updated_at || ''))
          .map((s) => ({
            ...s,
            week_number: lessonMap.get(s.lesson_id)?.week_number || 1,
            lesson_title: lessonMap.get(s.lesson_id)?.title || 'Lesson',
          }));
        return NextResponse.json({ success: true, submissions });
      }

      if (method === 'POST' && pathParts[1] === 'submissions' && pathParts[3] === 'review') {
        const subId = Number(pathParts[2]);
        const body = await request.json();
        const sub = state.submissions.find((s) => s.id === subId);
        if (!sub) return NextResponse.json({ error: 'Submission not found.' }, { status: 404 });
        sub.status = body.status || 'Reviewed';
        sub.instructor_feedback = String(body.instructor_feedback || '');
        sub.reviewed_at = new Date().toISOString();
        await saveLmsState(state);
        return NextResponse.json({
          success: true,
          message: `Submission marked as ${sub.status} and synced to student's portal!`,
        });
      }

      if (method === 'POST' && pathParts[1] === 'submissions' && pathParts[3] === 'reset') {
        const subId = Number(pathParts[2]);
        const sub = state.submissions.find((s) => s.id === subId);
        if (!sub) return NextResponse.json({ error: 'Submission not found.' }, { status: 404 });
        sub.status = sub.submitted_code ? 'Submitted' : 'Draft';
        sub.instructor_feedback = null;
        sub.reviewed_at = null;
        sub.updated_at = new Date().toISOString();
        await saveLmsState(state);
        return NextResponse.json({
          success: true,
          message: `Review cleared! Submission reset to ${sub.status}.`,
        });
      }

      if (method === 'DELETE' && pathParts[1] === 'submissions' && pathParts[2]) {
        const subId = Number(pathParts[2]);
        state.submissions = state.submissions.filter((s) => s.id !== subId);
        await saveLmsState(state);
        return NextResponse.json({
          success: true,
          message: 'Submission deleted permanently.',
        });
      }

      if (method === 'GET' && pathParts[1] === 'announcements') {
        return NextResponse.json({ success: true, announcements: state.announcements });
      }

      if (method === 'POST' && pathParts[1] === 'announcements') {
        const body = await request.json();
        state.announcements.unshift({
          id: Date.now(),
          title: String(body.title || '').trim(),
          message: String(body.message || '').trim(),
          priority: body.priority || 'normal',
          is_active: true,
          created_at: new Date().toISOString(),
        });
        await saveLmsState(state);
        return NextResponse.json({ success: true, message: 'Announcement published to Student Portal!' });
      }

      if (method === 'DELETE' && pathParts[1] === 'announcements') {
        const id = Number(pathParts[2]);
        state.announcements = state.announcements.filter((a) => a.id !== id);
        await saveLmsState(state);
        return NextResponse.json({ success: true, message: 'Announcement removed.' });
      }

      if (method === 'GET' && pathParts[1] === 'waitlist') {
        return NextResponse.json({ success: true, waitlist: state.waitlist });
      }

      // ADMIN QUIZ CRUD & SETTINGS
      if (pathParts[1] === 'quiz') {
        state.quiz_questions = normalizeQuizQuestions(state.quiz_questions);
        if (!state.quiz_questions_per_round) {
          state.quiz_questions_per_round = 20;
        }

        if (method === 'GET') {
          return NextResponse.json({
            success: true,
            questions: state.quiz_questions,
            stages: QUIZ_STAGES,
            questions_per_round: state.quiz_questions_per_round,
          });
        }

        if (method === 'PUT' && pathParts[2] === 'settings') {
          const body = await request.json();
          const count = Math.max(5, Math.min(50, Number(body.questions_per_round) || 20));
          state.quiz_questions_per_round = count;
          await saveLmsState(state);
          return NextResponse.json({
            success: true,
            message: `Quiz round size updated to ${count} questions per quiz!`,
            questions_per_round: count,
          });
        }

        if (method === 'POST') {
          const body = await request.json();
          const newQ = {
            id: Date.now(),
            stage: Math.max(1, Math.min(4, Number(body.stage) || 1)),
            question: String(body.question || '').trim(),
            options: Array.isArray(body.options) ? body.options.map((o: any) => String(o).trim()).filter(Boolean) : [],
            correct_index: Number(body.correct_index) || 0,
            explanation: String(body.explanation || '').trim(),
            points: Number(body.points) || 10,
            topic: String(body.topic || 'Python Challenge').trim(),
          };
          if (!newQ.question || newQ.options.length < 2) {
            return NextResponse.json({ error: 'Question and at least 2 options are required.' }, { status: 400 });
          }
          state.quiz_questions.push(newQ);
          await saveLmsState(state);
          return NextResponse.json({ success: true, message: 'Quiz question added!', questions: state.quiz_questions });
        }

        if (method === 'PUT' && pathParts[2]) {
          const qId = Number(pathParts[2]);
          const body = await request.json();
          const target = state.quiz_questions.find((q) => q.id === qId);
          if (!target) return NextResponse.json({ error: 'Question not found.' }, { status: 404 });
          if (body.stage !== undefined) target.stage = Math.max(1, Math.min(4, Number(body.stage) || 1));
          if (body.question !== undefined) target.question = String(body.question).trim();
          if (Array.isArray(body.options)) target.options = body.options.map((o: any) => String(o).trim()).filter(Boolean);
          if (body.correct_index !== undefined) target.correct_index = Number(body.correct_index) || 0;
          if (body.explanation !== undefined) target.explanation = String(body.explanation).trim();
          if (body.points !== undefined) target.points = Number(body.points) || 10;
          if (body.topic !== undefined) target.topic = String(body.topic).trim();
          await saveLmsState(state);
          return NextResponse.json({ success: true, message: 'Quiz question updated!', questions: state.quiz_questions });
        }

        if (method === 'DELETE' && pathParts[2]) {
          const qId = Number(pathParts[2]);
          state.quiz_questions = state.quiz_questions.filter((q) => q.id !== qId);
          await saveLmsState(state);
          return NextResponse.json({ success: true, message: 'Quiz question deleted.', questions: state.quiz_questions });
        }
      }

      // ADMIN INDEPENDENT STUDENT PROJECTS REVIEW: /api/lms/admin/projects
      if (pathParts[1] === 'projects') {
        const state = await getLmsState();
        if (!Array.isArray(state.student_projects)) state.student_projects = [];

        if (method === 'GET' && pathParts.length === 2) {
          const sorted = [...state.student_projects].sort((a, b) =>
            (b.updated_at || '').localeCompare(a.updated_at || '')
          );
          return NextResponse.json({ success: true, projects: sorted }, { headers: { 'Cache-Control': 'no-store' } });
        }

        if (method === 'POST' && pathParts[2] === 'review') {
          const body = await request.json();
          const projId = Number(body.project_id);
          const target = state.student_projects.find((p) => p.id === projId);
          if (!target) {
            return NextResponse.json({ error: 'Project not found.' }, { status: 404 });
          }
          const validStatuses = ['Reviewed', 'Passed', 'Needs Revision', 'Draft', 'Submitted'];
          if (body.status && validStatuses.includes(body.status)) {
            target.status = body.status;
          }
          target.instructor_feedback = String(body.instructor_feedback || '').trim();
          target.reviewed_at = new Date().toISOString();
          target.updated_at = target.reviewed_at;
          await saveLmsState(state);
          return NextResponse.json({ success: true, message: 'Project feedback saved!', project: target });
        }

        if (method === 'DELETE' && pathParts[2]) {
          const projId = Number(pathParts[2]);
          const before = state.student_projects.length;
          state.student_projects = state.student_projects.filter((p) => p.id !== projId);
          if (state.student_projects.length === before) {
            return NextResponse.json({ error: 'Project not found.' }, { status: 404 });
          }
          await saveLmsState(state);
          return NextResponse.json({ success: true, message: 'Student project deleted safely.' });
        }
      }

      // ADMIN COHORT BATCH & WEEKLY UNLOCK SETTINGS: GET/POST /api/lms/admin/cohort
      if (pathParts[1] === 'cohort') {
        const state = await getLmsState();
        if (method === 'GET') {
          return NextResponse.json({
            success: true,
            cohort_settings: state.cohort_settings || { batch_name: 'Cohort 2026 • Batch A', unlocked_weeks: 8 },
          });
        }
        if (method === 'POST') {
          const body = await request.json();
          const batchName = String(body.batch_name || 'Cohort 2026 • Batch A').trim().slice(0, 60) || 'Cohort 2026 • Batch A';
          const unlockedWeeks = Math.max(1, Math.min(8, Number(body.unlocked_weeks) || 8));
          state.cohort_settings = { batch_name: batchName, unlocked_weeks: unlockedWeeks };
          await saveLmsState(state);
          return NextResponse.json({
            success: true,
            cohort_settings: state.cohort_settings,
            message: `Cohort updated: ${batchName} (Weeks 1–${unlockedWeeks} unlocked).`,
          });
        }
      }
    }

    return NextResponse.json({ error: 'LMS endpoint not found.' }, { status: 404 });
  } catch (err: any) {
    console.error('LMS Bridge Error:', err?.message || err);
    const isConfigError =
      typeof err?.message === 'string' && err.message.includes('environment variables');
    return NextResponse.json(
      {
        error: isConfigError
          ? 'Authentication service is not configured on this server. Please contact the administrator.'
          : 'Internal LMS error',
      },
      { status: 500 }
    );
  }
}

export const GET = handleRequest;
export const POST = handleRequest;
export const PUT = handleRequest;
export const PATCH = handleRequest;
export const DELETE = handleRequest;
