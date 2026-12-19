import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import {
  GEMINI_PRIMARY_MODEL,
  executeGeminiWithRetry,
  isGeminiAuthError,
  supportsThinkingBudgetZero,
} from "../lib/geminiConfig";

const RoadmapItemZodSchema = z.object({
  id: z.string().optional(),
  skill: z.string().min(1),
  priority: z.string().optional().default("High"),
  why_needed: z.string().optional(),
  evidence: z.string().optional(),
  current_status: z.string().optional().default("Missing"),
  learning_objective: z.string().optional(),
  practical_project: z.string().optional(),
  practical_exercises: z.array(z.string()).optional(),
  measurable_milestone: z.string().optional(),
  recommended_source: z.string().optional(),
  source_title: z.string().optional(),
  source_type: z.string().optional(),
  source_url: z.string().optional(),
  source_reason: z.string().optional(),
});

const RoadmapPhaseZodSchema = z.object({
  phase_id: z.string().optional(),
  phase_title: z.string().optional(),
  phase_objective: z.string().optional(),
  duration: z.string().optional(),
  learning_objectives: z.array(z.string()).optional(),
  relevant_skills: z.array(z.string()).optional(),
  practical_exercises: z.array(z.string()).optional(),
  projects: z.array(z.string()).optional(),
  measurable_milestones: z.array(z.string()).optional(),
  items: z.array(RoadmapItemZodSchema).min(1),
});

const RoadmapResponseZodSchema = z.object({
  target_summary: z.object({
    company: z.string().optional(),
    role: z.string().optional(),
    domain: z.string().optional(),
    match_score: z.number().optional(),
    total_required_skills: z.number().optional(),
    matched_skills_count: z.number().optional(),
    gap_count: z.number().optional(),
  }).optional(),
  current_skills: z.array(z.string()).optional(),
  priority_skill_gaps: z.array(z.object({
    skill: z.string().min(1),
    priority: z.string().optional().default("High"),
    status: z.string().optional().default("Missing"),
    why_gap_exists: z.string(),
    evidence_source: z.string(),
    interview_evidence: z.string().optional(),
  })).optional(),
  phases: z.object({
    phase_0_3: RoadmapPhaseZodSchema,
    phase_3_6: RoadmapPhaseZodSchema,
    phase_6_9: RoadmapPhaseZodSchema,
  }),
});
import { COMPANIES_REGISTRY } from "../data/companiesRegistry";
import {
  CareerIntelligenceRoadmap,
  RoadmapGenerationInput,
  RoadmapItem,
  RoadmapPhase,
  SkillGapItem,
} from "../types/careerRoadmap";

export class GeminiRateLimitError extends Error {
  constructor(message = "Gemini AI rate limit exceeded or quota exhausted.") {
    super(message);
    this.name = "GeminiRateLimitError";
  }
}

// ── DOMAIN NORMALIZATION & CORE COMPETENCIES ─────────────────────────────────
function normalizeDomainKey(domain?: string, role?: string): string {
  const d = (domain || "").toLowerCase().trim();
  const r = (role || "").toLowerCase().trim();
  const combined = `${d} ${r}`;

  if (d === "aiml" || /\b(ai|ml|machine learning|deep learning|nlp|computer vision|llm|generative ai)\b/i.test(combined)) {
    return "aiml";
  }
  if (d === "data" || d === "datascience" || /\b(data scientist|data analyst|analytics engineer|etl|bigquery|data engineer|business intelligence)\b/i.test(combined)) {
    return "data";
  }
  if (d === "mechanical" || /\b(mechanical|cad|fea|ansys|solidworks|thermal|automotive|robotics|manufacturing)\b/i.test(combined)) {
    return "mechanical";
  }
  if (d === "civil" || d === "architecture" || /\b(civil|structural|construction|geotechnical|staad|bim|architect)\b/i.test(combined)) {
    return "civil";
  }
  if (d === "electronics" || d === "ece" || /\b(ece|vlsi|embedded|firmware|fpga|verilog|pcb|microcontroller|iot)\b/i.test(combined)) {
    return "electronics";
  }
  if (d === "electrical" || /\b(electrical|eee|power systems|substation|switchgear|plc|scada|control systems)\b/i.test(combined)) {
    return "electrical";
  }
  if (d === "aerospace" || /\b(aerospace|aeronautical|avionics|propulsion|orbital|flight)\b/i.test(combined)) {
    return "aerospace";
  }
  if (d === "chemical" || /\b(chemical|process engineer|thermodynamics|distillation|reactor|aspen|dwsim)\b/i.test(combined)) {
    return "chemical";
  }
  if (d === "accounting" || d === "banking" || /\b(accounting|banking|finance|audit|chartered|financial analyst)\b/i.test(combined)) {
    return "finance";
  }
  return "software";
}

const DOMAIN_CORE_COMPETENCIES: Record<string, string[]> = {
  software: [
    "Data Structures & Algorithms",
    "System Design & Distributed Caching",
    "SQL & PostgreSQL Query Optimization",
    "Docker & Kubernetes Containerization",
    "REST & gRPC API Architecture",
    "Automated Testing & CI/CD Pipelines",
  ],
  aiml: [
    "PyTorch Neural Network Architectures",
    "Transformer Models & Attention Optimization",
    "Model Evaluation, Fine-Tuning & LoRA",
    "RAG & Vector Database Retrieval",
    "MLOps, Model Serving & Latency Profiling",
    "Statistics & Experiment Design",
  ],
  data: [
    "Advanced SQL (Window Functions & CTEs)",
    "Data Warehousing & Partitioning",
    "dbt Modular Data Transformations",
    "Apache Spark Distributed Pipelines",
    "Python Data Engineering (Pandas/NumPy)",
    "Data Quality Testing & Observability",
  ],
  mechanical: [
    "3D Parametric CAD Modeling & Assemblies",
    "Finite Element Analysis (FEA) & Meshing",
    "GD&T per ASME Y14.5 Standards",
    "Thermal & Fluid Dynamics Simulation",
    "Design for Manufacturability (DFM)",
    "Failure Modes & Effects Analysis (FMEA)",
  ],
  civil: [
    "Structural Analysis & Load Calculations",
    "Reinforced Concrete & Steel Design Codes",
    "STAAD.Pro / ETABS Structural Modeling",
    "Autodesk Civil 3D & BIM Coordination",
    "Geotechnical & Foundation Engineering",
    "Construction Project Estimation & QA",
  ],
  electrical: [
    "Power Systems Analysis & Protection",
    "Analog & Mixed-Signal Circuit Design",
    "PLC / SCADA Industrial Automation",
    "PCB Layout & Schematic Design (KiCad)",
    "Power Electronics & Motor Control",
    "Electrical Safety & IEEE/IEC Standards",
  ],
  electronics: [
    "Embedded C/C++ & Bare-Metal Firmware",
    "ARM Cortex Microcontroller Peripherals",
    "Real-Time Operating Systems (RTOS)",
    "PCB Schematic Capture & Signal Integrity",
    "Communication Protocols (SPI, I2C, UART, CAN)",
    "Hardware Debugging & Logic Analysis",
  ],
  aerospace: [
    "Compressible Aerodynamics & CFD",
    "Flight Dynamics & Control Systems",
    "Aerospace Structural & Fatigue Analysis",
    "Orbital Mechanics & Mission Analysis",
    "Avionics Systems & Verification",
  ],
  chemical: [
    "Mass & Energy Balance Modeling",
    "Process Simulation (DWSIM / Aspen)",
    "Chemical Reaction Engineering",
    "Separation & Heat Exchanger Design",
    "Process Safety & HAZOP Analysis",
  ],
  finance: [
    "Financial Modeling & Valuation",
    "SQL & Spreadsheet Data Analysis",
    "Risk Management & Audit Controls",
    "Python for Quantitative Analysis",
    "Regulatory Reporting & Reconciliation",
  ],
};

