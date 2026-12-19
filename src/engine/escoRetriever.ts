// ESCO Skill & Occupation Retriever and Question Generator
// Phase: Canonical Question Engine - YATRA platform
// Queries live PostgreSQL ESCO dataset (schema: esco_raw) to ground roles,
// identify candidate skill gaps, and derive authentic, traceable interview questions.

import { queryLocalPostgres, isLocalPostgresConfigured } from '../lib/localPostgres';
import { normalizeSkills } from '../lib/skillNormalizer';
import type { CanonicalInterviewQuestion } from '../types/interview';

export interface EscoOccupationInfo {
  concepturi: string;
  preferredlabel: string;
  iscogroup?: string;
}

export interface EscoSkillItem {
  concepturi: string;
  preferredlabel: string;
  relationtype: 'essential' | 'optional';
  description?: string;
}

// Map common tech and engineering industry titles to exact ESCO preferred labels
const ROLE_TO_ESCO_MAP: Record<string, string> = {
  'mechanical design engineer': 'mechanical engineer',
  'mechanical engineer': 'mechanical engineer',
  'embedded systems engineer': 'embedded systems software developer',
  'embedded software engineer': 'embedded systems software developer',
  'embedded engineer': 'embedded systems software developer',
  'business intelligence analyst': 'data analyst',
  'data analyst': 'data analyst',
  'data scientist': 'data scientist',
  'data engineer': 'database developer',
  'database administrator': 'database administrator',
  'software engineer': 'software analyst',
  'software developer': 'cloud software developer',
  'sde': 'software analyst',
  'sde-1': 'software analyst',
  'sde 1': 'software analyst',
  'sde-2': 'software analyst',
  'backend developer': 'cloud software developer',
  'backend engineer': 'cloud software developer',
  'frontend developer': 'web designer',
  'frontend engineer': 'web designer',
  'full stack developer': 'cloud software developer',
  'full stack engineer': 'cloud software developer',
  'systems engineer': 'embedded systems software developer',
  'ai engineer': 'artificial intelligence engineer',
  'ai trainee': 'artificial intelligence engineer',
  'machine learning engineer': 'artificial intelligence engineer',
  'hardware design engineer': 'computer hardware engineering technician',
  'hardware engineer': 'electronics engineer',
  'electronics engineer': 'electronics engineer',
  'vlsi engineer': 'integrated circuit design engineer',
  'telecommunications engineer': 'telecommunications engineer',
  'civil engineer': 'civil engineer',
  'structural engineer': 'civil engineer',
  'devops engineer': 'cloud software developer',
  'cloud engineer': 'cloud software developer',
  'qa engineer': 'software tester',
  'test engineer': 'software tester'
};

/**
 * Match a target job title to the closest authentic ESCO occupation.
 */
export async function matchRoleToEscoOccupation(role: string): Promise<EscoOccupationInfo | null> {
  if (!isLocalPostgresConfigured() || !role) return null;
  const cleanRole = role.toLowerCase().trim();

  try {
    // 1. Direct dictionary match
    for (const [key, targetLabel] of Object.entries(ROLE_TO_ESCO_MAP)) {
      if (cleanRole === key || cleanRole.includes(key)) {
        const res = await queryLocalPostgres<EscoOccupationInfo>(
          `SELECT concepturi, preferredlabel, iscogroup 
           FROM esco_raw.occupations_en 
           WHERE LOWER(preferredlabel) = LOWER($1) 
           LIMIT 1;`,
          [targetLabel]
        );
        if (res.rows.length > 0) return res.rows[0];
      }
    }

    // 2. Exact match on preferredlabel or altlabels (line-matched)
    const exact = await queryLocalPostgres<EscoOccupationInfo>(
      `SELECT concepturi, preferredlabel, iscogroup 
       FROM esco_raw.occupations_en 
       WHERE LOWER(preferredlabel) = $1 
          OR ('\n' || LOWER(altlabels) || '\n') LIKE ('%\n' || $1 || '\n%')
       LIMIT 1;`,
      [cleanRole]
    );
    if (exact.rows.length > 0) return exact.rows[0];

    // 3. Substring match prioritizing ICT & Professional Engineering (ISCO 25xx, 21xx)
    const sub = await queryLocalPostgres<EscoOccupationInfo>(
      `SELECT concepturi, preferredlabel, iscogroup 
       FROM esco_raw.occupations_en 
       WHERE preferredlabel ILIKE $1 
       ORDER BY 
         CASE 
           WHEN iscogroup LIKE '25%' THEN 1 
           WHEN iscogroup LIKE '21%' THEN 2 
           ELSE 3 
         END 
       LIMIT 1;`,
      [`%${cleanRole}%`]
    );
    if (sub.rows.length > 0) return sub.rows[0];

    // 4. Token-based fallback (e.g. "Mechanical", "Electrical", "Software")
    const tokens = cleanRole.split(/[\s/-]+/).filter(t => t.length > 3 && !['engineer', 'developer', 'associate', 'trainee', 'lead', 'senior', 'junior'].includes(t));
    if (tokens.length > 0) {
      const tokenSub = await queryLocalPostgres<EscoOccupationInfo>(
        `SELECT concepturi, preferredlabel, iscogroup 
         FROM esco_raw.occupations_en 
         WHERE preferredlabel ILIKE $1 
         ORDER BY 
           CASE 
             WHEN iscogroup LIKE '25%' THEN 1 
             WHEN iscogroup LIKE '21%' THEN 2 
             ELSE 3 
           END 
         LIMIT 1;`,
        [`%${tokens[0]}%`]
      );
      if (tokenSub.rows.length > 0) return tokenSub.rows[0];
    }

    // 5. Default engineering fallback
    const fallback = await queryLocalPostgres<EscoOccupationInfo>(
      `SELECT concepturi, preferredlabel, iscogroup FROM esco_raw.occupations_en WHERE preferredlabel = 'software analyst' LIMIT 1;`
    );
    return fallback.rows[0] || null;
  } catch (err) {
    console.warn('[ESCO Retriever] Error matching role to ESCO occupation:', err);
    return null;
  }
}

