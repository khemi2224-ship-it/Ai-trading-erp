# Step 49 — DSR return and damage date handling

## Change
The DSR now includes the original invoice's customer and Order Booker when a posted sale return or damage entry is recorded on the selected report date, even if the original invoice was created on an earlier date.

- Sale amount and invoice discount are counted only when the invoice date matches the selected date.
- Posted return stock is counted on its return date.
- Posted damage is counted on its damage date.
- Return/damage amounts remain deducted from net total and are attributed to the original invoice's customer and Order Booker.
- The existing date and Order Booker filters remain in place.

## Validation status
Source-level checks only. A full Next.js build and live PostgreSQL integration test have not been run because project dependencies/database are not installed in this environment.