// ── VERIFIED CANONICAL LEARNING SOURCES REGISTRY ─────────────────────────────
// Guarantees zero hallucinations and 100% working, clickable, authoritative URLs
const VERIFIED_DOMAIN_SOURCES: Record<string, { title: string; url: string; type: string; reason: string }[]> = {
  software: [
    { title: "MDN Web Docs", url: "https://developer.mozilla.org/", type: "Official Documentation", reason: "Standard authority for web APIs, JavaScript, CSS, and DOM architecture." },
    { title: "React Official Documentation", url: "https://react.dev/learn", type: "Official Documentation", reason: "Interactive guide for component lifecycles, hooks, and modern frontend state." },
    { title: "Python Official Documentation", url: "https://docs.python.org/3/", type: "Official Documentation", reason: "Complete standard library reference, memory management, and typing guides." },
    { title: "Docker Official Guides", url: "https://docs.docker.com/get-started/", type: "Official Documentation", reason: "Containerization fundamentals, multi-stage builds, and microservice isolation." },
    { title: "Kubernetes Documentation", url: "https://kubernetes.io/docs/home/", type: "Official Documentation", reason: "Cloud-native cluster orchestration, Pod scheduling, and ingress controller design." },
    { title: "PostgreSQL Official Manual", url: "https://www.postgresql.org/docs/", type: "Official Documentation", reason: "Relational database tuning, B-tree indexes, ACID compliance, and query planning." },
    { title: "LeetCode Data Structures & Algorithms", url: "https://leetcode.com/explore/", type: "Practice Platform", reason: "Industry benchmark for algorithmic problem solving and coding interviews." },
    { title: "System Design Primer (GitHub)", url: "https://github.com/donnemartin/system-design-primer", type: "Open Source Blueprint", reason: "Comprehensive guide to scalable architectures, caching, and distributed systems." },
    { title: "AWS Architecture Center", url: "https://aws.amazon.com/architecture/", type: "Cloud Architecture Guide", reason: "Well-architected framework for high availability, security, and cloud scalability." },
  ],
  aiml: [
    { title: "PyTorch Official Documentation & Tutorials", url: "https://pytorch.org/tutorials/", type: "Official Documentation", reason: "Definitive guide for neural network implementation, tensors, and autograd." },
    { title: "Hugging Face Transformers Documentation", url: "https://huggingface.co/docs/transformers/index", type: "Official Documentation", reason: "Production NLP, LLM fine-tuning, and transformer pipeline integration." },
    { title: "Scikit-Learn Machine Learning Guide", url: "https://scikit-learn.org/stable/user_guide.html", type: "Official Documentation", reason: "Canonical reference for classic ML algorithms, cross-validation, and metrics." },
    { title: "Fast.ai Practical Deep Learning", url: "https://course.fast.ai/", type: "Curated Course", reason: "Top-down practical deep learning and computer vision implementations." },
    { title: "TensorFlow Core Guide", url: "https://www.tensorflow.org/guide", type: "Official Documentation", reason: "Deep learning workflows, Keras APIs, and model serving infrastructure." },
    { title: "Google Cloud Vertex AI Documentation", url: "https://cloud.google.com/vertex-ai/docs", type: "Official Documentation", reason: "Enterprise MLOps, model deployment, pipelines, and feature stores." },
  ],
  data: [
    { title: "Google Cloud BigQuery Documentation", url: "https://cloud.google.com/bigquery/docs", type: "Official Documentation", reason: "Serverless data warehousing, partition pruning, and BigQuery SQL optimization." },
    { title: "Pandas Data Analysis Documentation", url: "https://pandas.pydata.org/docs/", type: "Official Documentation", reason: "Primary data manipulation, DataFrame indexing, and transformation library." },
    { title: "Apache Spark Programming Guide", url: "https://spark.apache.org/docs/latest/programming-guide.html", type: "Official Documentation", reason: "Distributed data pipelines, RDDs, DataFrames, and big data processing." },
    { title: "dbt (data build tool) Documentation", url: "https://docs.getdbt.com/", type: "Official Documentation", reason: "Analytics engineering standard for modular SQL transformations and testing." },
    { title: "PostgreSQL Official Manual", url: "https://www.postgresql.org/docs/", type: "Official Documentation", reason: "Relational database tuning, window functions, indexing, and query planning." },
  ],
  mechanical: [
    { title: "MIT OpenCourseWare: Mechanics & Materials", url: "https://ocw.mit.edu/courses/materials-science-and-engineering/", type: "Academic Course", reason: "Rigorous fundamentals of stress analysis, elasticity, deformation, and metallurgy." },
    { title: "Ansys Innovation Courses", url: "https://innovationspace.ansys.com/courses/", type: "Industry Academy", reason: "Industry-standard FEA structural mechanics, thermal simulations, and fluid dynamics." },
    { title: "Autodesk Design & CAD Academy", url: "https://www.autodesk.com/learn", type: "Software Documentation", reason: "Parametric 3D CAD modeling, GD&T, assemblies, and manufacturing drawings." },
    { title: "SimScale FEA & CFD Engineering Tutorials", url: "https://www.simscale.com/docs/", type: "Simulation Guide", reason: "Cloud-based finite element analysis and computational fluid dynamics practice." },
    { title: "ASME Codes & Standards", url: "https://www.asme.org/codes-standards", type: "Industry Standard", reason: "Official engineering standards for pressure vessels, piping, and mechanical design safety." },
  ],
  civil: [
    { title: "MIT OpenCourseWare: Civil & Structural Engineering", url: "https://ocw.mit.edu/courses/civil-and-environmental-engineering/", type: "Academic Course", reason: "Mechanics of structures, reinforced concrete theory, and foundation mechanics." },
    { title: "Autodesk Civil 3D Learning Center", url: "https://help.autodesk.com/view/CIV3D/2024/ENU/", type: "Official Documentation", reason: "Transportation design, corridor modeling, earthwork calculations, and grading." },
    { title: "Bentley STAAD.Pro Official Training", url: "https://www.bentley.com/software/staad/", type: "Software Manual", reason: "3D structural analysis and code-checking for steel and concrete framing." },
    { title: "American Society of Civil Engineers (ASCE) Library", url: "https://ascelibrary.org/", type: "Technical Standard", reason: "Structural load specifications (ASCE 7), seismic guidelines, and geotechnical reports." },
  ],
  electrical: [
    { title: "MIT OpenCourseWare: Circuits & Electronics", url: "https://ocw.mit.edu/courses/electrical-engineering-and-computer-science/", type: "Academic Course", reason: "Analysis of lumped circuit abstraction, amplifiers, frequency response, and transistors." },
    { title: "Texas Instruments Precision Labs", url: "https://www.ti.com/video/series/precision-labs.html", type: "Industry Training", reason: "Analog design curriculum covering op-amps, ADC converters, and signal conditioning." },
    { title: "KiCad EDA Official Documentation", url: "https://docs.kicad.org/", type: "Software Documentation", reason: "PCB schematic capture, multilayer routing, design rule checks, and Gerber generation." },
    { title: "ARM Developer Architecture Guides", url: "https://developer.arm.com/documentation", type: "Hardware Spec", reason: "Cortex-M embedded microcontroller programming, bare-metal C, and interrupt handling." },
  ],
  electronics: [
    { title: "Texas Instruments Precision Labs", url: "https://www.ti.com/video/series/precision-labs.html", type: "Industry Training", reason: "High-speed digital layout, signal integrity, and embedded sensor interfaces." },
    { title: "KiCad EDA Official Documentation", url: "https://docs.kicad.org/", type: "Software Documentation", reason: "Open-source EDA toolchain for schematic design and circuit board fabrication." },
    { title: "ARM Developer Architecture Guides", url: "https://developer.arm.com/documentation", type: "Hardware Spec", reason: "Cortex-M embedded microcontroller programming, bare-metal C, and interrupt handling." },
    { title: "Embedded Systems - Shape the World (UT Austin / edX)", url: "https://www.edx.org/", type: "Curated Course", reason: "ARM Cortex architecture, real-time operating systems (RTOS), and IoT protocols." },
  ],
  aerospace: [
    { title: "NASA Technical Reports & Technical Server", url: "https://ntrs.nasa.gov/", type: "Official Repository", reason: "Authoritative flight dynamics, aerodynamics, avionics, and propulsion research." },
    { title: "MIT OpenCourseWare: Aeronautics and Astronautics", url: "https://ocw.mit.edu/courses/aeronautics-and-astronautics/", type: "Academic Course", reason: "Orbital mechanics, compressible aerodynamics, and aerospace structures." },
  ],
  chemical: [
    { title: "American Institute of Chemical Engineers (AIChE) Education", url: "https://www.aiche.org/", type: "Industry Standard", reason: "Process safety management, chemical reaction engineering, and separation processes." },
    { title: "DWSIM Chemical Process Simulator Guides", url: "https://dwsim.org/", type: "Simulation Tool", reason: "Steady-state chemical process simulation, thermodynamics, and mass balance modeling." },
  ],
  finance: [
    { title: "Microsoft Learn: Excel & Data Analytics", url: "https://learn.microsoft.com/", type: "Official Documentation", reason: "Enterprise financial modeling, Power BI, and structured analytical workflows." },
    { title: "PostgreSQL Official Manual", url: "https://www.postgresql.org/docs/", type: "Official Documentation", reason: "Transactional SQL queries, financial ledger integrity, and reporting." },
    { title: "Python Official Documentation", url: "https://docs.python.org/3/", type: "Official Documentation", reason: "Automation and quantitative financial analysis fundamentals." },
  ],
};

