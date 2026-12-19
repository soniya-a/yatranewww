/**
 * CANONICAL CANDIDATE PROFILE & PHASE 0 DATA CONTRACTS
 * 
 * Single Source of Truth for candidate data across all YATRA subsystems:
 * Resume Parsing -> Canonical CandidateProfile -> Jobs / Interview / Roadmap
 */

export type EngineeringDomain =
  | "civil"
  | "mechanical"
  | "electrical"
  | "electronics"
  | "aerospace"
  | "chemical"
  | "aiml"
  | "data"
  | "software"
  | "architecture"
  | "unclassified";

export type ClassificationStatus = "verified" | "inferred" | "needs_review";
export type ClassificationConfidence = "high" | "medium" | "low";

export interface CandidateSkill {
  name: string;
  normalizedName?: string;
  proficiency?: string; // e.g. "4/5"
  years?: number;
  category?: string;
}

export interface CandidateAchievement {
  description: string;
  metricValue?: number;
  impactScore?: number;
  type?: string;
}

export interface CandidateProfile {
  id?: string;
  fullName?: string;
  rawResumeText?: string;

  // Domain & Role Classification (Strictly verified - never defaults to SWE)
  domain: EngineeringDomain;
  primaryRole: string | null;
  targetRoles: string[];
  classificationStatus: ClassificationStatus;
  classificationConfidence: ClassificationConfidence;
  classificationNotes?: string;

  // Skills
  skills: string[];
  technicalSkills?: CandidateSkill[];

  // Experience & Background
  experienceYears: number;
  experienceLevel?: "Entry" | "Junior" | "Mid" | "Senior" | "Lead";
  achievements?: CandidateAchievement[];
  parserSource?: "gemini" | "local_deterministic";

  // Extended Resume Intelligence Fields (100% backward compatible)
  headline?: string | null;
  contact?: {
    location?: string | null;
    email?: string | null;
    phone?: string | null;
    linkedin?: string | null;
    github?: string | null;
    portfolio?: string | null;
  };
  educationRecords?: {
    degree: string;
    field?: string | null;
    institution: string;
    start_date?: string | null;
    end_date?: string | null;
    grade?: string | null;
  }[];
  experienceRecords?: {
    job_title: string;
    company: string;
    location?: string | null;
    start_date?: string | null;
    end_date?: string | null;
    description?: string | null;
    technologies?: string[];
    evidence?: string | null;
  }[];
  projects?: {
    name: string;
    description?: string | null;
    technologies?: string[];
    links?: string | null;
    evidence?: string | null;
  }[];
  certifications?: {
    name: string;
    issuer?: string | null;
    date?: string | null;
  }[];
  parsedResumeIntelligence?: any;

  // Metadata
  updatedAt: string;
  source: "resume_upload" | "manual_entry" | "inferred";
}

// =============================================================================
// STABLE SEMANTIC JOB SEARCH CONTEXT
// =============================================================================

export interface JobSearchContext {
  query: string;
  domain: EngineeringDomain;
  primaryRole: string | null;
  skillsKey: string;
  location: string;
}

/**
 * Computes a deterministic string key from a search context to guarantee
 * that React renders and unrelated state changes never re-trigger searches.
 */
export function computeSearchContextKey(ctx: JobSearchContext): string {
  return `${ctx.query.trim().toLowerCase()}|${ctx.location.trim().toLowerCase()}|${ctx.domain}|${ctx.skillsKey}`;
}

/**
 * Derives a stable semantic job-search context from the canonical candidate profile
 * and search parameters.
 */
export function deriveJobSearchContext(
  profile: CandidateProfile | null | undefined,
  location: string,
  customQuery?: string
): JobSearchContext {
  const normLocation = (location || "India").trim();

  // If candidate has a verified or inferred primary role, use that; otherwise fall back to domain-appropriate or generic
  let roleQuery = "";
  if (customQuery && customQuery.trim().length > 0) {
    roleQuery = customQuery.trim();
  } else if (profile?.primaryRole) {
    roleQuery = profile.primaryRole;
  } else if (profile?.targetRoles && profile.targetRoles.length > 0) {
    roleQuery = profile.targetRoles[0];
  } else if (profile?.domain && profile.domain !== "unclassified") {
    switch (profile.domain) {
      case "civil":
        roleQuery = "Civil Engineer";
        break;
      case "mechanical":
        roleQuery = "Mechanical Engineer";
        break;
      case "architecture":
        roleQuery = "Architectural Engineer";
        break;
      case "electrical":
      case "electronics":
        roleQuery = "Electrical Engineer";
        break;
      case "aiml":
        roleQuery = "Machine Learning Engineer";
        break;
      case "data":
        roleQuery = "Data Engineer";
        break;
      case "software":
        roleQuery = "Software Engineer";
        break;
      default:
        roleQuery = "Graduate Engineer Trainee";
        break;
    }
  } else {
    // Unclassified / no profile: use generic engineering query, NEVER force Software Engineer
    roleQuery = "Graduate Engineer Trainee";
  }

  // Generate deterministic sorted skills key
  const sortedSkills = Array.isArray(profile?.skills)
    ? [...profile.skills].map(s => s.toLowerCase().trim()).sort().join(",")
    : "";

  return {
    query: roleQuery,
    domain: profile?.domain || "unclassified",
    primaryRole: profile?.primaryRole || null,
    skillsKey: sortedSkills,
    location: normLocation
  };
}

