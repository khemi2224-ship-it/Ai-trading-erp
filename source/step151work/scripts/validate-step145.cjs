const fs=require('fs'),path=require('path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const route=read('src/app/api/cash-bank/reconciliation/route.ts');
const checks=[
 ['cash movement audit links every transaction to its referenced journal',route.includes('LEFT JOIN journal_entries je ON je.id=t.journal_id')],
 ['journal cash line is matched to the exact Cash/Bank account GL account',route.includes('jl.gl_account_id=ca.gl_account_id')],
 ['expected signed movement distinguishes inflows and outflows',route.includes("THEN t.amount")&&route.includes("THEN -t.amount")],
 ['missing journal references are counted',route.includes("journal_id IS NULL)::int AS missing_journal_count")],
 ['missing or non-posted referenced journals are counted',route.includes("journal_status IS DISTINCT FROM 'POSTED'")],
 ['posted journals without a matching cash GL line are counted',route.includes('missing_cash_gl_line_count')&&route.includes('matching_cash_line_count=0')],
 ['journal cash amount or debit/credit-side mismatch is detected',route.includes('ABS(journal_cash_signed-expected_signed)>=0.01')],
 ['unknown transaction types are explicitly reported',route.includes('unknown_transaction_type_count')&&route.includes('UNKNOWN_CASH_BANK_TRANSACTION_TYPE')],
 ['all new audit conditions are exposed as account issue codes',route.includes('TRANSACTION_JOURNAL_NOT_POSTED')&&route.includes('TRANSACTION_JOURNAL_MISSING_CASH_ACCOUNT_LINE')&&route.includes('TRANSACTION_JOURNAL_AMOUNT_OR_SIDE_MISMATCH')],
 ['summary exposes the new transaction-to-journal audit totals',route.includes('transactionsWithNonPostedJournal')&&route.includes('transactionsMissingCashGlLine')&&route.includes('transactionJournalMismatches')],
 ['reconciliation remains read-only and performs no database mutation',!/(INSERT INTO|UPDATE [a-z_]+ SET|DELETE FROM)/i.test(route)]
];
let failed=0;for(const [name,ok] of checks){console.log(`${ok?'PASS':'FAIL'} ${name}`);if(!ok)failed++;}
console.log(`STEP145: ${checks.length-failed}/${checks.length} passed`);if(failed)process.exit(1);
