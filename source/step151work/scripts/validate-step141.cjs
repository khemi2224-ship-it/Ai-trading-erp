const fs=require('fs'),path=require('path');const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const api=read('src/app/api/cheques/route.ts'),ui=read('src/components/ChequesManager.tsx'),pkg=read('package.json');
const checks=[
 ['server requires reason for bounced/cancelled cheque',api.includes("['BOUNCED','CANCELLED'].includes(b.status)&&transitionReason.length<5")],
 ['reason is passed to allocation reversal',api.includes('reverseChequeFIFO(client,row,user.userId,transitionReason)')],
 ['reason is stored in status history',api.includes('transitionReason || String(b.remarks||')],
 ['UI prompts for bounce/cancellation reason',ui.includes('Enter bank bounce reason')&&ui.includes('Enter cheque cancellation reason')],
 ['UI blocks short reason',ui.includes('reason.length<5')],
 ['UI sends reason to API',ui.includes('JSON.stringify({id,status,reason})')],
 ['transaction remains rollback protected',api.includes("ROLLBACK")&&api.includes('client.release()')],
 ['status transitions remain explicit',api.includes('transitions[row.direction]?.includes')]
];let failed=0;for(const [name,ok] of checks){console.log(`${ok?'PASS':'FAIL'} ${name}`);if(!ok)failed++;}console.log(`STEP141: ${checks.length-failed}/${checks.length} passed`);if(failed)process.exit(1);
