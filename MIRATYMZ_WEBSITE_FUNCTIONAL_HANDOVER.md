# MiraTymz Programming Academy — Functional Website Handover

**Live Production URL:** `https://miratymz-python-academy.vercel.app`  
**Purpose of This Document:** Practical, plain-English functional handover describing what the MiraTymz Programming Academy website currently does, how its public site, student portal, admin dashboard, and backend connect, and what is complete vs. unfinished—ready to share with ChatGPT or another developer. *(No secrets, passwords, API keys, or private student records are included.)*

---

## 1. PUBLIC WEBSITE

### Pages & Navigation Available to Visitors
- **Global Top Bar & Navbar (`SiteShell`):**
  - **Urgency Promo Banner:** Shows live limited seat count, UNIBEN 30% subsidy notice, live countdown timer (`dd : hh : mm : ss`), and a **Claim Offer** link to `/register` (switches to a standard "Cohort Admission Open" bar if the promo expires or is disabled).
  - **Navigation Links (Desktop & Compact 2-Column Mobile Drawer + Mobile Quick-Access Strip):**
    - **Course Catalog** (`/courses`)
    - **Python Quiz** (`/quiz`)
    - **8-Week Curriculum** (`/#curriculum`)
    - **Class Recordings** (`/#revision-videos`)
    - **Fees & Offers** (`/#pricing`)
    - **Student Portal** (`/portal`) — highlighted with a pulsing emerald indicator
    - **FAQ** (`/#faq`)
    - **Check Status** (`/status`), **Enroll Now** (`/register`), and **WhatsApp DM**
  - **Draggable Floating WhatsApp Widget:** Available across public pages so visitors can hold-and-drag it anywhere on phone or desktop mouse, or click to message MiraTymz Admissions on WhatsApp.
  - **Seasonal Christmas Theme:** Automatically active Dec 1 – Dec 30 (Santa cap on logo/admin icon, falling interactive snowflakes on the homepage hero and quiz banner).

### Homepage (`/`) Sections & Interactions
1. **Codecademy-Style Split Hero + Live In-Browser Python IDE:**
   - Visitors can edit and run real Python code directly in the browser (powered by Pyodide) using starter tabs (**Basics**, **Random**, **NumPy**), reset code, or click **Expand** to open the IDE in full-screen modal mode above the navbar.
   - Primary CTAs: **Start Learning Python** (`/register`), **Open Student Portal** (`/portal`), **Try Python Poll Quiz** (`/quiz`), and **Check Admission Status** (`/status`).
2. **Embedded Course Catalog:**
   - **Python Full Beginner Training (8-Week Mastery)** is marked **Available** with an active **Enroll Now** button linking to `/register`.
   - Upcoming tracks (**Full Website Development**, **Full Stack Developer**, **Data Science & Automation**, etc.) are marked **Coming Soon** with a **Join Waitlist** modal that saves waitlist signups.
3. **8-Week Curriculum & Locked Revision Video Guides (`#curriculum` & `#revision-videos`):**
   - Shows the full Week 1–8 syllabus and 8 locked video cards (**Class Recordings**).
   - No YouTube links are exposed publicly; clicking any locked video opens a modal prompting visitors to enroll (`/register`) or sign into `/portal`.
4. **3 Enrollment Tracks & Pricing (`#pricing`) + FAQ (`#faq`) + Course Guide Preview Modal:**
   - Displays current fees for **University Students (UNIBEN)**, **Secondary School Students**, and **General Public**, plus a downloadable/previewable Course Guide PDF (locked for full download until payment approval).

### Student Registration, Payment, Receipt Upload & Status Check
1. **Registration (`/register`):**
   - Students choose one of 3 categories:
     1. **University Students (UNIBEN & undergraduates):** Uses the configured UNIBEN fee (discounted when promo is active) and can upload a UNIBEN clearance/ID document if required.
     2. **Secondary School Students:** Selects their partner school (e.g., Go-Tegs International School) and enters the school's **Access Code** to unlock subsidized school tuition and school-specific payment instructions (bank transfer or pay at school office).
     3. **General Public:** Standard tuition and bank transfer flow.
   - Submitting creates a registration record in Supabase with a unique **Tracking ID** (e.g., `MIRA-...`) and displays the designated payment instructions + an immediate option to upload a payment receipt (image or PDF).