/**
 * Retrieve essential and optional skills for an ESCO occupation URI.
 */
export async function getEscoSkillsForOccupation(occupationUri: string): Promise<{
  essential: EscoSkillItem[];
  optional: EscoSkillItem[];
}> {
  if (!isLocalPostgresConfigured() || !occupationUri) {
    return { essential: [], optional: [] };
  }

  try {
    const res = await queryLocalPostgres<{ relationtype: string; concepturi: string; preferredlabel: string; description?: string }>(
      `SELECT osr.relationtype, s.concepturi, s.preferredlabel, s.description
       FROM esco_raw.occupationskillrelations_en osr
       JOIN esco_raw.skills_en s ON osr.skilluri = s.concepturi
       WHERE osr.occupationuri = $1;`,
      [occupationUri]
    );

    const essential: EscoSkillItem[] = [];
    const optional: EscoSkillItem[] = [];

    for (const row of res.rows) {
      const item: EscoSkillItem = {
        concepturi: row.concepturi,
        preferredlabel: row.preferredlabel,
        relationtype: row.relationtype === 'essential' ? 'essential' : 'optional',
        description: row.description || ''
      };
      if (item.relationtype === 'essential') {
        essential.push(item);
      } else {
        optional.push(item);
      }
    }

    return { essential, optional };
  } catch (err) {
    console.warn('[ESCO Retriever] Error fetching skills for occupation:', err);
    return { essential: [], optional: [] };
  }
}

/**
 * Derive ESCO-based interview questions testing missing essential skills and core competencies.
 */
