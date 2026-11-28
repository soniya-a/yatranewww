import { queryLocalPostgres, getLocalPgPool } from '../src/lib/localPostgres';

async function checkOccsForSkills() {
  const r = await queryLocalPostgres(`
    SELECT DISTINCT r.occupationlabel, r.occupationuri, r.relationtype, o.iscogroup, o.code
    FROM esco_raw.occupationskillrelations_en r
    JOIN esco_raw.occupations_en o ON r.occupationuri = o.concepturi
    WHERE r.skilllabel ILIKE '%field-programmable gate arrays%'
       OR r.skilllabel ILIKE '%integrated circuits%'
       OR r.skilllabel ILIKE '%firmware%'
       OR r.skilllabel ILIKE '%embedded systems%'
    LIMIT 20;
  `);
  console.log('Occupations for FPGA/Integrated Circuits/Firmware:');
  r.rows.forEach(x => console.log(`  [${x.relationtype}] ${x.occupationlabel} (ISCO: ${x.iscogroup || x.code})`));
  await getLocalPgPool().end();
}
checkOccsForSkills();
