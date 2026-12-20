// ==============================================================================
// YATRA AI: End-to-End Interview Assessment Scorecard Engine
// Grounded in:
//   1. Question-specific scoring rubrics, expected points, and constraints
//   2. Objective MCQ correctness and explanations for Aptitude
//   3. Code correctness, complexity targets, and edge cases for Coding / OA
//   4. STAR methodology and behavioral criteria for HR / Leadership
//   5. Multi-perspective articulation and synthesis for Group Discussion
//   6. Actual candidate resume claims for Project Deep Dives
//   7. Transparent round scorecards with no ungrounded scores
// ==============================================================================

import { GEMINI_PRIMARY_MODEL, getGeminiModelChain } from '../lib/geminiConfig';
import { GoogleGenAI } from '@google/genai';
import { supabase, isSupabaseConfigured, getUserSupabase } from '../lib/supabaseServer';
import {
  dbSaveAssessmentReport,
  dbGetAssessmentReport,
  dbGetAssessmentReportBySession,
  dbListAssessmentReportsByUser
} from '../lib/appPersistence';
import {
  getCanonicalQuestionSet,
  getInterviewSession,
  type SessionRequestContext
} from './questionEngine';
import { normalizeRoundCategory, resolveJobPrimaryDomain, type CanonicalRoundType } from './intelligenceRepository';
import type {
  CanonicalInterviewQuestion,
  InterviewAssessmentReport,
  InterviewEvaluationInput,
  QuestionEvaluation,
  RoundScorecard,
  RecommendedRoadmapItem,
  RubricCriterionScore
} from '../types/interview';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';


// Cache for persistent retrieval by report ID and session ID
const reportsStore = new Map<string, InterviewAssessmentReport>();
const REPORTS_CACHE_FILE = path.join(process.cwd(), 'src', 'data', 'interviewReportsCache.json');

function initReportsStore() {
  try {
    const dir = path.dirname(REPORTS_CACHE_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    if (fs.existsSync(REPORTS_CACHE_FILE)) {
      const data = JSON.parse(fs.readFileSync(REPORTS_CACHE_FILE, 'utf-8'));
      if (Array.isArray(data)) {
        for (const item of data) {
          if (item?.id) {
            reportsStore.set(item.id, item);
          }
        }
      }
    }
  } catch (e) {
    // Non-fatal cache load error
  }
}
initReportsStore();

function persistLocalReport(report: InterviewAssessmentReport) {
  reportsStore.set(report.id, report);
  try {
    const all = Array.from(reportsStore.values());
    fs.writeFileSync(REPORTS_CACHE_FILE, JSON.stringify(all, null, 2), 'utf-8');
  } catch (e) {
    // Non-fatal file write error
  }
}

// ── 1. HELPER: QUESTION ANSWER EXTRACTION ─────────────────────────────────────
function extractAnswerForQuestion(
  q: CanonicalInterviewQuestion,
  answers: Record<string, string>,
  codeAnswers?: Record<string, string>,
  chatHistory?: Array<{ role: string; text: string; question_id?: string }>
): { answerText: string; codeText: string } {
  let answerText = '';
  let codeText = '';

  // 1. Direct match strictly by unique question_id (never use per-round slot_number which collides across rounds!)
  if (q.question_id && answers[q.question_id]) {
    answerText = answers[q.question_id];
  } else if (!q.question_id && q.slot_number && answers[String(q.slot_number - 1)]) {
    answerText = answers[String(q.slot_number - 1)];
  }

  // 2. Code answers matched strictly by unique question_id (strip default placeholder text)
  if (codeAnswers && q.question_id && codeAnswers[q.question_id]) {
    const rawCode = codeAnswers[q.question_id];
    const cleanedCode = (rawCode || '').replace(/\/\/\s*Write your code here\.*/gi, '').trim();
    if (cleanedCode.length > 0) {
      codeText = cleanedCode;
    }
  }

  // 3. Fallback to transcript search by question_id
  if (!answerText && chatHistory && Array.isArray(chatHistory)) {
    const matchingMsgs = chatHistory.filter(
      m => m.role === 'user' && (m.question_id === q.question_id || (q.canonical_title && m.text.includes(q.canonical_title)))
    );
    if (matchingMsgs.length > 0) {
      answerText = matchingMsgs.map(m => m.text).join('\n');
    }
  }

  return {
    answerText: (answerText || '').trim(),
    codeText: (codeText || '').trim()
  };
}

// ── 2. HELPER: QUESTION UNANSWERED VS "I DON'T KNOW" CHECK ───────────────────
function isAnswerUnanswered(answerText: string, codeText: string): boolean {
  return (answerText + ' ' + codeText).trim().length === 0;
}

function isIDontKnowOrRefusal(answerText: string, codeText: string): boolean {
  if (codeText.trim().length > 15) return false;
  const norm = answerText.toLowerCase().replace(/[^a-z0-9\s']/g, ' ').replace(/\s+/g, ' ').trim();
  if (!norm) return false;
  if (/^(skip|skipped|idk|no idea|pass|next|dont know|don't know|i dont know|i don't know|i do not know|not sure|i am not sure|i'm not sure|no answer|cannot answer|can't answer|na|n a|none)$/i.test(norm)) {
    return true;
  }
  if (norm.length < 45 && /\b(i don't know|i dont know|i do not know|no idea|not sure about this|skip this question|pass this question)\b/i.test(norm)) {
    return true;
  }
  return false;
}

// Semantic synonym expansion map for conceptual meaning matching across engineering branches
const CONCEPT_SYNONYM_GROUPS: string[][] = [
  ['bending moment', 'moment envelope', 'flexural', 'sagging', 'hogging', 'm = wl', 'wl2/8', 'limit state'],
  ['shear force', 'stirrups', 'diagonal tension', 'shear reinforcement', 'transverse steel'],
  ['is 456', 'eurocode', 'building code', 'safety factor', 'partial safety', 'serviceability', 'deflection'],
  ['boundary condition', 'fixed support', 'pinned support', 'roller', 'diaphragm', 'staad', 'etabs', 'modal'],
  ['gd&t', 'datum', 'tolerance', 'feature control', 'mmc', 'lmc', 'stack-up', 'fit'],
  ['thermal', 'heat transfer', 'expansion', 'conductivity', 'convection', 'cyclic temperature'],
  ['cavitation', 'npsh', 'vapor pressure', 'head loss', 'darcy', 'friction', 'impeller', 'hydraulic'],
  ['fatigue', 's-n curve', 'goodman', 'soderberg', 'endurance limit', 'stress concentration', 'cyclic load'],
  ['fea', 'finite element', 'mesh convergence', 'singularity', 'von mises', 'ansys', 'solidworks'],
  ['isr', 'interrupt', 'priority inversion', 'rtos', 'mutex', 'semaphore', 'volatile', 'context switch'],
  ['i2c', 'spi', 'pull-up', 'clock stretching', 'rise time', 'capacitance', 'mosi', 'miso', 'sck'],
  ['setup time', 'hold time', 'metastability', 'clock domain', 'synchronizer', 'flip-flop', 'fifo', 'gray code'],
  ['signal integrity', 'impedance', 'crosstalk', 'ground plane', 'decoupling', 'differential pair', 'emi'],
  ['short circuit', 'fault', 'relay coordination', 'tcc', 'overcurrent', 'differential relay', 'circuit breaker'],
  ['induction motor', 'vfd', 'v/f', 'slip', 'torque', 'pwm', 'inverter', 'synchronous'],
  ['plc', 'scada', 'ladder logic', 'interlock', 'emergency stop', 'safety relay', 'modbus', 'watchdog'],
  ['attention', 'transformer', 'query', 'key', 'value', 'softmax', 'd_k', 'self-attention'],
  ['rag', 'retrieval', 'vector', 'embedding', 'rerank', 'hallucination', 'grounding', 'chunk'],
  ['imbalanced', 'precision', 'recall', 'f1', 'roc', 'auc', 'focal loss', 'class weight', 'smote'],
  ['overfitting', 'data leakage', 'regularization', 'dropout', 'cross-validation', 'drift', 'split'],
  ['gradient', 'backpropagation', 'clipping', 'learning rate', 'batch normalization', 'layer norm', 'vanishing'],
  ['connection pool', 'thread starvation', 'lock', 'timeout', 'latency', 'bottleneck', 'profiling', 'trace'],
  ['zero-downtime', 'migration', 'expand-contract', 'dual write', 'backfill', 'backward compatible'],
  ['idempotent', 'idempotency key', 'distributed lock', 'dead-letter', 'retry', 'at-least-once', 'queue'],
  ['rate limit', 'token bucket', 'sliding window', 'leaky bucket', 'redis', 'atomic', 'lua'],
  ['index', 'b-tree', 'lsm', 'composite index', 'leftmost prefix', 'cardinality', 'explain'],
  ['ownership', 'configured', 'implemented', 'designed', 'built', 'architected', 'modeled', 'developed', 'project'],
  ['trade-off', 'because', 'instead of', 'versus', 'blocked', 'prevent', 'reduced', 'improved', 'optimized', '%'],
  ['debugging', 'bottleneck', 'latency', 'contention', 'constraint', 'issue', 'resolved', 'dma', 'mutex', 'interrupt']
];

function matchesConceptMeaning(candidateNorm: string, conceptPhrase: string): boolean {
  const cleanPhrase = conceptPhrase.toLowerCase().replace(/[^a-z0-9\s\/\-&]/g, ' ').trim();
  const tokens = cleanPhrase.split(/\s+/).filter(w => w.length > 3 && !/^(with|from|that|this|have|what|when|where|which|their|about|using|under|into|over)$/.test(w));
  if (tokens.length === 0) return false;

  // 1. Direct token coverage or stem match (at least 4 chars prefix)
  let tokenHits = 0;
  for (const tok of tokens) {
    const stem = tok.length >= 6 ? tok.slice(0, 5) : tok;
    if (candidateNorm.includes(stem)) {
      tokenHits++;
    }
  }
  if (tokenHits >= Math.max(1, Math.min(2, tokens.length))) {
    return true;
  }

  // 2. Semantic synonym cluster match
  for (const group of CONCEPT_SYNONYM_GROUPS) {
    const conceptInGroup = group.some(term => cleanPhrase.includes(term));
    if (conceptInGroup) {
      const candidateHitsGroup = group.filter(term => candidateNorm.includes(term)).length;
      if (candidateHitsGroup >= 1) {
        return true;
      }
    }
  }

  return false;
}

// ── 3. EVALUATION BY CANONICAL ROUND TYPE ─────────────────────────────────────

/**
 * Evaluates an Aptitude & Logical Reasoning MCQ question.
 * Strictly verifies against correct_answer and explanation without forcing communication scoring.
 */
function evaluateAptitudeQuestion(
  q: CanonicalInterviewQuestion,
  answerText: string
): { score: number; verdict: QuestionEvaluation['verdict']; strengths: string[]; missing_concepts: string[]; feedback: string } {
  const normAnswer = answerText.toLowerCase().trim();
  const rawKey = (q.correct_answer || '').trim();
  
  // Extract option letter from correct_answer (e.g. "B) 13 and 2/3 days..." -> "b")
  const keyMatch = rawKey.match(/^([A-Da-d])[\)\.\:\s]/);
  const correctLetter = keyMatch ? keyMatch[1].toLowerCase() : (rawKey.length === 1 ? rawKey.toLowerCase() : '');

  // Extract candidate choice ONLY from explicit option indicators (never match loose prose article "a"!)
  const explicitOptionMatch =
    normAnswer.match(/^\s*([a-d])\s*(?:[\)\.\:]|$)/i) ||
    normAnswer.match(/\boption\s*([a-d])\b/i) ||
    normAnswer.match(/(?:^|\s)([a-d])\)/i);
  let candidateLetter = explicitOptionMatch ? explicitOptionMatch[1].toLowerCase() : '';
  if (!candidateLetter && Array.isArray(q.aptitude_options)) {
    const optIdx = q.aptitude_options.findIndex(opt => opt && normAnswer.includes(opt.toLowerCase().trim()));
    if (optIdx >= 0 && optIdx < 4) {
      candidateLetter = ['a', 'b', 'c', 'd'][optIdx];
    }
  }

  const isExactLetterMatch = Boolean(correctLetter && candidateLetter && correctLetter === candidateLetter);
  
  // Check key numeric or semantic fragments from correct answer
  const keyFragments = rawKey.toLowerCase().replace(/^[a-d][\)\.\:\s]+/, '').split(/[\(\)\,]/).map(s => s.trim()).filter(s => s.length > 3);
  const matchedKeyFragment = keyFragments.some(frag => normAnswer.includes(frag));

  if (isExactLetterMatch || matchedKeyFragment) {
    return {
      score: 100,
      verdict: 'Excellent',
      strengths: ['Correct option identified', 'Accurate mathematical/logical deduction'],
      missing_concepts: [],
      feedback: `Correct! Accurately matched option: ${q.correct_answer}.`
    };
  }

  // Partial credit check: Candidate showed legitimate calculation steps or partial reasoning
  const containsMathWork = /\b(lcm|efficiency|probability|units|formula|work\s*done|ratio)\b/i.test(normAnswer);
  if (containsMathWork && normAnswer.length > 30) {
    return {
      score: 35,
      verdict: 'Weak',
      strengths: ['Attempted relevant mathematical setup and formula'],
      missing_concepts: [q.explanation ? q.explanation.slice(0, 150) : 'Accurate final calculation to target option'],
      feedback: `Incorrect option selected. You demonstrated partial method, but the correct answer is ${q.correct_answer}. Explanation: ${q.explanation || 'See answer key.'}`
    };
  }

  return {
    score: 0,
    verdict: 'Weak',
    strengths: [],
    missing_concepts: [q.explanation ? q.explanation.slice(0, 150) : 'Understanding of underlying logical/quantitative principles'],
    feedback: `Incorrect. The correct answer is: ${q.correct_answer}. ${q.explanation || ''}`
  };
}

