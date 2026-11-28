import { queryLocalPostgres, isLocalPostgresConfigured } from './localPostgres';
import { bridgeSkill } from './engineeringSkillBridge';

export interface EscoSkillMapping {
  skill: string;
  escoId: string;
  escoUri: string;
  escoLabel: string;
  mappingMethod?: string;
}

export interface MatchedOccupation {
  rank: number;
  occupationName: string;
  iscoCode: string;
  occupationUri: string;
  matchedSkillCount: number;
  matchedSkills: string[];
  totalRelevantSkills: number;
  coverageScore: number;
  essentialMatchedCount: number | string;
  optionalMatchedCount: number | string;
  essentialTotalCount?: number;
  missingSkills?: string[];
  matchScore?: number;
}

export interface EscoMatchingResult {
  totalNormalizedSkillsSupplied: number;
  mappedSkillCount: number;
  unmappedSkillCount: number;
  mappedSkills: EscoSkillMapping[];
  unmappedSkills: string[];
  totalOccupationsMatched: number;
  topOccupations: MatchedOccupation[];
}

/**
 * Known direct ESCO concept equivalences for computer science / engineering domains.
 * Strictly bounded: only maps terms with identical semantic meaning in ESCO.
 */
const ESCO_CONCEPT_EQUIVALENTS: Record<string, string> = {
  "Python": "Python (computer programming)",
  "Java": "Java (computer programming)",
  "Distributed Systems": "distributed computing",
  "Object-Oriented Design": "use object-oriented programming",
  "Data Structures & Algorithms": "algorithms",
  "Postgres": "PostgreSQL",
  "Postgre": "PostgreSQL"
};

/**
 * Resolves a normalized skill to its ESCO concept in esco_raw.skills_en.
 * 1. Checks ESCO_CONCEPT_EQUIVALENTS and exact preferredlabel
 * 2. Checks altlabels (exact line match)
 * 3. Checks engineering skill bridge (Stage 4.5)
 * Returns null if the skill has no direct or bridged counterpart in ESCO (Never fabricate).
 */
export async function resolveSkillToEsco(skill: string): Promise<EscoSkillMapping | null> {
  if (!isLocalPostgresConfigured() || !skill || typeof skill !== 'string') return null;

  const trimmed = skill.trim();
  if (trimmed.length === 0) return null;

  try {
    const targetLabel = ESCO_CONCEPT_EQUIVALENTS[trimmed] || trimmed;

    // 1. Exact match on preferredlabel (case-insensitive)
    const exactMatch = await queryLocalPostgres<{ concepturi: string; preferredlabel: string }>(
      `SELECT concepturi, preferredlabel FROM esco_raw.skills_en WHERE LOWER(preferredlabel) = LOWER($1) LIMIT 1;`,
      [targetLabel]
    );

    if (exactMatch.rows.length > 0) {
      return {
        skill: trimmed,
        escoId: exactMatch.rows[0].concepturi,
        escoUri: exactMatch.rows[0].concepturi,
        escoLabel: exactMatch.rows[0].preferredlabel,
        mappingMethod: "exact_preferred_label"
      };
    }

    // 2. Try with "(computer programming)" qualifier if not already attempted
    if (!targetLabel.includes('(computer programming)')) {
      const progMatch = await queryLocalPostgres<{ concepturi: string; preferredlabel: string }>(
        `SELECT concepturi, preferredlabel FROM esco_raw.skills_en WHERE LOWER(preferredlabel) = LOWER($1) LIMIT 1;`,
        [`${trimmed} (computer programming)`]
      );

      if (progMatch.rows.length > 0) {
        return {
          skill: trimmed,
          escoId: progMatch.rows[0].concepturi,
          escoUri: progMatch.rows[0].concepturi,
          escoLabel: progMatch.rows[0].preferredlabel,
          mappingMethod: "programming_language_qualifier"
        };
      }
    }

    // 3. Exact line match in altlabels (ESCO stores altlabels as newline-delimited text)
    const altMatch = await queryLocalPostgres<{ concepturi: string; preferredlabel: string }>(
      `SELECT concepturi, preferredlabel FROM esco_raw.skills_en WHERE ('\n' || LOWER(altlabels) || '\n') LIKE ('%\n' || LOWER($1) || '\n%') LIMIT 1;`,
      [trimmed]
    );

    if (altMatch.rows.length > 0) {
      return {
        skill: trimmed,
        escoId: altMatch.rows[0].concepturi,
        escoUri: altMatch.rows[0].concepturi,
        escoLabel: altMatch.rows[0].preferredlabel,
        mappingMethod: "official_esco_alt_label"
      };
    }

    // 4. Defensible Stage 4.5 Engineering Skill Bridge
    const bridged = bridgeSkill(trimmed);
    if (bridged && bridged.escoUri && bridged.escoSkill) {
      return {
        skill: trimmed,
        escoId: bridged.escoUri,
        escoUri: bridged.escoUri,
        escoLabel: bridged.escoSkill,
        mappingMethod: bridged.mappingMethod
      };
    }
  } catch (err) {
    console.error(`[ESCO Matcher] Error resolving skill "${skill}":`, err);
  }

  // Strictly return null when confidence is insufficient (Never fabricate)
  return null;
}

