import { queryLocalPostgres, getLocalPgPool } from '../src/lib/localPostgres';

async function checkUris() {
  const r = await queryLocalPostgres(`
    SELECT concepturi, preferredlabel, altlabels 
    FROM esco_raw.skills_en 
    WHERE preferredlabel IN (
      'integrated circuits', 
      'field-programmable gate arrays', 
      'embedded systems', 
      'electronics principles', 
      'design firmware',
      'JavaScript Framework',
      'JavaScript',
      'Python (computer programming)',
      'deep learning',
      'machine learning',
      'PostgreSQL',
      'manage ICT virtualisation environments'
    );
  `);
  console.log('Verified Concept URIs:');
  r.rows.forEach(x => console.log(`"${x.preferredlabel}": "${x.concepturi}"`));
  await getLocalPgPool().end();
}
checkUris();
