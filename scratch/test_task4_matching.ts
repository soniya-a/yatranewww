import { normalizeSkills } from '../src/lib/skillNormalizer';
import { matchSkillsToEscoOccupations } from '../src/lib/escoMatcher';
import { rankEngineeringCareers } from '../src/lib/careerRanker';
import { getLocalPgPool, testLocalPostgresConnection } from '../src/lib/localPostgres';

async function runTests() {
  console.log('================================================================');
  console.log('       YATRA ESCO & OCCUPATION MATCHING VERIFICATION TEST       ');
  console.log('================================================================\n');

  // Verify DB Connection first
  const dbDiag = await testLocalPostgresConnection();
  console.log('1. Database Diagnostic:');
  console.log(`   Connected: ${dbDiag.success}`);
  console.log(`   Database: ${dbDiag.database}`);
  console.log(`   Schema: ${dbDiag.schema}`);
  console.log(`   Total Occupations: ${dbDiag.occupationsCount}`);
  console.log(`   Total Skills: ${dbDiag.skillsCount}`);
  console.log(`   Total Relations: ${dbDiag.relationsCount}\n`);

  if (!dbDiag.success) {
    throw new Error(`DB Diagnostic failed: ${dbDiag.error}`);
  }

  // TEST SUITE
  const testProfiles = [
    {
      domain: 'ECE (Electronics & Communication Engineering)',
      skills: ['Verilog', 'FPGA', 'RTL', 'SystemVerilog']
    },
    {
      domain: 'CSE (Computer Science & Engineering)',
      skills: ['React', 'Node.js', 'PostgreSQL']
    },
    {
      domain: 'AI/ML (Artificial Intelligence & Machine Learning)',
      skills: ['Python', 'PyTorch', 'machine learning']
    }
  ];

  for (const profile of testProfiles) {
    console.log('----------------------------------------------------------------');
    console.log(`TEST: ${profile.domain}`);
    console.log(`Input Skills: ${JSON.stringify(profile.skills)}`);
    console.log('----------------------------------------------------------------');

    // 1. Skill Normalization
    const norm = await normalizeSkills(profile.skills);
    console.log(`-> Normalized Skills (${norm.stats.normalizedCount}/${norm.stats.rawCount}):`, norm.normalizedSkills);

    // 2. ESCO Graph Traversal with Essential/Optional & Missing Skills
    const escoMatch = await matchSkillsToEscoOccupations(norm.normalizedSkills, 5);
    console.log(`-> ESCO Mapped Skills (${escoMatch.mappedSkillCount}):`);
    escoMatch.mappedSkills.forEach(m => console.log(`   * "${m.skill}" -> "${m.escoLabel}" [${m.mappingMethod}] (${m.escoUri})`));
    if (escoMatch.unmappedSkills.length > 0) {
      console.log(`   Unmapped Skills: ${JSON.stringify(escoMatch.unmappedSkills)}`);
    }

    console.log(`-> Total Occupations Matched in ESCO: ${escoMatch.totalOccupationsMatched}`);
    console.log(`-> Top 5 ESCO Occupations:`);
    escoMatch.topOccupations.forEach(o => {
      console.log(`   [Rank ${o.rank}] ${o.occupationName} (ISCO: ${o.iscoCode})`);
      console.log(`      Score: ${o.matchScore} | Matched: ${o.matchedSkills.join(', ')}`);
      console.log(`      Essential: ${o.essentialMatchedCount}/${o.essentialTotalCount} | Optional: ${o.optionalMatchedCount} | Coverage: ${(o.coverageScore * 100).toFixed(1)}%`);
      if (o.missingSkills && o.missingSkills.length > 0) {
        console.log(`      Missing Essential: ${o.missingSkills.slice(0, 4).join('; ')}`);
      }
    });

    // 3. Career Ranker (ISCO Professional Tiering)
    const careerRank = await rankEngineeringCareers(norm.normalizedSkills, 3);
    console.log(`-> Career Ranker - Recommended Professional Engineering Careers:`);
    careerRank.recommendedCareerPaths.forEach((c, idx) => {
      console.log(`   ${idx + 1}. ${c.occupationName} (Score: ${c.score}, Coverage: ${c.coverage})`);
      console.log(`      ${c.explanation}`);
    });

    if (careerRank.relatedTechnicalOccupations.length > 0) {
      console.log(`-> Related Technician/Support Occupations:`);
      careerRank.relatedTechnicalOccupations.slice(0, 2).forEach(t => {
        console.log(`   * ${t.occupationName} (Score: ${t.score})`);
      });
    }

    console.log('\n');
  }

  await getLocalPgPool().end();
  console.log('================================================================');
  console.log('              ALL 3 TEST PROFILES COMPLETED                     ');
  console.log('================================================================');
}

runTests().catch(err => {
  console.error('Test Suite Failed:', err);
  process.exit(1);
});
