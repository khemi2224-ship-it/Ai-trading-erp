const fs=require('fs'),path=require('path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const cheque=read('src/app/api/cheques/route.ts');
const reversal=cheque.slice(cheque.indexOf("if(b.status==='CANCELLED' || b.status==='BOUNCED') {", cheque.indexOf('export async function PATCH')));
const checks=[
 ['cancel and bounce require both original and reversal journal IDs',reversal.includes("if(!row.journal_id || !settlementJournalId) throw new Error('Original cheque journal or reversal journal is missing")],
 ['original cheque journal is marked REVERSED',reversal.includes("UPDATE journal_entries SET status='REVERSED',reversed_by_id=$1 WHERE id=$2 AND status='POSTED'")],
 ['original journal is linked to the generated reversal journal',reversal.includes('[settlementJournalId,row.journal_id]')],
 ['only a currently POSTED original journal can be reversed',reversal.includes("WHERE id=$2 AND status='POSTED'")],
 ['reversal aborts unless exactly one original journal is updated',reversal.includes('if(originalJournal.rowCount!==1) throw new Error(')],
 ['cheque status update occurs after journal reversal guard',reversal.indexOf('if(originalJournal.rowCount!==1)') < reversal.indexOf('UPDATE cheques SET status=$2')],
 ['registration journal remains separately identifiable on cheque',cheque.includes('UPDATE cheques SET journal_id=$2 WHERE id=$1')],
 ['reversal journal is linked to cheque status history',cheque.includes('linkChequeJournal(client,b.id,settlementJournalId,b.status,user.userId)')]
];let failed=0;for(const [n,ok] of checks){console.log(`${ok?'PASS':'FAIL'} ${n}`);if(!ok)failed++;}console.log(`STEP144: ${checks.length-failed}/${checks.length} passed`);if(failed)process.exit(1);
