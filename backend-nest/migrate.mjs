// Mantém o histórico SQL do catálogo e dos dados iniciais do iGuide.
import { readFile, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import pg from 'pg';

if (!process.env.DATABASE_URL) throw Error('Configure DATABASE_URL');
const client = new pg.Client({connectionString:process.env.DATABASE_URL});
await client.connect();
try {
  await client.query('BEGIN');
  await client.query('SELECT pg_advisory_xact_lock(328721932)');
  await client.query('CREATE TABLE IF NOT EXISTS iguide_history(name text PRIMARY KEY, checksum text NOT NULL)');
  const dirs = await readdir('prisma/migrations',{withFileTypes:true});
  for (const name of dirs.filter(d=>d.isDirectory()).map(d=>d.name).sort()) {
    const sql = (await readFile('prisma/migrations/'+name+'/migration.sql','utf8')).replaceAll('\r\n','\n');
    const checksum = createHash('sha256').update(sql).digest('hex');
    const {rows} = await client.query('SELECT checksum FROM iguide_history WHERE name=$1',[name]);
    if (rows.length) {
      if (rows[0].checksum !== checksum) throw Error('Migração alterada: '+name);
      continue;
    }
    await client.query(sql);
    await client.query('INSERT INTO iguide_history VALUES ($1,$2)',[name,checksum]);
    console.log('Aplicada',name);
  }
  await client.query('COMMIT');
} catch (error) {
  await client.query('ROLLBACK');
  throw error;
} finally {
  await client.end();
}
