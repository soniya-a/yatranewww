/**
 * Comprehensive End-to-End Verification & Regression Suite
 * Covers Priorities 1–5 + Mandatory 5-Role, Normal/VR Parity, Assessment Integrity,
 * Auth Ownership, Failure Resilience, and Persistence/Reload Checks.
 */
import 'dotenv/config';
import dotenv from 'dotenv';
import fs from 'fs';
import os from 'os';
import path from 'path';
if (fs.existsSync('.env.local')) {
  dotenv.config({ path: '.env.local', override: true });
}
import assert from 'assert';
import { spawn, type ChildProcess } from 'child_process';
import { GoogleGenAI } from '@google/genai';
import {
  resolveEffectiveDomain,
  computeDeterministicSkillCoverage,
  computeContextFingerprint,
  buildSharedCandidateContext
} from '../src/types/candidateProfile';
import { resolveJobPrimaryDomain } from '../src/engine/intelligenceRepository';
import { generateCanonicalQuestionSet } from '../src/engine/questionEngine';
import { evaluateInterview } from '../src/engine/assessmentEngine';
import { generateCareerRoadmapWithGemini, generateDeterministicCareerRoadmap } from '../src/engine/roadmapEngine';

interface RoleTestSpec {
  role: string;
  company: string;
  branch: string;
  expectedEffectiveDomain: string;
  expectedQuestionDomain: string;
  skills: string[];
  forbiddenRegex: RegExp;
}

const ROLE_SPECS: RoleTestSpec[] = [
  {
    role: 'Software Engineer',
    company: 'Amazon',
    branch: 'software',
    expectedEffectiveDomain: 'software',
    expectedQuestionDomain: 'software',
    skills: ['TypeScript', 'React', 'PostgreSQL', 'Docker'],
    forbiddenRegex: /\b(ferranti|reinforced concrete|is 456|solidworks)\b/i
  },
  {
    role: 'Embedded Systems Engineer',
    company: 'Qualcomm',
    branch: 'electronics',
    expectedEffectiveDomain: 'electronics',
    expectedQuestionDomain: 'ece',
    skills: ['Embedded C', 'ARM Cortex', 'RTOS', 'SPI'],
    forbiddenRegex: /\b(react hooks|virtual dom|staad\.pro|reinforced concrete)\b/i
  },
  {
    role: 'Mechanical Design Engineer',
    company: 'Bosch',
    branch: 'mechanical',
    expectedEffectiveDomain: 'mechanical',
    expectedQuestionDomain: 'mechanical',
    skills: ['SolidWorks', 'GD&T', 'ANSYS', 'Thermodynamics'],
    forbiddenRegex: /\b(react hooks|virtual dom|verilog|staad\.pro)\b/i
  },
  {
    role: 'Civil Engineer',
    company: 'Larsen & Toubro',
    branch: 'civil',
    expectedEffectiveDomain: 'civil',
    expectedQuestionDomain: 'civil',
    skills: ['STAAD.Pro', 'AutoCAD', 'Reinforced Concrete', 'Geotechnical Engineering'],
    forbiddenRegex: /\b(react hooks|virtual dom|pytorch|verilog|ferranti)\b/i
  },
  {
    role: 'Data Analyst',
    company: 'Flipkart',
    branch: 'mechanical', // Intentional cross-branch candidate override test!
    expectedEffectiveDomain: 'data',
    expectedQuestionDomain: 'data',
    skills: ['SQL', 'Python', 'Pandas', 'Power BI'],
    forbiddenRegex: /\b(verilog|cmos inverter|ferranti|reinforced concrete)\b/i
  }
];