2. **Status Checking & Receipt Re-Upload (`/status`):**
   - Visitors enter their **Tracking ID** (or email/phone lookup) to view their live admission status (`Pending Payment`, `Under Review`, `Approved`, `Declined`, or `Added to VIP Group`).
   - Shows the **current** payment instructions (dynamically pulled from live school/academy settings, not stale hardcoded details).
   - If payment hasn't been uploaded or needs updating, students can upload/attach their receipt directly on `/status`.
   - Once **Approved** (or **Added to VIP Group**), `/status` unlocks the **VIP Paid Members WhatsApp Group** link, the full **Course Guide PDF** download, and a direct button to sign into `/portal`.

### Other Public & Student Features
- **Dedicated Course Catalog (`/courses`):** Filterable catalog with live waitlist signup for upcoming tracks.
- **Interactive Multi-Stage Python Quiz (`/quiz`):**
  - **4 Difficulty Stages** (50+ questions each, **205 total questions**): Stage 1 (Foundations), Stage 2 (Loops & Collections), Stage 3 (OOP & Files), Stage 4 (Advanced & APIs).
  - **20 Questions Per Round** (configurable by admin) with a **Start Stage Challenge** lobby, per-question persistent `30s` countdown timer (does not reset when clicking Previous/Next; turns red & enlarges at `5..1s`), automatic monospace code formatting on Python questions (uniform plain text on options), streak counter, custom background music loop + 4 sound effects, encouraging voiceover + falling 3D paper confetti on completion, **Take Another Quiz** (fresh 20-question set), and **Share Challenge / Share My Score** links (`?stage=X&seed=Y`) that let friends play the exact same 20 questions.
- **Student Learning Portal (`/portal`):**
  - Sign-in gate using **Tracking ID** + **Email or Phone** (only unlocked for `Approved` or `Added to VIP Group` students; includes a top callout banner on login pointing new visitors to `/register` and `/status`).
  - Once signed in, public marketing headers/banners/footers hide so students get a full-screen portal with a collapsible/pinnable desktop sidebar and fixed mobile slide-over drawer:
    1. **Dashboard:** Progress summary, current week, admin announcements, and recent instructor feedback.
    2. **My Curriculum:** Week 1–8 modules with completion checkboxes and lesson summaries.
    3. **Video Classroom:** Embedded YouTube lessons (synced from Admin) and instructor lesson notes.
    4. **Student Notepad:** Per-lesson persistent study notes saved per student.
    5. **Python Code Lab:** In-browser Pyodide Python editor (expandable fullscreen) with auto-saved drafts, live execution output, and **Submit Code to Instructor** button.
    6. **Assignments & Status:** Shows submission review status (`Draft`, `Submitted`, `Reviewed`, `Passed`, `Needs Revision`) and instructor feedback.

---

## 2. ADMIN DASHBOARD

Accessible via `/miraadmintymz` (and `/admin`). Protected by admin username/password login (`/api/admin/login`), issuing a Bearer token stored in `localStorage`.

### Main Admin Sections
1. **Overview Tab:** High-level KPIs (total registrations, active vs. archived, pending/under-review/approved/declined counts, category breakdown, and revenue figures).
2. **Registrations Tab (Core Student Management):**
   - Search by name, email, phone, or Tracking ID; filter by **Status** (`All`, `Pending Payment`, `Under Review`, `Approved`, `Declined`, `Added to VIP Group`, `Archived`) and **Category** (`UNIBEN`, `School`, `General`).
   - **Actions per Student:**
     - **Inspect Payment Receipt & Admission Letter:** Opens a preview modal showing uploaded receipt image/PDF (signed URL) and UNIBEN document.
     - **Approve / Mark Under Review / Decline / Add to VIP Group:** Updates student status in Supabase (approving unlocks `/portal`, VIP group link, and Course Guide PDF).
     - **Edit Student Details:** Edit name, contact, category, school, or fee amount.
     - **Archive / Restore / Permanent Delete:** Soft-archive test/old records (separating them from active revenue) or permanently delete them.
   - **Refresh Data Button:** Manually re-fetches the latest registrations, schools, and settings from Supabase without reloading the page.
