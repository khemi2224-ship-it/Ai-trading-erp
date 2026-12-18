-- Step 36: allow explicit multi-invoice allocations for customer receipts.
ALTER TABLE customer_payment_allocations
  DROP CONSTRAINT IF EXISTS customer_payment_allocations_allocation_method_check;
ALTER TABLE customer_payment_allocations
  ADD CONSTRAINT customer_payment_allocations_allocation_method_check
  CHECK (allocation_method IN ('FIFO','SPECIFIC_INVOICE','ADVANCE_APPLY','MANUAL'));
