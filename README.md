<div align="center">

# YATRA AI

### Grounded Career Intelligence, Canonical 50-Question Mock Interviews & Smartphone Stereoscopic VR

[![Live Production](https://img.shields.io/badge/Render-Live%20Production-00E5A0?style=for-the-badge&logo=render&logoColor=0B0F17)](https://yatranewww.onrender.com/)
[![Commit](https://img.shields.io/badge/Verified%20Commit-48da496-38BDF8?style=for-the-badge&logo=git&logoColor=white)](https://github.com/soniya-a/yatranewww/commit/48da496c32ad441aa11dae4a1b83ff8c88efbe8a)
[![Stack](https://img.shields.io/badge/React%2019%20%7C%20Express%20%7C%20Neon%20PG-6366F1?style=for-the-badge&logo=typescript&logoColor=white)](./SYSTEM_DESIGN.md)
[![Taxonomy](https://img.shields.io/badge/ESCO%20v1.2.1-3%2C043%20Roles%20%7C%2013%2C960%20Skills-F59E0B?style=for-the-badge&logo=postgresql&logoColor=white)](https://esco.ec.europa.eu/)
[![VR](https://img.shields.io/badge/WebXR%20%2B%20Cardboard%20Stereo-A--Frame%20%2B%20Three.js-EC4899?style=for-the-badge&logo=webxr&logoColor=white)](./src/components/VRScene.tsx)
[![Vision](https://img.shields.io/badge/MediaPipe-FaceLandmarker%20On--Device-10B981?style=for-the-badge&logo=google&logoColor=white)](./src/lib/interview/behaviorObserver.ts)

**From raw resume to verified ESCO skill-gap graph, 50-question domain-pure interviews, stereoscopic smartphone VR, transparent monitoring, rubric scoring, and a 3-phase adaptive roadmap.**

[Live App](https://yatranewww.onrender.com/) • [System Design](./SYSTEM_DESIGN.md) • [Architecture Diagram](#system-architecture) • [Quickstart](#local-development) • [Verified Test Evidence](#verified-test-results) • [Limitations](#known-limitations)

</div>

---

## Why YATRA AI Exists

Generic LLM interview wrappers suffer from four engineering failures: hallucinated job skills, cross-domain question drift (asking civil or mechanical engineers React trivia), synthetic confidence scores, and zero persistence isolation.

**YATRA AI (`Newyatra AI`)** replaces black-box prompting with deterministic scaffolding backed by live databases and explicit fallback guarantees:

- **Deterministic Taxonomy Grounding:** Matches candidate skills against **3,043 ESCO v1.2.1 occupations**, **13,960 skills**, and **126,051 occupation–skill relations** in **Neon PostgreSQL**.
- **Domain-Pure 50-Question Canonical Sets:** Generates 5 structured rounds (10 questions each) across engineering domains with item-level provenance (`QUESTION_BANK`, `REPORTED`, `ESCO_DERIVED`) and strict non-software filtering.
- **One Canonical Pipeline for Normal & VR:** Seamlessly switch modes mid-attempt with shared state, or start fresh after a completed interview from `Q001` with a unique `sessionId`.
- **Smartphone Headset Stereoscopic VR:** Original **Mr. Vinodh** executive office scene supporting desktop 3D, mobile fullscreen landscape fallback, native WebXR `immersive-vr`, and custom WebGL **Cardboard split-viewport stereo rendering** with Bluetooth Gamepad / keyboard locomotion.
- **Privacy-Preserving Browser Monitoring:** Real-time local `@mediapipe/tasks-vision` `FaceLandmarker` inference in browser memory — zero video frames uploaded, zero emotion/cheating labels, zero impact on technical marks, and automatic occlusion handling inside VR headsets.

---

## Core Subsystems

| Subsystem | Implementation & Key Files | Highlights |
| :--- | :--- | :--- |
| **Identity & Session Security** | `@clerk/react`, `@clerk/express`, HMAC guest tokens ([server.ts](./server.ts), [src/lib/auth.ts](./src/lib/auth.ts)) | Clerk JWT verification via `verifyToken()`, 24-hour HMAC-SHA256 `yatra_gst.*` guest tokens via `crypto.timingSafeEqual`, zero-trust ownership checks (`401`/`403` IDOR protection). |
| **Cloud Database & Fallbacks** | Neon PostgreSQL (`neondb`) via `pg` ([src/lib/localPostgres.ts](./src/lib/localPostgres.ts), [src/lib/appPersistence.ts](./src/lib/appPersistence.ts)) | Hosts read-only `esco_raw` taxonomy schema plus 5 `public.yatra_*` app tables; falls back cleanly to local JSON caches if local PostgreSQL lacks DDL permissions. |
| **Resume & OCR Extraction** | `pdfjs-dist`, `mammoth`, `tesseract.js` ([src/lib/pdfParser.ts](./src/lib/pdfParser.ts), [src/lib/resume/ocrFallback.ts](./src/lib/resume/ocrFallback.ts)) | Parses PDF, DOCX, TXT, and scanned image resumes with multi-column extraction and deterministic regex fallback if Gemini times out. |
| **ESCO Skill & Career Engine** | Normalized aliases, ESCO lookup & ISCO-08 tiering ([src/lib/skillNormalizer.ts](./src/lib/skillNormalizer.ts), [src/lib/escoMatcher.ts](./src/lib/escoMatcher.ts), [src/lib/careerRanker.ts](./src/lib/careerRanker.ts)) | Deterministic scoring formula combining direct ESCO matches (`10 pts`), bridged engineering skills (`7 pts`), coverage (`% * 0.5`), and ISCO-08 tier (`15`/`10`/`5` pts); Adzuna live job feed support. |
| **Gemini AI & Resilience** | `@google/genai` + Model Chain + Circuit Breaker ([src/lib/geminiConfig.ts](./src/lib/geminiConfig.ts)) | Ordered failover chain (`gemini-3.5-flash-lite` ↔ `gemini-3.1-flash-lite` ↔ `gemini-3.6-flash`), Live audio (`models/gemini-2.5-flash-native-audio-latest`) via short-lived tokens (`POST /api/interview/live-token`), 5–30s cooldown breaker. |
| **50-Question Pipeline** | Canonical engine & ESCO retriever ([src/engine/questionEngine.ts](./src/engine/questionEngine.ts), [src/engine/curatedQuestionBank.ts](./src/engine/curatedQuestionBank.ts), [src/engine/escoRetriever.ts](./src/engine/escoRetriever.ts)) | 5 rounds × 10 slots (Group Discussion, Aptitude/MCQ, Coding/Technical, HR/Behavioral, Project Deep Dive); deduplicated; shared across Normal and VR; domain-locked for Civil, Mechanical, Electrical, ECE, Data, and Software. |
| **VR Room & Cardboard Stereo** | A-Frame + Three.js `StereoCamera` + Gamepad API ([src/components/VRScene.tsx](./src/components/VRScene.tsx)) | Preserved Mr. Vinodh boardroom, scissored left/right eye viewports (`eyeSep = 0.064m`), optional barrel lens distortion shader pass, `deviceorientation` look tracking, Bluetooth gamepad (`WASD`/snap-turn/buttons), and `Exit Headset` controls. |
| **On-Device MediaPipe Observer** | `@mediapipe/tasks-vision` `FaceLandmarker` ([src/lib/interview/behaviorObserver.ts](./src/lib/interview/behaviorObserver.ts)) | ~8 FPS (`120ms` throttle), GPU-then-CPU delegate, temporal debouncing (`2.5s` face missing, `1.0s` multi-face, `1.8s` sustained head pose), separate `DETECTION_ERROR` counter, VR occlusion pause, strict `sessionId` isolation. |
| **Assessment & Roadmap** | Rubric scorer + Zod 3-phase generator ([src/engine/assessmentEngine.ts](./src/engine/assessmentEngine.ts), [src/engine/roadmapEngine.ts](./src/engine/roadmapEngine.ts), [src/components/CareerRoadmapView.tsx](./src/components/CareerRoadmapView.tsx)) | Transparent mark sum rubric, explicit unanswered vs incorrect distinction, evidence-gated communication scoring, Zod-validated `phase_0_3` / `phase_3_6` / `phase_6_9` adaptive roadmap strictly scoped by `(user_id, company, role)`. |

---

## System Architecture

```mermaid
flowchart LR
    U["Candidate Browser\nReact 19 • Tailwind v4 • A-Frame/WebXR"] -->|"Clerk JWT / Signed Guest Token"| API["Express API Server\nserver.ts -> dist/server.cjs"]
    U -->|"Local Video Frames (~8 FPS)"| MP["MediaPipe FaceLandmarker\nGPU / CPU WASM (In-Memory Only)"]
    U <-->|"Ephemeral Token WebSocket"| GL["Gemini Live Audio\nCharon / Native Audio"]

    API -->|"verifyToken / HMAC"| AUTH["Zero-Trust Auth & Ownership Guard"]
    API -->|"Read-Only Taxonomy Queries"| ESCO[("Neon PostgreSQL\nesco_raw: 3,043 Roles / 13,960 Skills")]
    API -->|"Sessions, Reports, Roadmaps"| DB[("Neon PostgreSQL\npublic.yatra_* Tables")]
    API -->|"Failover + Circuit Breaker"| GEM["Gemini Flash API Chain\n+ Deterministic Fallbacks"]
    API -->|"Live Vacancies"| ADZ["Adzuna Jobs API"]
```

### Question & Session Lifecycle

```mermaid
sequenceDiagram
    participant C as Client (Normal / VR)
    participant S as Express + QuestionEngine
    participant N as Neon PostgreSQL

    C->>S: POST /api/interview/generate-canonical-set
    S->>N: Query esco_raw occupation skills + persist yatra_question_sets
    S-->>C: 50 Domain-Verified Questions (5 rounds x 10 slots)

    alt Existing Session Unfinished (is_completed = false)
        C->>S: Switch Mode (Normal <-> VR)
        S-->>C: Resume same sessionId, index & saved answers
    else Existing Session Completed (is_completed = true)
        C->>S: Launch New Interview
        S-->>C: Start fresh SES_... at Q001 (old report intact)
    end

    C->>S: POST /api/interview/grade (explicit sessionId)
    S->>N: Persist yatra_assessment_reports
    C->>S: POST /api/roadmap/generate -> GET /api/roadmap/latest?company=...&role=...
    S->>N: Store & retrieve scoped 3-phase Career Roadmap
```

---

## Live Production Status (Commit `48da496`)

| Verification Check | Observed Live Result |
| :--- | :--- |
| **`GET /api/health`** | `{"status":"ok","commit":"48da496c32ad441aa11dae4a1b83ff8c88efbe8a","branch":"main","service":"yatranewww"}` |
| **`GET /api/health/db`** | `{"status":"connected"}` (Neon `neondb`) |
| **`GET /api/esco/status`** | `20` tables, `3,043` occupations, `13,960` skills, `126,051` relations |
| **Live 50-Question Smoke (`Structural Engineer`)** | `200 OK`, `50` questions, `0` software contamination matches |
| **Live Strict Roadmap Scoping** | `POST /api/roadmap/generate` (`200`), matching query returns `Structural Engineer` / `Larsen & Toubro`; mismatched query (`Amazon` / `Software Engineer`) returns `{"roadmap":null}` |

---

## Verified Test Results

All suites below were executed directly against the final code on commit `48da496`:

| Suite | Scope Verified | Result |
| :--- | :--- | :--- |
| **Typecheck & Build** | `npm run lint` (`tsc --noEmit`) & `npm run build` (Vite + `esbuild server.ts`) | **Passed** (`exit 0`, `dist/server.cjs` `798.3kb`) |
| **End-to-End Backend Suite** ([tests/test_upgrade_e2e.ts](./tests/test_upgrade_e2e.ts)) | 5 engineering roles, Normal/VR score parity (`6%` vs `6%`), wrong/unanswered/communication rubric guards, forged JWT `401` & cross-guest IDOR `403`, report reload, Gemini + DB failure resilience | **Passed** (`5893ms`) |
| **7-Role 50-Question Domain Audit** | `Structural`, `Civil`, `Mechanical Design`, `Electrical`, `Embedded Systems`, `Data Analyst`, `Software` | **50/50 questions** per role (`10` per round); `0` web/IT curated bank leaks across non-software roles (`Embedded` `Q041` matched `GIT` inside an authentic ESCO `embedded systems software developer` skill description) |
| **Monitoring & Mobile VR Suite** ([tests/monitoring_and_mobile_vr.spec.ts](./tests/monitoring_and_mobile_vr.spec.ts)) | Online MediaPipe (`FACE_PRESENT`, `MULTIPLE_FACES`, `FACE_MISSING`, `TAB_HIDDEN`, `CAMERA_DISCONNECTED`), denied-permission unmonitored mode, `844×390` Cardboard stereo split-screen (`leftViewport: [0,0,422,390]`, `rightViewport: [422,0,422,390]`), WebXR VR occlusion, strict session isolation, emulated Gamepad navigation, completed→fresh Normal/VR reset & unfinished mode switch | **8/8 Passed** (`1.9m`) |
| **VR Acceptance Suite** ([tests/vr_interview_acceptance.spec.ts](./tests/vr_interview_acceptance.spec.ts)) | Restored `mr-vinodh.png` avatar, Gemini Live `Charon` endpoint, canonical session progression, mic denial & echo guard, room/desk geometry, desktop fallback, `Enter VR Headset` Cardboard toggle & clean exit | **7/7 Passed** (`46.7s`) |
| **Normal Voice Flow Suite** ([tests/normal_voice_interview.spec.ts](./tests/normal_voice_interview.spec.ts)) | Ephemeral live token security (permanent key never sent to browser), queue & `Q001` → `Q002` persistence | **1/1 Passed** (`27.8s`) |

> [!NOTE]
> Playwright tests ran in Chromium using emulated mobile viewports (`844×390`), synthetic webcam streams, and mocked Gamepad/WebXR APIs (`VERIFY_ONLINE_MEDIAPIPE=1`). Sequential per-spec execution passed **16/16 (`exit 0`, `3m19s`)**. *(An earlier single-invocation run of all 16 specs passed 16/16 assertions in `14.4m` before hitting a post-suite Chromium worker teardown timeout, which resolved cleanly when run per spec.)*

---

## Local Development

### Prerequisites
- **Node.js** `20+` (tested on Windows & Linux Render runtime)
- **PostgreSQL** (`DATABASE_URL` pointing to Neon or local PG with the `esco_raw` taxonomy schema)
- **API Keys:** Clerk (`CLERK_SECRET_KEY`, `VITE_CLERK_PUBLISHABLE_KEY`), Google Gemini (`GEMINI_API_KEY`)

### Environment Variables (`.env.local` or Render Env)

```env
PORT=3000
NODE_ENV=development

# Database (Neon PostgreSQL hosting esco_raw + public.yatra_* tables)
DATABASE_URL=postgresql://user:password@host/neondb?sslmode=require

# Authentication (Clerk + Signed Guest Fallback)
CLERK_SECRET_KEY=sk_test_...
VITE_CLERK_PUBLISHABLE_KEY=pk_test_...
# Optional dedicated HMAC secret for signed guest tokens (falls back cleanly if unset)
GUEST_SESSION_SECRET=replace_with_random_hex

# Generative AI (Gemini API — key stays server-side only)
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-3.6-flash

# Optional Live Job Feed & Web Enrichment
ADZUNA_APP_ID=
ADZUNA_APP_KEY=
TAVILY_API_KEY=
```

> **Legacy Notice:** `@supabase/supabase-js` remains installed in `package.json` with inactive compatibility wrappers in `src/lib/supabase.ts` and `src/lib/supabaseServer.ts`. Supabase is **not active or required** in Render production (`isSupabaseConfigured` evaluates to `false` unless explicitly configured with live non-default credentials).

### Commands

```bash
# Install dependencies
npm install

# Run Express API + Vite dev server on http://localhost:3000
npm run dev

# Static typecheck & full production bundle (client + dist/server.cjs)
npm run lint
npm run build
npm start

# Backend functional & resilience suite
npx tsx tests/test_upgrade_e2e.ts

# Browser Playwright suites (run with server active on port 3000)
npx playwright test tests/monitoring_and_mobile_vr.spec.ts tests/vr_interview_acceptance.spec.ts tests/normal_voice_interview.spec.ts
```

---

## Known Limitations

1. **No Physical Hardware Verification Yet:** Desktop 3D, mobile landscape (`844×390`), Cardboard stereoscopic viewports, orientation permissions, WebXR occlusion, and Gamepad controls are verified in Chromium emulation only — not on physical smartphone VR headset mounts or physical Bluetooth joysticks.
2. **No Live Code Execution Sandbox:** Coding submissions report `sandbox_available: false` and are evaluated via static syntax/complexity rubrics (`static_ast_and_complexity_rubric`), not compiled or executed against runtime unit tests.
3. **Monitoring Boundaries:** MediaPipe runs on-device to log face presence, multi-face detection, sustained head orientation, and hardware/tab events; it cannot detect external phones, secondary monitors, or plagiarism, and never alters technical interview scores.
4. **Concurrency & Scale Unbenchmarked:** Single-node in-memory caches supplement Neon PostgreSQL, and multi-user concurrent load/latency under Render free-tier constraints has not been load-tested.
5. **Local PostgreSQL DDL Fallback:** Local PostgreSQL roles lacking `CREATE TABLE` privileges on schema `public` automatically fall back to local JSON/in-memory persistence (`canonicalSetsCache.json`, `interviewSessionsCache.json`, `interviewReportsCache.json`); production Neon (`neondb`) stores durable records cleanly.
6. **Legacy Code Artifacts & Repo Hygiene Notes:**
   - Unused `supabase*` helpers, `src/lib/ai/openaiProvider.ts`, and `scratch/` diagnostic scripts remain in the repository alongside active code.
   - Sample PDF/fixture assets (`public/assets/soniyaj resumee.pdf`) and older specs (`tests/phase2_acceptance.spec.ts`) are retained for existing resume-upload tests and should be anonymized/replaced if distributing strictly synthetic repository snapshots.