export async function deriveEscoQuestions(params: {
  company: string;
  role: string;
  candidateSkills?: string[] | string | null;
  targetRound?: string;
  limit?: number;
  offset?: number;
}): Promise<CanonicalInterviewQuestion[]> {
  const { company, role, targetRound = 'Coding / Technical', limit = 5, offset = 0 } = params;
  if (!isLocalPostgresConfigured()) return [];

  try {
    const occupation = await matchRoleToEscoOccupation(role);
    if (!occupation) return [];

    const { essential, optional } = await getEscoSkillsForOccupation(occupation.concepturi);
    if (essential.length === 0 && optional.length === 0) return [];

    // Extract and normalize candidate skills
    let candidateSkillsList: string[] = [];
    if (Array.isArray(params.candidateSkills)) {
      candidateSkillsList = params.candidateSkills;
    } else if (typeof params.candidateSkills === 'string') {
      candidateSkillsList = params.candidateSkills.split(/[,;\n]+/).map(s => s.trim()).filter(Boolean);
    }
    const normResult = await normalizeSkills(candidateSkillsList);
    const normalizedCandidateSkills = new Set<string>(
      (normResult.normalizedSkills || []).map((s: string) => s.toLowerCase().trim())
    );

    // Identify missing essential skills
    const missingSkills: EscoSkillItem[] = [];
    const matchedSkills: EscoSkillItem[] = [];

    for (const skill of essential) {
      const cleanLabel = skill.preferredlabel.toLowerCase().trim();
      const isMatched = Array.from(normalizedCandidateSkills).some((cs: string) => cleanLabel.includes(cs) || cs.includes(cleanLabel));
      if (isMatched) {
        matchedSkills.push(skill);
      } else {
        missingSkills.push(skill);
      }
    }

    // Pool of skills to probe: prioritize missing essential skills, then remaining essential + optional skills
    const mergedPool = Array.from(
      new Map([...missingSkills, ...essential, ...optional].map(s => [s.concepturi, s])).values()
    );
    const startIdx = Math.min(offset, Math.max(0, mergedPool.length - limit));
    const skillsToProbe = mergedPool.slice(startIdx, startIdx + limit);

    const questions: CanonicalInterviewQuestion[] = [];
    let idx = 1;

    for (const skill of skillsToProbe) {
      if (questions.length >= limit) break;

      const isTechnicalRound = /coding|technical|dsa|system design/i.test(targetRound);
      const isProjectRound = /project|resume|deep dive/i.test(targetRound);

      let questionText = '';
      let whatWeLookFor = '';
      let followUpHint = '';
      let expectedPoints: string[] = [];

      const descSnippet = (skill.description || '').replace(/\s+/g, ' ').trim().slice(0, 180);

      if (isProjectRound) {
        questionText = `${skill.preferredlabel} (${occupation.preferredlabel} at ${company}): Walk me through how you would architect, integrate, and validate "${skill.preferredlabel}" in a production deliverable${descSnippet ? ` (${descSnippet})` : ''}, covering key failure modes and trade-offs.`;
        whatWeLookFor = `${descSnippet ? `ESCO Definition: ${descSnippet}. ` : ''}Application of ${skill.preferredlabel} in real-world workflows, defense against failure modes, and trade-off justification for ${company}.`;
        followUpHint = `Ask how they validate and measure the reliability of ${skill.preferredlabel} in production.`;
        expectedPoints = [
          `Clear architectural design involving ${skill.preferredlabel}`,
          `Anticipating operational and scalability bottlenecks`,
          `Concrete validation or automated testing framework`
        ];
      } else {
        questionText = `Technical Competency — ${skill.preferredlabel}: For a ${role} (${occupation.preferredlabel}) at ${company}, how do you apply "${skill.preferredlabel}" in practice? Explain core principles${descSnippet ? ` (${descSnippet})` : ''}, edge cases, and quality verification.`;
        whatWeLookFor = `Grounded mastery of ${skill.preferredlabel} required by ESCO occupation ${occupation.preferredlabel}${descSnippet ? `: ${descSnippet}` : ''}.`;
        followUpHint = `Probe edge cases or performance bottlenecks when utilizing ${skill.preferredlabel}.`;
        expectedPoints = [
          `Detailed explanation of principles behind ${skill.preferredlabel}`,
          `Evaluation of alternative tools or methodologies`,
          `Practical debugging or quality verification steps`
        ];
      }

      questions.push({
        question_id: `Q_ESCO_${idx++}`,
        canonical_title: `ESCO Competency (${occupation.preferredlabel}): ${skill.preferredlabel}`,
        question_text: questionText,
        company,
        role,
        round: targetRound,
        category: 'ESCO_DERIVED',
        confidence: 'high',
        relevance_score: 94,
        time_limit_seconds: 180,
        esco_concept_uri: skill.concepturi,
        esco_skill: skill.preferredlabel,
        esco_occupation: occupation.preferredlabel,
        what_we_look_for: whatWeLookFor,
        follow_up_hint: followUpHint,
        expected_points: expectedPoints,
        expected_depth: 'junior',
        freshness: '0-30_days',
        source: null,
        evidence_list: [
          {
            platform: 'ESCO Ontology v1.1 PostgreSQL',
            url: skill.concepturi,
            title: `${occupation.preferredlabel} — ${skill.preferredlabel} (${skill.relationtype})`,
            published_date: new Date().toISOString().split('T')[0],
            excerpt: `Required (${skill.relationtype}) for ${occupation.preferredlabel}: ${descSnippet || skill.preferredlabel}`,
            confidence: 'high'
          }
        ],
        independent_reports_count: 1
      });
    }

    return questions;
  } catch (err) {
    console.warn('[ESCO Retriever] Error deriving ESCO questions:', err);
    return [];
  }
}

/**
 * Backward compatibility: retrieve ESCO-normalised preferred_label values from PostgreSQL.
 */
export async function retrieveGroundedSkills(skills: string[]): Promise<string[]> {
  if (!skills.length) return [];
  const cleaned = [...new Set(skills.map(s => s.trim().toLowerCase()).filter(Boolean))];
  if (!cleaned.length) return [];

  if (!isLocalPostgresConfigured()) {
    return cleaned;
  }

  try {
    const res = await queryLocalPostgres<{ preferredlabel: string }>(
      `SELECT preferredlabel FROM esco_raw.skills_en 
       WHERE preferredlabel ILIKE ANY($1) 
       LIMIT 30;`,
      [cleaned.map(s => `%${s}%`)]
    );

    const found = res.rows.map(r => r.preferredlabel);
    return found.length > 0 ? found : cleaned;
  } catch (err: any) {
    console.warn('[ESCO] Unexpected error in retrieveGroundedSkills:', err?.message || String(err));
    return cleaned;
  }
}
