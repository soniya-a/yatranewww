# YATRA AI — System Design & Architecture Specification

**Baseline Verified Commit:** `48da496c32ad441aa11dae4a1b83ff8c88efbe8a` (`48da496`)  
**Production Service:** `https://yatranewww.onrender.com/` (Render Node Web Service `yatranewww`)  
**Runtime Identity:** YATRA AI / `Newyatra AI` (Interviewer Avatar: **Mr. Vinodh**)

---

## 1. Architectural Overview & Technology Stack

YATRA AI is a full-stack TypeScript web platform built on a modular React 19 single-page client and an Express.js backend compiled with `esbuild`. It separates **deterministic domain grounding** (ESCO v1.2.1 PostgreSQL queries, alias normalization, rubric arithmetic, Zod schema checks, and MediaPipe geometry) from **generative AI personalization** (Gemini Flash and Gemini Live audio).

### Verified Runtime Stack (`package.json`, `index.html`, `render.yaml`)

| Layer | Technology | Version / Runtime Config | Primary Source Files |
| :--- | :--- | :--- | :--- |
| **Frontend UI** | React, TypeScript, Vite, Tailwind CSS v4, Motion | `react@19.0.1`, `vite@6.2.3`, `@tailwindcss/vite@4.1.14`, `react-router-dom@7.15.0` | `src/App.tsx`, `src/pages/Home.tsx`, `src/pages/Interview.tsx` |
| **Code Editor UI** | Monaco Editor | `@monaco-editor/react@4.7.0` | `src/pages/Interview.tsx` |
| **3D / Stereo VR** | A-Frame, Three.js, WebXR, Gamepad API | `index.html` loads A-Frame `1.4.2` + `aframe-extras@7.4.0`; `package.json` includes `aframe@1.8.0`, `three@0.185.0` | `src/components/VRScene.tsx` |
| **Browser Vision** | MediaPipe Tasks Vision (`FaceLandmarker`) | `@mediapipe/tasks-vision@^1.0.1` (WASM GPU/CPU delegate) | `src/lib/interview/behaviorObserver.ts` |
| **Backend Server** | Node.js, Express, esbuild, tsx | `express@4.22.2`, `esbuild@0.28.0`, `tsx@4.21.0`, `zod@4.6.5` | `server.ts` → `dist/server.cjs` |
| **Authentication** | Clerk Auth + Signed Guest HMAC | `@clerk/react@^6.19.0`, `@clerk/express@^2.1.92` | `server.ts`, `src/lib/auth.ts`, `src/main.tsx` |
| **Database** | Neon PostgreSQL (`neondb`) | `pg@8.23.1` (SSL, IPv4-first DNS priority) | `src/lib/localPostgres.ts`, `src/lib/appPersistence.ts` |
| **AI & Speech** | Google GenAI SDK + Web Speech API fallback | `@google/genai@^3.6.1`, `GEMINI_MODEL=gemini-3.6-flash` | `src/lib/geminiConfig.ts`, `src/lib/geminiLiveClient.ts` |
| **Document Ingestion** | PDF.js, Mammoth, Tesseract OCR | `pdfjs-dist@6.3.289`, `mammoth@1.12.3`, `tesseract.js@7.0.0` | `src/lib/pdfParser.ts`, `src/lib/resume/*` |
| **Job Listings** | Adzuna Jobs REST API | Native `fetch` (`ADZUNA_APP_ID`, `ADZUNA_APP_KEY`) | `src/lib/jobs/adzunaProvider.ts` |
| **Automated Tests** | Playwright + `tsx` E2E runner | `@playwright/test@^1.63.0` | `tests/*.spec.ts`, `tests/test_upgrade_e2e.ts` |

> **Inactive Legacy Modules:** `@supabase/supabase-js@2.112.4` (`src/lib/supabase.ts`, `src/lib/supabaseServer.ts`) and `openai@7.13.0` (`src/lib/ai/openaiProvider.ts`) are retained for compatibility but are **not active in production Render** (`isSupabaseConfigured` resolves to `false`; no Supabase/OpenAI runtime dependency).