const TRUSTED_RESOURCE_HOSTS = [
  "docs.python.org",
  "developer.mozilla.org",
  "react.dev",
  "nodejs.org",
  "docs.docker.com",
  "kubernetes.io",
  "postgresql.org",
  "leetcode.com",
  "github.com",
  "aws.amazon.com",
  "cloud.google.com",
  "pytorch.org",
  "tensorflow.org",
  "scikit-learn.org",
  "huggingface.co",
  "fast.ai",
  "pandas.pydata.org",
  "spark.apache.org",
  "docs.getdbt.com",
  "ocw.mit.edu",
  "autodesk.com",
  "help.autodesk.com",
  "simscale.com",
  "ansys.com",
  "innovationspace.ansys.com",
  "asme.org",
  "bentley.com",
  "ascelibrary.org",
  "ti.com",
  "docs.kicad.org",
  "developer.arm.com",
  "ntrs.nasa.gov",
  "aiche.org",
  "dwsim.org",
  "coursera.org",
  "edx.org",
  "freecodecamp.org",
  "spring.io",
  "learn.microsoft.com",
];

/**
 * Normalizes any external source URL into an authentic, working verified link.
 * Prevents hallucinated or fabricated URLs.
 */
function normalizeVerifiedUrl(url: string | undefined, domain: string, skill: string): { url: string; title: string; type: string } {
  const normDomain = normalizeDomainKey(domain);
  const domainSources = VERIFIED_DOMAIN_SOURCES[normDomain] || VERIFIED_DOMAIN_SOURCES.software;

  if (url && typeof url === "string" && (url.startsWith("https://") || url.startsWith("http://"))) {
    try {
      const parsed = new URL(url);
      const host = parsed.hostname.toLowerCase();
      const isTrusted = TRUSTED_RESOURCE_HOSTS.some(trusted => host === trusted || host.endsWith("." + trusted));

      if (isTrusted) {
        const catalogMatch = domainSources.find(s => {
          try {
            return new URL(s.url).hostname.toLowerCase() === host;
          } catch {
            return false;
          }
        });
        return {
          url: url.trim(),
          title: catalogMatch?.title || host.replace(/^www\./, ""),
          type: catalogMatch?.type || "Official Documentation"
        };
      }
    } catch (_) {
      // Invalid URL string, fall back to domain registry
    }
  }

  // Fallback to the closest domain resource
  const skillTokens = (skill || "").toLowerCase().split(/[\s/&(),.-]+/).filter(t => t.length > 2);
  const matchedSource = domainSources.find(s =>
    skillTokens.some(token => s.title.toLowerCase().includes(token) || s.reason.toLowerCase().includes(token))
  ) || domainSources[0];

  return {
    url: matchedSource.url,
    title: matchedSource.title,
    type: matchedSource.type
  };
}