/**
 * Traverses the raw ESCO relationship graph to match normalized skills to ESCO occupations.
 * Uses real PostgreSQL queries against esco_raw.occupationskillrelations_en and esco_raw.occupations_en.
 * Distinguishes essential vs optional skills and extracts missing essential skills.
 */
export async function matchSkillsToEscoOccupations(
  normalizedSkills: string[],
  topLimit = 20
): Promise<EscoMatchingResult> {
  if (!isLocalPostgresConfigured()) {
    throw new Error("PostgreSQL is not configured. Cannot perform ESCO graph traversal.");
  }

  const mappedSkills: EscoSkillMapping[] = [];
  const unmappedSkills: string[] = [];

  // Step 1: Map normalized skills to ESCO skill concept URIs
  for (const skill of normalizedSkills) {
    const escoSkill = await resolveSkillToEsco(skill);
    if (escoSkill) {
      mappedSkills.push(escoSkill);
    } else {
      unmappedSkills.push(skill);
    }
  }

  if (mappedSkills.length === 0) {
    return {
      totalNormalizedSkillsSupplied: normalizedSkills.length,
      mappedSkillCount: 0,
      unmappedSkillCount: unmappedSkills.length,
      mappedSkills: [],
      unmappedSkills,
      totalOccupationsMatched: 0,
      topOccupations: []
    };
  }

  // Step 2: Fetch all relations for mapped skill URIs via SQL JOIN
  const skillUris = Array.from(new Set(mappedSkills.map(m => m.escoUri)));
  const skillUriToOriginalMap = new Map<string, string[]>();
  for (const m of mappedSkills) {
    if (!skillUriToOriginalMap.has(m.escoUri)) {
      skillUriToOriginalMap.set(m.escoUri, []);
    }
    skillUriToOriginalMap.get(m.escoUri)!.push(m.skill);
  }

  const relationsQuery = await queryLocalPostgres<{
    occupationuri: string;
    occupation_name: string;
    isco_code: string;
    relationtype: string;
    skilluri: string;
    skilllabel: string;
  }>(`
    SELECT 
      r.occupationuri,
      o.preferredlabel as occupation_name,
      COALESCE(o.code, o.iscogroup, 'N/A') as isco_code,
      LOWER(COALESCE(r.relationtype, 'optional')) as relationtype,
      r.skilluri,
      r.skilllabel
    FROM esco_raw.occupationskillrelations_en r
    JOIN esco_raw.occupations_en o ON r.occupationuri = o.concepturi
    WHERE r.skilluri = ANY($1::text[]);
  `, [skillUris]);

  const relations = relationsQuery.rows;

  // Step 3: Aggregate matched skills per occupation
  interface OccAgg {
    occupationUri: string;
    occupationName: string;
    iscoCode: string;
    matchedInputSkills: Set<string>;
    essentialMatchedUris: Set<string>;
    optionalMatchedUris: Set<string>;
  }

  const occMap = new Map<string, OccAgg>();

  for (const rel of relations) {
    if (!occMap.has(rel.occupationuri)) {
      occMap.set(rel.occupationuri, {
        occupationUri: rel.occupationuri,
        occupationName: rel.occupation_name,
        iscoCode: rel.isco_code,
        matchedInputSkills: new Set<string>(),
        essentialMatchedUris: new Set<string>(),
        optionalMatchedUris: new Set<string>()
      });
    }

    const entry = occMap.get(rel.occupationuri)!;
    const origSkills = skillUriToOriginalMap.get(rel.skilluri) || [rel.skilllabel];
    origSkills.forEach(s => entry.matchedInputSkills.add(s));

    if (rel.relationtype === 'essential') {
      entry.essentialMatchedUris.add(rel.skilluri);
    } else {
      entry.optionalMatchedUris.add(rel.skilluri);
    }
  }

  const totalOccupationsMatched = occMap.size;

  // Step 4: Prioritize candidate occupations (top candidates by total matches)
  const candidateOccs = Array.from(occMap.values())
    .sort((a, b) => {
      if (b.essentialMatchedUris.size !== a.essentialMatchedUris.size) {
        return b.essentialMatchedUris.size - a.essentialMatchedUris.size;
      }
      return b.matchedInputSkills.size - a.matchedInputSkills.size;
    })
    .slice(0, Math.max(topLimit * 3, 50));

  const candidateUris = candidateOccs.map(c => c.occupationUri);

  if (candidateUris.length === 0) {
    return {
      totalNormalizedSkillsSupplied: normalizedSkills.length,
      mappedSkillCount: mappedSkills.length,
      unmappedSkillCount: unmappedSkills.length,
      mappedSkills,
      unmappedSkills,
      totalOccupationsMatched: 0,
      topOccupations: []
    };
  }

  // Step 5: Query all requirements (essential & optional) for top candidates to compute coverage and missing skills
  const allReqsQuery = await queryLocalPostgres<{
    occupationuri: string;
    relationtype: string;
    skilllabel: string;
    skilluri: string;
  }>(`
    SELECT 
      occupationuri,
      LOWER(COALESCE(relationtype, 'optional')) as relationtype,
      skilllabel,
      skilluri
    FROM esco_raw.occupationskillrelations_en
    WHERE occupationuri = ANY($1::text[]);
  `, [candidateUris]);

  const occAllSkillsMap = new Map<string, {
    totalCount: number;
    essentialTotalCount: number;
    missingEssentialSkills: string[];
  }>();

  const userSkillUrisSet = new Set(skillUris);

  for (const req of allReqsQuery.rows) {
    if (!occAllSkillsMap.has(req.occupationuri)) {
      occAllSkillsMap.set(req.occupationuri, {
        totalCount: 0,
        essentialTotalCount: 0,
        missingEssentialSkills: []
      });
    }

    const target = occAllSkillsMap.get(req.occupationuri)!;
    target.totalCount++;

    if (req.relationtype === 'essential') {
      target.essentialTotalCount++;
      if (!userSkillUrisSet.has(req.skilluri)) {
        if (target.missingEssentialSkills.length < 8) {
          target.missingEssentialSkills.push(req.skilllabel);
        }
      }
    }
  }

  // Step 6: Score and format each candidate occupation
  const rankedOccupations: MatchedOccupation[] = [];

  for (const cand of candidateOccs) {
    const stats = occAllSkillsMap.get(cand.occupationUri) || {
      totalCount: cand.matchedInputSkills.size,
      essentialTotalCount: cand.essentialMatchedUris.size,
      missingEssentialSkills: []
    };

    const totalRelevant = Math.max(stats.totalCount, cand.matchedInputSkills.size);
    const matchedCount = cand.matchedInputSkills.size;
    const coverageScore = Number((matchedCount / totalRelevant).toFixed(4));
    const essentialMatchedCount = cand.essentialMatchedUris.size;
    const optionalMatchedCount = cand.optionalMatchedUris.size;

    // ISCO-08 Professional Engineering Tier Points:
    // ISCO 21xx/25xx (Professionals) = 15 pts
    // ISCO 132x/133x (Management) = 10 pts
    // ISCO 311x/351x (Technicians) = 5 pts
    let tierPoints = 0;
    const isco = (cand.iscoCode || '').trim();
    if (isco.startsWith('21') || isco.startsWith('25')) {
      tierPoints = 15;
    } else if (isco.startsWith('132') || isco.startsWith('133')) {
      tierPoints = 10;
    } else if (isco.startsWith('311') || isco.startsWith('351')) {
      tierPoints = 5;
    }

    // Transparent, mathematically grounded score formula:
    // - Essential match: 15 pts each
    // - Optional match: 6 pts each
    // - Coverage score: up to 25 pts (coverage * 25)
    // - Professional Tier: up to 15 pts
    const matchScore = Math.round(
      (essentialMatchedCount * 15) +
      (optionalMatchedCount * 6) +
      (coverageScore * 25) +
      tierPoints
    );

    rankedOccupations.push({
      rank: 0,
      occupationName: cand.occupationName,
      iscoCode: cand.iscoCode,
      occupationUri: cand.occupationUri,
      matchedSkillCount: matchedCount,
      matchedSkills: Array.from(cand.matchedInputSkills),
      totalRelevantSkills: totalRelevant,
      coverageScore,
      essentialMatchedCount,
      optionalMatchedCount,
      essentialTotalCount: stats.essentialTotalCount,
      missingSkills: stats.missingEssentialSkills,
      matchScore
    });
  }

  // Sort descending by matchScore, then essentialMatchedCount, then coverageScore
  rankedOccupations.sort((a, b) => {
    if ((b.matchScore || 0) !== (a.matchScore || 0)) {
      return (b.matchScore || 0) - (a.matchScore || 0);
    }
    const bEss = typeof b.essentialMatchedCount === 'number' ? b.essentialMatchedCount : 0;
    const aEss = typeof a.essentialMatchedCount === 'number' ? a.essentialMatchedCount : 0;
    if (bEss !== aEss) {
      return bEss - aEss;
    }
    return b.coverageScore - a.coverageScore;
  });

  // Assign final 1-based ranks
  const topOccupations = rankedOccupations.slice(0, topLimit).map((occ, idx) => ({
    ...occ,
    rank: idx + 1
  }));

  return {
    totalNormalizedSkillsSupplied: normalizedSkills.length,
    mappedSkillCount: mappedSkills.length,
    unmappedSkillCount: unmappedSkills.length,
    mappedSkills,
    unmappedSkills,
    totalOccupationsMatched,
    topOccupations
  };
}