### End-to-End Component Diagram

```mermaid
flowchart TB
    subgraph Client ["Browser Client Tier"]
        Home["Home / Candidate Dashboard\nResume Upload • ESCO Career Match • Role Picker"]
        Int["Interview Orchestrator (src/pages/Interview.tsx)\nNormal Queue + Voice + Code Editor"]
        VR["VRScene.tsx (A-Frame + THREE.StereoCamera)\nDesktop 3D | Mobile Landscape | Cardboard Stereo | WebXR"]
        Obs["BehaviorObserver (@mediapipe/tasks-vision)\nOn-Device FaceLandmarker (~8 FPS)"]
        RoadmapUI["CareerRoadmapView.tsx\nScoped 3-Phase Growth Tracker"]
    end

    subgraph Server ["Express API Tier (server.ts)"]
        AuthMW["authenticate + resolveVerifiedRequestUser\nClerk verifyToken() + HMAC yatra_gst.*"]
        Health["/api/health (Commit Metadata) & /api/health/db"]
        EscoAPI["ESCO Matcher & Career Ranker\n/api/skills/normalize, /api/esco/match, /api/career/rank"]
        QEngine["Canonical Question Engine\n50-Question Set & Session Ownership"]
        Eval["Assessment Engine (/api/interview/grade & /monitor-report)"]
        RMGen["Roadmap Engine (/api/roadmap/generate & /latest)"]
    end

    subgraph Data ["External Services & Persistence"]
        Neon[("Neon PostgreSQL (neondb)\nesco_raw + public.yatra_*")]
        Gemini["Google Gemini API\n3.5-flash-lite / 3.1-flash-lite / 3.6-flash\n+ 2.5-flash-native-audio-latest"]
        Adzuna["Adzuna REST API"]
    end

    Home --> AuthMW
    Int --> AuthMW
    Int <--> VR
    Int --> Obs
    RoadmapUI --> AuthMW

    AuthMW --> EscoAPI --> Neon
    AuthMW --> QEngine --> Neon
    AuthMW --> Eval --> Neon
    AuthMW --> RMGen --> Neon
    Home --> Adzuna

    QEngine --> Gemini
    Eval --> Gemini
    RMGen --> Gemini
    Int <-->|"Ephemeral Token (/api/interview/live-token)"| Gemini
```

---

## 2. Authentication, Identity & Zero-Trust Ownership

1. **Clerk Session Authentication (`@clerk/express` + `@clerk/react`):**
   - `GET /api/auth/config` exposes the public publishable key (`VITE_CLERK_PUBLISHABLE_KEY` / `CLERK_PUBLISHABLE_KEY`) so production builds resolve runtime keys safely without exposing `CLERK_SECRET_KEY`.
   - `POST /api/auth/signup` registers accounts server-side via the Clerk Backend API (`https://api.clerk.com/v1/users` and `sign_in_tokens`).
   - Backend requests pass `Authorization: Bearer <token>`, verified by `resolveVerifiedRequestUser()` (`server.ts:1231`) using `verifyToken(token, { secretKey: clerkSecretKey, clockSkewInMs: 60000 })`.
2. **Signed Ephemeral Guest Tokens:**
   - Unauthenticated users mint 24-hour HMAC-SHA256 guest tokens via `POST /api/auth/guest-token`:
     - Format: `yatra_gst.<base64url(payload)>.<hmac_sha256_hex>` signed by `GUEST_SESSION_SECRET` (or `CLERK_SECRET_KEY` / `SUPABASE_SERVICE_ROLE_KEY` / ephemeral secret fallback).
     - Verified in constant time via `crypto.timingSafeEqual`.
3. **API Key Isolation:**
   - `GEMINI_API_KEY` never leaves the server. `GET /api/config/gemini` explicitly returns `403`.
   - Live browser voice streaming requests a short-lived constrained access token (`uses: 200`) from `POST /api/interview/live-token`.