// =============================================================================
// PHASE 0 DATA CONTRACTS FOR FUTURE ENGINES (INTERVIEW & ROADMAP)
// =============================================================================

export interface SelectedJob {
  id: string;
  company: string;
  title: string;
  description: string;
  location?: string;
  salaryMin?: number | null;
  salaryMax?: number | null;
  category?: string;
  matchedSkills?: string[];
  missingSkills?: string[];
}

export interface JobRequirements {
  requiredSkills: string[];
  preferredSkills?: string[];
  minExperienceYears?: number;
  domain?: EngineeringDomain;
}

export interface InterviewContext {
  interviewType: "technical" | "behavioral" | "mixed" | "vr";
  difficulty: "Entry" | "Mid" | "Advanced";
  targetDomain: EngineeringDomain;
  focusAreas?: string[];
}

export interface PerformanceHistory {
  pastSessionsCount: number;
  averageScore?: number;
  weakSkills?: string[];
}

/**
 * Future Interview Engine Contract
 * CandidateProfile + SelectedJob + JobRequirements + InterviewContext + PerformanceHistory -> InterviewEngine
 */
export interface InterviewEngineInput {
  candidateProfile: CandidateProfile;
  selectedJob?: SelectedJob;
  jobRequirements?: JobRequirements;
  interviewContext: InterviewContext;
  performanceHistory?: PerformanceHistory;
}

export interface SkillGapAnalysis {
  matchedSkills: string[];
  missingSkills: string[];
  transferableSkills?: string[];
  gapSeverity: "low" | "medium" | "high";
}

export interface InterviewEvaluation {
  overallScore: number;
  perQuestionScores?: { questionId: string; score: number; feedback: string }[];
  verifiedStrengths: string[];
  flaggedGaps: string[];
}

/**
 * Future Roadmap Engine Contract
 * CandidateProfile + SelectedJob + SkillGaps + InterviewEvaluation -> RoadmapEngine
 */
export interface RoadmapEngineInput {
  candidateProfile: CandidateProfile;
  selectedJob?: SelectedJob;
  skillGaps: SkillGapAnalysis;
  interviewEvaluation?: InterviewEvaluation;
}

// =============================================================================
// SHARED CANDIDATE CONTEXT (UNIFIED SINGLE SOURCE OF TRUTH ACROSS ALL MODULES)
// =============================================================================

export interface EscoOccupationMatchSummary {
  uri?: string;
  label: string;
  iscoGroup?: string;
  source?: "esco_pg_db" | "curated_fallback";
}

export interface SharedCandidateContext {
  candidateName?: string;
  engineeringBranch: EngineeringDomain | string;
  effectiveDomain: EngineeringDomain;
  education: { degree: string; field?: string | null; institution: string }[];
  experience: { job_title: string; company: string; description?: string | null; technologies?: string[] }[];
  experienceYears: number;
  extractedSkills: string[];
  projects: { name: string; description?: string | null; technologies?: string[] }[];
  selectedTargetRole: string;
  selectedCompany: string;
  jobDescription?: string;
  matchedEscoOccupation: EscoOccupationMatchSummary | null;
  requiredSkills: string[];
  matchedSkills: string[];
  missingSkills: string[];
  skillCoveragePercent: number;
  coverageMethod: "deterministic_normalized_skills";
  updatedAt: string;
}

const DOMAIN_SKILL_SYNONYMS: Record<string, string> = {
  "js": "javascript",
  "ts": "typescript",
  "py": "python",
  "python3": "python",
  "postgres": "postgresql",
  "postgre": "postgresql",
  "k8s": "kubernetes",
  "node": "node.js",
  "nodejs": "node.js",
  "react": "react.js",
  "reactjs": "react.js",
  "powerbi": "power bi",
  "autocad": "cad",
  "solid works": "solidworks",
  "staad pro": "staad.pro",
  "ci cd": "ci/cd",
  "cicd": "ci/cd",
  "embedded c++": "embedded c",
  "arm cortex-m": "arm cortex",
  "ml": "machine learning",
  "dl": "deep learning",
};

