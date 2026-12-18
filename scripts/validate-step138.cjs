const fs=require('fs');const path=require('path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const api=read('src/app/api/cheques/route.ts');
const schema=read('schema.sql');
const migration=read('migrations/048_cheque_journal_history.sql');
const checks=[
 ['journal history migration exists',fs.existsSync(path.join(__dirname,'../migrations/048_cheque_journal_history.sql'))],
 ['cheque journal link table in fresh schema',schema.includes('CREATE TABLE cheque_journal_links')],
 ['journal link table is append-only referenced with restrict',/cheque_id UUID NOT NULL REFERENCES cheques\(id\) ON DELETE RESTRICT/.test(migration)&&/journal_id UUID NOT NULL REFERENCES journal_entries\(id\) ON DELETE RESTRICT/.test(migration)],
 ['unique event per cheque',/UNIQUE \(cheque_id,event_type\)/.test(migration)],
 ['legacy current journal backfilled',migration.includes("'LEGACY_CURRENT'")&&migration.includes('ON CONFLICT DO NOTHING')],
 ['registration journal link retained',api.includes("linkChequeJournal(client,id,journalId,'REGISTERED'")],
 ['settlement journals appended not overwritten',api.includes('if(settlementJournalId) await linkChequeJournal')&&!api.includes("UPDATE cheques SET journal_id=$2 WHERE id=$1',[b.id")],
 ['clearance uses database local date',api.includes("SELECT CURRENT_DATE::text AS date")&&api.includes('const date=accountingDate')],
 ['all terminal journal events are tracked',/linkChequeJournal\(client,b\.id,settlementJournalId,b\.status,user\.userId\)/.test(api)],
 ['migration and schema share event constraints',schema.includes("'REGISTERED','CLEARED','BOUNCED','CANCELLED','LEGACY_CURRENT'")&&migration.includes("'REGISTERED','CLEARED','BOUNCED','CANCELLED','LEGACY_CURRENT'")]
];let failed=0;for(const [name,ok] of checks){console.log(`${ok?'PASS':'FAIL'} ${name}`);if(!ok)failed++;}console.log(`STEP138: ${checks.length-failed}/${checks.length} passed`);if(failed)process.exit(1);