4. **Zero-Trust Session & Report Ownership (`checkSessionOwnership`, `getAssessmentReport`, `getAssessmentReportBySession`):**
   - Authenticated records require `context.requesterUid === owner.user_id && !context.isGuest` (rejects forged JWTs with `401` and cross-user reads with `403`).
   - Guest sessions and reports require matching `guest_<ts>_<hex>` UID or high-entropy server-generated `session_token` (`crypto.randomBytes(32)`) within `GUEST_SESSION_MAX_AGE_MS` (`24h`).
   - Monitoring logs (`POST /api/interview/grade`) are only hydrated from server storage when an explicit, ownership-verified `sessionId` matching `questionSetId` is supplied — never by `questionSetId` alone.

---

## 3. Database Schema & Persistence Architecture (`Neon PostgreSQL`)

Connection management in `src/lib/localPostgres.ts` configures `dns.setDefaultResultOrder('ipv4first')`, TLS SSL for Neon hosts, pool size `max: 20`, `idleTimeoutMillis: 30000`, and `connectionTimeoutMillis: 15000`.

### 3.1 Read-Only Taxonomy Schema (`esco_raw`)
Verified live via `GET /api/esco/status`:
- **`esco_raw.occupations_en`**: `3,043` ESCO occupations (concept URIs, `preferredlabel`, ISCO-08 group/code).
- **`esco_raw.skills_en`**: `13,960` ESCO skills (`concepturi`, `preferredlabel`, newline-delimited `altlabels`).
- **`esco_raw.occupationskillrelations_en`**: `126,051` occupation–skill edges linking essential and optional skills.

### 3.2 Durable Application Tables (`public.yatra_*` via `src/lib/appPersistence.ts`)

| Table | Primary Key | Stored Columns & Purpose |
| :--- | :--- | :--- |
| `public.yatra_question_sets` | `set_id TEXT` | `user_id`, `company`, `role`, canonical 50-question `payload JSONB`, `created_at` |
| `public.yatra_interview_sessions` | `session_id TEXT` | `user_id`, `question_set_id`, `session_token`, state/answers/telemetry `payload JSONB`, `updated_at` (indexed by `question_set_id, updated_at DESC`) |
| `public.yatra_assessment_reports` | `report_id TEXT` | `session_id`, `user_id`, `company`, `role`, `overall_score`, scorecard & monitoring `payload JSONB`, `created_at` (indexed by `user_id` & `session_id`) |
| `public.yatra_career_roadmaps` | `id SERIAL` | `user_id`, `company`, `role`, 3-phase `payload JSONB`, `generated_at` (indexed by `user_id, generated_at DESC`) |
| `public.yatra_candidate_contexts` | `user_id TEXT` | Normalized shared candidate context `payload JSONB`, `updated_at` |

### 3.3 Persistence Fallback Behavior
In local Postgres environments where the role lacks DDL grants (`permission denied for schema public`), `ensureAppTables()` disables DB writes cleanly and falls back to server memory + JSON files (`src/data/canonicalSetsCache.json`, `interviewSessionsCache.json`, `interviewReportsCache.json`). In production Neon (`neondb`), all five `public.yatra_*` tables operate natively.

---

## 4. Gemini AI Orchestration & Resilience Layer (`src/lib/geminiConfig.ts`)

YATRA AI treats Gemini as an orchestration and personalization layer wrapped in strict error classification and bounded retries:

- **Primary Model Env:** `GEMINI_MODEL` (`gemini-3.6-flash` on Render).
- **Ordered Runtime Chain (`getGeminiModelChain`):** When `GEMINI_PRIMARY_MODEL === 'gemini-3.6-flash'`, requests execute in order:
  1. `gemini-3.5-flash-lite`
  2. `gemini-3.1-flash-lite`
  3. `gemini-3.6-flash`
