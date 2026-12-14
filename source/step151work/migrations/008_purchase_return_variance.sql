-- Account used when the supplier credit on a purchase return differs from
-- the current inventory carrying value removed from stock.
INSERT INTO chart_of_accounts (code, name, account_type, is_system, is_active)
VALUES ('5300', 'Purchase Return Price Variance', 'EXPENSE', TRUE, TRUE)
ON CONFLICT (code) DO NOTHING;