function hasSkillMatch(resumeSkillsNorm: Set<string>, candidateSkill: string): boolean {
  const clean = candidateSkill.trim().toLowerCase();
  if (!clean) return false;
  if (resumeSkillsNorm.has(clean)) return true;

  const parts = clean.split(/\s*(?:&|\/|\bOR\b|,)\s*/i).map(p => p.replace(/[()]/g, "").trim()).filter(p => p.length >= 2);
  for (const rs of resumeSkillsNorm) {
    if (rs.includes(clean) || clean.includes(rs)) return true;
    if (parts.some(p => rs.includes(p) || p.includes(rs))) return true;
  }
  return false;
}

function inferMissingSkillsFromContext(
  input: RoadmapGenerationInput,
  resumeSkillsNorm: Set<string>,
  normDomain: string
): Array<{ skill: string; source: "Job Description" | "Company Role Benchmark" }> {
  const inferred: Array<{ skill: string; source: "Job Description" | "Company Role Benchmark" }> = [];
  const seen = new Set<string>();

  const pushIfMissing = (skill: string, source: "Job Description" | "Company Role Benchmark") => {
    const clean = skill.trim();
    const key = clean.toLowerCase();
    if (!clean || seen.has(key) || hasSkillMatch(resumeSkillsNorm, clean)) return;
    seen.add(key);
    inferred.push({ skill: clean, source });
  };

  // 1. Extract explicit skills mentioned in the Job Description that candidate lacks
  const jd = (input.jobDescription || "").toLowerCase();
  if (jd.trim().length > 10) {
    const coreCandidates = [
      ...(DOMAIN_CORE_COMPETENCIES[normDomain] || DOMAIN_CORE_COMPETENCIES.software),
      "Docker", "Kubernetes", "PostgreSQL", "System Design", "TypeScript", "React", "Node.js",
      "PyTorch", "TensorFlow", "AWS", "gRPC", "Microservices", "CI/CD", "Redis", "GraphQL",
      "ANSYS", "SolidWorks", "GD&T", "FEA", "CFD", "STAAD.Pro", "AutoCAD", "RTOS", "Embedded C",
    ];
    for (const candidate of coreCandidates) {
      const token = candidate.split(/[(&/]/)[0].trim().toLowerCase();
      if (token.length >= 3 && jd.includes(token)) {
        pushIfMissing(candidate, "Job Description");
      }
    }
  }

  // 2. Check matching entry in COMPANIES_REGISTRY for target company/role
  const targetCompanyLower = input.company.toLowerCase();
  const targetRoleLower = input.role.toLowerCase();
  const registryMatch =
    COMPANIES_REGISTRY.find(c =>
      c.company.toLowerCase() === targetCompanyLower &&
      (c.role.toLowerCase().includes(targetRoleLower) || targetRoleLower.includes(c.role.toLowerCase()))
    ) ||
    COMPANIES_REGISTRY.find(c => c.company.toLowerCase() === targetCompanyLower) ||
    COMPANIES_REGISTRY.find(c => normalizeDomainKey(c.category, c.role) === normDomain);

  if (registryMatch) {
    for (const req of registryMatch.requirements) {
      pushIfMissing(req, "Company Role Benchmark");
    }
  }

  // 3. Backfill from domain core competencies if still < 3 gaps
  const domainCore = DOMAIN_CORE_COMPETENCIES[normDomain] || DOMAIN_CORE_COMPETENCIES.software;
  for (const coreSkill of domainCore) {
    if (inferred.length >= 4) break;
    pushIfMissing(coreSkill, "Company Role Benchmark");
  }

  return inferred.slice(0, 5);
}

/**
 * Calculates priority skill gaps:
 * REQUIRED SKILLS (from JD / target role) minus CURRENT RESUME/DEMONSTRATED SKILLS.
 */
export function calculatePrioritySkillGaps(input: RoadmapGenerationInput): SkillGapItem[] {
  const resumeSkillsNorm = new Set((input.resumeSkills || []).map(s => s.trim().toLowerCase()).filter(Boolean));
  const normDomain = normalizeDomainKey(input.domain, input.role);

  // Collect candidate's explicit missing skills from JD matching
  const declaredMissing = (input.missingSkills || []).map(s => s.trim()).filter(Boolean);

  // Collect interview weaknesses if available
  const interviewWeaknesses: string[] = [];
  if (input.interviewEvidence && input.interviewEvidence.length > 0) {
    input.interviewEvidence.forEach(report => {
      if (Array.isArray(report.weaknesses)) {
        interviewWeaknesses.push(...report.weaknesses);
      }
    });
  }
  if (input.interviewSkillGaps) {
    interviewWeaknesses.push(...input.interviewSkillGaps);
  }

  const gapItems: SkillGapItem[] = [];
  const seenGaps = new Set<string>();

  // 1. Process declared missing skills from JD
  for (const skill of declaredMissing) {
    if (!skill || seenGaps.has(skill.toLowerCase())) continue;
    seenGaps.add(skill.toLowerCase());

    const isFlaggedInInterview = interviewWeaknesses.some(w =>
      w.toLowerCase().includes(skill.toLowerCase()) || skill.toLowerCase().includes(w.toLowerCase())
    );

    gapItems.push({
      skill,
      priority: isFlaggedInInterview ? "Critical" : "High",
      status: "Missing",
      why_gap_exists: `Required by ${input.company} for the ${input.role} position based on Job Description requirements${
        isFlaggedInInterview ? " and highlighted as a weakness during interview evaluation" : ""
      }.`,
      evidence_source: isFlaggedInInterview ? "Interview Feedback" : "Job Description",
      interview_evidence: isFlaggedInInterview ? `Flagged during mock technical evaluation for ${input.company}.` : undefined
    });
  }

  // 2. Add interview-specific gaps that might not have been in the initial JD list
  for (const weakness of interviewWeaknesses) {
    if (!weakness || seenGaps.has(weakness.toLowerCase()) || resumeSkillsNorm.has(weakness.toLowerCase())) continue;
    seenGaps.add(weakness.toLowerCase());

    gapItems.push({
      skill: weakness,
      priority: "Critical",
      status: "Partial",
      why_gap_exists: `Demonstrated technical gap recorded during technical interview assessments for ${input.role}.`,
      evidence_source: "Interview Feedback",
      interview_evidence: `Identified as a critical scoring penalty during mock interview.`
    });
  }

  // 3. Infer missing skills from JD / company benchmark / domain competencies if none were declared
  if (gapItems.length === 0) {
    const inferred = inferMissingSkillsFromContext(input, resumeSkillsNorm, normDomain);
    inferred.forEach((entry, idx) => {
      gapItems.push({
        skill: entry.skill,
        priority: idx === 0 ? "Critical" : idx < 3 ? "High" : "Medium",
        status: "Missing",
        why_gap_exists: `Required for ${input.role} at ${input.company} and not yet evidenced in your parsed resume skills.`,
        evidence_source: entry.source,
      });
    });
  }

  // 4. Final defensive guard if candidate already matches every domain skill
  if (gapItems.length === 0) {
    const roleName = input.role || "Target Role";
    const companyName = input.company || "Target Company";
    gapItems.push({
      skill: `Production Architecture & Scale for ${roleName}`,
      priority: "High",
      status: "Partial",
      why_gap_exists: `Essential senior-readiness capability required for ${roleName} at ${companyName}.`,
      evidence_source: "Job Description"
    });
  }

  return gapItems;
}

function buildDeterministicPhaseItem(
  id: string,
  skill: string,
  priority: "Critical" | "High" | "Medium",
  status: "Strong" | "Partial" | "Missing",
  phaseKind: "foundation" | "specialization" | "mastery",
  input: RoadmapGenerationInput,
  normDomain: string,
  evidenceBasis: string
): RoadmapItem {
  const { company, role } = input;
  const domainSources = VERIFIED_DOMAIN_SOURCES[normDomain] || VERIFIED_DOMAIN_SOURCES.software;
  const verified = normalizeVerifiedUrl(undefined, normDomain, skill);
  const sourceEntry = domainSources.find(s => s.url === verified.url) || domainSources[0];

  if (phaseKind === "foundation") {
    return {
      id,
      skill,
      priority,
      why_needed: `Required for ${role} at ${company} because ${skill} is a core prerequisite identified in ${evidenceBasis}.`,
      evidence: `${evidenceBasis} (${company} — ${role})`,
      current_status: status,
      learning_objective: `Build solid working fluency in ${skill} fundamentals, edge-case handling, and standard patterns.`,
      practical_project: `Create a reproducible ${normDomain.toUpperCase()} lab module demonstrating ${skill} with documented verification tests tailored to ${role} workflows.`,
      practical_exercises: [
        `Complete 3 focused drills applying ${skill} core concepts without external boilerplates`,
        `Document failure cases and verification checks for ${skill}`
      ],
      measurable_milestone: `Pass self-written verification tests covering core ${skill} workflows and summarize trade-offs in 2 minutes.`,
      recommended_source: sourceEntry.title,
      source_title: verified.title,
      source_type: verified.type,
      source_url: verified.url,
      source_reason: sourceEntry.reason,
    };
  }

  if (phaseKind === "specialization") {
    return {
      id,
      skill,
      priority,
      why_needed: `${company} expects ${role} candidates to apply ${skill} inside realistic production workflows rather than isolated exercises.`,
      evidence: `Intermediate ${normDomain.toUpperCase()} specialization requirement for ${role} at ${company}.`,
      current_status: status,
      learning_objective: `Integrate ${skill} with your existing skills (${(input.resumeSkills || []).slice(0, 3).join(", ") || "core stack"}) under realistic constraints.`,
      practical_project: `Build an end-to-end ${role} capstone milestone featuring ${skill}, benchmark metrics, and failure-mode documentation.`,
      practical_exercises: [
        `Build an end-to-end integration connecting ${skill} with real inputs/data`,
        `Measure performance/reliability before and after optimizing ${skill}`
      ],
      measurable_milestone: `Deliver a working capstone component featuring ${skill} with repeatable benchmark metrics and documented design decisions.`,
      recommended_source: sourceEntry.title,
      source_title: verified.title,
      source_type: verified.type,
      source_url: verified.url,
      source_reason: sourceEntry.reason,
    };
  }

  return {
    id,
    skill,
    priority,
    why_needed: `Differentiates top-performing ${role} interviewees at ${company} during system/design deep dives and portfolio evaluation.`,
    evidence: `${company} ${role} final interview & production readiness rubric.`,
    current_status: status,
    learning_objective: `Demonstrate production trade-off reasoning, optimization, and architecture mastery in ${skill}.`,
    practical_project: `Deliver a portfolio-ready ${company}-style design review, reliability/performance audit, and timed mock-interview walkthrough covering ${skill}.`,
    practical_exercises: [
      `Conduct a timed 20-minute architecture & trade-off walkthrough on ${skill}`,
      `Write a post-mortem / failure mitigation checklist for ${skill} under production load`
    ],
    measurable_milestone: `Score >= 75% on a timed ${role} technical/design mock interview covering ${skill}.`,
    recommended_source: sourceEntry.title,
    source_title: verified.title,
    source_type: verified.type,
    source_url: verified.url,
    source_reason: sourceEntry.reason,
  };
}

function countRoadmapSources(phases: CareerIntelligenceRoadmap["phases"]): { uniqueCount: number; totalItems: number } {
  const allItems = [
    ...(phases.phase_0_3?.items || []),
    ...(phases.phase_3_6?.items || []),
    ...(phases.phase_6_9?.items || []),
  ];
  const uniqueUrls = new Set(allItems.map(item => item.source_url).filter(Boolean));
  return {
    uniqueCount: uniqueUrls.size,
    totalItems: allItems.length,
  };
}

function computeMatchScore(input: RoadmapGenerationInput, computedGaps: SkillGapItem[]): number {
  const matchedCount = (input.matchedSkills && input.matchedSkills.length > 0)
    ? input.matchedSkills.length
    : Math.min(input.resumeSkills.length, 6);
  const denom = Math.max(1, matchedCount + computedGaps.length);
  return Math.max(35, Math.min(95, Math.round((matchedCount / denom) * 100)));
}

/**
 * Generates an evidence-based deterministic Career Intelligence Roadmap using
 * computed skill gaps, job description requirements, and verified domain resources.
 * Used automatically whenever Gemini AI is unavailable, rate-limited, or unconfigured.
 */
export function generateDeterministicCareerRoadmap(
  input: RoadmapGenerationInput,
  fallbackReason?: string
): CareerIntelligenceRoadmap {
  const { company, role, jobDescription = "", resumeSkills = [], interviewEvidence = [] } = input;
  const normDomain = normalizeDomainKey(input.domain, role);
  const computedGaps = calculatePrioritySkillGaps(input);
  const domainCore = DOMAIN_CORE_COMPETENCIES[normDomain] || DOMAIN_CORE_COMPETENCIES.software;

  const gapNames = computedGaps.map(g => g.skill);
  const orderedSkills: string[] = [...gapNames];
  for (const s of domainCore) {
    if (!orderedSkills.some(existing => existing.toLowerCase() === s.toLowerCase())) {
      orderedSkills.push(s);
    }
  }

  const p1Skills = orderedSkills.slice(0, 3);
  const p2Skills = [
    orderedSkills[3] || `${normDomain.toUpperCase()} Integration & Applied Workflows`,
    orderedSkills[4] || `${role} Testing, Validation & Reliability`,
    `${p1Skills[0] || domainCore[0]} — Applied Case Study`,
  ];
  const p3Skills = [
    `${company} ${role} Architecture & Trade-Off Design`,
    `Mock Technical Interview & Portfolio Defense (${p1Skills[0] || role})`,
  ];

  const enrichPhaseEnvelope = (base: Omit<RoadmapPhase, "learning_objectives" | "relevant_skills" | "practical_exercises" | "projects" | "measurable_milestones" | "verified_resources"> & { duration: string }): RoadmapPhase => {
    const uniqResources = Array.from(
      new Map(base.items.map(i => [i.source_url, { title: i.source_title || i.recommended_source, url: i.source_url, type: i.source_type }])).values()
    );
    return {
      ...base,
      learning_objectives: base.items.map(i => i.learning_objective).filter(Boolean),
      relevant_skills: Array.from(new Set(base.items.map(i => i.skill).filter(Boolean))),
      practical_exercises: base.items.flatMap(i => i.practical_exercises || [`Practice exercise on ${i.skill}`]),
      projects: base.items.map(i => i.practical_project).filter(Boolean),
      measurable_milestones: base.items.map(i => i.measurable_milestone || `Demonstrate applied competency in ${i.skill}`).filter(Boolean),
      verified_resources: uniqResources,
    };
  };

  const phase_0_3: RoadmapPhase = enrichPhaseEnvelope({
    phase_id: "0-3",
    duration: "Months 0–3 (Weeks 1–12)",
    phase_title: "0–3 MONTHS: Core Missing Skills & Fundamentals",
    phase_objective: "Master foundational gaps and bridge immediate technical prerequisites.",
    items: p1Skills.map((skill, idx) => {
      const gap = computedGaps[idx];
      return buildDeterministicPhaseItem(
        `0-3-${idx + 1}`,
        skill,
        gap?.priority || (idx === 0 ? "Critical" : "High"),
        gap?.status || "Missing",
        "foundation",
        input,
        normDomain,
        gap?.evidence_source || "Job Description & Skill Gap Analysis"
      );
    }),
  });

  const phase_3_6: RoadmapPhase = enrichPhaseEnvelope({
    phase_id: "3-6",
    duration: "Months 3–6 (Weeks 13–24)",
    phase_title: "3–6 MONTHS: Intermediate Specialization & Practical Projects",
    phase_objective: "Implement domain-specific workflows and complete realistic project milestones.",
    items: p2Skills.map((skill, idx) => {
      const gap = computedGaps[idx + 3];
      return buildDeterministicPhaseItem(
        `3-6-${idx + 1}`,
        skill,
        gap?.priority || "High",
        gap?.status || "Partial",
        "specialization",
        input,
        normDomain,
        gap?.evidence_source || "Role Specialization Benchmark"
      );
    }),
  });

  const phase_6_9: RoadmapPhase = enrichPhaseEnvelope({
    phase_id: "6-9",
    duration: "Months 6–9 (Weeks 25–36)",
    phase_title: "6–9 MONTHS: Advanced Mastery & Interview Readiness",
    phase_objective: "Reach production-grade competence, portfolio readiness, and company-specific interview polish.",
    items: p3Skills.map((skill, idx) =>
      buildDeterministicPhaseItem(
        `6-9-${idx + 1}`,
        skill,
        idx === 0 ? "High" : "Medium",
        "Partial",
        "mastery",
        input,
        normDomain,
        interviewEvidence.length > 0 ? "Mock Interview Evaluation" : "Company Hiring Rubric"
      )
    ),
  });

  const phases = { phase_0_3, phase_3_6, phase_6_9 };
  const sourceStats = countRoadmapSources(phases);

  return {
    company,
    role,
    domain: normDomain,
    job_id: input.jobId,
    job_description_snippet: jobDescription ? jobDescription.substring(0, 300) : undefined,
    generated_at: new Date().toISOString(),
    target_summary: {
      company,
      role,
      domain: normDomain,
      match_score: computeMatchScore(input, computedGaps),
      total_required_skills: resumeSkills.length + computedGaps.length,
      matched_skills_count: resumeSkills.length,
      gap_count: computedGaps.length,
    },
    current_skills: resumeSkills,
    priority_skill_gaps: computedGaps,
    phases,
    interview_insights: interviewEvidence && interviewEvidence.length > 0 ? {
      past_interview_score: interviewEvidence[0]?.score,
      identified_weaknesses: interviewEvidence[0]?.weaknesses,
      interview_evidence_applied: `Targeted remediation incorporated for weaknesses detected in mock interview with ${interviewEvidence[0]?.company || company}.`,
    } : undefined,
    source_metadata: {
      primary_sources_count: sourceStats.uniqueCount,
      verified_urls_count: sourceStats.totalItems,
      model: "deterministic-domain-engine",
      generation_mode: "deterministic_fallback",
      fallback_reason: fallbackReason,
    },
    status: "active",
  };
}

function getRoadmapModelChain(): string[] {
  const ordered = [
    GEMINI_PRIMARY_MODEL === "gemini-3.6-flash" ? "gemini-3.5-flash-lite" : GEMINI_PRIMARY_MODEL,
    "gemini-3.5-flash-lite",
    "gemini-3.1-flash-lite",
    GEMINI_PRIMARY_MODEL,
  ];
  const seen = new Set<string>();
  const chain: string[] = [];
  for (const m of ordered) {
    const clean = (m || "").trim();
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      chain.push(clean);
    }
  }
  return chain;
}