/**
 * Evaluates a Coding / Online Assessment question.
 * Checks algorithmic correctness, complexity, constraints, and rubric criteria.
 */
function evaluateCodingQuestion(
  q: CanonicalInterviewQuestion,
  answerText: string,
  codeText: string
): { score: number; verdict: QuestionEvaluation['verdict']; strengths: string[]; missing_concepts: string[]; feedback: string; rubric_breakdown: RubricCriterionScore[] } {
  const combined = (answerText + '\n' + codeText).toLowerCase().trim();
  const strengths: string[] = [];
  const missing_concepts: string[] = [];
  const rubric_breakdown: RubricCriterionScore[] = [];

  // Detect deliberately broken, trivial, or prose-only submissions without real code/SQL syntax
  const cleanCode = codeText
    .replace(/\/\/\s*Write your code here\.*/gi, '')
    .replace(/\/\/.*$/gm, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .trim();
  const hasRealCodeOrSqlSyntax =
    /[\{\};=]|=>|\b(def\s+\w+|function\s+\w+|class\s+\w+|return\s+\S+|for\s*\(|while\s*\(|if\s*\()\b/i.test(cleanCode) ||
    (/\bselect\b/i.test(combined) && /\b(from|join|group\s+by|where|over\s*\()\b/i.test(combined));
  const isTrivialStub =
    cleanCode.length > 0 &&
    (cleanCode.length < 25 ||
      /\breturn\s+(-1|0|null|false|true|"")\s*;?\s*\}?$/i.test(cleanCode) ||
      /\b(todo|fixme|wrong|broken|syntax_error)\b/i.test(cleanCode));

  // Criteria 1: Approach & Algorithmic / SQL Query Meaning
  const hasSqlQuery = /\bselect\b/i.test(combined) && /\b(from|join|group\s+by|partition\s+by|dense_rank|row_number|lag|lead|cte|with)\b/i.test(combined);
  const hasAlgorithm =
    !isTrivialStub &&
    hasRealCodeOrSqlSyntax &&
    (hasSqlQuery ||
      /\b(greedy|sort|binary\s*search|stack|queue|deque|hash|map|set|two\s*pointer|sliding\s*window|dp|dynamic|bfs|dfs|prefix|tree|graph|heap|priority|lock|mutex|for\s*\(|while\s*\()\b/.test(combined) ||
      matchesConceptMeaning(combined, q.what_we_look_for || ''));
  if (hasAlgorithm) {
    strengths.push('Implemented a valid algorithmic or query approach with executable syntax');
  } else if (answerText.trim().length > 20 && matchesConceptMeaning(combined, q.what_we_look_for || '')) {
    missing_concepts.push('Actual working code / SQL implementation required (only conceptual text provided)');
  } else {
    missing_concepts.push(q.what_we_look_for ? q.what_we_look_for.slice(0, 110) : 'Working algorithmic implementation and data structure selection');
  }

  // Criteria 2: Complexity Analysis
  const mentionsComplexity = /\bo\([nlogk1mv\+e\s\^\*]+\)/i.test(combined) || combined.includes('time complexity') || combined.includes('space complexity') || combined.includes('linear time') || combined.includes('logarithmic');
  if (mentionsComplexity) {
    strengths.push('Analyzed runtime or space complexity');
  } else {
    missing_concepts.push(`Explicit time/space complexity analysis (${q.expected_complexity?.time || 'O(N)'})`);
  }

  // Criteria 3: Edge Cases and Constraints
  const handlesConstraints =
    !isTrivialStub &&
    (/\b(empty|null|overflow|boundary|zero|negative|modulo|long|bigint|edge\s*case|length\s*===\s*0|!\w+\.length)\b/.test(combined));
  if (handlesConstraints) {
    strengths.push('Addressed edge cases and boundary constraints');
  } else {
    missing_concepts.push('Boundary and constraint guards (empty input, overflow, corner cases)');
  }

  if (isTrivialStub && !hasAlgorithm) {
    rubric_breakdown.push(
      { criterion: 'Algorithmic Correctness (Static AST/Logic Check)', weight: 45, score: 10, comment: 'Submitted code is an incomplete stub or returns hardcoded incorrect output' },
      { criterion: 'Time & Space Complexity', weight: 30, score: mentionsComplexity ? 60 : 0, comment: mentionsComplexity ? 'Complexity noted' : 'Missing complexity analysis' },
      { criterion: 'Edge Cases & Constraints', weight: 25, score: 0, comment: 'Edge cases and problem constraints not handled' }
    );
    const stubScore = mentionsComplexity ? 22 : 5;
    return {
      score: stubScore,
      verdict: 'Weak',
      strengths,
      missing_concepts,
      feedback: `Coding submission scored ${stubScore}/100 (Static Rubric Evaluation — no live execution sandbox). The submitted code is incomplete or returns a trivial/incorrect value without implementing the required algorithm.`,
      rubric_breakdown
    };
  }

  const s1 = hasAlgorithm ? 88 : 15;
  const s2 = mentionsComplexity ? 88 : (hasAlgorithm ? 45 : 10);
  const s3 = handlesConstraints ? 85 : (hasAlgorithm ? 45 : 10);
  let totalScore = Math.round((s1 * 0.45) + (s2 * 0.3) + (s3 * 0.25));

  if (!hasAlgorithm && !mentionsComplexity && !handlesConstraints) {
    totalScore = 10;
  } else if (combined.length < 40 && totalScore > 40) {
    totalScore = 40;
  }

  rubric_breakdown.push(
    { criterion: 'Algorithmic Correctness', weight: 45, score: s1, comment: hasAlgorithm ? 'Valid algorithmic logic identified' : 'Missing core algorithm implementation' },
    { criterion: 'Time & Space Complexity', weight: 30, score: s2, comment: mentionsComplexity ? 'Complexity target addressed' : 'Missing explicit Big-O complexity' },
    { criterion: 'Edge Cases & Constraints', weight: 25, score: s3, comment: handlesConstraints ? 'Edge cases handled' : 'Missing boundary checks' }
  );

  let verdict: QuestionEvaluation['verdict'] = 'Average';
  if (totalScore >= 80) verdict = 'Excellent';
  else if (totalScore >= 65) verdict = 'Good';
  else if (totalScore >= 40) verdict = 'Average';
  else verdict = 'Weak';

  return {
    score: totalScore,
    verdict,
    strengths,
    missing_concepts,
    feedback: `Coding solution achieved ${totalScore}/100 (Static Algorithmic & Complexity Rubric). ${strengths.length > 0 ? 'Strengths: ' + strengths.join(', ') + '. ' : ''}${missing_concepts.length > 0 ? 'Missed: ' + missing_concepts.join('; ') + '.' : ''}`,
    rubric_breakdown
  };
}

/**
 * Evaluates Technical DSA, Domain-Specific Technical, LLD, and Project Deep Dive questions.
 * Evaluates conceptual meaning across expected_points and what_we_look_for using synonym expansion and reasoning depth.
 */
function evaluateTechnicalDomainQuestion(
  q: CanonicalInterviewQuestion,
  answerText: string
): { score: number; verdict: QuestionEvaluation['verdict']; strengths: string[]; missing_concepts: string[]; feedback: string; rubric_breakdown: RubricCriterionScore[] } {
  const norm = answerText.toLowerCase();
  const strengths: string[] = [];
  const missing_concepts: string[] = [];
  const rubric_breakdown: RubricCriterionScore[] = [];

  // Build expected concept list from expected_points AND what_we_look_for
  const rawConceptList: string[] = [];
  if (Array.isArray(q.expected_points) && q.expected_points.length > 0) {
    rawConceptList.push(...q.expected_points);
  }
  if (q.what_we_look_for) {
    const splitLookFor = q.what_we_look_for
      .split(/[\,\;\.]/)
      .map(s => s.trim())
      .filter(s => s.length > 4);
    for (const item of splitLookFor) {
      if (!rawConceptList.some(existing => existing.toLowerCase().includes(item.toLowerCase().slice(0, 15)))) {
        rawConceptList.push(item);
      }
    }
  }

  let pointsMatched = 0;
  for (const concept of rawConceptList) {
    if (matchesConceptMeaning(norm, concept)) {
      pointsMatched++;
      strengths.push(concept.slice(0, 95));
    } else {
      missing_concepts.push(concept.slice(0, 95));
    }
  }

  // Also check question-stem domain keywords and causal technical reasoning markers
  const qWords = (q.question_text || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(w => w.length > 5 && !/^(explain|describe|discuss|walk|through|company|approach|design|evaluate|perform|between|during|manage)$/.test(w));
  const stemHits = qWords.filter(w => norm.includes(w.slice(0, 5))).length;
  const hasTechnicalReasoning = /\b(because|therefore|due to|results in|prevents|ensures|trade-off|by using|calculated|formula|equation|protocol|standard|safety|efficiency|latency|throughput)\b/i.test(norm);

  const totalConcepts = Math.max(1, rawConceptList.length || 3);
  const conceptRatio = Math.min(1, pointsMatched / totalConcepts);

  const wordCount = answerText.split(/\s+/).filter(Boolean).length;

  let rawScore = 0;
  if (pointsMatched === 0 && stemHits === 0) {
    // Completely incorrect or irrelevant response
    rawScore = wordCount > 15 && hasTechnicalReasoning ? 18 : 8;
  } else if (pointsMatched === 0 && stemHits > 0) {
    // Mentions topic words from the prompt but misses expected reference concepts
    rawScore = hasTechnicalReasoning && wordCount >= 20 ? 38 : 22;
  } else {
    // Matched at least 1 expected concept semantically
    let base = Math.round(35 + conceptRatio * 55 + (hasTechnicalReasoning ? 10 : 0));
    if (wordCount < 10) base = Math.min(base, 48);
    else if (wordCount < 20) base = Math.min(base, 72);
    rawScore = Math.max(35, Math.min(100, base));
  }

  rubric_breakdown.push(
    { criterion: 'Conceptual Accuracy & Meaning', weight: 45, score: rawScore, comment: pointsMatched > 0 ? `Covered ${pointsMatched}/${totalConcepts} expected concepts` : 'Core reference concepts missed' },
    { criterion: 'Engineering Reasoning & Depth', weight: 35, score: hasTechnicalReasoning ? Math.min(100, rawScore + 8) : Math.max(10, rawScore - 10), comment: hasTechnicalReasoning ? 'Clear cause-and-effect engineering explanation' : 'Needs deeper analytical justification' },
    { criterion: 'Practical Application & Trade-offs', weight: 20, score: rawScore, comment: rawScore >= 70 ? 'Strong practical grounding' : 'Could elaborate further on constraints' }
  );

  let verdict: QuestionEvaluation['verdict'] = 'Average';
  if (rawScore >= 80) verdict = 'Excellent';
  else if (rawScore >= 68) verdict = 'Good';
  else if (rawScore >= 38) verdict = 'Average';
  else verdict = 'Weak';

  return {
    score: rawScore,
    verdict,
    strengths: strengths.slice(0, 4),
    missing_concepts: missing_concepts.slice(0, 4),
    feedback: `Evaluated at ${rawScore}/100 based on conceptual meaning (${pointsMatched}/${totalConcepts} reference concepts matched). ${missing_concepts.length > 0 ? 'Key concepts missed: ' + missing_concepts.slice(0, 2).join('; ') + '.' : 'All core technical concepts addressed.'}`,
    rubric_breakdown
  };
}

/**
 * Evaluates HR & Behavioral questions.
 * Grounded in STAR criteria and behavioral competency indicators.
 */
function evaluateHRQuestion(
  q: CanonicalInterviewQuestion,
  answerText: string
): { score: number; verdict: QuestionEvaluation['verdict']; strengths: string[]; missing_concepts: string[]; feedback: string; rubric_breakdown: RubricCriterionScore[] } {
  const norm = answerText.toLowerCase();
  const strengths: string[] = [];
  const missing_concepts: string[] = [];
  const rubric_breakdown: RubricCriterionScore[] = [];

  // 1. STAR structure evaluation
  const hasSituation = norm.includes('when') || norm.includes('project') || norm.includes('during') || norm.includes('role');
  const hasTask = norm.includes('needed') || norm.includes('responsible') || norm.includes('task') || norm.includes('goal');
  const hasAction = norm.includes('i ') || norm.includes('decided') || norm.includes('implemented') || norm.includes('analyzed');
  const hasResult = norm.includes('result') || norm.includes('outcome') || norm.includes('delivered') || norm.includes('improved') || /\d+%/.test(norm);

  const starCount = [hasSituation, hasTask, hasAction, hasResult].filter(Boolean).length;
  if (starCount >= 3) {
    strengths.push('Structured response following STAR methodology');
  } else {
    missing_concepts.push('Explicit STAR breakdown (Situation, Task, Action, and Quantified Result)');
  }

  // 2. Behavioral competency indicators
  const criteria = q.behavioral_criteria;
  let posMatched = 0;
  let negMatched = 0;

  if (criteria?.positive_indicators && Array.isArray(criteria.positive_indicators)) {
    for (const ind of criteria.positive_indicators) {
      const words = ind.toLowerCase().split(/\s+/).filter(w => w.length > 4);
      if (words.some(w => norm.includes(w))) {
        posMatched++;
        strengths.push(ind.slice(0, 70));
      }
    }
  }

  if (criteria?.negative_indicators && Array.isArray(criteria.negative_indicators)) {
    for (const ind of criteria.negative_indicators) {
      const words = ind.toLowerCase().split(/\s+/).filter(w => w.length > 4);
      if (words.some(w => norm.includes(w))) {
        negMatched++;
      }
    }
  }

  const wordCount = answerText.trim().split(/\s+/).filter(Boolean).length;
  const isGibberishOrMinimal = wordCount < 5 || /(.)\1{5,}/.test(norm);
  if (isGibberishOrMinimal) {
    return {
      score: 5,
      verdict: 'Weak',
      strengths: [],
      missing_concepts: ['Explicit STAR breakdown (Situation, Task, Action, and Quantified Result)', 'Substantive behavioral example'],
      feedback: 'Response is too brief or non-substantive to demonstrate behavioral competency (5/100).',
      rubric_breakdown: [
        { criterion: 'STAR Methodology', weight: 40, score: 0, comment: 'Insufficient response length' },
        { criterion: criteria?.competency || 'Leadership & Cultural Fit', weight: 35, score: 10, comment: 'No behavioral evidence' },
        { criterion: 'Outcome & Impact Quantification', weight: 25, score: 0, comment: 'No measurable outcome' }
      ]
    };
  }

  let baseScore = (starCount * 10) + Math.min(35, posMatched * 15) + (wordCount >= 30 ? 20 : Math.round((wordCount / 30) * 15)) + (hasResult ? 10 : 0) - (negMatched * 15);
  const finalScore = Math.max(10, Math.min(100, Math.round(baseScore)));

  rubric_breakdown.push(
    { criterion: 'STAR Methodology', weight: 40, score: starCount >= 3 ? 90 : 45, comment: starCount >= 3 ? 'STAR structure evident' : 'Lacks explicit result or context' },
    { criterion: criteria?.competency || 'Leadership & Cultural Fit', weight: 35, score: posMatched > 0 ? 85 : 50, comment: posMatched > 0 ? 'Demonstrated positive indicators' : 'Needs clearer evidence of ownership' },
    { criterion: 'Outcome & Impact Quantification', weight: 25, score: hasResult ? 85 : 35, comment: hasResult ? 'Result stated' : 'Missing measurable business/team outcome' }
  );

  let verdict: QuestionEvaluation['verdict'] = 'Average';
  if (finalScore >= 80) verdict = 'Excellent';
  else if (finalScore >= 65) verdict = 'Good';
  else if (finalScore >= 45) verdict = 'Average';
  else verdict = 'Weak';

  return {
    score: finalScore,
    verdict,
    strengths: strengths.slice(0, 3),
    missing_concepts: missing_concepts.slice(0, 3),
    feedback: `Behavioral response scored at ${finalScore}/100. Competency: ${criteria?.competency || 'Cultural Alignment'}.`,
    rubric_breakdown
  };
}

/**
 * Evaluates Group Discussion questions.
 * Evaluates multi-perspective articulation, listening, and balanced synthesis.
 */
function evaluateGDQuestion(
  q: CanonicalInterviewQuestion,
  answerText: string
): { score: number; verdict: QuestionEvaluation['verdict']; strengths: string[]; missing_concepts: string[]; feedback: string; rubric_breakdown: RubricCriterionScore[] } {
  const norm = answerText.toLowerCase();
  const strengths: string[] = [];
  const missing_concepts: string[] = [];
  const rubric_breakdown: RubricCriterionScore[] = [];

  // Check perspectives
  const perspectives = Array.isArray(q.key_perspectives) ? q.key_perspectives : [];
  let perspectivesCount = 0;
  for (const p of perspectives) {
    const pWords = p.toLowerCase().split(/\s+/).filter(w => w.length > 4);
    if (pWords.some(w => norm.includes(w))) {
      perspectivesCount++;
      strengths.push(p.slice(0, 70));
    } else {
      missing_concepts.push(p.slice(0, 70));
    }
  }

  // Check balanced synthesis and compromise
  const hasCompromise = norm.includes('balance') || norm.includes('hybrid') || norm.includes('both') || norm.includes('synthes') || norm.includes('hand');
  if (hasCompromise) {
    strengths.push('Proposed balanced synthesis reconciling opposing viewpoints');
  } else {
    missing_concepts.push('Balanced middle-ground or practical policy compromise');
  }

  const gdWordCount = answerText.trim().split(/\s+/).filter(Boolean).length;
  if (gdWordCount < 5 || /(.)\1{5,}/.test(norm)) {
    return {
      score: 5,
      verdict: 'Weak',
      strengths: [],
      missing_concepts: ['Structured multi-perspective arguments', 'Balanced synthesis'],
      feedback: 'Group discussion response is too brief or off-topic to score higher (5/100).',
      rubric_breakdown: [
        { criterion: 'Structured Articulation', weight: 40, score: 5, comment: 'Insufficient response' },
        { criterion: 'Balanced Synthesis', weight: 35, score: 0, comment: 'No synthesis provided' },
        { criterion: 'Professional Communication', weight: 25, score: 10, comment: 'Under 5 words' }
      ]
    };
  }

  const s1 = perspectivesCount >= 2 ? 88 : perspectivesCount === 1 ? 55 : 20;
  const s2 = hasCompromise ? 85 : 25;
  const s3 = gdWordCount >= 40 ? 85 : gdWordCount >= 18 ? 60 : 25;

  const finalScore = Math.round((s1 * 0.4) + (s2 * 0.35) + (s3 * 0.25));

  rubric_breakdown.push(
    { criterion: 'Structured Articulation', weight: 40, score: s1, comment: perspectivesCount >= 2 ? 'Covered multiple viewpoints' : 'One-sided argument' },
    { criterion: 'Balanced Synthesis', weight: 35, score: s2, comment: hasCompromise ? 'Effective synthesis' : 'Lacks compromise recommendation' },
    { criterion: 'Professional Communication', weight: 25, score: s3, comment: s3 >= 75 ? 'Articulate delivery' : 'Too brief for group discussion' }
  );

  let verdict: QuestionEvaluation['verdict'] = 'Average';
  if (finalScore >= 80) verdict = 'Excellent';
  else if (finalScore >= 65) verdict = 'Good';
  else if (finalScore >= 45) verdict = 'Average';
  else verdict = 'Weak';

  return {
    score: finalScore,
    verdict,
    strengths: strengths.slice(0, 3),
    missing_concepts: missing_concepts.slice(0, 3),
    feedback: `Group discussion topic scored at ${finalScore}/100. ${strengths.join('. ')}.`,
    rubric_breakdown
  };
}

function computeAnswerRelevanceScore(
  q: CanonicalInterviewQuestion,
  answerText: string,
  codeText: string
): number {
  const combined = `${answerText} ${codeText}`.toLowerCase();
  const ansWords = new Set(combined.split(/[^a-z0-9]+/).filter(w => w.length >= 3));
  if (ansWords.size === 0) return 0;

  const refText = `${q.question_text || ''} ${q.what_we_look_for || ''} ${q.canonical_title || ''} ${(q.expected_points || []).join(' ')} ${q.correct_answer || ''}`.toLowerCase();
  const refTokens = Array.from(new Set(refText.split(/[^a-z0-9]+/).filter(w => w.length >= 4)));
  if (refTokens.length === 0) return 60;

  let hits = 0;
  for (const tok of refTokens) {
    if (ansWords.has(tok) || combined.includes(tok)) hits++;
  }
  const ratio = hits / Math.min(10, Math.max(3, refTokens.length));
  return Math.max(15, Math.min(100, Math.round(ratio * 100)));
}

/**
 * Dispatches question evaluation to appropriate round grader.
 */
function evaluateSingleQuestion(
  q: CanonicalInterviewQuestion,
  answerText: string,
  codeText: string,
  parsedResume?: any,
  codeExecResult?: { status: 'passed' | 'error' | 'not_run'; language: string; output: string; error?: string }
): QuestionEvaluation {
  const isUnanswered = isAnswerUnanswered(answerText, codeText);
  const isIDK = !isUnanswered && isIDontKnowOrRefusal(answerText, codeText);
  const roundType = normalizeRoundCategory(q.round);
  const expectedSummary = q.explanation
    ? `${q.correct_answer ? `Correct Answer: ${q.correct_answer}. ` : ''}${q.explanation}`
    : (q.correct_answer ? `Correct Answer: ${q.correct_answer}` : (q.what_we_look_for || (Array.isArray(q.expected_points) ? q.expected_points.join('; ') : 'Core domain concepts and trade-off analysis')));

  const buildDefaultMissing = (): string[] => {
    const missing: string[] = [];
    if (q.expected_points && Array.isArray(q.expected_points) && q.expected_points.length > 0) {
      missing.push(...q.expected_points.slice(0, 3));
    } else if (q.what_we_look_for) {
      missing.push(...q.what_we_look_for.split(/[\,\;\.]/).map(s => s.trim()).filter(s => s.length > 4).slice(0, 3));
    } else if (q.correct_answer) {
      missing.push(`Correct Option: ${q.correct_answer}`);
    } else {
      missing.push('Core domain technical explanation and engineering justification');
    }
    return missing;
  };

  if (isUnanswered) {
    return {
      question_id: q.question_id,
      canonical_title: q.canonical_title || q.question_text.slice(0, 60),
      question_text: q.question_text,
      round: q.round,
      category: q.category,
      candidate_answer: '',
      submitted_code: undefined,
      is_answered: false,
      answer_status: 'unanswered',
      score: 0,
      max_score: 100,
      marks_awarded: 0,
      marks_deducted: 100,
      technical_accuracy: 0,
      answer_relevance: 0,
      verdict: 'Unanswered',
      rubric_breakdown: Array.isArray(q.scoring_rubric)
        ? q.scoring_rubric.map(r => ({ criterion: r.criterion, weight: r.weight, score: 0, comment: 'Question unanswered' }))
        : [],
      strengths: [],
      missing_concepts: buildDefaultMissing(),
      feedback: 'Question was left unanswered (0/100 marks awarded, 100 marks deducted).',
      expected_answer_summary: expectedSummary
    };
  }

  if (isIDK) {
    return {
      question_id: q.question_id,
      canonical_title: q.canonical_title || q.question_text.slice(0, 60),
      question_text: q.question_text,
      round: q.round,
      category: q.category,
      candidate_answer: answerText,
      submitted_code: codeText || undefined,
      is_answered: true,
      answer_status: 'incorrect',
      score: 0,
      max_score: 100,
      marks_awarded: 0,
      marks_deducted: 100,
      technical_accuracy: 0,
      answer_relevance: 10,
      verdict: 'Weak',
      rubric_breakdown: Array.isArray(q.scoring_rubric)
        ? q.scoring_rubric.map(r => ({ criterion: r.criterion, weight: r.weight, score: 0, comment: 'Candidate indicated they did not know the answer' }))
        : [{ criterion: 'Conceptual Understanding', weight: 100, score: 0, comment: 'Candidate stated they did not know or skipped the question' }],
      strengths: [],
      missing_concepts: buildDefaultMissing(),
      feedback: `Candidate responded "${answerText}" (0/100 marks awarded, 100 marks deducted). Review the expected concepts and reference solution.`,
      expected_answer_summary: expectedSummary
    };
  }

  let evalResult: {
    score: number;
    verdict: QuestionEvaluation['verdict'];
    strengths: string[];
    missing_concepts: string[];
    feedback: string;
    rubric_breakdown?: RubricCriterionScore[];
  };

  const isCodingEval =
    q.requires_coding === true ||
    Boolean(codeText) ||
    (q.requires_coding !== false &&
      (roundType === 'Coding / Online Assessment' ||
        (roundType === 'Technical DSA' && (q.expected_complexity || (Array.isArray(q.scoring_rubric) && q.scoring_rubric.length > 0)))));

  switch (roundType) {
    case 'Aptitude & Logical Reasoning':
      evalResult = evaluateAptitudeQuestion(q, answerText);
      break;
    case 'Coding / Online Assessment':
      evalResult = evaluateCodingQuestion(q, answerText, codeText);
      break;
    case 'Technical DSA':
      if (isCodingEval) {
        evalResult = evaluateCodingQuestion(q, answerText, codeText);
      } else {
        evalResult = evaluateTechnicalDomainQuestion(q, answerText + (codeText ? '\n' + codeText : ''));
      }
      break;
    case 'HR & Behavioral':
      evalResult = evaluateHRQuestion(q, answerText);
      break;
    case 'Group Discussion':
      evalResult = evaluateGDQuestion(q, answerText);
      break;
    case 'Domain-Specific Technical':
    case 'Project & Resume Deep Dive':
    case 'System Design / Low-Level Design':
    default:
      if (codeText && !answerText) {
        evalResult = evaluateCodingQuestion(q, answerText, codeText);
      } else {
        evalResult = evaluateTechnicalDomainQuestion(q, answerText + (codeText ? '\n' + codeText : ''));
      }
      break;
  }

  let finalScore = Math.max(0, Math.min(100, Math.round(evalResult.score)));
  if (codeExecResult?.status === 'error' && finalScore > 35) {
    finalScore = 35;
  }
  let answerStatus: QuestionEvaluation['answer_status'] = 'incorrect';
  if (finalScore >= 70) {
    answerStatus = 'correct';
  } else if (finalScore >= 35) {
    answerStatus = 'partially_correct';
  } else {
    answerStatus = 'incorrect';
  }

  const answerRelevance = roundType === 'Aptitude & Logical Reasoning'
    ? (finalScore >= 70 ? 100 : Math.max(20, finalScore))
    : computeAnswerRelevanceScore(q, answerText, codeText);

  return {
    question_id: q.question_id,
    canonical_title: q.canonical_title || q.question_text.slice(0, 60),
    question_text: q.question_text,
    round: q.round,
    category: q.category,
    candidate_answer: answerText || (codeText ? '[Code Submitted]' : ''),
    submitted_code: codeText || undefined,
    code_execution_result: codeExecResult,
    is_answered: true,
    answer_status: answerStatus,
    score: finalScore,
    max_score: 100,
    marks_awarded: finalScore,
    marks_deducted: 100 - finalScore,
    technical_accuracy: finalScore,
    answer_relevance: answerRelevance,
    verdict: evalResult.verdict,
    rubric_breakdown: evalResult.rubric_breakdown || [],
    strengths: evalResult.strengths,
    missing_concepts: evalResult.missing_concepts.length > 0 ? evalResult.missing_concepts : (finalScore < 70 ? buildDefaultMissing() : []),
    feedback: codeExecResult?.error
      ? `${evalResult.feedback} Execution/Syntax Error: ${codeExecResult.error}`
      : evalResult.feedback,
    expected_answer_summary: expectedSummary,
    code_evaluation_note: codeText
      ? codeExecResult
        ? `Code verification (${codeExecResult.language.toUpperCase()}): ${codeExecResult.status.toUpperCase()} — ${codeExecResult.output || codeExecResult.error || ''}`
        : 'Evaluated via static algorithmic, syntax, and complexity rubric analysis.'
      : undefined
  };
}

// ── 4. MAIN EVALUATION PIPELINE ───────────────────────────────────────────────

/**
 * End-to-end evaluation pipeline: evaluates all questions, computes round scorecards,
 * and generates the complete, evidence-based final interview report.
 */
export async function evaluateInterview(
  input: InterviewEvaluationInput
): Promise<InterviewAssessmentReport> {
  const {
    sessionId = `SES_${Date.now()}`,
    questionSetId,
    userId = 'guest',
    sessionToken,
    company,
    role,
    answers = {},
    codeAnswers = {},
    chatHistory = [],
    parsedResume,
    interviewMode = 'normal',
    authToken
  } = input;

  // Retrieve canonical question set
  const questionSet = await getCanonicalQuestionSet(questionSetId);
  if (!questionSet || !Array.isArray(questionSet.questions) || questionSet.questions.length === 0) {
    throw new Error(`Cannot evaluate interview: Canonical question set '${questionSetId}' not found.`);
  }

  // 1. Evaluate every question in the set
  const codeExecutionResults = input.codeExecutionResults || {};
  const questionEvaluations: QuestionEvaluation[] = [];
  for (const q of questionSet.questions) {
    const { answerText, codeText } = extractAnswerForQuestion(q, answers, codeAnswers, chatHistory);
    const execRes = codeExecutionResults[q.question_id];
    const qEval = evaluateSingleQuestion(q, answerText, codeText, parsedResume, execRes);
    questionEvaluations.push(qEval);
  }

  // 2. Compute Round-Specific Scorecards
  const roundMap: Record<string, QuestionEvaluation[]> = {};
  for (const qe of questionEvaluations) {
    const rKey = qe.round || 'General Technical';
    if (!roundMap[rKey]) roundMap[rKey] = [];
    roundMap[rKey].push(qe);
  }

  const roundScorecards: Record<string, RoundScorecard> = {};
  let roundIndex = 1;

  for (const [roundName, qList] of Object.entries(roundMap)) {
    const answeredList = qList.filter(q => q.is_answered);
    const roundAvg = Math.round(
      qList.reduce((acc, curr) => acc + curr.score, 0) / Math.max(1, qList.length)
    );

    const normCat = normalizeRoundCategory(roundName);
    const isMCQ = normCat === 'Aptitude & Logical Reasoning';

    // Dimension breakdown (NO artificial score floors when unanswered or brief)
    const correctness = Math.round(
      qList.reduce((acc, q) => acc + (q.technical_accuracy ?? q.score), 0) / Math.max(1, qList.length)
    );
    const technicalDepth = answeredList.length > 0
      ? Math.round(answeredList.reduce((acc, q) => acc + q.score, 0) / answeredList.length)
      : 0;
    const problemSolving = answeredList.length > 0
      ? Math.round(qList.reduce((acc, q) => acc + q.score, 0) / Math.max(1, qList.length))
      : 0;

    const dimensions: RoundScorecard['dimensions'] = {
      correctness,
      technical_depth: technicalDepth,
      problem_solving: problemSolving
    };

    // Only include communication score in non-MCQ rounds when substantive spoken/written text exists
    const roundNonMcqWords = answeredList.reduce((sum, q) => sum + (q.candidate_answer || '').trim().split(/\s+/).filter(Boolean).length, 0);
    if (!isMCQ && answeredList.length > 0 && roundNonMcqWords >= 12) {
      dimensions.communication = Math.min(100, Math.max(10, Math.round(technicalDepth * 0.9 + (roundNonMcqWords >= 35 ? 10 : 0))));
    }

    const roundStrengths: string[] = [];
    const roundWeaknesses: string[] = [];
    const roundMissing: string[] = [];

    for (const q of qList) {
      roundStrengths.push(...q.strengths);
      roundMissing.push(...q.missing_concepts);
      if (q.score < 60) {
        roundWeaknesses.push(`Low depth on: ${q.canonical_title}`);
      }
    }

    // Actionable improvement suggestions
    const suggestions: string[] = [];
    if (roundMissing.length > 0) {
      suggestions.push(`Review core concepts: ${roundMissing.slice(0, 2).join(', ')}`);
    }
    if (answeredList.length < qList.length) {
      suggestions.push(`Avoid skipping questions; practice time management for ${roundName}`);
    }
    if (suggestions.length === 0) {
      suggestions.push(`Solid foundation; practice answering advanced edge-case trade-offs in under 2 minutes`);
    }

    roundScorecards[roundName] = {
      round_name: roundName,
      round_order: roundIndex++,
      score: roundAvg,
      dimensions,
      strengths: Array.from(new Set(roundStrengths)).slice(0, 4),
      weaknesses: Array.from(new Set(roundWeaknesses)).slice(0, 3),
      missing_concepts: Array.from(new Set(roundMissing)).slice(0, 4),
      improvement_suggestions: suggestions,
      questions_evaluated: qList.length,
      questions_answered: answeredList.length
    };
  }

  // 3. Overall Performance & Summary Metrics Calculation
  const totalQuestionsAsked = questionEvaluations.length;
  const answeredCount = questionEvaluations.filter(q => q.is_answered).length;
  const correctCount = questionEvaluations.filter(q => q.answer_status === 'correct').length;
  const partiallyCorrectCount = questionEvaluations.filter(q => q.answer_status === 'partially_correct').length;
  const incorrectCount = questionEvaluations.filter(q => q.answer_status === 'incorrect').length;
  const unansweredCount = questionEvaluations.filter(q => q.answer_status === 'unanswered' || !q.is_answered).length;
  const totalMarksAwarded = questionEvaluations.reduce((acc, q) => acc + (q.marks_awarded ?? q.score), 0);
  const totalMaxMarks = totalQuestionsAsked * 100;
  const totalMarksDeducted = totalMaxMarks - totalMarksAwarded;

  const summaryMetrics = {
    total_questions_asked: totalQuestionsAsked,
    answered_count: answeredCount,
    correct_count: correctCount,
    partially_correct_count: partiallyCorrectCount,
    incorrect_count: incorrectCount,
    unanswered_count: unansweredCount,
    evaluation_failed_count: 0,
    total_marks_awarded: totalMarksAwarded,
    total_marks_deducted: totalMarksDeducted,
    total_max_marks: totalMaxMarks
  };

  const overallTechnicalAccuracy = answeredCount > 0
    ? Math.round(questionEvaluations.filter(q => q.is_answered).reduce((acc, q) => acc + (q.technical_accuracy ?? q.score), 0) / answeredCount)
    : 0;
  const overallAnswerRelevance = answeredCount > 0
    ? Math.round(questionEvaluations.filter(q => q.is_answered).reduce((acc, q) => acc + (q.answer_relevance ?? 0), 0) / answeredCount)
    : 0;

  const substantiveNonMcq = questionEvaluations.filter(q => {
    const isMcqRound = normalizeRoundCategory(q.round) === 'Aptitude & Logical Reasoning';
    if (isMcqRound || !q.is_answered) return false;
    return (q.candidate_answer || '').trim().split(/\s+/).filter(Boolean).length >= 8;
  });
  const totalCommWords = substantiveNonMcq.reduce((sum, q) => sum + (q.candidate_answer || '').trim().split(/\s+/).filter(Boolean).length, 0);
  const communicationAssessment: InterviewAssessmentReport['communication_assessment'] =
    substantiveNonMcq.length >= 2 && totalCommWords >= 25
      ? {
          status: 'evaluated',
          score: Math.round(substantiveNonMcq.reduce((s, q) => s + q.score, 0) / substantiveNonMcq.length),
          summary: `Evaluated across ${substantiveNonMcq.length} substantive spoken/written responses (${totalCommWords} total words).`
        }
      : {
          status: 'insufficient_evidence',
          score: null,
          summary: `Insufficient non-MCQ spoken/written evidence (${substantiveNonMcq.length} substantive response(s), ${totalCommWords} words) to score communication reliably.`
        };

  const documentedRubric: InterviewAssessmentReport['documented_rubric'] = {
    formula: 'Overall Score = (Sum of Question Marks 0–100) / Total Questions Asked; unanswered questions score 0.',
    weights: {
      'Aptitude & MCQ': '100% Exact Option / Quantitative Reasoning Verification',
      'Coding / SQL': '45% Algorithmic/SQL Syntax Correctness, 30% Complexity, 25% Edge-Case Guards',
      'Technical & Domain': 'Semantic Coverage of Expected Technical Concepts, Standards, and Follow-ups',
      'HR & Behavioral': '40% STAR Methodology, 35% Competency Signals, 25% Measurable Outcome',
      'Group Discussion': '40% Multi-Perspective Coverage, 35% Balanced Synthesis, 25% Articulation'
    },
    notes: 'All scores derive strictly from recorded session answers/code; communication score is omitted when non-MCQ evidence is insufficient.'
  };

  const overallScore = Math.round(
    totalMarksAwarded / Math.max(1, totalQuestionsAsked)
  );

  let overallGrade: InterviewAssessmentReport['overall_grade'] = 'B';
  let hiringDecision: InterviewAssessmentReport['hiring_decision'] = 'Hold';

  if (overallScore >= 90) {
    overallGrade = 'A+';
    hiringDecision = 'Strong Hire';
  } else if (overallScore >= 80) {
    overallGrade = 'A';
    hiringDecision = 'Hire';
  } else if (overallScore >= 70) {
    overallGrade = 'B+';
    hiringDecision = 'Lean Hire';
  } else if (overallScore >= 55) {
    overallGrade = 'B';
    hiringDecision = 'Hold';
  } else if (overallScore >= 40) {
    overallGrade = 'C';
    hiringDecision = 'Reject';
  } else {
    overallGrade = 'D';
    hiringDecision = 'Reject';
  }

  // 4. Strongest Skills, Weakest Skills, and Critical Gaps
  const allStrengths = Array.from(new Set(questionEvaluations.flatMap(q => q.strengths))).filter(Boolean);
  const allMissing = Array.from(new Set(questionEvaluations.flatMap(q => q.missing_concepts))).filter(Boolean);

  const strongestSkills = allStrengths.slice(0, 4);
  const criticalSkillGaps = allMissing.slice(0, 4);
  const weakestSkills = Object.values(roundScorecards)
    .sort((a, b) => a.score - b.score)
    .slice(0, 2)
    .map(r => r.round_name);

  // 5. Recommended Learning Roadmap (Strictly Domain-Aligned)
  const primaryDomain = resolveJobPrimaryDomain(role, '', parsedResume);
  const DOMAIN_RESOURCES_LOOKUP: Record<string, string[]> = {
    civil: ['ASCE Structural Library', 'Bentley STAAD.Pro Official Guides', 'IS 456 & Eurocode 2 Standards'],
    mechanical: ['Ansys Innovation Courses', 'ASME Codes & Standards', 'Autodesk CAD & GD&T Academy'],
    electrical: ['TI Precision Labs', 'IEEE Power & Energy Standards', 'KiCad & ETAP Reference Guides'],
    ece: ['ARM Cortex-M Developer Docs', 'KiCad Hardware Layout Docs', 'Embedded Systems RTOS Curriculum'],
    data: ['PostgreSQL Window Functions Manual', 'Pandas Official User Guide', 'dbt Analytics Engineering Guides'],
    aiml: ['PyTorch Official Tutorials', 'Hugging Face Transformers Docs', 'Scikit-Learn User Guide'],
    software: ['System Design Primer (GitHub)', 'PostgreSQL Official Manual', 'LeetCode Engineering Guides']
  };
  const domainResources = DOMAIN_RESOURCES_LOOKUP[primaryDomain] || DOMAIN_RESOURCES_LOOKUP.software;

  const recommendedRoadmap: RecommendedRoadmapItem[] = [];
  if (criticalSkillGaps.length > 0) {
    criticalSkillGaps.slice(0, 3).forEach((gap, idx) => {
      recommendedRoadmap.push({
        topic: gap,
        action: `Complete 3 targeted exercises and verification checks on ${gap} for ${role}`,
        timeline: `${(idx + 1) * 3} days`,
        resources: domainResources
      });
    });
  } else {
    recommendedRoadmap.push({
      topic: `${role} Production Trade-Off Mastery`,
      action: `Deliver a complete capstone audit & timed mock walkthrough tailored to ${company} ${role} standards`,
      timeline: '1 week',
      resources: domainResources
    });
  }

  // 6. Comprehensive Hiring Summary
  const strongRounds = Object.values(roundScorecards).filter(r => r.score >= 70).map(r => r.round_name);
  const weakRounds = Object.values(roundScorecards).filter(r => r.score < 60).map(r => r.round_name);

  let hiringSummary = `Candidate evaluated for ${company} ${role} achieving an overall placement score of ${overallScore}/100 (Grade: ${overallGrade}, Decision: ${hiringDecision}). `;
  if (strongRounds.length > 0) {
    hiringSummary += `Demonstrated solid competency in ${strongRounds.join(', ')}. `;
  }
  if (weakRounds.length > 0) {
    hiringSummary += `Performance fell below corporate benchmark in ${weakRounds.join(', ')}, with critical gaps in ${criticalSkillGaps.slice(0, 2).join(' and ') || 'advanced execution'}. `;
  } else {
    hiringSummary += 'Maintained steady consistency across all evaluated interview dimensions. ';
  }
  hiringSummary += `Hiring Recommendation: ${hiringDecision} based on ${questionEvaluations.length} evaluated canonical questions.`;

  const reportId = input.reportId || `RPT_${company.replace(/[^a-zA-Z0-9]/g, '').slice(0, 4).toUpperCase()}_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;

  // 7. Build Authentic, Deterministic Monitoring Summary (Strictly Separated from Scores)
  const rawLogs = Array.isArray(input.behaviorLogs) ? input.behaviorLogs : [];
  const telemetry = input.proctoringTelemetry || {};
  const facePresentChecks = rawLogs.filter(l => l.marker === 'FACE_PRESENT').length;
  const faceMissingEvents = rawLogs.filter(l => l.marker === 'FACE_MISSING');
  const faceRecoveredEvents = rawLogs.filter(l => l.marker === 'FACE_RECOVERED');
  const measuredRecoveredMs = faceRecoveredEvents.reduce((acc, l) => acc + (typeof l.durationMs === 'number' ? l.durationMs : 0), 0);
  const measuredMissingEventsMs = faceMissingEvents.reduce((acc, l) => acc + (typeof l.durationMs === 'number' ? l.durationMs : 0), 0);
  const faceMissingDurationMs = Math.max(measuredRecoveredMs, measuredMissingEventsMs) + (telemetry.faceMissingDurationMs || 0);
  const multipleFacesCount = rawLogs.filter(l => l.marker === 'MULTIPLE_FACES').length;
  const headLeftCount = rawLogs.filter(l => l.marker === 'HEAD_LEFT').length;
  const headRightCount = rawLogs.filter(l => l.marker === 'HEAD_RIGHT').length;
  const headDownCount = rawLogs.filter(l => l.marker === 'HEAD_DOWN').length;
  const headMovementCount = headLeftCount + headRightCount + headDownCount;
  const cameraDisconnectCount = rawLogs.filter(l => l.marker === 'CAMERA_DISCONNECTED').length + (telemetry.cameraDisconnectCount || 0);
  const micInterruptions = rawLogs.filter(l => l.marker === 'MIC_DISCONNECTED').length + (telemetry.micInterruptions || 0);
  const inferenceErrorCount = rawLogs.filter(l => l.marker === 'DETECTION_ERROR').length + (telemetry.inferenceErrorCount || 0);
  const vrOcclusionCount = rawLogs.filter(l => l.marker === 'CAMERA_PAUSED_VR_IMMERSION').length;
  const vrHeadsetOcclusion = Boolean(telemetry.vrHeadsetOcclusion || vrOcclusionCount > 0);
  const screenShareInterruptions = rawLogs.filter(l => l.marker === 'SCREEN_SHARE_STOPPED' || l.marker === 'SCREEN_SHARE_INTERRUPTED').length + (telemetry.screenShareInterruptions || 0);
  const tabSwitchCount = rawLogs.filter(l => l.marker === 'TAB_HIDDEN').length + (telemetry.tabSwitchCount || 0);
  const tabHiddenDurationMs = rawLogs.filter(l => l.marker === 'TAB_VISIBLE' && l.durationMs).reduce((acc, l) => acc + (l.durationMs || 0), 0) + (telemetry.tabHiddenDurationMs || 0);
  const totalInterruptions = cameraDisconnectCount + micInterruptions + screenShareInterruptions + tabSwitchCount + faceMissingEvents.length;

  const camPerm = String(telemetry.cameraPermission || (facePresentChecks > 0 ? 'granted' : 'not_enabled'));
  const micPerm = String(telemetry.micPermission || telemetry.microphonePermission || 'unknown');
  const mpStatus = String(telemetry.mediapipeStatus || (facePresentChecks > 0 ? 'ready' : 'unknown'));

  let monitoredDurationMs = 0;
  if (typeof telemetry.monitoredDurationMs === 'number' && telemetry.monitoredDurationMs >= 0) {
    monitoredDurationMs = Math.round(telemetry.monitoredDurationMs);
  } else if (rawLogs.length >= 2) {
    const timestamps = rawLogs.map(l => Number(l.timestamp)).filter(t => Number.isFinite(t) && t > 0);
    if (timestamps.length >= 2) {
      monitoredDurationMs = Math.max(0, Math.max(...timestamps) - Math.min(...timestamps));
    }
  }

  let monitoringStatus: 'active' | 'partial' | 'unavailable' | 'disabled' = 'unavailable';
  if (telemetry.monitoringMode === 'disabled' || telemetry.monitoringStatus === 'disabled') {
    monitoringStatus = 'disabled';
  } else {
    const hasCameraChecks = facePresentChecks > 0 || rawLogs.some(l => l.marker === 'CAMERA_CONNECTED');
    const hasSessionOrMicSignals = rawLogs.some(l =>
      ['TAB_HIDDEN', 'TAB_VISIBLE', 'MIC_CONNECTED', 'MIC_DISCONNECTED', 'CAMERA_PAUSED_VR_IMMERSION', 'SCREEN_SHARE_STARTED'].includes(l.marker)
    );
    if (vrHeadsetOcclusion || (hasCameraChecks && (cameraDisconnectCount > 0 || micPerm !== 'granted' || inferenceErrorCount > 3))) {
      monitoringStatus = 'partial';
    } else if (hasCameraChecks && camPerm === 'granted' && (mpStatus === 'ready' || facePresentChecks > 0)) {
      monitoringStatus = 'active';
    } else if (hasSessionOrMicSignals || camPerm === 'granted') {
      monitoringStatus = 'partial';
    } else {
      monitoringStatus = 'unavailable';
    }
  }

  const eventTimeline = rawLogs.slice(-40).map(l => ({
    timestamp: l.timestamp,
    iso_time: new Date(l.timestamp).toISOString(),
    event_type: l.marker,
    duration_ms: l.durationMs,
    details: l.details || `Observed ${l.marker}`
  }));

  let integrityStatus:
    | 'Clean Session'
    | 'Minor Interruptions Observed'
    | 'Review Recommended'
    | 'Monitoring Data Unavailable'
    | 'Unmonitored Practice'
    | 'VR Occlusion Active';

  if (monitoringStatus === 'disabled') {
    integrityStatus = 'Unmonitored Practice';
  } else if (monitoringStatus === 'unavailable' && rawLogs.length === 0) {
    integrityStatus = 'Monitoring Data Unavailable';
  } else if (multipleFacesCount > 0 || tabSwitchCount > 2 || screenShareInterruptions > 1) {
    integrityStatus = 'Review Recommended';
  } else if (vrHeadsetOcclusion && totalInterruptions === 0) {
    integrityStatus = 'VR Occlusion Active';
  } else if (totalInterruptions > 0) {
    integrityStatus = 'Minor Interruptions Observed';
  } else {
    integrityStatus = 'Clean Session';
  }

  const limitations: string[] = [
    'All webcam frames are processed locally in browser memory via MediaPipe FaceLandmarker (@mediapipe/tasks-vision); raw video frames are never uploaded or persisted.',
    'Browser monitoring cannot detect external phones, second monitors, external AI tools, or plagiarism.',
    'Facial landmark geometry cannot infer honesty, personality, confidence, or emotion and never penalizes interview assessment scores.'
  ];
  if (vrHeadsetOcclusion) {
    limitations.push('Camera face tracking was paused during active immersive WebXR mode because a headset-mounted camera cannot observe the candidate’s face (expected physical occlusion, not a violation).');
  }
  if (monitoringStatus === 'disabled') {
    limitations.push('Candidate selected Unmonitored Practice Mode; camera/MediaPipe monitoring was intentionally disabled.');
  } else if (monitoringStatus === 'unavailable') {
    limitations.push(String(telemetry.unavailableReason || 'Monitoring data unavailable because camera permission or MediaPipe model inference did not run during the session.'));
  } else if (inferenceErrorCount > 0) {
    limitations.push(`Recorded ${inferenceErrorCount} transient frame inference error(s) separately from candidate face absence.`);
  }

  const deterministicMonitoringSummary =
    monitoringStatus === 'disabled'
      ? 'Unmonitored Practice Mode: camera monitoring was disabled for this session.'
      : monitoringStatus === 'unavailable'
        ? 'Monitoring data unavailable: no camera or MediaPipe monitoring events were captured during this session.'
        : `Monitoring (${monitoringStatus}) over ${Math.round(monitoredDurationMs / 1000)}s: ${facePresentChecks} face-visible check(s), ${faceMissingEvents.length} sustained absence event(s), ${multipleFacesCount} multi-face event(s), ${headMovementCount} sustained head-turn event(s), ${tabSwitchCount} tab switch(es), ${cameraDisconnectCount} camera interruption(s), and ${micInterruptions} mic interruption(s).`;

  let practiceFeedbackSummary = deterministicMonitoringSummary;
  let geminiSummaryGenerated = false;
  const geminiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (geminiKey && geminiKey !== 'dummy_key' && (monitoringStatus === 'active' || monitoringStatus === 'partial') && rawLogs.length > 0) {
    try {
      const ai = new GoogleGenAI({ apiKey: geminiKey });
      const chain = getGeminiModelChain();
      const model = chain[0] || GEMINI_PRIMARY_MODEL;
      const summaryPrompt = `Write a concise, neutral 2-sentence interview-readiness tip based strictly on these observed session telemetry counts (no assumptions, no dishonesty accusations, no invented numbers): monitoring_status=${monitoringStatus}, duration_sec=${Math.round(monitoredDurationMs / 1000)}, face_present_checks=${facePresentChecks}, sustained_face_missing=${faceMissingEvents.length}, multi_face_events=${multipleFacesCount}, sustained_head_turns=${headMovementCount}, tab_switches=${tabSwitchCount}, camera_interruptions=${cameraDisconnectCount}, mic_interruptions=${micInterruptions}, vr_headset_occlusion=${vrHeadsetOcclusion}.`;
      const geminiPromise = ai.models.generateContent({ model, contents: summaryPrompt });
      const timeoutPromise = new Promise<null>((_, reject) => setTimeout(() => reject(new Error('timeout')), 3500));
      const res: any = await Promise.race([geminiPromise, timeoutPromise]);
      const txt = res?.text?.trim();
      if (txt && txt.length > 15 && !/cheat|dishonest|lying|fraud/i.test(txt)) {
        practiceFeedbackSummary = txt;
        geminiSummaryGenerated = true;
      }
    } catch {
      // Fall back cleanly to deterministic summary
    }
  }

  const proctoringReport: NonNullable<InterviewAssessmentReport['proctoring_report']> = {
    monitoring_status: monitoringStatus,
    monitored_duration_ms: monitoredDurationMs,
    monitoring_unavailable_reason: monitoringStatus === 'unavailable' || monitoringStatus === 'disabled'
      ? String(telemetry.unavailableReason || (monitoringStatus === 'disabled' ? 'Unmonitored Practice Mode selected' : 'Camera or MediaPipe inference unavailable'))
      : undefined,
    vr_headset_occlusion: vrHeadsetOcclusion,
    observed_events: {
      camera_permission: camPerm,
      microphone_permission: micPerm,
      screen_share_permission: telemetry.screenSharePermission || 'not_requested',
      screen_share_active: Boolean(telemetry.screenShareActive),
      mediapipe_status: mpStatus,
      mediapipe_delegate: telemetry.mediapipeDelegate || null,
      face_present_checks: facePresentChecks,
      face_missing_count: faceMissingEvents.length,
      face_missing_duration_ms: faceMissingDurationMs,
      face_recovered_count: faceRecoveredEvents.length,
      multiple_faces_count: multipleFacesCount,
      head_movement_count: headMovementCount,
      head_orientation_counts: {
        left: headLeftCount,
        right: headRightCount,
        down: headDownCount
      },
      camera_disconnect_count: cameraDisconnectCount,
      mic_interruptions: micInterruptions,
      screen_share_interruptions: screenShareInterruptions,
      tab_switch_count: tabSwitchCount,
      tab_hidden_duration_ms: tabHiddenDurationMs,
      inference_error_count: inferenceErrorCount,
      total_interruptions: totalInterruptions,
      event_timeline: eventTimeline
    },
    interpretation: {
      integrity_status: integrityStatus,
      head_movement_note: 'Only sustained (>1.8s) geometric head orientation changes are logged; normal blinking and brief eye glances are ignored.',
      phone_detection_note: 'Phone, plagiarism, and external AI usage detection are not supported by browser camera telemetry.',
      summary: deterministicMonitoringSummary,
      limitations,
      practice_feedback_summary: practiceFeedbackSummary,
      gemini_summary_generated: geminiSummaryGenerated
    }
  };

  const finalReport: InterviewAssessmentReport = {
    id: reportId,
    session_id: sessionId,
    question_set_id: questionSetId,
    user_id: userId,
    session_token: sessionToken,
    company,
    role,
    overall_score: overallScore,
    overall_grade: overallGrade,
    hiring_decision: hiringDecision,
    hiring_summary: hiringSummary,
    evaluation_status: 'complete',
    technical_accuracy: overallTechnicalAccuracy,
    answer_relevance: overallAnswerRelevance,
    communication_assessment: communicationAssessment,
    documented_rubric: documentedRubric,
    summary_metrics: summaryMetrics,
    round_scorecards: roundScorecards,
    question_evaluations: questionEvaluations,
    strongest_skills: strongestSkills,
    weakest_skills: weakestSkills,
    critical_skill_gaps: criticalSkillGaps,
    recommended_roadmap: recommendedRoadmap,
    proctoring_report: proctoringReport,
    coding_execution_capabilities: {
      sandbox_available: false,
      evaluation_mode: 'static_ast_and_complexity_rubric',
      note: 'No live code execution sandbox is active. Submitted code is evaluated via static algorithmic structure, syntax check, and complexity rubric analysis rather than live compilation/test-case execution.'
    },
    interview_mode: interviewMode,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };

  // Persist locally & durably to Neon PostgreSQL
  persistLocalReport(finalReport);
  await dbSaveAssessmentReport(finalReport);

  // Persist to Supabase if configured
  if (isSupabaseConfigured) {
    try {
      const client = getUserSupabase(authToken);
      await client.from('interview_assessment_reports').upsert({
        id: finalReport.id,
        session_id: finalReport.session_id,
        question_set_id: finalReport.question_set_id,
        user_id: finalReport.user_id,
        session_token: finalReport.session_token || null,
        company: finalReport.company,
        role: finalReport.role,
        overall_score: finalReport.overall_score,
        overall_grade: finalReport.overall_grade,
        hiring_decision: finalReport.hiring_decision,
        hiring_summary: finalReport.hiring_summary,
        answers: answers,
        round_scorecards: finalReport.round_scorecards,
        question_evaluations: finalReport.question_evaluations,
        strongest_skills: finalReport.strongest_skills,
        weakest_skills: finalReport.weakest_skills,
        critical_skill_gaps: finalReport.critical_skill_gaps,
        recommended_roadmap: finalReport.recommended_roadmap,
        interview_mode: finalReport.interview_mode,
        created_at: finalReport.created_at,
        updated_at: finalReport.updated_at
      });

      // Backward-compatible summary record into legacy 'interviews' table
      await client.from('interviews').insert([{
        user_id: finalReport.user_id,
        role: finalReport.role,
        company: finalReport.company,
        score: finalReport.overall_score,
        feedback: finalReport.hiring_summary,
        strengths: finalReport.strongest_skills,
        weaknesses: finalReport.critical_skill_gaps,
        hiring_decision: finalReport.hiring_decision,
        percentile_estimate: Math.min(99, Math.max(10, Math.round(finalReport.overall_score * 0.95))),
        session_id: finalReport.session_id,
        question_set_id: finalReport.question_set_id,
        report_id: finalReport.id
      }]);
    } catch (dbErr) {
      console.warn('[AssessmentEngine] Non-fatal Supabase report persistence warning:', dbErr);
    }
  }

  return finalReport;
}

// ── 5. PERSISTENCE & ACCESS CONTROL ───────────────────────────────────────────

/**
 * Retrieve an assessment report by its report ID with strict zero-trust ownership checks.
 */
// Maximum allowable age for a guest report token (24 hours)
const GUEST_REPORT_MAX_AGE_MS = 24 * 60 * 60 * 1000;

export async function getAssessmentReport(
  reportId: string,
  context?: SessionRequestContext
): Promise<InterviewAssessmentReport | null> {
  let report: InterviewAssessmentReport | null = null;

  if (reportsStore.has(reportId)) {
    report = reportsStore.get(reportId)!;
  } else {
    const dbReport = await dbGetAssessmentReport(reportId);
    if (dbReport) {
      report = dbReport as InterviewAssessmentReport;
      reportsStore.set(report.id, report);
    } else if (isSupabaseConfigured) {
      try {
        const client = getUserSupabase(context?.authToken);
        const { data, error } = await client
          .from('interview_assessment_reports')
          .select('*')
          .eq('id', reportId)
          .maybeSingle();

        if (data && !error) {
          report = data as any;
          if (report) reportsStore.set(report.id, report);
        }
      } catch (e) {}
    }
  }

  if (!report) return null;

  // Zero-trust verification: authenticated user vs signed/token guest owner
  const isAuthedReport = report.user_id && report.user_id !== 'guest' && !report.user_id.startsWith('guest_') && !report.user_id.startsWith('guest-');
  if (isAuthedReport) {
    if (!context?.requesterUid || context.isGuest || context.requesterUid !== report.user_id) {
      throw new Error("FORBIDDEN: You do not have permission to view this authenticated candidate report.");
    }
  } else {
    const matchesOwnerUid = Boolean(context?.requesterUid && report.user_id && context.requesterUid === report.user_id);
    const matchesSessionTok = Boolean(context?.sessionToken && report.session_token && report.session_token === context.sessionToken);
    if (!matchesOwnerUid && !matchesSessionTok) {
      throw new Error("FORBIDDEN: Invalid or mismatched guest session credentials.");
    }
    const createdAtMs = new Date(report.created_at || report.updated_at).getTime();
    if (Date.now() - createdAtMs > GUEST_REPORT_MAX_AGE_MS) {
      throw new Error("FORBIDDEN: Guest assessment report token has expired.");
    }
  }

  return report;
}

/**
 * Retrieve the latest assessment report for a given session ID with ownership verification.
 */
export async function getAssessmentReportBySession(
  sessionId: string,
  context?: SessionRequestContext
): Promise<InterviewAssessmentReport | null> {
  const verifyReportAccess = (r: InterviewAssessmentReport) => {
    const isAuthedReport = r.user_id && r.user_id !== 'guest' && !r.user_id.startsWith('guest_') && !r.user_id.startsWith('guest-');
    if (isAuthedReport) {
      if (!context?.requesterUid || context.isGuest || context.requesterUid !== r.user_id) {
        throw new Error("FORBIDDEN: You do not have permission to view this authenticated candidate report.");
      }
    } else {
      const matchesOwnerUid = Boolean(context?.requesterUid && r.user_id && context.requesterUid === r.user_id);
      const matchesSessionTok = Boolean(context?.sessionToken && r.session_token && r.session_token === context.sessionToken);
      if (!matchesOwnerUid && !matchesSessionTok) {
        throw new Error("FORBIDDEN: Invalid or mismatched guest session credentials.");
      }
      const createdAtMs = new Date(r.created_at || r.updated_at).getTime();
      if (Date.now() - createdAtMs > GUEST_REPORT_MAX_AGE_MS) {
        throw new Error("FORBIDDEN: Guest assessment report token has expired.");
      }
    }
  };

  // Check memory store
  for (const r of reportsStore.values()) {
    if (r.session_id === sessionId) {
      verifyReportAccess(r);
      return r;
    }
  }

  // Check durable PostgreSQL store (Neon)
  const dbRep = await dbGetAssessmentReportBySession(sessionId);
  if (dbRep) {
    const report = dbRep as InterviewAssessmentReport;
    reportsStore.set(report.id, report);
    verifyReportAccess(report);
    return report;
  }

  // Check Supabase
  if (isSupabaseConfigured) {
    try {
      const client = getUserSupabase(context?.authToken);
      const { data, error } = await client
        .from('interview_assessment_reports')
        .select('*')
        .eq('session_id', sessionId)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (data && !error) {
        const report = data as InterviewAssessmentReport;
        reportsStore.set(report.id, report);
        verifyReportAccess(report);
        return report;
      }
    } catch (e: any) {
      if (e?.message && e.message.startsWith('FORBIDDEN')) throw e;
    }
  }

  return null;
}

/**
 * List assessment reports owned strictly by the verified requester UID
 * (merges Neon PostgreSQL + in-memory cache sorted newest-first).
 */
export async function listAssessmentReportsByUser(userId: string, limit = 20): Promise<InterviewAssessmentReport[]> {
  if (!userId) return [];
  const merged = new Map<string, InterviewAssessmentReport>();

  const dbReports = await dbListAssessmentReportsByUser(userId, limit);
  for (const r of dbReports) {
    if (r?.id) {
      merged.set(r.id, r as InterviewAssessmentReport);
      reportsStore.set(r.id, r as InterviewAssessmentReport);
    }
  }

  for (const r of reportsStore.values()) {
    if (r.user_id === userId) {
      merged.set(r.id, r);
    }
  }

  return Array.from(merged.values())
    .sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime())
    .slice(0, limit);
}