export function normalizeSkillTokenForCoverage(raw: string): string {
  const cleaned = (raw || "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ")
    .replace(/[()]/g, "");
  return DOMAIN_SKILL_SYNONYMS[cleaned] || cleaned;
}

/**
 * Resolves the effective domain prioritizing the candidate's SELECTED TARGET ROLE
 * first, then Job Description context, falling back to their academic branch.
 * Prevents candidates from being locked inside their academic branch when targeting
 * cross-disciplinary roles (e.g. Mechanical graduate targeting Data Analyst).
 */
export function resolveEffectiveDomain(
  targetRole?: string | null,
  jobDescription?: string | null,
  fallbackBranch?: EngineeringDomain | string | null
): EngineeringDomain {
  const roleText = (targetRole || "").toLowerCase().trim();
  const jdText = (jobDescription || "").toLowerCase().trim();

  const matchDomainText = (txt: string): EngineeringDomain | null => {
    if (!txt) return null;
    if (/\b(data analyst|business intelligence|bi analyst|analytics engineer|data scientist|data engineer|power bi|tableau|sql analyst|etl)\b/i.test(txt)) {
      return "data";
    }
    if (/\b(machine learning|deep learning|ai engineer|ml engineer|nlp|computer vision|llm|genai|generative ai)\b/i.test(txt)) {
      return "aiml";
    }
    if (/\b(embedded|firmware|rtos|microcontroller|fpga|verilog|vhdl|pcb|vlsi|ece|iot hardware|arm cortex)\b/i.test(txt)) {
      return "electronics";
    }
    if (/\b(mechanical|cad engineer|solidworks|catia|ansys|fea|thermal|hvac|manufacturing|mechatronics|automotive)\b/i.test(txt)) {
      return "mechanical";
    }
    if (/\b(civil|structural|staad|etabs|geotechnical|construction|surveying|bim|revit|highway)\b/i.test(txt)) {
      return "civil";
    }
    if (/\b(electrical|power systems|substation|switchgear|plc|scada|high voltage|eee)\b/i.test(txt)) {
      return "electrical";
    }
    if (/\b(aerospace|avionics|aeronautical|propulsion|orbital)\b/i.test(txt)) {
      return "aerospace";
    }
    if (/\b(chemical|process engineer|distillation|reactor|aspen|dwsim)\b/i.test(txt)) {
      return "chemical";
    }
    if (/\b(software|developer|sde|swe|full stack|fullstack|backend|frontend|devops|cloud|platform engineer|web engineer|qa engineer|sre)\b/i.test(txt)) {
      return "software";
    }
    return null;
  };

  // Priority 1: Selected target role overrides academic branch
  const fromRole = matchDomainText(roleText);
  if (fromRole) return fromRole;

  // Priority 2: Job description signal if role title was generic (e.g. "Graduate Trainee")
  const fromJd = matchDomainText(jdText);
  if (fromJd) return fromJd;

  // Priority 3: Fallback to academic branch / resume profile domain
  const validDomains: EngineeringDomain[] = [
    "civil", "mechanical", "electrical", "electronics", "aerospace",
    "chemical", "aiml", "data", "software", "architecture"
  ];
  const branchClean = (fallbackBranch || "").toLowerCase().trim() as EngineeringDomain;
  if (validDomains.includes(branchClean)) return branchClean;
  const fromBranch = matchDomainText(branchClean);
  return fromBranch || "software";
}

/**
 * Deterministic normalized skill overlap calculation (never fabricated or framed as hiring probability).
 */
export function computeDeterministicSkillCoverage(
  candidateSkills: string[],
  requiredSkills: string[]
): {
  matchedSkills: string[];
  missingSkills: string[];
  skillCoveragePercent: number;
} {
  const uniqueRequired: string[] = [];
  const seenReq = new Set<string>();
  for (const r of requiredSkills || []) {
    const clean = (r || "").trim();
    const norm = normalizeSkillTokenForCoverage(clean);
    if (norm && !seenReq.has(norm)) {
      seenReq.add(norm);
      uniqueRequired.push(clean);
    }
  }

  const candNormSet = new Set(
    (candidateSkills || [])
      .map(s => normalizeSkillTokenForCoverage(s))
      .filter(Boolean)
  );
  const candNormArr = Array.from(candNormSet);

  const matchedSkills: string[] = [];
  const missingSkills: string[] = [];

  for (const reqSkill of uniqueRequired) {
    const reqNorm = normalizeSkillTokenForCoverage(reqSkill);
    const isMatched =
      candNormSet.has(reqNorm) ||
      candNormArr.some(c =>
        (c.length >= 4 && reqNorm.includes(c)) ||
        (reqNorm.length >= 4 && c.includes(reqNorm))
      );
    if (isMatched) {
      matchedSkills.push(reqSkill);
    } else {
      missingSkills.push(reqSkill);
    }
  }

  const skillCoveragePercent =
    uniqueRequired.length > 0
      ? Math.round((matchedSkills.length / uniqueRequired.length) * 100)
      : 0;

  return { matchedSkills, missingSkills, skillCoveragePercent };
}

