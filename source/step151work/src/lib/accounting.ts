import type { PoolClient } from 'pg';

export async function nextDocNumber(client: PoolClient, docType: string): Promise<string> {
  const { rows } = await client.query<{ prefix: string; last_number: string }>(
    `UPDATE document_sequences SET last_number = last_number + 1 WHERE doc_type = $1 RETURNING prefix, last_number`,
    [docType]
  );
  if (!rows.length) throw new Error(`Unknown doc_type: ${docType}`);
  return `${rows[0].prefix}${String(rows[0].last_number).padStart(6, '0')}`;
}

export interface JournalLineInput {
  glCode?: string;
  glAccountId?: number;
  debit: number;
  credit: number;
  partyType?: 'CUSTOMER' | 'VENDOR' | 'SALESMAN' | 'CASH_BANK';
  partyId?: string;
  memo?: string;
}

export async function postJournalEntry(
  client: PoolClient,
  params: {
    entryDate: string;
    sourceType: string;
    sourceId: string;
    description: string;
    createdBy: string;
    approvedBy?: string;
    lines: JournalLineInput[];
  }
): Promise<string> {
  if (params.lines.length < 2) throw new Error('A journal entry requires at least two lines.');
  const validMoney = (value: number) => Number.isFinite(value) && Math.abs(value * 100 - Math.round(value * 100)) < 1e-8;
  for (const line of params.lines) {
    if (!validMoney(line.debit) || !validMoney(line.credit) || line.debit < 0 || line.credit < 0) throw new Error('Journal amounts must be non-negative and have at most two decimal places.');
    if ((line.debit > 0) === (line.credit > 0)) throw new Error('Each journal line must contain either a debit or a credit, not both.');
    if (line.glAccountId !== undefined && (!Number.isInteger(line.glAccountId) || line.glAccountId <= 0)) throw new Error('Every journal line must identify a valid Chart of Accounts entry.');
    if (!line.glAccountId && !line.glCode) throw new Error('Every journal line must identify a Chart of Accounts entry.');
  }
  const totalDebit = Number(params.lines.reduce((s, l) => s + l.debit, 0).toFixed(2));
  const totalCredit = Number(params.lines.reduce((s, l) => s + l.credit, 0).toFixed(2));

  if (Math.abs(totalDebit - totalCredit) > 0.005 || totalDebit <= 0) {
    throw new Error(`Unbalanced Journal Entry: Debit=${totalDebit}, Credit=${totalCredit}`);
  }

  const entryNumber = await nextDocNumber(client, 'JOURNAL');
  const { rows: jRows } = await client.query<{ id: string }>(
    `INSERT INTO journal_entries (entry_number, entry_date, source_type, source_id, description, created_by, approved_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
    [entryNumber, params.entryDate, params.sourceType, params.sourceId, params.description, params.createdBy, params.approvedBy ?? null]
  );
  const journalId = jRows[0].id;

  for (const line of params.lines) {
    if (line.debit === 0 && line.credit === 0) continue;
    const { rows: gl } = await client.query<{ id: number }>(
      `SELECT id FROM chart_of_accounts WHERE is_active = TRUE AND (($1::int IS NOT NULL AND id = $1) OR ($1::int IS NULL AND code = $2)) LIMIT 1`,
      [line.glAccountId ?? null, line.glCode ?? null]
    );
    if (!gl.length) throw new Error(`Active Chart of Accounts entry not found: ${line.glCode ?? line.glAccountId}`);
    await client.query(
      `INSERT INTO journal_lines (journal_id, gl_account_id, debit, credit, party_type, party_id, memo)
       VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [journalId, gl[0].id, line.debit, line.credit, line.partyType ?? null, line.partyId ?? null, line.memo ?? null]
    );
  }
  return journalId;
}
