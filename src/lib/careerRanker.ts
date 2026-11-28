/**
 * STAGE 5: DETERMINISTIC ENGINEERING CAREER RANKING
 * 
 * Specifically designed for Bachelor of Engineering / engineering students.
 * Takes verified output from Stages 4 & 4.5:
 * - Direct ESCO skill matches (Stage 4)
 * - Defensible bridged ESCO skill matches (Stage 4.5)
 * 
 * Deterministically ranks occupations using transparent scoring:
 * - Direct skill matches (10 pts per direct skill)
 * - Defensible bridged skill matches (7 pts per bridged skill)
 * - ESCO skill coverage ratio (coverage % * 0.5)
 * - ISCO-08 professional engineering classification tier:
 *     - Professional Engineering & ICT (ISCO 21xx, 25xx): 15.0 pts
 *     - Engineering & ICT Management (ISCO 132x, 133x): 10.0 pts
 *     - Engineering & ICT Technicians (ISCO 311x, 351x): 5.0 pts
 * 
 * Segregates primary professional engineering recommendations from
 * lower-tier technical support occupations.
 * 
 * Powered 100% by live PostgreSQL esco_raw schema queries.
 */

import { queryLocalPostgres, isLocalPostgresConfigured } from './localPostgres';
import { resolveSkillToEsco } from './escoMatcher';
import { bridgeSkill } from './engineeringSkillBridge';

export interface ScoreBreakdown {
  directSkillsScore: number;
  bridgedSkillsScore: number;
  coverageScore: number;
  professionalTierScore: number;
  totalScore: number;
}

export interface CareerPathRecommendation {
  occupationId: string;
  occupationName: string;
  iscoCode: string;
  score: number;
  scoreBreakdown: ScoreBreakdown;
  matchedSkills: string[];
  directMatches: string[];
  bridgedMatches: string[];
  coverage: string;
  explanation: string;
}

export interface CareerRankingResult {
  studentDisciplineHint?: string;
  totalInputSkills: number;
  totalEffectiveEscoSkills: number;
  recommendedCareerPaths: CareerPathRecommendation[];
  relatedTechnicalOccupations: CareerPathRecommendation[];
}

/**
 * Evaluates ISCO-08 code to determine professional engineering qualification tier.
 * - Tier 1 (Professional Engineering/ICT - ISCO 21xx, 25xx): 15.0 pts
 * - Tier 2 (Engineering Management - ISCO 132x, 133x): 10.0 pts
 * - Tier 3 (Engineering/ICT Technicians - ISCO 311x, 351x): 5.0 pts
 * - Tier 4 (Other/General): 0.0 pts
 */
function getIscoProfessionalTier(iscoCode: string): { tier: string; points: number; isProfessional: boolean } {
  if (!iscoCode) return { tier: "Unclassified", points: 0, isProfessional: false };
  const cleaned = iscoCode.trim();

  // ISCO Sub-Major Group 21: Science and Engineering Professionals (214x Engineers, 215x Electrotechnology, 216x Architects)
  // ISCO Sub-Major Group 25: Information and Communications Technology Professionals (251x Software, 252x Database/Network)
  if (cleaned.startsWith('21') || cleaned.startsWith('25')) {
    return { tier: "Professional Engineering / ICT (ISCO Group 2)", points: 15.0, isProfessional: true };
  }

  // ISCO Sub-Major Group 13: Production and Specialised Services Managers (132x Manufacturing/Construction, 133x ICT)
  if (cleaned.startsWith('132') || cleaned.startsWith('133')) {
    return { tier: "Engineering / ICT Management (ISCO Group 1)", points: 10.0, isProfessional: true };
  }

  // ISCO Sub-Major Group 31: Physical and Engineering Science Technicians (311x)
  // ISCO Sub-Major Group 35: Information and Communications Technology Technicians (351x)
  if (cleaned.startsWith('311') || cleaned.startsWith('351')) {
    return { tier: "Engineering / ICT Technician (ISCO Group 3)", points: 5.0, isProfessional: false };
  }

  return { tier: "Non-Engineering / Manual Trades", points: 0.0, isProfessional: false };
}

/**
 * Deterministically ranks engineering careers based on input skills using PostgreSQL.
 */