- **Model-Specific Parameter Guard:** `supportsThinkingBudgetZero(model)` omits `thinkingConfig.thinkingBudget = 0` on `3.5-flash-lite` to prevent `400 INVALID_ARGUMENT`.
- **Live Voice Audio Model:** `GEMINI_LIVE_AUDIO_MODEL = 'models/gemini-2.5-flash-native-audio-latest'`.
- **Resilience Primitives:**
  - `isGeminiPermanentError()`: Halts immediately on `400`, `401`, `403`, `404`, auth/key errors, or unsupported model payloads without burning quota.
  - `executeGeminiWithRetry()`: Exponential backoff with jitter (default `maxRetries: 2`, `initialDelayMs: 1000ms`, `backoffFactor: 2`) and per-call `Promise.race` timeouts on transient `503`/`429` errors.
  - Global Circuit Breaker: Trips on `429` / `resource_exhausted` for `5–30s` (`default 15s`) so downstream features route immediately to deterministic fallbacks.

---

## 5. Candidate Intelligence & Deterministic ESCO Matching

### 5.1 Multi-Modal Resume Extraction Pipeline
1. **Binary Extraction:**
   - PDF: `pdfjs-dist@6.3.289` (`POST /api/resume/extract-pdf`)
   - DOCX: `mammoth@1.12.3` (`POST /api/resume/extract-docx`)
   - Plain text / Image OCR: `tesseract.js@7.0.0` (`src/lib/resume/ocrFallback.ts`, `scannedPdfOcr.ts`)
2. **Candidate Structuring:** Uses Gemini structured parsing with a `6s` timeout (`POST /api/resume/parse`), failing over seamlessly to deterministic local multi-column/section extraction (`src/lib/resume/localSectionExtractor.ts`, `columnDetector.ts`) extracting skills, domain, projects, education, and top target roles.
3. **Target Role Priority:** The selected target role overrides academic branch restrictions (`resolveEffectiveDomain`, `resolveJobPrimaryDomain`) so cross-branch candidates prepare for their actual selected target role.

### 5.2 Deterministic Skill Normalization & ESCO Ranking
- **Alias Normalization (`src/lib/skillNormalizer.ts`):** Maps strictly equivalent terms (`postgres` → `PostgreSQL`, `k8s` → `Kubernetes`, `ts` → `TypeScript`) without broad semantic distortion.
- **ESCO Concept Resolution (`src/lib/escoMatcher.ts`):**
  1. `ESCO_CONCEPT_EQUIVALENTS` + case-insensitive `esco_raw.skills_en.preferredlabel`
  2. `(<skill> (computer programming))` qualifier check
  3. Exact newline-delimited lookup in `esco_raw.skills_en.altlabels`
  4. Stage 4.5 Engineering Skill Bridge (`src/lib/engineeringSkillBridge.ts`)
- **Occupation Scoring Formula (`rankEngineeringCareers` in `src/lib/careerRanker.ts`):**

  $$\text{TotalScore} = (D \times 10) + (B \times 7) + (\text{Coverage\%} \times 0.5) + \text{TierBonus}$$

  - $D$: Direct ESCO skill matches (`10 pts` each)
  - $B$: Bridged engineering skill matches (`7 pts` each)
  - $\text{Coverage\%} = (\text{Matched Skills} / \text{Total Occupation Skills}) \times 100$
  - $\text{TierBonus}$ (ISCO-08): `21xx`/`25xx` Professional Engineering/ICT = `15.0 pts`; `132x`/`133x` Management = `10.0 pts`; `311x`/`351x` Technicians = `5.0 pts` (segregated into `relatedTechnicalOccupations`); other = `0.0 pts`.

---

## 6. 50-Question Canonical Pipeline & Session Lifecycle

### 6.1 Canonical Set Assembly (`src/engine/questionEngine.ts`)
Each interview set contains **50 questions** across **5 standardized rounds (10 slots per round)**:
1. `Group Discussion` (`10`)
2. `Aptitude & Logical Reasoning` (`10`)
3. `Coding / Technical` (`10`)
4. `HR & Behavioral` (`10`)
5. `Project & Resume Deep Dive` (`10`)