async function sleep(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function waitForServer(baseUrl: string, timeoutMs = 20000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${baseUrl}/api/auth/config`);
      if (res.ok) return;
    } catch {}
    await sleep(250);
  }
  throw new Error(`Timed out waiting for server at ${baseUrl}`);
}

async function runDirectEngineTests() {
  console.log('\n=== PART 1: SHARED CANDIDATE CONTEXT & 5-ROLE ENGINE TESTS ===');

  // Cross-branch target role override
  assert.strictEqual(
    resolveEffectiveDomain('Data Analyst', '', 'mechanical'),
    'data',
    'Selected target role (Data Analyst) must override academic branch (mechanical)'
  );
  assert.strictEqual(
    resolveEffectiveDomain('Embedded Systems Engineer', '', 'civil'),
    'electronics',
    'Selected target role (Embedded Systems Engineer) must override academic branch (civil)'
  );

  // Deterministic skill coverage calculation
  const cov = computeDeterministicSkillCoverage(
    ['Python', 'SQL', 'PowerBI', 'Git'],
    ['SQL', 'Python', 'Power BI', 'dbt', 'Statistics']
  );
  assert.strictEqual(cov.matchedSkills.length, 3, 'Should match SQL, Python, Power BI deterministically');
  assert.strictEqual(cov.missingSkills.length, 2, 'Should report dbt and Statistics as missing');
  assert.strictEqual(cov.skillCoveragePercent, 60, 'Skill coverage must be exact 60%');

  // Context fingerprint invalidation check
  const h1 = computeContextFingerprint({ company: 'Flipkart', role: 'Data Analyst', domain: 'data', skills: ['SQL'] });
  const h2 = computeContextFingerprint({ company: 'Flipkart', role: 'Data Analyst', domain: 'data', skills: ['SQL', 'Python'] });
  assert.notStrictEqual(h1, h2, 'Changing candidate skills must invalidate context fingerprint');

  const generatedSets: Record<string, any> = {};
  const generatedRoadmaps: Record<string, any> = {};
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || 'dummy_key' });

  for (const spec of ROLE_SPECS) {
    const effDomain = resolveEffectiveDomain(spec.role, '', spec.branch);
    assert.strictEqual(effDomain, spec.expectedEffectiveDomain, `Effective domain mismatch for ${spec.role}`);

    const qDomain = resolveJobPrimaryDomain(spec.role, '', { domain: spec.branch }, spec.skills.join(', '));
    assert.strictEqual(qDomain, spec.expectedQuestionDomain, `Question domain mismatch for ${spec.role}`);

    const tQ0 = Date.now();
    const qSet = await generateCanonicalQuestionSet({
      company: spec.company,
      role: spec.role,
      candidateSkills: spec.skills.join(', '),
      parsedResume: {
        domain: spec.branch,
        skills: spec.skills,
        projects: [{ name: `${spec.role} Capstone`, description: `Applied ${spec.skills[0]} and ${spec.skills[1]}`, technologies: spec.skills.slice(0, 2) }]
      }
    });
    const qLatencyMs = Date.now() - tQ0;

    assert.ok(qSet.questions.length >= 25, `${spec.role} should generate canonical multi-round question set`);
    const qTexts = qSet.questions.map(q => q.question_text);
    const uniquePrefixes = new Set(qTexts.map(t => t.toLowerCase().replace(/[^a-z0-9]/g, ' ').trim().slice(0, 45)));
    assert.strictEqual(uniquePrefixes.size, qTexts.length, `${spec.role} must have zero duplicate question prefixes`);

    const techQuestions = qSet.questions.filter(q => /technical|coding|project/i.test(q.round));
    for (const tq of techQuestions) {
      assert.ok(
        !spec.forbiddenRegex.test(tq.question_text),
        `Cross-domain contamination detected for ${spec.role}: "${tq.question_text.slice(0, 100)}"`
      );
    }
    generatedSets[spec.role] = { set: qSet, latencyMs: qLatencyMs };

    const tR0 = Date.now();
    const roadmap = await generateCareerRoadmapWithGemini(ai, {
      company: spec.company,
      role: spec.role,
      domain: effDomain,
      resumeSkills: spec.skills,
      missingSkills: [],
      experienceYears: 1,
      candidateName: 'Test Candidate',
      interviewEvidence: [{
        company: spec.company,
        role: spec.role,
        score: 52,
        weaknesses: [`${spec.role} Scenario Gap`],
        feedback: 'Needs deeper practice in edge cases'
      }]
    });
    const rLatencyMs = Date.now() - tR0;

    for (const phaseKey of ['phase_0_3', 'phase_3_6', 'phase_6_9'] as const) {
      const p = roadmap.phases[phaseKey];
      assert.ok(p && p.items.length >= 1, `${spec.role} ${phaseKey} missing items`);
      assert.ok(p.duration && p.duration.length > 0, `${spec.role} ${phaseKey} missing duration`);
      assert.ok(p.learning_objectives && p.learning_objectives.length > 0, `${spec.role} ${phaseKey} missing learning_objectives`);
      assert.ok(p.relevant_skills && p.relevant_skills.length > 0, `${spec.role} ${phaseKey} missing relevant_skills`);
      assert.ok(p.practical_exercises && p.practical_exercises.length > 0, `${spec.role} ${phaseKey} missing practical_exercises`);
      assert.ok(p.projects && p.projects.length > 0, `${spec.role} ${phaseKey} missing projects`);
      assert.ok(p.measurable_milestones && p.measurable_milestones.length > 0, `${spec.role} ${phaseKey} missing measurable_milestones`);
    }
    assert.ok(roadmap.priority_skill_gaps.length >= 1, `${spec.role} roadmap missing priority_skill_gaps`);
    generatedRoadmaps[spec.role] = { roadmap, latencyMs: rLatencyMs };

    const catCounts = qSet.questions.reduce<Record<string, number>>((acc, q) => {
      acc[q.category] = (acc[q.category] || 0) + 1;
      return acc;
    }, {});
    console.log(
      `  [OK] ${spec.role} -> domain=${qDomain}/${effDomain}, Qs=${qSet.questions.length} (${qLatencyMs}ms) ${JSON.stringify(catCounts)}, Roadmap=${roadmap.source_metadata.generation_mode} (${rLatencyMs}ms)`
    );
  }

  // Distinctness check across roles
  assert.notStrictEqual(
    generatedSets['Data Analyst'].set.questions.find((q: any) => /technical|coding/i.test(q.round))?.question_text,
    generatedSets['Civil Engineer'].set.questions.find((q: any) => /technical|coding/i.test(q.round))?.question_text,
    'Technical questions must differ cleanly across roles'
  );
  assert.notStrictEqual(
    generatedRoadmaps['Civil Engineer'].roadmap.phases.phase_0_3.items[0].skill,
    generatedRoadmaps['Data Analyst'].roadmap.phases.phase_0_3.items[0].skill,
    'Roadmaps must differ cleanly across roles'
  );
  assert.notStrictEqual(
    generatedRoadmaps['Civil Engineer'].roadmap.phases.phase_0_3.items[0].source_url,
    generatedRoadmaps['Mechanical Design Engineer'].roadmap.phases.phase_0_3.items[0].source_url,
    'Roadmap verified resources must reflect distinct engineering domains'
  );

  // === PART 2: ASSESSMENT INTEGRITY & NORMAL vs VR PARITY ===
  console.log('\n=== PART 2: ASSESSMENT INTEGRITY & NORMAL/VR PARITY TESTS ===');
  const daSet = generatedSets['Data Analyst'].set;
  const aptQ = daSet.questions.find((q: any) => /aptitude/i.test(q.round) && q.correct_answer);
  const codeQ = daSet.questions.find((q: any) => q.requires_coding);
  const techQ = daSet.questions.find((q: any) => /project|deep dive/i.test(q.round));
  const hrQ = daSet.questions.find((q: any) => /hr/i.test(q.round));

  assert.ok(aptQ && codeQ && techQ && hrQ, 'Expected Aptitude, Coding/SQL, Project, and HR questions in canonical set');

  // Determine wrong option letter dynamically so test is exact
  const correctLetter = (aptQ.correct_answer.match(/^([A-Da-d])[\)\.\:\s]/) || ['', 'b'])[1].toLowerCase();
  const wrongLetter = correctLetter === 'a' ? 'b' : 'a';

  // Case A: Mixed correct, SQL coding, substantive project & HR answers, remaining unanswered
  const mixedAnswers: Record<string, string> = {
    [aptQ.question_id]: `Option ${correctLetter.toUpperCase()}`,
    [techQ.question_id]: 'In our Flipkart analytics telemetry funnel we checked conversion ratio per cohort segment, isolated a tracking event drop on mobile checkout, verified baseline KPIs, and improved retention by 12%.',
    [hrQ.question_id]: 'During my internship project I was responsible for reconciling daily SQL warehouse pipelines. I decided to add automated schema assertions and delivered an outcome that cut failures by 40%.'
  };
  const mixedCode: Record<string, string> = {
    [codeQ.question_id]: `WITH ranked AS (\n  SELECT customer_id, SUM(amount) AS total_spend,\n  DENSE_RANK() OVER (PARTITION BY region ORDER BY SUM(amount) DESC) AS rnk\n  FROM orders WHERE status != 'cancelled' GROUP BY region, customer_id\n) SELECT * FROM ranked WHERE rnk <= 3;`
  };

  const reportNormal = await evaluateInterview({
    reportId: `RPT_TEST_NORM_${Date.now()}`,
    sessionId: `SES_TEST_PARITY_${Date.now()}`,
    questionSetId: daSet.set_id,
    userId: 'guest_parity_tester',
    sessionToken: 'tok_parity_123456',
    company: 'Flipkart',
    role: 'Data Analyst',
    answers: mixedAnswers,
    codeAnswers: mixedCode,
    interviewMode: 'normal'
  });

  const reportVR = await evaluateInterview({
    reportId: `RPT_TEST_VR_${Date.now()}`,
    sessionId: `SES_TEST_PARITY_${Date.now()}`,
    questionSetId: daSet.set_id,
    userId: 'guest_parity_tester',
    sessionToken: 'tok_parity_123456',
    company: 'Flipkart',
    role: 'Data Analyst',
    answers: mixedAnswers,
    codeAnswers: mixedCode,
    interviewMode: 'vr'
  });

  assert.strictEqual(reportNormal.overall_score, reportVR.overall_score, 'Normal & VR scores must be identical');
  assert.strictEqual(
    reportNormal.question_evaluations.find(q => q.question_id === aptQ.question_id)?.score,
    100,
    'Exact option letter must score 100'
  );
  assert.ok(
    (reportNormal.question_evaluations.find(q => q.question_id === codeQ.question_id)?.score || 0) >= 60,
    'Valid SQL query with CTE + DENSE_RANK must score solidly'
  );
  assert.strictEqual(reportNormal.communication_assessment?.status, 'evaluated', 'Substantive answers must yield evaluated communication assessment');
  assert.ok(reportNormal.documented_rubric?.formula, 'Report must expose documented scoring rubric');
  assert.strictEqual(reportNormal.summary_metrics?.answered_count, 4, 'Answered count must be 4');
  assert.strictEqual(reportNormal.summary_metrics?.unanswered_count, daSet.questions.length - 4, 'Unanswered count must equal remainder');

  // Case B: Bug regressions - loose article "a" guess in Option A, HR gibberish, insufficient communication evidence
  const badAptQ = daSet.questions.find((q: any) => /aptitude/i.test(q.round) && /^A[\)\.\:\s]/i.test(q.correct_answer || '')) || aptQ;
  const badReport = await evaluateInterview({
    reportId: `RPT_TEST_BAD_${Date.now()}`,
    sessionId: `SES_TEST_BAD_${Date.now()}`,
    questionSetId: daSet.set_id,
    userId: 'guest_bad_tester',
    sessionToken: 'tok_bad_123456',
    company: 'Flipkart',
    role: 'Data Analyst',
    answers: {
      [badAptQ.question_id]: badAptQ === aptQ ? `Option ${wrongLetter.toUpperCase()}: wrong guess` : 'I have a random guess without solving',
      [hrQ.question_id]: 'ok'
    },
    interviewMode: 'normal'
  });

  const badAptEval = badReport.question_evaluations.find(q => q.question_id === badAptQ.question_id);
  const badHrEval = badReport.question_evaluations.find(q => q.question_id === hrQ.question_id);
  const unansweredEval = badReport.question_evaluations.find(q => q.question_id === techQ.question_id);
  assert.strictEqual(badAptEval?.score, 0, 'Wrong aptitude answer (or prose containing "a") must score 0');
  assert.ok((badHrEval?.score ?? 100) <= 10, '2-char gibberish HR response must not receive >= 25 floor');
  assert.strictEqual(unansweredEval?.answer_status, 'unanswered', 'Unanswered question must stay explicitly unanswered');
  assert.strictEqual(unansweredEval?.score, 0, 'Unanswered question must score 0');
  assert.strictEqual(badReport.summary_metrics?.answered_count, 2, 'Exactly 2 answered questions must not bleed across round slots');
  assert.strictEqual(
    badReport.communication_assessment?.status,
    'insufficient_evidence',
    'Insufficient non-MCQ evidence must report insufficient_evidence instead of fabricated communication score'
  );
  assert.strictEqual(badReport.communication_assessment?.score, null, 'Insufficient communication evidence must have null numeric score');

  // Case C: Explicit Gemini failure deterministic roadmap fallback
  const badAi = new GoogleGenAI({ apiKey: 'invalid_key_000' });
  const fallbackRoadmap = await generateCareerRoadmapWithGemini(badAi, {
    company: 'Bosch',
    role: 'Mechanical Design Engineer',
    domain: 'mechanical',
    resumeSkills: ['AutoCAD'],
    missingSkills: ['ANSYS FEA', 'GD&T'],
    candidateName: 'Test Candidate'
  });
  assert.strictEqual(fallbackRoadmap.source_metadata.generation_mode, 'deterministic_fallback', 'Must clearly label deterministic fallback');
  assert.ok(fallbackRoadmap.phases.phase_0_3.learning_objectives && fallbackRoadmap.phases.phase_0_3.learning_objectives.length > 0);
  console.log(
    `  [OK] Assessment parity (Normal=${reportNormal.overall_score}%, VR=${reportVR.overall_score}%), Wrong-answer/Unanswered/Comm guards, & Deterministic fallback passed`
  );
}

async function runHttpLifecycleTests() {
  console.log('\n=== PART 3: HTTP LIFECYCLE, AUTH SECURITY, PERSISTENCE & RELOAD TESTS ===');
  const testPort = 3199;
  const baseUrl = `http://127.0.0.1:${testPort}`;
  const serverProc: ChildProcess = spawn(process.execPath, [path.resolve('dist/server.cjs')], {
    cwd: process.cwd(),
    env: { ...process.env, NODE_ENV: 'production', PORT: String(testPort) },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  let serverLogs = '';
  serverProc.stdout?.on('data', d => { serverLogs += d.toString(); });
  serverProc.stderr?.on('data', d => { serverLogs += d.toString(); });

  try {
    await waitForServer(baseUrl, 25000);

    // 1. Mint two separate signed guest tokens
    const g1Res = await fetch(`${baseUrl}/api/auth/guest-token`, { method: 'POST' });
    assert.strictEqual(g1Res.status, 200);
    const g1 = await g1Res.json();
    assert.ok(g1.token.startsWith('yatra_gst.') && g1.uid.startsWith('guest_'), 'Must return HMAC signed guest token');

    const g2Res = await fetch(`${baseUrl}/api/auth/guest-token`, { method: 'POST' });
    const g2 = await g2Res.json();

    // 2. Forged JWT claiming authenticated victim user_id MUST be rejected with 401
    const forgedPayload = Buffer.from(JSON.stringify({ sub: 'user_victim_admin_999', exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url');
    const forgedJwt = `eyJhbGciOiJIUzI1NiJ9.${forgedPayload}.forged_signature`;
    const forgedRes = await fetch(`${baseUrl}/api/interview/reports`, {
      headers: { Authorization: `Bearer ${forgedJwt}` }
    });
    assert.strictEqual(forgedRes.status, 401, 'Forged unsigned JWT MUST be rejected with 401 Unauthorized');

    // 3. Shared candidate context & ESCO lookup
    const escoRes = await fetch(`${baseUrl}/api/esco/role-context`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        targetRole: 'Data Analyst',
        company: 'Flipkart',
        resumeSkills: ['Python', 'SQL', 'Power BI'],
        engineeringBranch: 'mechanical'
      })
    });
    assert.strictEqual(escoRes.status, 200);
    const escoData = await escoRes.json();
    assert.strictEqual(escoData.effectiveDomain, 'data');
    assert.ok(escoData.requiredSkills.length >= 5, 'Should return ESCO + baseline required skills');
    assert.ok(typeof escoData.skillCoveragePercent === 'number');

    // 4. Generate canonical set -> Save session -> Reload -> IDOR block check -> Grade -> Report reload
    const setRes = await fetch(`${baseUrl}/api/interview/generate-canonical-set`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${g1.token}` },
      body: JSON.stringify({ company: 'Flipkart', role: 'Data Analyst', candidateSkills: 'SQL, Python' })
    });
    assert.strictEqual(setRes.status, 200);
    const canSet = await setRes.json();
    const firstQ = canSet.questions[0];

    const sessSaveRes = await fetch(`${baseUrl}/api/interview/session/save`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${g1.token}` },
      body: JSON.stringify({
        session_id: `SES_HTTP_${Date.now()}`,
        question_set_id: canSet.set_id,
        company: 'Flipkart',
        role: 'Data Analyst',
        answers: { [firstQ.question_id]: 'Balanced argument addressing efficiency, workforce reskilling, and productivity outcomes.' },
        is_completed: true
      })
    });
    assert.strictEqual(sessSaveRes.status, 200);
    const savedSess = await sessSaveRes.json();

    // Reload by Guest 1
    const reloadSessRes = await fetch(`${baseUrl}/api/interview/session/by-set/${canSet.set_id}`, {
      headers: { Authorization: `Bearer ${g1.token}` }
    });
    assert.strictEqual(reloadSessRes.status, 200);

    // Cross-guest IDOR MUST return 403
    const idorSessRes = await fetch(`${baseUrl}/api/interview/session/${savedSess.session_id}`, {
      headers: { Authorization: `Bearer ${g2.token}` }
    });
    assert.strictEqual(idorSessRes.status, 403, 'Guest 2 reading Guest 1 session must return 403 Forbidden');

    // Grade interview -> Check report + reload + IDOR
    const gradeRes = await fetch(`${baseUrl}/api/interview/grade`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${g1.token}` },
      body: JSON.stringify({
        questionSetId: canSet.set_id,
        sessionId: savedSess.session_id,
        company: 'Flipkart',
        role: 'Data Analyst',
        answers: { [firstQ.question_id]: 'Balanced argument addressing automation vs job creation and engineering upskilling.' }
      })
    });
    assert.strictEqual(gradeRes.status, 200);
    const graded = await gradeRes.json();
    assert.ok(graded.id && graded.documented_rubric && graded.communication_assessment);

    const listRes = await fetch(`${baseUrl}/api/interview/reports`, {
      headers: { Authorization: `Bearer ${g1.token}` }
    });
    assert.strictEqual(listRes.status, 200);
    const listJson = await listRes.json();
    assert.ok(Array.isArray(listJson.reports) && listJson.reports.some((r: any) => r.id === graded.id), 'Saved report must appear in /api/interview/reports');

    const idorReportRes = await fetch(`${baseUrl}/api/interview/report/${graded.id}`, {
      headers: { Authorization: `Bearer ${g2.token}` }
    });
    assert.strictEqual(idorReportRes.status, 403, 'Guest 2 reading Guest 1 report must return 403 Forbidden');

    console.log(`  [OK] HTTP Lifecycle, Forged JWT 401, Cross-Guest IDOR 403, Session & Report Reload passed`);
  } catch (err) {
    console.error('Server logs on Part 3 failure:\n', serverLogs.slice(-2000));
    throw err;
  } finally {
    serverProc.kill();
  }
}

async function runFaultInjectionTests() {
  console.log('\n=== PART 4: GEMINI + DB FAILURE RESILIENCE TESTS ===');
  const testPort = 3201;
  const baseUrl = `http://127.0.0.1:${testPort}`;
  const faultProc: ChildProcess = spawn(process.execPath, [path.resolve('dist/server.cjs')], {
    cwd: os.tmpdir(),
    env: {
      PATH: process.env.PATH || '',
      SystemRoot: process.env.SystemRoot || 'C:\\Windows',
      NODE_ENV: 'production',
      PORT: String(testPort),
      GEMINI_API_KEY: 'invalid_key_fault_test',
      DATABASE_URL: 'postgresql://invalid:invalid@127.0.0.1:5999/nonexistent'
    },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  let faultLogs = '';
  faultProc.stdout?.on('data', d => { faultLogs += d.toString(); });
  faultProc.stderr?.on('data', d => { faultLogs += d.toString(); });

  try {
    await waitForServer(baseUrl, 25000);

    const gRes = await fetch(`${baseUrl}/api/auth/guest-token`, { method: 'POST' });
    const g = await gRes.json();

    // 1. Gemini + DB both down: Roadmap still returns labelled deterministic fallback
    const rmRes = await fetch(`${baseUrl}/api/roadmap/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${g.token}` },
      body: JSON.stringify({ company: 'Bosch', role: 'Mechanical Design Engineer', resumeSkills: ['AutoCAD', 'SolidWorks'] })
    });
    assert.strictEqual(rmRes.status, 200);
    const rmJson = await rmRes.json();
    assert.strictEqual(rmJson.source_metadata.generation_mode, 'deterministic_fallback');

    // 2. Gemini down: /api/interview/answer/score & /monitor-report MUST NOT return fake 7/10 or 75/82 scores
    const scoreRes = await fetch(`${baseUrl}/api/interview/answer/score`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${g.token}` },
      body: JSON.stringify({ company: 'Bosch', role: 'Mechanical Engineer', question: 'Explain GD&T.', answer: 'Datum tolerances.' })
    });
    assert.strictEqual(scoreRes.status, 503);
    const scoreJson = await scoreRes.json();
    assert.strictEqual(scoreJson.evaluation_unavailable, true);
    assert.strictEqual(scoreJson.score, null);

    // 3. Save answers before grading -> even if /api/interview/grade encounters missing set failure, answers remain saved!
    const faultSessionId = `SES_FAULT_PRESERVE_${Date.now()}`;
    const sessRes = await fetch(`${baseUrl}/api/interview/session/save`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${g.token}` },
      body: JSON.stringify({
        session_id: faultSessionId,
        question_set_id: 'SET_FAULT_TEST',
        company: 'Bosch',
        role: 'Mechanical Engineer',
        answers: { Q001: 'Preserved engineering answer before failure' }
      })
    });
    assert.strictEqual(sessRes.status, 200);

    const checkPreserved = await fetch(`${baseUrl}/api/interview/session/${faultSessionId}`, {
      headers: { Authorization: `Bearer ${g.token}` }
    });
    assert.strictEqual(checkPreserved.status, 200);
    const preservedJson = await checkPreserved.json();
    assert.strictEqual(preservedJson.answers.Q001, 'Preserved engineering answer before failure');

    console.log(`  [OK] Gemini + DB failure resilience verified (no fake marks, deterministic roadmap, answers preserved)`);
  } catch (err) {
    console.error('Fault server logs:\n', faultLogs.slice(-2000));
    throw err;
  } finally {
    faultProc.kill();
  }
}

async function main() {
  const started = Date.now();
  await runDirectEngineTests();
  await runHttpLifecycleTests();
  await runFaultInjectionTests();
  console.log(`\nALL E2E VERIFICATION SUITES PASSED in ${Date.now() - started}ms`);
  process.exit(0);
}

main().catch(err => {
  console.error('\nTEST SUITE FAILED:', err);
  process.exit(1);
});
