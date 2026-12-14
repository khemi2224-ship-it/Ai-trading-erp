set -e

cat << 'EOF' > src/services/customerReceipt.service.ts
import { Pool } from 'pg';
import { nextDocNumber, postJournalEntry } from '../lib/accounting';

export async function postCustomerReceipt(
  pool: Pool,
  input: {
    receiptDate: string;
    customerId: string;
    amount: number;
    paymentMethod: 'CASH' | 'BANK' | 'CHEQUE';
    cashBankAccountId: string;
    specificInvoiceId?: string;
    referenceNumber?: string;
    remarks?: string;
    userId: string;
  }
) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const receiptNumber = await nextDocNumber(client, 'CUSTOMER_RECEIPT');
    const { rows: recRows } = await client.query<{ id: string }>(
      `INSERT INTO customer_receipts (
         receipt_number, receipt_date, customer_id, amount,
         payment_method, cash_bank_account_id, specific_invoice_id,
         reference_number, remarks, created_by
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`,
      [
        receiptNumber, input.receiptDate, input.customerId, input.amount,
        input.paymentMethod, input.cashBankAccountId, input.specificInvoiceId ?? null,
        input.referenceNumber ?? null, input.remarks ?? null, input.userId
      ]
    );
    const receiptId = recRows[0].id;

    let remainingPayment = Number(input.amount.toFixed(2));

    if (input.specificInvoiceId) {
      const { rows: specRows } = await client.query<{ id: string; net_amount: string; paid_amount: string; credited_amount: string }>(
        `SELECT id, net_amount, paid_amount, credited_amount FROM sales_invoices
         WHERE id = $1 AND customer_id = $2 AND status = 'POSTED' FOR UPDATE`,
        [input.specificInvoiceId, input.customerId]
      );
      if (!specRows.length) throw new Error('Referenced invoice does not belong to this customer.');

      const inv = specRows[0];
      const due = Number((Number(inv.net_amount) - Number(inv.paid_amount) - Number(inv.credited_amount)).toFixed(2));
      const allocate = Math.min(remainingPayment, Math.max(0, due));

      if (allocate > 0) {
        const remainingAfter = Number((due - allocate).toFixed(2));
        await client.query(`UPDATE sales_invoices SET paid_amount = paid_amount + $1 WHERE id = $2`, [allocate, inv.id]);
        await client.query(
          `INSERT INTO customer_payment_allocations (
             customer_id, customer_receipt_id, sales_invoice_id,
             allocated_amount, invoice_remaining_after, allocation_method, allocated_by
           ) VALUES ($1,$2,$3,$4,$5,'SPECIFIC_INVOICE',$6)`,
          [input.customerId, receiptId, inv.id, allocate, remainingAfter, input.userId]
        );
        remainingPayment = Number((remainingPayment - allocate).toFixed(2));
      }
    }

    if (remainingPayment > 0) {
      const { rows: openInvoices } = await client.query<{ id: string; net_amount: string; paid_amount: string; credited_amount: string }>(
        `SELECT id, net_amount, paid_amount, credited_amount FROM sales_invoices
         WHERE customer_id = $1 AND status = 'POSTED' AND (net_amount - paid_amount - credited_amount) > 0
         ORDER BY invoice_date ASC, created_at ASC FOR UPDATE`,
        [input.customerId]
      );

      for (const inv of openInvoices) {
        if (remainingPayment <= 0) break;
        const due = Number((Number(inv.net_amount) - Number(inv.paid_amount) - Number(inv.credited_amount)).toFixed(2));
        if (due <= 0) continue;

        const allocate = Math.min(remainingPayment, due);
        const remainingAfter = Number((due - allocate).toFixed(2));

        await client.query(`UPDATE sales_invoices SET paid_amount = paid_amount + $1 WHERE id = $2`, [allocate, inv.id]);
        await client.query(
          `INSERT INTO customer_payment_allocations (
             customer_id, customer_receipt_id, sales_invoice_id,
             allocated_amount, invoice_remaining_after, allocation_method, allocated_by
           ) VALUES ($1,$2,$3,$4,$5,'FIFO',$6)`,
          [input.customerId, receiptId, inv.id, allocate, remainingAfter, input.userId]
        );
        remainingPayment = Number((remainingPayment - allocate).toFixed(2));
      }
    }

    if (remainingPayment > 0) {
      await client.query(`UPDATE customer_receipts SET unallocated_advance = $1 WHERE id = $2`, [remainingPayment, receiptId]);
      await client.query(`UPDATE customers SET advance_balance = advance_balance + $1 WHERE id = $2`, [remainingPayment, input.customerId]);
    }

    const { rows: cb } = await client.query<{ account_type: 'CASH' | 'BANK' }>(
      `UPDATE cash_bank_accounts SET current_balance = current_balance + $1 WHERE id = $2 RETURNING account_type`,
      [input.amount, input.cashBankAccountId]
    );
    const glCashBank = cb[0].account_type === 'CASH' ? '1010' : '1020';
    const allocatedToInvoices = Number((input.amount - remainingPayment).toFixed(2));

    const journalLines: Parameters<typeof postJournalEntry>[1]['lines'] = [
      { glCode: glCashBank, debit: input.amount, credit: 0, partyType: 'CASH_BANK', partyId: input.cashBankAccountId },
    ];
    if (allocatedToInvoices > 0) {
      journalLines.push({ glCode: '1100', debit: 0, credit: allocatedToInvoices, partyType: 'CUSTOMER', partyId: input.customerId });
    }
    if (remainingPayment > 0) {
      journalLines.push({ glCode: '2100', debit: 0, credit: remainingPayment, partyType: 'CUSTOMER', partyId: input.customerId });
    }

    const journalId = await postJournalEntry(client, {
      entryDate: input.receiptDate,
      sourceType: 'CUSTOMER_RECEIPT',
      sourceId: receiptId,
      description: `Customer Receipt ${receiptNumber}`,
      createdBy: input.userId,
      lines: journalLines,
    });

    await client.query(`UPDATE customer_receipts SET journal_id = $1 WHERE id = $2`, [journalId, receiptId]);
    await client.query('COMMIT');
    return { receiptId, receiptNumber, unallocatedAdvance: remainingPayment };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