Sources & Provenance Guarantees:
- **ESCO Occupation Skills (`src/engine/escoRetriever.ts`):** Retrieves occupation-specific ESCO skills from PostgreSQL and marks items as `ESCO_DERIVED`.
- **Verified & Curated Banks (`src/engine/verifiedQuestionBank.ts`, `src/engine/curatedQuestionBank.ts`):** Separates `REPORTED` interview patterns from domain-aligned `QUESTION_BANK` prompts. Software-only GD prompts (`domain: 'software'`) are excluded whenever `primaryDomain` is outside `software`/`aiml`.
- **Gemini Personalization:** Generates contextual scenario and resume project questions; falls back to curated/ESCO sets under AI failure without dropping below 50 questions.
- **Strict Role/Context Cache Keying:** Canonical sets hash candidate skills, resume context, target role, and company so context updates invalidate stale cached question sets.

### 6.2 Session Lifecycle: Mode Continuity vs Fresh Attempts (`src/pages/Interview.tsx`)
- `Home.tsx` reuses context-matched `setId` (`job_canonical_set_<jobId>_<contextHash>`) for both Normal and VR launches.
- **Unfinished Attempt (`is_completed === false`):** Loading the `setId` restores the existing `sessionId`, `current_question_order`, recorded answers, code answers, and logs across Normal ↔ VR transitions.
- **Completed Attempt (`is_completed === true`):** Launching Normal → VR or VR → Normal (without `?reportId=` or `?resumeCompleted=true`) clears client session caches for that `setId`, opens a clean briefing modal, and creates a new `SES_...` session starting at `Q001` while keeping completed reports untouched.

---

## 7. Smartphone Stereoscopic VR & Controller Subsystem (`src/components/VRScene.tsx`)

### 7.1 Scene & Presentation Modes
- **Restored Corporate Environment:** Mr. Vinodh interviewer avatar (`public/avatars/mr-vinodh.png`), executive conference desk, nameplate (`public/assets/nameplate_vinodh.png`), laptop, folder/notepad, skyline backdrop (`public/assets/city_skyline.jpg`), overhead question HUD, and floating minimal action pill bar.
- **Three Supported Modes:**
  1. **Desktop Interactive 3D:** Standard mouse/touch/keyboard camera view inside the office room.
  2. **Mobile Landscape Fullscreen 3D Fallback:** `.vr-safe-viewport` (`100dvw × 100dvh` with `100vw/vh` & `-webkit-fill-available` fallbacks, `env(safe-area-inset-*)`, `overflow-x: hidden`).
  3. **Headset Immersion:** Native WebXR (`navigator.xr.isSessionSupported('immersive-vr')`) where supported by hardware; otherwise triggers **Cardboard Stereoscopic Mode** via full-viewport landscape request + device orientation permissions (`DeviceOrientationEvent.requestPermission()`).

### 7.2 Cardboard WebGL Stereoscopic Renderer
- Hooks `sceneEl.renderer.render` with `THREE.StereoCamera` (`eyeSep = 0.064` meters, `stereoCam.aspect = 0.5`).
- Renders two distinct asymmetric frustums and IPD-shifted camera matrices (`leftCameraX = -0.032`, `rightCameraX = +0.032`) into left (`[0, 0, w/2, h]`) and right (`[w/2, 0, w - w/2, h]`) WebGL scissored viewports.
- Includes an optional barrel lens distortion post-processing pass (`LENS ON/OFF` toggle rendering into a per-eye `WebGLRenderTarget`) and minimal `EXIT HEADSET` / `LENS OFF` top controls.

### 7.3 Bluetooth Controller & Keyboard Locomotion
- **Gamepad API Loop (`navigator.getGamepads()`):**
  - Left thumbstick (`axes[0]`, `axes[1]`, deadzone `0.18`): Forward/back/strafe with room boundary clamping (`x ∈ [-3.2, 3.2]`, `z ∈ [-0.22, 3.4]`, conference table collision box at `|x| < 1.38 && z < -0.05`).
  - Right axis (`axes[2]`, deadzone `0.45`): `±30°` comfort snap turns (`320ms` cooldown).
  - Buttons: `0` = Submit/Gaze trigger, `1` = Exit Headset, `2` = Toggle Mic, `3` = Repeat Question, `5`/`7` = Next Question.
