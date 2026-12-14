# Step 19 — Cheque Book

Implemented cheque register screen and API for inward customer cheques and outward supplier cheques. Records include cheque number, bank, account name, cheque date, amount, party, optional related cash/bank account, remarks, and status.

Allowed status flow: inward RECEIVED → DEPOSITED → CLEARED/BOUNCED (or CANCELLED); outward ISSUED → CLEARED/BOUNCED (or CANCELLED). Duplicate cheque numbers are rejected within the same direction and bank. Status changes are transaction-locked.

**Important limitations:** This step records cheques and their status only. It does not post receipt/payment, journal, or cash/bank movements when a cheque is registered or cleared. Customer Receipt and Vendor Payment still accept Cash/Bank only. Cheque settlement integration and end-to-end database testing remain required.