3. **Schools Tab (Partner Secondary Schools):**
   - Add, enable/disable, edit, and configure partner schools (name, area/address, **Access Code**, and payment method: `bank_transfer` with custom bank/account details, `school_office` with office payment instructions, or `pending`).
   - Changes immediately sync to `/register` and `/status`.
4. **LMS, Portal & Quiz Tab (`AdminLmsPanel`):**
   - **Lessons Sub-Tab:** Edit Week 1–8 titles, summaries, YouTube URLs (auto-extracts video ID and syncs to `/portal` Video Classroom), lesson notes, assignment title/prompt, and starter Python code.
   - **Submissions Sub-Tab:** View student-submitted Python code and console output; write feedback and mark as **Passed**, **Reviewed**, or **Needs Revision**; or use **Clear Review / Undo** and **Delete Submission** to clear test reviews.
   - **Catalog & Announcements Sub-Tab:** Toggle courses between *Available* and *Coming Soon*, post/delete Student Portal announcements, and view upcoming course **Waitlist Signups**.
   - **Quiz & Poll Manager Sub-Tab:** Filter questions by **Stage 1–4**, add/edit/delete questions (with Stage, Options A–D, Correct Option, Points, Topic, Explanation), change **Questions Displayed Per Quiz Round** (`10`–`50`, default `20`), and copy the `/quiz` share link.
5. **Settings Tab (Fees, Promo & Bank Details):**
   - Control global tuition fees (UNIBEN regular & discounted fee, School fee, General fee), promo active toggle, limited seat counter, promo expiration date/countdown, default bank transfer account details, and VIP WhatsApp group link.

### How Statistics & Revenue Are Calculated
- Calculated server-side in `/api/admin/registrations` across non-archived registrations:
  - **Total Revenue:** Sum of fees for verified paid students (`Approved` + `Added to VIP Group`).
  - **Under Review Potential:** Sum of fees for `Under Review` registrations awaiting verification.
  - **Expected Revenue:** Total potential tuition across active registrations.

---

## 3. CONNECTIONS AND SYSTEM WORKFLOW

- **Frontend → Next.js API Routes (`/api/*`):**
  - Public forms (`/register`, `/status`, `/courses`, `/quiz`) and authenticated dashboards (`/portal`, `/miraadmintymz`) call Next.js App Router API endpoints.
- **Supabase (Primary Live Database & File Storage):**
  - **Database Tables:** Stores student `registrations` (including Tracking ID, category, school, fee, status, receipt paths, and timestamps), plus academy `settings` and partner `schools` configuration.
  - **Supabase Storage (`receipts` bucket):**
    - Stores uploaded student payment receipts and UNIBEN admission documents, served securely via short-lived signed URLs in Admin.
    - Also stores `lms_state.json` (courses, Week 1–8 lessons/YouTube links, student progress checkboxes, student notepads, code drafts/submissions, announcements, waitlists, and the 205-question 4-stage quiz bank + round-size setting).
- **Optional Python FastAPI Backend (`backend/`):**
  - `/api/lms/[...path]` checks if `FASTAPI_URL` / `NEXT_PUBLIC_FASTAPI_URL` is configured. If set, it proxies LMS requests to the FastAPI backend; otherwise (current Vercel production setup), Next.js executes the LMS logic directly against Supabase `lms_state.json`.
- **External Integrations & Browser Runtime:**
  - **Vercel:** Hosts the Next.js application and static audio assets (`public/audio/*`).
  - **Pyodide (CDN):** Runs real Python 3 (`random`, `math`, `numpy`, etc.) directly inside the user's browser for both the Homepage Hero IDE and `/portal` Code Lab.
  - **YouTube Embeds:** Used inside `/portal` Video Classroom for approved students.
  - **WhatsApp (`wa.me`):** Prefilled admissions chat links and VIP group invite links.
  - **Browser Web Audio / SpeechSynthesis:** Powers `/quiz` audio effects, beat-reactivity, and completion voiceover.