EOF

cat << 'EOF' > src/services/salesmanSettlement.service.ts
import { Pool } from 'pg';
import { postJournalEntry } from '../lib/accounting';

export async function approveSalesmanSettlement(pool: Pool, settlementId: string, superAdminId: string) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const { rows } = await client.query<{
      id: string;
      settlement_number: string;
      settlement_date: string;
      salesman_id: string;
      cash_bank_account_id: string | null;
      total_payment_collected: string;
      shortage_amount: string;
      extra_collection_amount: string;
      status: string;
    }>(`SELECT * FROM salesman_settlements WHERE id = $1 FOR UPDATE`, [settlementId]);

    if (!rows.length) throw new Error('Settlement not found.');
    const s = rows[0];
    if (s.status !== 'PENDING') throw new Error('Only PENDING settlements can be approved.');

    const collected = Number(s.total_payment_collected);
    const shortage = Number(s.shortage_amount);
    const extra = Number(s.extra_collection_amount);
    const lines: Parameters<typeof postJournalEntry>[1]['lines'] = [];

    if (collected > 0 && s.cash_bank_account_id) {
      const { rows: cb } = await client.query<{ account_type: 'CASH' | 'BANK' }>(
        `UPDATE cash_bank_accounts SET current_balance = current_balance + $1 WHERE id = $2 RETURNING account_type`,
        [collected, s.cash_bank_account_id]
      );
      const glCashBank = cb[0].account_type === 'CASH' ? '1010' : '1020';
      lines.push({ glCode: glCashBank, debit: collected, credit: 0, partyType: 'CASH_BANK', partyId: s.cash_bank_account_id });
      lines.push({ glCode: '1150', debit: 0, credit: collected, partyType: 'SALESMAN', partyId: s.salesman_id, memo: 'Cash deposited by salesman' });
    }
    if (shortage > 0) {
      lines.push({ glCode: '1150', debit: shortage, credit: 0, partyType: 'SALESMAN', partyId: s.salesman_id, memo: 'Salesman shortage' });
      lines.push({ glCode: '4100', debit: 0, credit: shortage, memo: 'Shortage claim recognized in Settlement Control' });
    }
    if (extra > 0) {
      lines.push({ glCode: '5200', debit: extra, credit: 0, memo: 'Settlement extra collection clearing' });
      lines.push({ glCode: '1150', debit: 0, credit: extra, partyType: 'SALESMAN', partyId: s.salesman_id, memo: 'Salesman extra collection' });
    }

    let journalId: string | null = null;
    if (lines.length > 0) {
      journalId = await postJournalEntry(client, {
        entryDate: s.settlement_date,
        sourceType: 'SALESMAN_SETTLEMENT',
        sourceId: s.id,
        description: `Salesman Settlement ${s.settlement_number}`,
        createdBy: superAdminId,
        approvedBy: superAdminId,
        lines,
      });
    }

    await client.query(
      `UPDATE salesman_settlements SET status = 'APPROVED', approved_by = $1, journal_id = $2 WHERE id = $3`,
      [superAdminId, journalId, s.id]
    );
    await client.query(
      `INSERT INTO audit_logs (user_id, user_name, entity_type, entity_id, action_type, approved_by, new_value)
       SELECT id, full_name, 'SALESMAN_SETTLEMENT', $2, 'APPROVE', $1, $3::jsonb FROM users WHERE id = $1`,
      [superAdminId, s.id, JSON.stringify({ collected, shortage, extra })]
    );

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
EOF