export function buildSharedCandidateContext(params: {
  profile?: CandidateProfile | null;
  resumeIntelligence?: any;
  targetRole: string;
  company: string;
  jobDescription?: string;
  matchedEscoOccupation?: EscoOccupationMatchSummary | null;
  requiredSkills?: string[];
  matchedSkills?: string[];
  missingSkills?: string[];
}): SharedCandidateContext {
  const rawSkillItems: string[] = (
    params.profile?.skills && params.profile.skills.length > 0
      ? params.profile.skills
      : (params.resumeIntelligence?.skills || []).map((s: any) => typeof s === "string" ? s : s?.name)
  )
    .map((s: any) => String(s || "").trim())
    .filter(Boolean);
  const extractedSkills: string[] = Array.from(new Set<string>(rawSkillItems));

  const engineeringBranch = params.profile?.domain || "unclassified";
  const effectiveDomain = resolveEffectiveDomain(
    params.targetRole,
    params.jobDescription,
    engineeringBranch
  );

  const requiredSkills = Array.from(
    new Set((params.requiredSkills || []).map(s => s.trim()).filter(Boolean))
  );

  const coverage = requiredSkills.length > 0
    ? computeDeterministicSkillCoverage(extractedSkills, requiredSkills)
    : {
        matchedSkills: params.matchedSkills || [],
        missingSkills: params.missingSkills || [],
        skillCoveragePercent: 0
      };

  const education = (
    params.profile?.educationRecords ||
    params.resumeIntelligence?.education ||
    []
  ).map((e: any) => ({
    degree: e.degree || "Degree",
    field: e.field || null,
    institution: e.institution || ""
  }));

  const experience = (
    params.profile?.experienceRecords ||
    params.resumeIntelligence?.experience ||
    []
  ).map((ex: any) => ({
    job_title: ex.job_title || ex.role || "Role",
    company: ex.company || "",
    description: ex.description || null,
    technologies: Array.isArray(ex.technologies) ? ex.technologies : []
  }));

  const projects = (
    params.profile?.projects ||
    params.resumeIntelligence?.projects ||
    []
  ).map((p: any) => ({
    name: p.name || p.title || "Project",
    description: p.description || null,
    technologies: Array.isArray(p.technologies) ? p.technologies : []
  }));

  return {
    candidateName: params.profile?.fullName || params.resumeIntelligence?.profile?.name || undefined,
    engineeringBranch,
    effectiveDomain,
    education,
    experience,
    experienceYears: params.profile?.experienceYears ?? 0,
    extractedSkills,
    projects,
    selectedTargetRole: (params.targetRole || "").trim(),
    selectedCompany: (params.company || "").trim(),
    jobDescription: params.jobDescription ? params.jobDescription.substring(0, 2000) : undefined,
    matchedEscoOccupation: params.matchedEscoOccupation || null,
    requiredSkills,
    matchedSkills: params.matchedSkills && params.matchedSkills.length > 0 && requiredSkills.length === 0
      ? params.matchedSkills
      : coverage.matchedSkills,
    missingSkills: params.missingSkills && params.missingSkills.length > 0 && requiredSkills.length === 0
      ? params.missingSkills
      : coverage.missingSkills,
    skillCoveragePercent: coverage.skillCoveragePercent,
    coverageMethod: "deterministic_normalized_skills",
    updatedAt: new Date().toISOString()
  };
}

/**
 * Deterministic fingerprint for candidate context + job target.
 * Used to invalidate cached interview question sets whenever role, company, domain, or resume skills change.
 */
export function computeContextFingerprint(parts: {
  company?: string;
  role?: string;
  domain?: string;
  skills?: string[];
  jobDescription?: string;
}): string {
  const normSkills = [...(parts.skills || [])]
    .map(s => normalizeSkillTokenForCoverage(s))
    .filter(Boolean)
    .sort()
    .join(",");
  const raw = [
    (parts.company || "").trim().toLowerCase(),
    (parts.role || "").trim().toLowerCase(),
    (parts.domain || "").trim().toLowerCase(),
    normSkills,
    (parts.jobDescription || "").trim().slice(0, 300).toLowerCase()
  ].join("|");
  let hash = 2166136261;
  for (let i = 0; i < raw.length; i++) {
    hash ^= raw.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `ctx_${(hash >>> 0).toString(36)}`;
}
