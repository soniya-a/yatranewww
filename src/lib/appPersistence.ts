import { isLocalPostgresConfigured, queryLocalPostgres } from './localPostgres';

let tablesReady: boolean | null = null;
let initInFlight: Promise<boolean> | null = null;
let disabledReason: string | null = null;

/**
 * Ensures durable application tables exist in PostgreSQL (Neon in production)
 * without altering or touching the read-only esco_raw taxonomy schema.
 * Fails gracefully to in-memory/file persistence if PostgreSQL is offline or lacks DDL grants.
 */
export async function ensureAppTables(): Promise<boolean> {
  if (tablesReady === true) return true;
  if (tablesReady === false) return false;
  if (!isLocalPostgresConfigured()) {
    tablesReady = false;
    disabledReason = 'DATABASE_URL not configured';
    return false;
  }
  if (process.env.NODE_ENV === 'production') {
    const rawUrl = process.env.DATABASE_URL || '';
    if (rawUrl.includes('localhost') || rawUrl.includes('127.0.0.1')) {
      tablesReady = false;
      disabledReason = 'localhost DATABASE_URL in production';
      return false;
    }
  }

  if (initInFlight) return initInFlight;

  initInFlight = (async () => {
    try {
      await queryLocalPostgres(`
        CREATE TABLE IF NOT EXISTS public.yatra_question_sets (
          set_id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL DEFAULT 'guest',
          company TEXT NOT NULL,
          role TEXT NOT NULL,
          payload JSONB NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);
      await queryLocalPostgres(`
        CREATE TABLE IF NOT EXISTS public.yatra_interview_sessions (
          session_id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          question_set_id TEXT NOT NULL,
          session_token TEXT NOT NULL,
          payload JSONB NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);
      await queryLocalPostgres(`
        CREATE INDEX IF NOT EXISTS idx_yatra_sessions_set_id
          ON public.yatra_interview_sessions (question_set_id, updated_at DESC);
      `);
      await queryLocalPostgres(`
        CREATE TABLE IF NOT EXISTS public.yatra_assessment_reports (
          report_id TEXT PRIMARY KEY,
          session_id TEXT NOT NULL,
          user_id TEXT NOT NULL,
          company TEXT NOT NULL,
          role TEXT NOT NULL,
          overall_score INTEGER NOT NULL,
          payload JSONB NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);
      await queryLocalPostgres(`
        CREATE INDEX IF NOT EXISTS idx_yatra_reports_user_id
          ON public.yatra_assessment_reports (user_id, created_at DESC);
      `);
      await queryLocalPostgres(`
        CREATE INDEX IF NOT EXISTS idx_yatra_reports_session_id
          ON public.yatra_assessment_reports (session_id, created_at DESC);
      `);
      await queryLocalPostgres(`
        CREATE TABLE IF NOT EXISTS public.yatra_career_roadmaps (
          id SERIAL PRIMARY KEY,
          user_id TEXT NOT NULL,
          company TEXT NOT NULL,
          role TEXT NOT NULL,
          payload JSONB NOT NULL,
          generated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);
      await queryLocalPostgres(`
        CREATE INDEX IF NOT EXISTS idx_yatra_roadmaps_user
          ON public.yatra_career_roadmaps (user_id, generated_at DESC);
      `);
      await queryLocalPostgres(`
        CREATE TABLE IF NOT EXISTS public.yatra_candidate_contexts (
          user_id TEXT PRIMARY KEY,
          payload JSONB NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);
      tablesReady = true;
      return true;
    } catch (err: any) {
      tablesReady = false;
      disabledReason = err?.message || String(err);
      console.warn('[AppPersistence] PostgreSQL durable tables unavailable; using in-memory/file fallback:', disabledReason);
      return false;
    } finally {
      initInFlight = null;
    }
  })();

  return initInFlight;
}

export function getAppPersistenceStatus(): { enabled: boolean; reason: string | null } {
  return { enabled: tablesReady === true, reason: disabledReason };
}

export async function dbSaveQuestionSet(setId: string, userId: string, company: string, role: string, payload: any): Promise<void> {
  if (!(await ensureAppTables())) return;
  try {
    await queryLocalPostgres(
      `INSERT INTO public.yatra_question_sets (set_id, user_id, company, role, payload)
       VALUES ($1, $2, $3, $4, $5::jsonb)
       ON CONFLICT (set_id) DO UPDATE SET payload = EXCLUDED.payload;`,
      [setId, userId || 'guest', company, role, JSON.stringify(payload)]
    );
  } catch (err: any) {
    console.warn('[AppPersistence] saveQuestionSet warning:', err?.message || err);
  }
}

export async function dbGetQuestionSet(setId: string): Promise<any | null> {
  if (!(await ensureAppTables())) return null;
  try {
    const res = await queryLocalPostgres<{ payload: any }>(
      `SELECT payload FROM public.yatra_question_sets WHERE set_id = $1 LIMIT 1;`,
      [setId]
    );
    return res.rows[0]?.payload || null;
  } catch {
    return null;
  }
}

export async function dbSaveInterviewSession(session: any): Promise<void> {
  if (!(await ensureAppTables())) return;
  try {
    await queryLocalPostgres(
      `INSERT INTO public.yatra_interview_sessions (session_id, user_id, question_set_id, session_token, payload, updated_at)
       VALUES ($1, $2, $3, $4, $5::jsonb, NOW())
       ON CONFLICT (session_id) DO UPDATE SET
         payload = EXCLUDED.payload,
         updated_at = NOW();`,
      [
        session.id,
        session.user_id,
        session.question_set_id,
        session.session_token || '',
        JSON.stringify(session),
      ]
    );
  } catch (err: any) {
    console.warn('[AppPersistence] saveInterviewSession warning:', err?.message || err);
  }
}

export async function dbGetInterviewSession(sessionId: string): Promise<any | null> {
  if (!(await ensureAppTables())) return null;
  try {
    const res = await queryLocalPostgres<{ payload: any }>(
      `SELECT payload FROM public.yatra_interview_sessions WHERE session_id = $1 LIMIT 1;`,
      [sessionId]
    );
    return res.rows[0]?.payload || null;
  } catch {
    return null;
  }
}

export async function dbGetSessionByQuestionSet(setId: string, requesterUid?: string): Promise<any | null> {
  if (!(await ensureAppTables())) return null;
  try {
    if (requesterUid) {
      const res = await queryLocalPostgres<{ payload: any }>(
        `SELECT payload FROM public.yatra_interview_sessions
         WHERE question_set_id = $1 AND user_id = $2
         ORDER BY updated_at DESC LIMIT 1;`,
        [setId, requesterUid]
      );
      if (res.rows[0]?.payload) return res.rows[0].payload;
    }
    const res = await queryLocalPostgres<{ payload: any }>(
      `SELECT payload FROM public.yatra_interview_sessions
       WHERE question_set_id = $1
       ORDER BY updated_at DESC LIMIT 1;`,
      [setId]
    );
    return res.rows[0]?.payload || null;
  } catch {
    return null;
  }
}

export async function dbSaveAssessmentReport(report: any): Promise<void> {
  if (!(await ensureAppTables())) return;
  try {
    await queryLocalPostgres(
      `INSERT INTO public.yatra_assessment_reports (report_id, session_id, user_id, company, role, overall_score, payload)
       VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb)
       ON CONFLICT (report_id) DO UPDATE SET
         overall_score = EXCLUDED.overall_score,
         payload = EXCLUDED.payload;`,
      [
        report.id,
        report.session_id,
        report.user_id,
        report.company,
        report.role,
        Math.round(Number(report.overall_score) || 0),
        JSON.stringify(report),
      ]
    );
  } catch (err: any) {
    console.warn('[AppPersistence] saveAssessmentReport warning:', err?.message || err);
  }
}

export async function dbGetAssessmentReport(reportId: string): Promise<any | null> {
  if (!(await ensureAppTables())) return null;
  try {
    const res = await queryLocalPostgres<{ payload: any }>(
      `SELECT payload FROM public.yatra_assessment_reports WHERE report_id = $1 LIMIT 1;`,
      [reportId]
    );
    return res.rows[0]?.payload || null;
  } catch {
    return null;
  }
}

export async function dbGetAssessmentReportBySession(sessionId: string): Promise<any | null> {
  if (!(await ensureAppTables())) return null;
  try {
    const res = await queryLocalPostgres<{ payload: any }>(
      `SELECT payload FROM public.yatra_assessment_reports
       WHERE session_id = $1
       ORDER BY created_at DESC LIMIT 1;`,
      [sessionId]
    );
    return res.rows[0]?.payload || null;
  } catch {
    return null;
  }
}

export async function dbListAssessmentReportsByUser(userId: string, limit = 20): Promise<any[]> {
  if (!(await ensureAppTables())) return [];
  try {
    const res = await queryLocalPostgres<{ payload: any }>(
      `SELECT payload FROM public.yatra_assessment_reports
       WHERE user_id = $1
       ORDER BY created_at DESC LIMIT $2;`,
      [userId, limit]
    );
    return res.rows.map(r => r.payload).filter(Boolean);
  } catch {
    return [];
  }
}

export async function dbSaveCareerRoadmap(userId: string, roadmap: any): Promise<void> {
  if (!(await ensureAppTables())) return;
  try {
    await queryLocalPostgres(
      `INSERT INTO public.yatra_career_roadmaps (user_id, company, role, payload)
       VALUES ($1, $2, $3, $4::jsonb);`,
      [userId, roadmap.company, roadmap.role, JSON.stringify(roadmap)]
    );
  } catch (err: any) {
    console.warn('[AppPersistence] saveCareerRoadmap warning:', err?.message || err);
  }
}

export async function dbGetLatestCareerRoadmap(userId: string, company?: string, role?: string): Promise<any | null> {
  if (!(await ensureAppTables())) return null;
  try {
    const cleanCompany = company?.trim();
    const cleanRole = role?.trim();
    if (cleanCompany && cleanRole) {
      const exact = await queryLocalPostgres<{ payload: any }>(
        `SELECT payload FROM public.yatra_career_roadmaps
         WHERE user_id = $1 AND LOWER(company) = LOWER($2) AND LOWER(role) = LOWER($3)
         ORDER BY generated_at DESC LIMIT 1;`,
        [userId, cleanCompany, cleanRole]
      );
      return exact.rows[0]?.payload || null;
    }
    if (cleanRole) {
      const byRole = await queryLocalPostgres<{ payload: any }>(
        `SELECT payload FROM public.yatra_career_roadmaps
         WHERE user_id = $1 AND LOWER(role) = LOWER($2)
         ORDER BY generated_at DESC LIMIT 1;`,
        [userId, cleanRole]
      );
      return byRole.rows[0]?.payload || null;
    }
    if (cleanCompany) {
      const byCompany = await queryLocalPostgres<{ payload: any }>(
        `SELECT payload FROM public.yatra_career_roadmaps
         WHERE user_id = $1 AND LOWER(company) = LOWER($2)
         ORDER BY generated_at DESC LIMIT 1;`,
        [userId, cleanCompany]
      );
      return byCompany.rows[0]?.payload || null;
    }
    const res = await queryLocalPostgres<{ payload: any }>(
      `SELECT payload FROM public.yatra_career_roadmaps
       WHERE user_id = $1
       ORDER BY generated_at DESC LIMIT 1;`,
      [userId]
    );
    return res.rows[0]?.payload || null;
  } catch {
    return null;
  }
}

export async function dbSaveCandidateContext(userId: string, contextPayload: any): Promise<void> {
  if (!(await ensureAppTables())) return;
  try {
    await queryLocalPostgres(
      `INSERT INTO public.yatra_candidate_contexts (user_id, payload, updated_at)
       VALUES ($1, $2::jsonb, NOW())
       ON CONFLICT (user_id) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW();`,
      [userId, JSON.stringify(contextPayload)]
    );
  } catch (err: any) {
    console.warn('[AppPersistence] saveCandidateContext warning:', err?.message || err);
  }
}

export async function dbGetCandidateContext(userId: string): Promise<any | null> {
  if (!(await ensureAppTables())) return null;
  try {
    const res = await queryLocalPostgres<{ payload: any }>(
      `SELECT payload FROM public.yatra_candidate_contexts WHERE user_id = $1 LIMIT 1;`,
      [userId]
    );
    return res.rows[0]?.payload || null;
  } catch {
    return null;
  }
}
