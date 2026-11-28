import { queryLocalPostgres, getLocalPgPool } from '../src/lib/localPostgres';

async function testSkills() {
  const terms = [
    'Verilog', 'FPGA', 'VHDL', 'RTL', 'SystemVerilog', 'hardware', 'embedded systems',
    'React', 'Node.js', 'PostgreSQL', 'JavaScript', 'Python',
    'PyTorch', 'machine learning', 'deep learning'
  ];
  console.log('--- Testing ESCO skills resolution ---');
  for (const t of terms) {
    // 1. Exact match on preferredlabel or altlabels
    const exact = await queryLocalPostgres(`
      SELECT concepturi, preferredlabel, altlabels 
      FROM esco_raw.skills_en 
      WHERE LOWER(preferredlabel) = LOWER($1)
         OR LOWER(altlabels) LIKE LOWER($2)
      LIMIT 2;
    `, [t, `%\n${t}\n%`]);

    if (exact.rows.length > 0) {
      console.log(`[EXACT] "${t}" -> "${exact.rows[0].preferredlabel}" (${exact.rows[0].concepturi})`);
    } else {
      // 2. Substring match
      const sub = await queryLocalPostgres(`
        SELECT concepturi, preferredlabel 
        FROM esco_raw.skills_en 
        WHERE preferredlabel ILIKE $1 OR altlabels ILIKE $1
        LIMIT 2;
      `, [`%${t}%`]);
      if (sub.rows.length > 0) {
        console.log(`[SUBSTRING] "${t}" -> "${sub.rows[0].preferredlabel}" (${sub.rows[0].concepturi})`);
      } else {
        console.log(`[UNMAPPED] "${t}"`);
      }
    }
  }
  await getLocalPgPool().end();
}

testSkills().catch(e => {
  console.error(e);
  process.exit(1);
});
