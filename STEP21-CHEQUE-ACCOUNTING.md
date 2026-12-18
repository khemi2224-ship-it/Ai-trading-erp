# Step 21 — Cheque Accounting Integration

Cheque registration now posts the related party ledger and cheque control account in a balanced journal:
- Inward/customer cheque: Dr Cheques in Hand (1400), Cr Accounts Receivable (1100) with customer party reference.
- Outward/supplier cheque: Dr Accounts Payable (2010) with vendor party reference, Cr Cheques Issued (2200).

On clearance, the API requires the linked active BANK account, posts the bank/control-account journal, updates that bank account's current balance, and creates a cash_bank_transactions record. Inward clearance debits the bank and credits Cheques in Hand; outward clearance debits Cheques Issued and credits the bank.

On bounced or cancelled cheques, a balanced reversal journal restores the customer receivable or supplier payable and reverses the cheque control account. Every state transition is recorded in cheque_status_history. All posting and status changes occur in a single database transaction.

## Important scope notes
- The bank account must be selected when registering the cheque and must be an active BANK account.
- This step posts the cheque amount to the party control ledger; it does not allocate the cheque to individual sales/purchase invoices. Invoice-level allocation and customer/vendor ageing reconciliation remain to be completed.
- This step uses current date as the accounting date for clearance/bounce/cancellation; original cheque date is retained separately.
- Run migration `010_cheque_status_history.sql` before use. Production build and end-to-end PostgreSQL testing are still required.