- **Keyboard Mapping (also compatible with HID-mode Bluetooth controllers):** `W/S/A/D` & `ArrowUp/Down` move, `Q/E` & `ArrowLeft/Right` snap turn, `R` repeat, `M` mic, `N` next, `Space`/`Enter` submit or gaze-click, `Esc` exit headset.

---

## 8. Browser-Side MediaPipe Monitoring (`src/lib/interview/behaviorObserver.ts`)

| Parameter / Marker | Value / Design Decision |
| :--- | :--- |
| **Model & Delegates** | `@mediapipe/tasks-vision@1.0.1` WASM + `face_landmarker/float16/1/face_landmarker.task` (`runningMode: "VIDEO"`, `numFaces: 2`, `GPU` delegate with `CPU` fallback, `minFaceDetectionConfidence = 0.45`) |
| **Frame Cadence** | `MIN_INFERENCE_INTERVAL_MS = 120` (~8 FPS) |
| **Temporal Filtering** | `FACE_ABSENCE_THRESHOLD_MS = 2500`, `MULTI_FACE_SUSTAINED_MS = 1000`, `HEAD_POSE_SUSTAINED_MS = 1800` (eliminates blinking / sub-second jitter alerts) |
| **Observed Markers** | `FACE_PRESENT`, `FACE_MISSING`, `FACE_RECOVERED`, `MULTIPLE_FACES`, `HEAD_LEFT`, `HEAD_RIGHT`, `HEAD_DOWN`, `CAMERA_CONNECTED`, `CAMERA_DISCONNECTED`, `CAMERA_PAUSED_VR_IMMERSION`, `MIC_CONNECTED`, `MIC_DISCONNECTED`, `TAB_HIDDEN`, `TAB_VISIBLE`, `DETECTION_ERROR` |
| **Telemetry Separation** | `DETECTION_ERROR` is tracked separately as `inference_error_count` rather than candidate face absence; `CAMERA_PAUSED_VR_IMMERSION` marks physical headset occlusion as `VR Occlusion Active` / `partial`, never misconduct |
| **Report Isolation & Privacy** | Raw camera frames never leave browser memory; monitoring metrics **never deduct points** from interview scores; Gemini may generate a 2-sentence neutral readiness note (filtered against accusation keywords), falling back to deterministic telemetry summaries |

---

## 9. Assessment Engine & Adaptive Career Roadmap

### 9.1 Grounded Scorecard Rubric (`src/engine/assessmentEngine.ts`)
- **Overall Formula:** $\text{Overall Score} = \text{round}(\sum \text{Question Marks}_{0..100} / \text{Total Questions Asked})$; unanswered questions score `0`; refused/skip phrases (`idk`, `skip`, `no idea`) are distinguished from unanswered omissions (`is_answered` vs `unanswered_count`).
- **Round Weights:**
  - `Aptitude & MCQ`: `100%` Exact Option / Quantitative Verification
  - `Coding / SQL`: `45%` Algorithmic/SQL Syntax, `30%` Complexity, `25%` Edge-Case Guards (`sandbox_available: false`, static rubric evaluation)
  - `Technical & Domain`: Semantic Concept & Standards Coverage (expanded via `CONCEPT_SYNONYM_GROUPS` across engineering branches)
  - `HR & Behavioral`: `40%` STAR Methodology, `35%` Competency Signals, `25%` Measurable Outcome
  - `Group Discussion`: `40%` Multi-Perspective Coverage, `35%` Balanced Synthesis, `25%` Articulation
- **Communication Score Gate:** Computed only if `substantiveNonMcq.length >= 2 && totalCommWords >= 25` (`>= 8` words per non-MCQ response); otherwise `status: 'insufficient_evidence', score: null`.
- **Grade Scale:** `>=90 A+ (Strong Hire)`, `>=80 A (Hire)`, `>=70 B+ (Lean Hire)`, `>=55 B (Hold)`, `>=40 C (Reject)`, `<40 D (Reject)`.