export async function rankEngineeringCareers(
  rawOrNormalizedSkills: string[],
  topLimit: number = 10
): Promise<CareerRankingResult> {
  if (!isLocalPostgresConfigured() || !Array.isArray(rawOrNormalizedSkills) || rawOrNormalizedSkills.length === 0) {
    return {
      totalInputSkills: rawOrNormalizedSkills?.length || 0,
      totalEffectiveEscoSkills: 0,
      recommendedCareerPaths: [],
      relatedTechnicalOccupations: []
    };
  }

  // 1. Resolve direct ESCO skills (Stage 4) and bridged ESCO skills (Stage 4.5)
  interface ActiveSkillMap {
    inputSkill: string;
    escoUri: string;
    escoLabel: string;
    isDirect: boolean;
  }

  const activeSkills: ActiveSkillMap[] = [];
  const escoUriToInputs = new Map<string, { direct: string[]; bridged: string[]; label: string }>();

  for (const skill of rawOrNormalizedSkills) {
    const trimmed = skill.trim();
    if (!trimmed) continue;

    // Check direct ESCO match first
    const directMatch = await resolveSkillToEsco(trimmed);
    if (directMatch) {
      activeSkills.push({
        inputSkill: trimmed,
        escoUri: directMatch.escoUri,
        escoLabel: directMatch.escoLabel,
        isDirect: directMatch.mappingMethod === 'exact_preferred_label' || directMatch.mappingMethod === 'official_esco_alt_label'
      });

      if (!escoUriToInputs.has(directMatch.escoUri)) {
        escoUriToInputs.set(directMatch.escoUri, { direct: [], bridged: [], label: directMatch.escoLabel });
      }
      if (directMatch.mappingMethod === 'exact_preferred_label' || directMatch.mappingMethod === 'official_esco_alt_label') {
        escoUriToInputs.get(directMatch.escoUri)!.direct.push(trimmed);
      } else {
        escoUriToInputs.get(directMatch.escoUri)!.bridged.push(trimmed);
      }
      continue;
    }

    // Check Stage 4.5 defensible engineering bridge
    const bridged = bridgeSkill(trimmed);
    if (bridged && bridged.escoUri && bridged.escoSkill) {
      activeSkills.push({
        inputSkill: trimmed,
        escoUri: bridged.escoUri,
        escoLabel: bridged.escoSkill,
        isDirect: false
      });

      if (!escoUriToInputs.has(bridged.escoUri)) {
        escoUriToInputs.set(bridged.escoUri, { direct: [], bridged: [], label: bridged.escoSkill });
      }
      escoUriToInputs.get(bridged.escoUri)!.bridged.push(trimmed);
    }
  }

  const distinctEscoUris = Array.from(escoUriToInputs.keys());
  if (distinctEscoUris.length === 0) {
    return {
      totalInputSkills: rawOrNormalizedSkills.length,
      totalEffectiveEscoSkills: 0,
      recommendedCareerPaths: [],
      relatedTechnicalOccupations: []
    };
  }

  // 2. Query ESCO occupation-skill relations for all active concept URIs via PostgreSQL join
  const relationsRes = await queryLocalPostgres<{
    occupationuri: string;
    occupation_name: string;
    isco_code: string;
    skilluri: string;
    skilllabel: string;
  }>(`
    SELECT 
      r.occupationuri,
      o.preferredlabel as occupation_name,
      COALESCE(o.code, o.iscogroup, 'N/A') as isco_code,
      r.skilluri,
      r.skilllabel
    FROM esco_raw.occupationskillrelations_en r
    JOIN esco_raw.occupations_en o ON r.occupationuri = o.concepturi
    WHERE r.skilluri = ANY($1::text[]);
  `, [distinctEscoUris]);

  const allRelations = relationsRes.rows;

  if (allRelations.length === 0) {
    return {
      totalInputSkills: rawOrNormalizedSkills.length,
      totalEffectiveEscoSkills: distinctEscoUris.length,
      recommendedCareerPaths: [],
      relatedTechnicalOccupations: []
    };
  }

  // 3. Aggregate matches per occupation
  interface OccMatch {
    occupationUri: string;
    occupationName: string;
    iscoCode: string;
    direct: Set<string>;
    bridged: Set<string>;
    allMatchedSkills: Set<string>;
  }

  const occMatchMap = new Map<string, OccMatch>();

  for (const rel of allRelations) {
    if (!occMatchMap.has(rel.occupationuri)) {
      occMatchMap.set(rel.occupationuri, {
        occupationUri: rel.occupationuri,
        occupationName: rel.occupation_name,
        iscoCode: rel.isco_code,
        direct: new Set(),
        bridged: new Set(),
        allMatchedSkills: new Set()
      });
    }

    const mapping = escoUriToInputs.get(rel.skilluri);
    if (mapping) {
      const target = occMatchMap.get(rel.occupationuri)!;
      mapping.direct.forEach(s => {
        target.direct.add(s);
        target.allMatchedSkills.add(s);
      });
      mapping.bridged.forEach(s => {
        target.bridged.add(s);
        target.allMatchedSkills.add(s);
      });
    }
  }

  // 4. Prioritize candidate occupations by matched skill count
  const sortedCandidateMatches = Array.from(occMatchMap.values())
    .sort((a, b) => {
      if (b.direct.size !== a.direct.size) {
        return b.direct.size - a.direct.size;
      }
      return b.allMatchedSkills.size - a.allMatchedSkills.size;
    })
    .slice(0, 60);

  const candidateUris = sortedCandidateMatches.map(c => c.occupationUri);

  // 5. Query total skills for candidate occupations in ONE batch query
  const totalSkillsRes = await queryLocalPostgres<{ occupationuri: string; count: number }>(`
    SELECT occupationuri, count(*)::int as count
    FROM esco_raw.occupationskillrelations_en
    WHERE occupationuri = ANY($1::text[])
    GROUP BY occupationuri;
  `, [candidateUris]);

  const occTotalSkillsMap = new Map<string, number>();
  for (const row of totalSkillsRes.rows) {
    occTotalSkillsMap.set(row.occupationuri, row.count);
  }

  // 6. Score and format each candidate occupation
  const professionalList: CareerPathRecommendation[] = [];
  const technicianList: CareerPathRecommendation[] = [];

  for (const matches of sortedCandidateMatches) {
    const occUri = matches.occupationUri;
    const totalRelevant = occTotalSkillsMap.get(occUri) || matches.allMatchedSkills.size || 1;
    const directCount = matches.direct.size;
    const bridgedCount = matches.bridged.size;
    const matchedCount = matches.allMatchedSkills.size;

    const coverageDecimal = matchedCount / totalRelevant;
    const coveragePercentStr = `${(coverageDecimal * 100).toFixed(2)}%`;

    const tierInfo = getIscoProfessionalTier(matches.iscoCode);

    // Transparent, bounded scoring formula:
    // - Direct Match: 10 pts per direct skill
    // - Bridged Match: 7 pts per bridged skill
    // - Coverage: up to ~10 pts (coverage * 50)
    // - Professional Tier: 15 pts (Professional Eng), 10 pts (Management), 5 pts (Technician)
    const directSkillsScore = directCount * 10;
    const bridgedSkillsScore = bridgedCount * 7;
    const coverageScore = Math.round(coverageDecimal * 100 * 0.5 * 10) / 10;
    const professionalTierScore = tierInfo.points;

    const totalScore = Math.round((directSkillsScore + bridgedSkillsScore + coverageScore + professionalTierScore) * 10) / 10;

    const breakdown: ScoreBreakdown = {
      directSkillsScore,
      bridgedSkillsScore,
      coverageScore,
      professionalTierScore,
      totalScore
    };

    const explanation = `Matched ${directCount} direct skill(s) (${Array.from(matches.direct).join(', ') || 'none'}) and ${bridgedCount} bridged skill(s) (${Array.from(matches.bridged).join(', ') || 'none'}). Coverage: ${coveragePercentStr} (${matchedCount}/${totalRelevant} ESCO skills). Tier: ${tierInfo.tier}.`;

    const recommendation: CareerPathRecommendation = {
      occupationId: occUri,
      occupationName: matches.occupationName,
      iscoCode: matches.iscoCode,
      score: totalScore,
      scoreBreakdown: breakdown,
      matchedSkills: Array.from(matches.allMatchedSkills),
      directMatches: Array.from(matches.direct),
      bridgedMatches: Array.from(matches.bridged),
      coverage: coveragePercentStr,
      explanation
    };

    if (tierInfo.isProfessional) {
      professionalList.push(recommendation);
    } else if (matches.iscoCode && (matches.iscoCode.startsWith('311') || matches.iscoCode.startsWith('351'))) {
      technicianList.push(recommendation);
    }
  }

  // Sort descending by totalScore, then directMatches count, then coverage
  const sorter = (a: CareerPathRecommendation, b: CareerPathRecommendation) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.directMatches.length !== a.directMatches.length) return b.directMatches.length - a.directMatches.length;
    return parseFloat(b.coverage) - parseFloat(a.coverage);
  };

  professionalList.sort(sorter);
  technicianList.sort(sorter);

  return {
    totalInputSkills: rawOrNormalizedSkills.length,
    totalEffectiveEscoSkills: distinctEscoUris.length,
    recommendedCareerPaths: professionalList.slice(0, topLimit),
    relatedTechnicalOccupations: technicianList.slice(0, 5)
  };
}