---

## 4. CURRENT STATE AND PROBLEMS

### Completely Functional
- Public homepage, course catalog, waitlist signups, and interactive Pyodide IDE (with fullscreen portal modal).
- 3-category registration (`/register`), school access-code pricing, receipt upload (`/api/upload-receipt`), and live status tracking (`/status`).
- Admin login, registration management (approve/decline/edit/archive/delete), receipt viewing, school configuration, promo/fee settings, and LMS/Quiz/Submission management (including Undo/Delete review).
- Student Portal (`/portal`) authentication, curriculum progress, YouTube video classroom, student notepad, Pyodide lab + code submission, and fixed mobile slide-over drawer.
- 4-stage, 205-question `/quiz` with 20-question seeded sharing, anti-hack per-question timers, all 5 uploaded audio tracks, beat-synced UI, and confetti celebration.

### Partially Functional / Architectural Caveats
- **LMS Persistence in `lms_state.json`:** LMS data (lessons, notes, submissions, quiz bank, waitlist) is currently stored in a single JSON file (`lms_state.json`) in Supabase Storage rather than normalized SQL tables. This works cleanly at current cohort scale, but under heavy concurrent writes (many students saving notes/code at the exact same second), a single JSON file could experience last-write-wins overwrites.
- **FastAPI Backend (`backend/`):** Exists in the repository for hybrid/Python-backend architecture, while Vercel production currently runs seamlessly via the Next.js `/api/lms/[...path]` Supabase fallback because `FASTAPI_URL` is not required for Vercel-only hosting.
- **Quiz Audio Autoplay:** Browsers block unmuted audio autoplay before user interaction; `/quiz` attempts immediate playback and falls back to unlocking on the very first tap/click anywhere on the page.

### Unfinished / Future Enhancements (Not Blocking Current Launch)
- Automated payment gateway integration (currently manual bank transfer + receipt upload + admin verification).
- Automated email/WhatsApp notifications when a student is approved (currently students check `/status` or are contacted manually).
- Migrating `lms_state.json` to dedicated Supabase Postgres tables if concurrent student volume grows significantly.

---

## 5. PROJECT VISION AND DEVELOPMENT CONTEXT

- **Main Purpose:** Transform MiraTymz Programming Academy from an informational registration site into a complete **Python Learning Academy & Student Portal**—attracting beginners via an interactive homepage IDE and gamified `/quiz`, converting them via `/register` (UNIBEN, Secondary Schools, General Public), and delivering an 8-week structured curriculum inside `/portal`.
- **Key Design & Technical Decisions Established:**
  - **Single Consistent Layout Tree in `SiteShell`:** On `/portal`, never swap root JSX wrappers when toggling public chrome on sign-in, or React will unmount/remount the portal in a loop.
  - **React Portals for Fullscreen IDEs:** Fullscreen code editors use `createPortal(..., document.body)` with `z-[9999]` so sticky navbars never cover them.
  - **Strict Access Gating:** Paid course guides, YouTube class recordings, and `/portal` remain gated behind admin payment approval.
  - **Anti-Hint & Anti-Cheat Quiz Rules:** Answer options use uniform plain formatting (code formatting is applied to questions only), and per-question timers persist across Previous/Next navigation.
  - **Seasonal Theme Guard:** Christmas snowflakes and Santa caps automatically disable after December 30 (`isChristmasPeriod()`).
- **Important Guidance for the Next Developer / AI:**
  - Preserve existing `/register`, `/status`, `/portal`, `/quiz`, and `/miraadmintymz` flows without breaking backward compatibility with existing Supabase `registrations` rows or `lms_state.json` data.
  - Always verify `npm run build` passes before pushing to `main` (Vercel auto-deploys from `main`).
