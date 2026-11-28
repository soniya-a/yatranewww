import { queryLocalPostgres, getLocalPgPool } from '../src/lib/localPostgres';

async function checkHdlSkills() {
  const occs = await queryLocalPostgres(`
    SELECT concepturi, preferredlabel, iscogroup, code 
    FROM esco_raw.occupations_en 
    WHERE preferredlabel ILIKE '%electronics engineer%' 
       OR preferredlabel ILIKE '%embedded%' 
       OR preferredlabel ILIKE '%hardware%' 
       OR preferredlabel ILIKE '%semiconductor%'
       OR preferredlabel ILIKE '%telecommunications engineer%'
    LIMIT 10;
  `);
  console.log('Target Occupations:');
  occs.rows.forEach(o => console.log(`  -> ${o.preferredlabel} (ISCO: ${o.iscogroup || o.code}) [${o.concepturi}]`));

  if (occs.rows.length > 0) {
    const occUri = occs.rows[0].concepturi;
    const rels = await queryLocalPostgres(`
      SELECT skilllabel, relationtype, skilluri 
      FROM esco_raw.occupationskillrelations_en 
      WHERE occupationuri = $1
      LIMIT 15;
    `, [occUri]);
    console.log(`Skills for ${occs.rows[0].preferredlabel}:`);
    rels.rows.forEach(r => console.log(`  [${r.relationtype}] ${r.skilllabel}`));
  }

  // Let's also search for VHDL, Verilog, RTL or logic design in skills_en
  const logic = await queryLocalPostgres(`
    SELECT preferredlabel, altlabels, concepturi 
    FROM esco_raw.skills_en 
    WHERE preferredlabel ILIKE '%logic design%'
       OR preferredlabel ILIKE '%circuit%'
       OR preferredlabel ILIKE '%microcontroller%'
       OR preferredlabel ILIKE '%semiconductor%'
       OR preferredlabel ILIKE '%firmware%'
       OR preferredlabel ILIKE '%VHDL%'
       OR preferredlabel ILIKE '%Verilog%'
    LIMIT 15;
  `);
  console.log('Logic/Circuit/Firmware Skills in ESCO:');
  logic.rows.forEach(l => console.log(`  -> ${l.preferredlabel}`));

  await getLocalPgPool().end();
}
checkHdlSkills();