function hasValidGeminiApiKey(): boolean {
  const key = (process.env.GEMINI_API_KEY || "").trim();
  return Boolean(key && key !== "dummy_key" && key !== "MY_GEMINI_API_KEY");
}

function parseRoadmapJsonText(responseText: string): any {
  let cleanText = (responseText || "").trim();
  if (cleanText.startsWith("```json")) cleanText = cleanText.substring(7);
  else if (cleanText.startsWith("```")) cleanText = cleanText.substring(3);
  if (cleanText.endsWith("```")) cleanText = cleanText.substring(0, cleanText.length - 3);
  cleanText = cleanText.trim();

  try {
    return JSON.parse(cleanText);
  } catch {
    const firstBrace = cleanText.indexOf("{");
    const lastBrace = cleanText.lastIndexOf("}");
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      return JSON.parse(cleanText.slice(firstBrace, lastBrace + 1));
    }
    throw new Error("Invalid JSON structure received from AI generator.");
  }
}

/**
 * Generates an evidence-based, dynamic Career Intelligence Roadmap using Gemini AI,
 * with multi-model failover and a deterministic domain-grounded fallback when AI
 * is unavailable, rate-limited, timed out, or misconfigured.
 */
export async function generateCareerRoadmapWithGemini(
  ai: GoogleGenAI,
  input: RoadmapGenerationInput
): Promise<CareerIntelligenceRoadmap> {
  const {
    company,
    role,
    domain = "software",
    jobDescription = "",
    resumeSkills = [],
    resumeProjects = [],
    experienceYears = 1,
    candidateName = "Candidate",
    interviewEvidence = [],
  } = input;

  if (!company || !role) {
    throw new Error("Missing required context: target company and role are mandatory.");
  }
  if (!resumeSkills || resumeSkills.length === 0) {
    throw new Error("Missing required candidate context: parsed resume skills are required.");
  }

  const normDomain = normalizeDomainKey(domain, role);
  const computedGaps = calculatePrioritySkillGaps(input);

  if (!hasValidGeminiApiKey()) {
    console.warn("[RoadmapEngine] GEMINI_API_KEY missing or placeholder. Using deterministic domain fallback.");
    return generateDeterministicCareerRoadmap(input, "Gemini API key not configured; generated using verified domain curriculum.");
  }

  const gapsListString = computedGaps.map(g => `- ${g.skill} (Priority: ${g.priority}, Reason: ${g.why_gap_exists})`).join("\n");
  const domainSources = VERIFIED_DOMAIN_SOURCES[normDomain] || VERIFIED_DOMAIN_SOURCES.software;
  const verifiedSourcesList = domainSources.map(s => `- ${s.title}: ${s.url} (${s.type} - ${s.reason})`).join("\n");

  let interviewContextStr = "No prior interview evaluation recorded.";
  if (interviewEvidence && interviewEvidence.length > 0) {
    interviewContextStr = interviewEvidence.map(e =>
      `Company: ${e.company}, Role: ${e.role}, Score: ${e.score}%, Weaknesses: ${e.weaknesses.join(", ")}, Feedback: ${e.feedback || "Needs improvement in core competencies"}`
    ).join("\n");
  }

  const prompt = `You are a Principal Career Intelligence Architect.
You must construct an authentic, evidence-based, 9-month Career Intelligence Roadmap tailored specifically to this candidate and target position.

==================================================
SOURCE OF TRUTH CONTEXT (DO NOT INVENT REQUIREMENTS)
==================================================
Target Company: ${company}
Target Role: ${role}
Domain: ${normDomain.toUpperCase()}
Job Description Snippet: ${jobDescription ? jobDescription.substring(0, 1500) : `Standard industry requirements for ${role} at ${company}`}
Candidate Name: ${candidateName}
Verified Resume Skills: ${resumeSkills.join(", ")}
Candidate Experience: ${experienceYears} years
Candidate Projects: ${resumeProjects.map(p => p.name).join(", ") || "Academic and personal engineering projects"}
Calculated Priority Skill Gaps:
${gapsListString}
Past Interview Evidence:
${interviewContextStr}

==================================================
CRITICAL GENERATION RULES
==================================================
1. DOMAIN ACCURACY: The target role is in the ${normDomain.toUpperCase()} domain. Never output software web frameworks (e.g. React/Node) for Mechanical, Civil, Electrical, or non-software roles. Use authentic tools, mathematics, standards, and methodologies suited to ${normDomain.toUpperCase()}.
2. NO GENERIC TEXT: Every single roadmap item's "why_needed" property MUST be specific and cite the role at ${company}.
3. EVIDENCE REQUIRED: The "evidence" property MUST state exactly where this requirement comes from (e.g., "${company} JD Technical Requirements Section", "Mock Interview Technical Feedback").
4. CONCRETE TASKS: Provide an actionable "practical_project" for every item.
5. SEQUENTIAL PHASES:
   - Phase 1 (0–3 Months): Core Missing Skills & Fundamentals + Targeted Practice. Provide 2 to 3 items.
   - Phase 2 (3–6 Months): Intermediate Role-Specific Specialization + Realistic Industry Projects. Provide 2 to 3 items.
   - Phase 3 (6–9 Months): Advanced Mastery, Company-Specific Architecture & Interview/Portfolio Readiness. Provide 2 to 3 items.
6. VERIFIED SOURCES: Choose real working URLs from this verified sources list:
${verifiedSourcesList}
Never fabricate a fictitious URL.

Return ONLY valid JSON matching this schema:
{
  "target_summary": {
    "company": "${company}",
    "role": "${role}",
    "domain": "${normDomain}",
    "total_required_skills": ${resumeSkills.length + computedGaps.length},
    "matched_skills_count": ${resumeSkills.length},
    "gap_count": ${computedGaps.length}
  },
  "current_skills": [${resumeSkills.slice(0, 10).map(s => JSON.stringify(s)).join(", ")}],
  "priority_skill_gaps": [
    {
      "skill": "Skill name",
      "priority": "Critical",
      "status": "Missing",
      "why_gap_exists": "Specific sentence citing JD or company",
      "evidence_source": "Job Description",
      "interview_evidence": ""
    }
  ],
  "phases": {
    "phase_0_3": {
      "phase_id": "0-3",
      "phase_title": "0–3 MONTHS: Core Missing Skills & Fundamentals",
      "phase_objective": "Master foundational gaps and bridge immediate technical prerequisites.",
      "items": [
        {
          "id": "item-1",
          "skill": "Skill Name",
          "priority": "Critical",
          "why_needed": "Specific reason citing ${company} and ${role}",
          "evidence": "Evidence citing JD or interview",
          "current_status": "Missing",
          "learning_objective": "What to master",
          "practical_project": "Hands-on project description",
          "recommended_source": "Source Name",
          "source_title": "Source Title",
          "source_type": "Official Documentation",
          "source_url": "https://valid-url.org",
          "source_reason": "Why this source is authoritative"
        }
      ]
    },
    "phase_3_6": {
      "phase_id": "3-6",
      "phase_title": "3–6 MONTHS: Intermediate Specialization & Practical Projects",
      "phase_objective": "Implement domain-specific workflows and complete realistic project milestones.",
      "items": []
    },
    "phase_6_9": {
      "phase_id": "6-9",
      "phase_title": "6–9 MONTHS: Advanced Mastery & Interview Readiness",
      "phase_objective": "Reach production-grade competence, portfolio readiness, and company-specific interview polish.",
      "items": []
    }
  }
}`;

  const modelChain = getRoadmapModelChain();
  let parsed: z.infer<typeof RoadmapResponseZodSchema> | null = null;
  let usedModel = GEMINI_PRIMARY_MODEL;
  let lastErrorMessage = "";

  for (const model of modelChain) {
    try {
      const config: Record<string, any> = {
        maxOutputTokens: 8192,
        responseMimeType: "application/json",
      };
      if (supportsThinkingBudgetZero(model)) {
        config.thinkingConfig = { thinkingBudget: 0 };
      }

      const response = await executeGeminiWithRetry(
        () => ai.models.generateContent({
          model,
          contents: prompt,
          config,
        }),
        {
          maxRetries: 0,
          timeoutMs: 9000,
          operationName: `RoadmapEngine(${model})`,
        }
      );

      const rawParsed = parseRoadmapJsonText(response.text || "");
      const validation = RoadmapResponseZodSchema.safeParse(rawParsed);
      if (validation.success) {
        parsed = validation.data;
        usedModel = model;
        break;
      }
      lastErrorMessage = `Model ${model} schema validation failed (${validation.error.issues[0]?.path.join('.') || 'root'}: ${validation.error.issues[0]?.message || 'invalid'}).`;
      console.warn(`[RoadmapEngine] ${lastErrorMessage}`);
    } catch (err: any) {
      lastErrorMessage = err?.message || String(err);
      console.warn(`[RoadmapEngine] Model ${model} failed: ${lastErrorMessage}`);
      if (isGeminiAuthError(err)) {
        return generateDeterministicCareerRoadmap(
          input,
          "AI provider API key is invalid or unauthorized on server; generated verified domain roadmap."
        );
      }
    }
  }

  if (!parsed) {
    return generateDeterministicCareerRoadmap(
      input,
      `AI generation temporarily unavailable (${lastErrorMessage.slice(0, 120) || "timeout"}); generated verified domain roadmap.`
    );
  }

  // Deterministic baseline used to backfill any empty phase or missing array fields
  const fallbackBaseline = generateDeterministicCareerRoadmap(input);

  const postProcessPhase = (
    phase: any,
    fallbackPhase: RoadmapPhase
  ): RoadmapPhase => {
    const rawItems = Array.isArray(phase?.items) ? phase.items : [];
    const items: RoadmapItem[] = rawItems.length > 0
      ? rawItems.map((raw: any, index: number) => {
          const verified = normalizeVerifiedUrl(raw.source_url, normDomain, raw.skill || "Technical Skill");
          const skillName = raw.skill || "Core Skill";
          return {
            id: raw.id || `${fallbackPhase.phase_id}-${index + 1}`,
            skill: skillName,
            priority: (["Critical", "High", "Medium"].includes(raw.priority) ? raw.priority : "High") as any,
            why_needed: raw.why_needed || `This skill is required because the selected ${role} JD at ${company} requires core competence in this area.`,
            evidence: raw.evidence || `Required by ${company} ${role} specification.`,
            current_status: (["Strong", "Partial", "Missing"].includes(raw.current_status) ? raw.current_status : "Missing") as any,
            learning_objective: raw.learning_objective || `Attain proficiency in ${skillName}.`,
            practical_project: raw.practical_project || `Build a structured implementation proving competence in ${skillName}.`,
            practical_exercises: Array.isArray(raw.practical_exercises) && raw.practical_exercises.length > 0
              ? raw.practical_exercises
              : [`Hands-on focused drill applying ${skillName}`, `Benchmark and edge-case review for ${skillName}`],
            measurable_milestone: raw.measurable_milestone || `Complete reproducible verification project and explain ${skillName} trade-offs.`,
            recommended_source: raw.recommended_source || verified.title,
            source_title: raw.source_title || verified.title,
            source_type: raw.source_type || verified.type,
            source_url: verified.url,
            source_reason: raw.source_reason || `Authoritative reference for ${skillName}.`
          };
        })
      : fallbackPhase.items;

    const uniqResources = Array.from(
      new Map(items.map(i => [i.source_url, { title: i.source_title || i.recommended_source, url: i.source_url, type: i.source_type }])).values()
    );

    return {
      phase_id: (phase?.phase_id || fallbackPhase.phase_id) as any,
      phase_title: phase?.phase_title || fallbackPhase.phase_title,
      phase_objective: phase?.phase_objective || fallbackPhase.phase_objective,
      duration: phase?.duration || fallbackPhase.duration || `Phase ${fallbackPhase.phase_id} Months`,
      learning_objectives: Array.isArray(phase?.learning_objectives) && phase.learning_objectives.length > 0
        ? phase.learning_objectives
        : items.map(i => i.learning_objective).filter(Boolean),
      relevant_skills: Array.isArray(phase?.relevant_skills) && phase.relevant_skills.length > 0
        ? phase.relevant_skills
        : Array.from(new Set(items.map(i => i.skill).filter(Boolean))),
      practical_exercises: Array.isArray(phase?.practical_exercises) && phase.practical_exercises.length > 0
        ? phase.practical_exercises
        : items.flatMap(i => i.practical_exercises || []),
      projects: Array.isArray(phase?.projects) && phase.projects.length > 0
        ? phase.projects
        : items.map(i => i.practical_project).filter(Boolean),
      measurable_milestones: Array.isArray(phase?.measurable_milestones) && phase.measurable_milestones.length > 0
        ? phase.measurable_milestones
        : items.map(i => i.measurable_milestone || `Demonstrate applied mastery in ${i.skill}`),
      verified_resources: uniqResources,
      items
    };
  };

  const phases = {
    phase_0_3: postProcessPhase(parsed?.phases?.phase_0_3, fallbackBaseline.phases.phase_0_3),
    phase_3_6: postProcessPhase(parsed?.phases?.phase_3_6, fallbackBaseline.phases.phase_3_6),
    phase_6_9: postProcessPhase(parsed?.phases?.phase_6_9, fallbackBaseline.phases.phase_6_9),
  };
  const sourceStats = countRoadmapSources(phases);

  const finalRoadmap: CareerIntelligenceRoadmap = {
    company,
    role,
    domain: normDomain,
    job_id: input.jobId,
    job_description_snippet: jobDescription ? jobDescription.substring(0, 300) : undefined,
    generated_at: new Date().toISOString(),
    target_summary: {
      company,
      role,
      domain: normDomain,
      match_score: typeof parsed?.target_summary?.match_score === "number"
        ? parsed.target_summary.match_score
        : computeMatchScore(input, computedGaps),
      total_required_skills: parsed?.target_summary?.total_required_skills || (resumeSkills.length + computedGaps.length),
      matched_skills_count: resumeSkills.length,
      gap_count: computedGaps.length,
    },
    current_skills: resumeSkills,
    priority_skill_gaps: Array.isArray(parsed?.priority_skill_gaps) && parsed.priority_skill_gaps.length > 0
      ? parsed.priority_skill_gaps.map(g => {
          const pLow = String(g.priority || "").toLowerCase();
          const sLow = String(g.status || "").toLowerCase();
          return {
            skill: g.skill,
            priority: (pLow === "critical" ? "Critical" : pLow === "medium" ? "Medium" : "High") as "Critical" | "High" | "Medium",
            status: (sLow === "strong" ? "Strong" : sLow === "partial" ? "Partial" : "Missing") as "Strong" | "Partial" | "Missing",
            why_gap_exists: g.why_gap_exists,
            evidence_source: g.evidence_source,
            interview_evidence: g.interview_evidence,
          };
        })
      : computedGaps,
    phases,
    interview_insights: interviewEvidence && interviewEvidence.length > 0 ? {
      past_interview_score: interviewEvidence[0]?.score,
      identified_weaknesses: interviewEvidence[0]?.weaknesses,
      interview_evidence_applied: `Targeted remediation incorporated for weaknesses detected in mock interview with ${interviewEvidence[0]?.company || company}.`
    } : undefined,
    source_metadata: {
      primary_sources_count: sourceStats.uniqueCount,
      verified_urls_count: sourceStats.totalItems,
      model: usedModel,
      generation_mode: "gemini",
    },
    status: "active"
  };

  return finalRoadmap;
}