### 9.2 Adaptive 3-Phase Roadmap (`src/engine/roadmapEngine.ts`, `CareerRoadmapView.tsx`)
- Consumes target company/role, resolved domain, resume skills, ESCO gaps, and latest interview skill gaps/evidence.
- Validates Gemini JSON output against `RoadmapResponseZodSchema` requiring 3 phases (`phase_0_3`, `phase_3_6`, `phase_6_9`) with objectives, skills, exercises, projects, milestones, and source metadata.
- On Gemini failure or quota exhaustion, generates a domain-specific deterministic 3-phase plan (`DOMAIN_CORE_COMPETENCIES`) grounded in the actual role and skill gaps.
- Retrieval (`GET /api/roadmap/latest?company=...&role=...`) strictly filters both in-memory cache and Neon `public.yatra_career_roadmaps` by `(user_id, company, role)` so switching roles never hydrates another role's roadmap.

---

## 10. Verified Test Evidence & Limitations

### Verified Automated & Live Results (at Commit `48da496`)
- `npm run lint` + `npm run build`: Passed (`exit 0`, Vite client + `dist/server.cjs` `798.3kb`).
- `npx tsx tests/test_upgrade_e2e.ts`: Passed (`5893ms`) — verified 5 engineering roles, Normal/VR score parity (`6%`/`6%`), rubric guards, `401`/`403` IDOR isolation, reload persistence, and Gemini/DB outage fallbacks.
- 7-Role 50-Question Relevance Check: Verified `50/50` questions per role across all 5 rounds for `Structural`, `Civil`, `Mechanical Design`, `Electrical`, `Embedded Systems`, `Data Analyst`, and `Software` (`0` curated web/IT leaks across non-software roles; 1 authentic ESCO `embedded systems software developer` reference to `GIT` in `Embedded Systems` `Q041`).
- Playwright Online Verification (`VERIFY_ONLINE_MEDIAPIPE=1`, 16/16 passed sequentially, `exit 0`, `3m19s`):
  - `tests/monitoring_and_mobile_vr.spec.ts`: `8/8 passed` (`1.9m`)
  - `tests/vr_interview_acceptance.spec.ts`: `7/7 passed` (`46.7s`)
  - `tests/normal_voice_interview.spec.ts`: `1/1 passed` (`27.8s`)
- Live Render (`48da496`) Production Verification: Verified `GET /api/health`, `GET /api/health/db` (`connected`), `GET /api/esco/status` (`20` tables, `3,043` occupations, `13,960` skills, `126,051` relations), live `Structural Engineer` 50Q (`leaksCount: 0`), and strict Neon roadmap isolation (`latMismatchRoadmapIsNull: true`).

### Architectural & Operational Limitations
- **Physical Mobile/VR Hardware Untested:** Browser Playwright tests emulate `844×390` landscape viewports, device orientation, WebXR `enter-vr`, Cardboard viewports, and Gamepad inputs; behavior on physical Cardboard lenses, mobile browsers (iOS Safari motion permissions / Android Chrome WebGL framing), and external Bluetooth controllers has not been tested on physical hardware.
- **No Code Execution Sandbox:** Submitted programming solutions are assessed statically via syntax/complexity rubrics (`sandbox_available: false`), not executed against compiled test cases.
- **Unbenchmarked Concurrent Load:** No load or stress testing has been performed against Render free-tier instances, Neon connection pools, or Gemini RPM ceilings.
- **Local Development Database Grants:** PostgreSQL instances without `CREATE TABLE` access on schema `public` degrade to JSON file / in-memory persistence, whereas Neon production stores durable tables.
- **Repository Legacy Surface & Fixture Assets:** Unused Supabase/OpenAI wrappers, `scratch/` scripts, and sample resume test files (`public/assets/soniyaj resumee.pdf`, `tests/phase2_acceptance.spec.ts`) remain tracked for historical compatibility and regression suites.