cat << 'EOF' > scripts/seed-admin.ts
import 'dotenv/config';
import { pool } from '../src/lib/db';
import { hashPassword } from '../src/lib/auth';

async function main() {
  const username = process.env.ADMIN_USERNAME || 'superadmin';
  const password = process.env.ADMIN_PASSWORD || 'ChangeMe@12345';
  const fullName = process.env.ADMIN_NAME || 'Super Admin';

  const { rows: roleRows } = await pool.query<{ id: number }>(`SELECT id FROM roles WHERE code = 'SUPER_ADMIN'`);
  if (!roleRows.length) throw new Error('SUPER_ADMIN role missing. Run schema.sql first.');

  const passwordHash = await hashPassword(password);
  await pool.query(
    `INSERT INTO users (full_name, username, password_hash, role_id, can_give_discount, is_active)
     VALUES ($1,$2,$3,$4,TRUE,TRUE)
     ON CONFLICT (username) DO UPDATE SET password_hash = EXCLUDED.password_hash, is_active = TRUE`,
    [fullName, username, passwordHash, roleRows[0].id]
  );
  console.log(`Super Admin ready -> username: ${username}`);
  await pool.end();
}

main().catch((err) => { console.error(err); process.exit(1); });
EOF

cat << 'EOF' > scripts/backup-db.sh
#!/usr/bin/env bash
set -euo pipefail
TS=$(date +"%Y-%m-%d_%H-%M-%S")
DUMP="/tmp/ai_trading_${TS}.dump"
ENC="${DUMP}.enc"
pg_dump "$DATABASE_URL" -Fc -f "$DUMP"
openssl enc -aes-256-cbc -salt -pbkdf2 -in "$DUMP" -out "$ENC" -pass "env:BACKUP_ENC_KEY"
aws s3 cp "$ENC" "s3://${S3_BUCKET}/backups/postgres/ai_trading_${TS}.dump.enc" --sse AES256
rm -f "$DUMP" "$ENC"
EOF

cat << 'EOF' > scripts/restore-verify.sh
#!/usr/bin/env bash
set -euo pipefail
if [ -z "${BACKUP_KEY:-}" ] || [ -z "${STAGING_DATABASE_URL:-}" ]; then
  echo "Set BACKUP_KEY and STAGING_DATABASE_URL first."; exit 1
fi
ENC="/tmp/verify_restore.dump.enc"
DUMP="/tmp/verify_restore.dump"
aws s3 cp "s3://${S3_BUCKET}/${BACKUP_KEY}" "$ENC"
openssl enc -d -aes-256-cbc -pbkdf2 -in "$ENC" -out "$DUMP" -pass "env:BACKUP_ENC_KEY"
pg_restore --clean --if-exists --no-owner -d "$STAGING_DATABASE_URL" "$DUMP"
DIFF=$(psql "$STAGING_DATABASE_URL" -tAc "SELECT COALESCE(SUM(jl.debit) - SUM(jl.credit), 0) FROM journal_lines jl JOIN journal_entries je ON je.id = jl.journal_id WHERE je.status = 'POSTED';")
rm -f "$ENC" "$DUMP"
if [ "$DIFF" != "0.00" ] && [ "$DIFF" != "0" ]; then
  echo "RESTORE FAILED: Trial Balance diff = $DIFF"; exit 1
fi
psql "$DATABASE_URL" -c "UPDATE backup_logs SET status = 'VERIFIED' WHERE storage_key = '${BACKUP_KEY}';"
echo "RESTORE VERIFIED: Trial Balance = 0.00"
EOF

chmod +x scripts/backup-db.sh scripts/restore-verify.sh
rm -f step3b.sh
echo "STEP 3B COMPLETE"