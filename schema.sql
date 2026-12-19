CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE company_settings (
    id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    software_name VARCHAR(120) NOT NULL DEFAULT 'AI TRADING',
    company_name VARCHAR(200) NOT NULL DEFAULT 'AI Trading Company',
    logo_key TEXT,
    address TEXT,
    phone VARCHAR(50),
    email VARCHAR(120),
    currency_code VARCHAR(10) NOT NULL DEFAULT 'PKR',
    default_language VARCHAR(5) NOT NULL DEFAULT 'en' CHECK (default_language IN ('en', 'ur')),
    ageing_buckets JSONB NOT NULL DEFAULT '[{"label":"0-30 Days","min":0,"max":30},{"label":"31-60 Days","min":31,"max":60},{"label":"61-90 Days","min":61,"max":90},{"label":"91-120 Days","min":91,"max":120},{"label":"Above 120 Days","min":121,"max":null}]'::jsonb,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
INSERT INTO company_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

CREATE TABLE roles (id SERIAL PRIMARY KEY, code VARCHAR(40) UNIQUE NOT NULL, name VARCHAR(80) NOT NULL);
INSERT INTO roles (code, name) VALUES
    ('SUPER_ADMIN','Super Admin'),('ACCOUNTANT','Accountant'),('ORDER_BOOKER','Order Booker'),
    ('SALESMAN','Salesman'),('STORE_KEEPER','Store Keeper'),('PURCHASE_MANAGER','Purchase Manager'),('CASHIER','Cashier')
ON CONFLICT (code) DO NOTHING;

CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    full_name VARCHAR(150) NOT NULL,
    username VARCHAR(80) UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role_id INT NOT NULL REFERENCES roles(id),
    preferred_lang VARCHAR(5) NOT NULL DEFAULT 'en' CHECK (preferred_lang IN ('en', 'ur')),
    can_give_discount BOOLEAN NOT NULL DEFAULT FALSE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    session_version INTEGER NOT NULL DEFAULT 1 CHECK (session_version >= 1),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE user_permissions (
    id SERIAL PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    module_code VARCHAR(60) NOT NULL,
    can_view BOOLEAN NOT NULL DEFAULT FALSE,
    can_create BOOLEAN NOT NULL DEFAULT FALSE,
    can_edit BOOLEAN NOT NULL DEFAULT FALSE,
    can_approve BOOLEAN NOT NULL DEFAULT FALSE,
    can_reverse BOOLEAN NOT NULL DEFAULT FALSE,
    UNIQUE (user_id, module_code)
);
CREATE UNIQUE INDEX users_username_lower_unique_idx ON users (lower(username));

CREATE TABLE document_sequences (doc_type VARCHAR(40) PRIMARY KEY, prefix VARCHAR(20) NOT NULL, last_number BIGINT NOT NULL DEFAULT 0);
INSERT INTO document_sequences (doc_type, prefix, last_number) VALUES
    ('SALES_INVOICE','SI-',0),('SALES_RETURN','SR-',0),('DAMAGE_STOCK','DMG-',0),
    ('PURCHASE_INVOICE','PI-',0),('PURCHASE_RETURN','PR-',0),('CUSTOMER_RECEIPT','CR-',0),
    ('VENDOR_PAYMENT','VP-',0),('SALESMAN_SETTLEMENT','SS-',0),('STOCK_TRANSFER','ST-',0),
    ('STOCK_ADJUSTMENT','SA-',0),('EXPENSE','EXP-',0),('JOURNAL','JV-',0)
ON CONFLICT (doc_type) DO NOTHING;

CREATE TABLE chart_of_accounts (
    id SERIAL PRIMARY KEY,
    code VARCHAR(20) UNIQUE NOT NULL,
    name VARCHAR(150) NOT NULL,
    account_type VARCHAR(20) NOT NULL CHECK (account_type IN ('ASSET','LIABILITY','EQUITY','REVENUE','EXPENSE')),
    is_system BOOLEAN NOT NULL DEFAULT TRUE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);
INSERT INTO chart_of_accounts (code, name, account_type) VALUES
    ('1010','Cash in Hand','ASSET'),('1020','Bank Accounts Control','ASSET'),
    ('1100','Accounts Receivable (Customers)','ASSET'),('1150','Salesman Settlement Account','ASSET'),
    ('1200','Inventory (Saleable Stock)','ASSET'),('1210','Damaged Stock Asset / Reserve','ASSET'),
    ('1300','Vendor Advances Paid','ASSET'),('1400','Cheques in Hand','ASSET'),
    ('2010','Accounts Payable (Vendors)','LIABILITY'),('2100','Customer Advances','LIABILITY'),
    ('2200','Cheques Issued','LIABILITY'),('3000','Owner Equity / Opening Capital','EQUITY'),
    ('4000','Sales Revenue','REVENUE'),('4010','Sales Discounts Allowed','REVENUE'),
    ('4020','Sales Returns & Allowances','REVENUE'),('4100','Other Income','REVENUE'),
    ('5000','Cost of Goods Sold (COGS)','EXPENSE'),('5100','Damage & Wastage Expense','EXPENSE'),
    ('5200','Operating Expenses Control','EXPENSE')
ON CONFLICT (code) DO NOTHING;

CREATE TABLE journal_entries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    entry_number VARCHAR(40) UNIQUE NOT NULL,
    entry_date DATE NOT NULL,
    source_type VARCHAR(40) NOT NULL,
    source_id UUID NOT NULL,
    description TEXT NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'POSTED' CHECK (status IN ('POSTED','REVERSED')),
    reversed_by_id UUID REFERENCES journal_entries(id),
    created_by UUID NOT NULL REFERENCES users(id),
    approved_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE journal_lines (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    journal_id UUID NOT NULL REFERENCES journal_entries(id) ON DELETE RESTRICT,
    gl_account_id INT NOT NULL REFERENCES chart_of_accounts(id),
    debit NUMERIC(15,2) NOT NULL DEFAULT 0 CHECK (debit >= 0),
    credit NUMERIC(15,2) NOT NULL DEFAULT 0 CHECK (credit >= 0),
    party_type VARCHAR(20) CHECK (party_type IN ('CUSTOMER','VENDOR','SALESMAN','CASH_BANK')),
    party_id UUID,
    memo TEXT,
    CHECK ((debit > 0 AND credit = 0) OR (credit > 0 AND debit = 0))
);
CREATE INDEX idx_journal_lines_gl ON journal_lines(gl_account_id);
CREATE INDEX idx_journal_lines_party ON journal_lines(party_type, party_id);

CREATE TABLE cash_bank_accounts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    account_name VARCHAR(150) NOT NULL,
    account_type VARCHAR(10) NOT NULL CHECK (account_type IN ('CASH','BANK')),
    bank_name VARCHAR(150),
    account_number VARCHAR(80),
    gl_account_id INT NOT NULL REFERENCES chart_of_accounts(id),
    opening_balance NUMERIC(15,2) NOT NULL DEFAULT 0,
    current_balance NUMERIC(15,2) NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE cash_bank_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tx_date DATE NOT NULL,
    tx_type VARCHAR(30) NOT NULL CHECK (tx_type IN ('CASH_RECEIPT','CASH_PAYMENT','BANK_RECEIPT','BANK_PAYMENT','BANK_TRANSFER_OUT','BANK_TRANSFER_IN')),
    cash_bank_account_id UUID NOT NULL REFERENCES cash_bank_accounts(id),
    counter_account_id UUID REFERENCES cash_bank_accounts(id),
    amount NUMERIC(15,2) NOT NULL CHECK (amount > 0),
    reference_number VARCHAR(100),
    description TEXT,
    source_type VARCHAR(40),
    source_id UUID,
    journal_id UUID REFERENCES journal_entries(id),
    is_reconciled BOOLEAN NOT NULL DEFAULT FALSE,
    reconciled_at DATE,
    created_by UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE daily_cash_closings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    closing_date DATE NOT NULL,
    cash_account_id UUID NOT NULL REFERENCES cash_bank_accounts(id),
    opening_cash NUMERIC(15,2) NOT NULL,
    total_inflow NUMERIC(15,2) NOT NULL,
    total_outflow NUMERIC(15,2) NOT NULL,
    system_closing_cash NUMERIC(15,2) NOT NULL,
    physical_cash NUMERIC(15,2) NOT NULL,
    difference NUMERIC(15,2) NOT NULL,
    remarks TEXT,
    closed_by UUID NOT NULL REFERENCES users(id),
    approved_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (closing_date, cash_account_id)
);

CREATE TABLE customers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_code VARCHAR(40) UNIQUE NOT NULL,
    customer_name VARCHAR(200) NOT NULL,
    owner_name VARCHAR(150),
    area VARCHAR(120),
    mobile_number VARCHAR(30),
    address TEXT,
    opening_balance NUMERIC(15,2) NOT NULL DEFAULT 0,
    credit_limit NUMERIC(15,2) NOT NULL DEFAULT 0,
    advance_balance NUMERIC(15,2) NOT NULL DEFAULT 0 CHECK (advance_balance >= 0),
    remarks TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE vendors (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    vendor_code VARCHAR(40) UNIQUE NOT NULL,
    vendor_name VARCHAR(200) NOT NULL,
    mobile_number VARCHAR(30),
    address TEXT,
    opening_balance NUMERIC(15,2) NOT NULL DEFAULT 0,
    advance_balance NUMERIC(15,2) NOT NULL DEFAULT 0 CHECK (advance_balance >= 0),
    remarks TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE order_bookers (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), code VARCHAR(40) UNIQUE NOT NULL, full_name VARCHAR(150) NOT NULL, mobile VARCHAR(30), is_active BOOLEAN NOT NULL DEFAULT TRUE, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW());
CREATE TABLE salesmen (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), code VARCHAR(40) UNIQUE NOT NULL, full_name VARCHAR(150) NOT NULL, mobile VARCHAR(30), is_active BOOLEAN NOT NULL DEFAULT TRUE, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW());
CREATE TABLE vehicles (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), registration_number VARCHAR(50) UNIQUE NOT NULL, vehicle_name VARCHAR(120) NOT NULL, driver_name VARCHAR(150) NOT NULL, driver_contact VARCHAR(30), is_active BOOLEAN NOT NULL DEFAULT TRUE, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW());
CREATE TABLE categories (id SERIAL PRIMARY KEY, name VARCHAR(120) UNIQUE NOT NULL);
CREATE TABLE units (id SERIAL PRIMARY KEY, name VARCHAR(40) UNIQUE NOT NULL);
CREATE TABLE warehouses (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), code VARCHAR(40) UNIQUE NOT NULL, name VARCHAR(150) NOT NULL, address TEXT, is_active BOOLEAN NOT NULL DEFAULT TRUE, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW());

CREATE TABLE products (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_code VARCHAR(50) UNIQUE NOT NULL,
    product_name VARCHAR(200) NOT NULL,
    category_id INT REFERENCES categories(id),
    unit_id INT NOT NULL REFERENCES units(id),
    purchase_rate NUMERIC(15,4) NOT NULL DEFAULT 0,
    sale_rate NUMERIC(15,4) NOT NULL DEFAULT 0,
    avg_cost_rate NUMERIC(15,4) NOT NULL DEFAULT 0,
    opening_stock NUMERIC(15,4) NOT NULL DEFAULT 0,
    min_stock_level NUMERIC(15,4) NOT NULL DEFAULT 0,
    description TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE warehouse_stock (
    product_id UUID NOT NULL REFERENCES products(id),
    warehouse_id UUID NOT NULL REFERENCES warehouses(id),
    qty_saleable NUMERIC(15,4) NOT NULL DEFAULT 0 CHECK (qty_saleable >= 0),
    qty_damaged NUMERIC(15,4) NOT NULL DEFAULT 0 CHECK (qty_damaged >= 0),
    PRIMARY KEY (product_id, warehouse_id)
);

CREATE TABLE stock_ledger (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tx_date DATE NOT NULL,
    product_id UUID NOT NULL REFERENCES products(id),
    warehouse_id UUID NOT NULL REFERENCES warehouses(id),
    movement_type VARCHAR(30) NOT NULL CHECK (movement_type IN ('OPENING_STOCK','PURCHASE_IN','SALE_OUT','SALES_RETURN_IN','DAMAGE_IN','DAMAGE_OUT','PURCHASE_RETURN_OUT','TRANSFER_IN','TRANSFER_OUT','ADJUSTMENT_IN','ADJUSTMENT_OUT')),
    qty_change NUMERIC(15,4) NOT NULL,
    is_damaged BOOLEAN NOT NULL DEFAULT FALSE,
    unit_cost NUMERIC(15,4) NOT NULL DEFAULT 0,
    total_cost NUMERIC(15,2) NOT NULL DEFAULT 0,
    balance_after NUMERIC(15,4) NOT NULL,
    source_type VARCHAR(40) NOT NULL,
    source_id UUID NOT NULL,
    remarks TEXT,
    created_by UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_stock_ledger_prod_wh ON stock_ledger(product_id, warehouse_id, tx_date);

CREATE TABLE stock_transfers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    transfer_number VARCHAR(40) UNIQUE NOT NULL,
    transfer_date DATE NOT NULL,
    from_warehouse_id UUID NOT NULL REFERENCES warehouses(id),
    to_warehouse_id UUID NOT NULL REFERENCES warehouses(id) CHECK (from_warehouse_id <> to_warehouse_id),
    remarks TEXT,
    created_by UUID NOT NULL REFERENCES users(id),
    approved_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE stock_transfer_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    transfer_id UUID NOT NULL REFERENCES stock_transfers(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES products(id),
    quantity NUMERIC(15,4) NOT NULL CHECK (quantity > 0),
    unit_cost NUMERIC(15,4) NOT NULL
);

CREATE TABLE stock_adjustments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    adjustment_number VARCHAR(40) UNIQUE NOT NULL,
    adjustment_date DATE NOT NULL,
    warehouse_id UUID NOT NULL REFERENCES warehouses(id),
    product_id UUID NOT NULL REFERENCES products(id),
    adjustment_type VARCHAR(10) NOT NULL CHECK (adjustment_type IN ('IN','OUT')),
    quantity NUMERIC(15,4) NOT NULL CHECK (quantity > 0),
    unit_cost NUMERIC(15,4) NOT NULL,
    reason TEXT NOT NULL,
    created_by UUID NOT NULL REFERENCES users(id),
    approved_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE sales_invoices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    invoice_number VARCHAR(40) UNIQUE NOT NULL,
    invoice_type VARCHAR(20) NOT NULL DEFAULT 'STANDARD' CHECK (invoice_type IN ('STANDARD','OPENING_BALANCE')),
    invoice_date DATE NOT NULL,
    customer_id UUID NOT NULL REFERENCES customers(id),
    warehouse_id UUID REFERENCES warehouses(id),
    order_booker_id UUID REFERENCES order_bookers(id),
    salesman_id UUID REFERENCES salesmen(id),
    vehicle_id UUID REFERENCES vehicles(id),
    gross_amount NUMERIC(15,2) NOT NULL CHECK (gross_amount >= 0),
    manual_discount NUMERIC(15,2) NOT NULL DEFAULT 0 CHECK (manual_discount >= 0),
    net_amount NUMERIC(15,2) NOT NULL CHECK (net_amount >= 0),
    paid_amount NUMERIC(15,2) NOT NULL DEFAULT 0 CHECK (paid_amount >= 0),
    initial_paid_amount NUMERIC(15,2) NOT NULL DEFAULT 0 CHECK (initial_paid_amount >= 0),
    credited_amount NUMERIC(15,2) NOT NULL DEFAULT 0 CHECK (credited_amount >= 0),
    payment_type VARCHAR(15) NOT NULL CHECK (payment_type IN ('CASH','CREDIT','BANK','MIXED')),
    cash_bank_account_id UUID REFERENCES cash_bank_accounts(id),
    remarks TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'POSTED' CHECK (status IN ('POSTED','CANCELLED')),
    journal_id UUID REFERENCES journal_entries(id),
    discount_authorized_by UUID REFERENCES users(id),
    created_by UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (initial_paid_amount <= net_amount),
    CHECK (credited_amount <= net_amount)
);
CREATE INDEX idx_sales_invoices_customer_date ON sales_invoices(customer_id, invoice_date);
CREATE INDEX idx_sales_invoices_booker_date ON sales_invoices(order_booker_id, invoice_date);

CREATE TABLE sales_invoice_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sales_invoice_id UUID NOT NULL REFERENCES sales_invoices(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES products(id),
    unit_id INT NOT NULL REFERENCES units(id),
    quantity NUMERIC(15,4) NOT NULL CHECK (quantity > 0),
    rate NUMERIC(15,4) NOT NULL CHECK (rate >= 0),
    gross_amount NUMERIC(15,2) NOT NULL,
    unit_cost_at_sale NUMERIC(15,4) NOT NULL
);

CREATE TABLE sales_returns (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    return_number VARCHAR(40) UNIQUE NOT NULL,
    return_date DATE NOT NULL,
    customer_id UUID NOT NULL REFERENCES customers(id),
    original_invoice_id UUID NOT NULL REFERENCES sales_invoices(id),
    warehouse_id UUID NOT NULL REFERENCES warehouses(id),
    total_amount NUMERIC(15,2) NOT NULL CHECK (total_amount > 0),
    reason TEXT NOT NULL,
    is_saleable BOOLEAN NOT NULL DEFAULT TRUE,
    status VARCHAR(20) NOT NULL DEFAULT 'POSTED' CHECK (status IN ('POSTED','CANCELLED')),
    journal_id UUID REFERENCES journal_entries(id),
    created_by UUID NOT NULL REFERENCES users(id),
    approved_by UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE sales_return_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sales_return_id UUID NOT NULL REFERENCES sales_returns(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES products(id),
    quantity NUMERIC(15,4) NOT NULL CHECK (quantity > 0),
    rate NUMERIC(15,4) NOT NULL CHECK (rate >= 0),
    amount NUMERIC(15,2) NOT NULL,
    unit_cost NUMERIC(15,4) NOT NULL
);

CREATE TABLE damage_stock_entries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    damage_number VARCHAR(40) UNIQUE NOT NULL,
    damage_date DATE NOT NULL,
    customer_id UUID REFERENCES customers(id),
    original_invoice_id UUID REFERENCES sales_invoices(id),
    warehouse_id UUID NOT NULL REFERENCES warehouses(id),
    total_amount NUMERIC(15,2) NOT NULL CHECK (total_amount >= 0),
    damage_reason TEXT NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'POSTED' CHECK (status IN ('POSTED','CANCELLED')),
    journal_id UUID REFERENCES journal_entries(id),
    created_by UUID NOT NULL REFERENCES users(id),
    approved_by UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE damage_stock_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    damage_entry_id UUID NOT NULL REFERENCES damage_stock_entries(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES products(id),
    quantity NUMERIC(15,4) NOT NULL CHECK (quantity > 0),
    rate NUMERIC(15,4) NOT NULL CHECK (rate >= 0),
    amount NUMERIC(15,2) NOT NULL,
    unit_cost NUMERIC(15,4) NOT NULL
);

CREATE TABLE purchase_invoices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    purchase_number VARCHAR(40) UNIQUE NOT NULL,
    purchase_type VARCHAR(20) NOT NULL DEFAULT 'STANDARD' CHECK (purchase_type IN ('STANDARD','OPENING_BALANCE')),
    purchase_date DATE NOT NULL,
    vendor_id UUID NOT NULL REFERENCES vendors(id),
    warehouse_id UUID REFERENCES warehouses(id),
    gross_amount NUMERIC(15,2) NOT NULL CHECK (gross_amount >= 0),
    manual_discount NUMERIC(15,2) NOT NULL DEFAULT 0 CHECK (manual_discount >= 0),
    net_amount NUMERIC(15,2) NOT NULL CHECK (net_amount >= 0),
    paid_amount NUMERIC(15,2) NOT NULL DEFAULT 0 CHECK (paid_amount >= 0),
    initial_paid_amount NUMERIC(15,2) NOT NULL DEFAULT 0 CHECK (initial_paid_amount >= 0),
    credited_amount NUMERIC(15,2) NOT NULL DEFAULT 0 CHECK (credited_amount >= 0),
    payment_type VARCHAR(15) NOT NULL CHECK (payment_type IN ('CASH','CREDIT','BANK','MIXED')),
    cash_bank_account_id UUID REFERENCES cash_bank_accounts(id),
    remarks TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'POSTED' CHECK (status IN ('POSTED','CANCELLED')),
    journal_id UUID REFERENCES journal_entries(id),
    created_by UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (initial_paid_amount <= net_amount),
    CHECK (credited_amount <= net_amount)
);
CREATE INDEX idx_purchase_invoices_vendor_date ON purchase_invoices(vendor_id, purchase_date);

CREATE TABLE purchase_invoice_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    purchase_invoice_id UUID NOT NULL REFERENCES purchase_invoices(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES products(id),
    unit_id INT NOT NULL REFERENCES units(id),
    quantity NUMERIC(15,4) NOT NULL CHECK (quantity > 0),
    rate NUMERIC(15,4) NOT NULL CHECK (rate >= 0),
    gross_amount NUMERIC(15,2) NOT NULL,
    unit_cost_at_purchase NUMERIC(15,4) NOT NULL DEFAULT 0 CHECK (unit_cost_at_purchase >= 0)
);

CREATE TABLE purchase_returns (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    return_number VARCHAR(40) UNIQUE NOT NULL,
    return_date DATE NOT NULL,
    vendor_id UUID NOT NULL REFERENCES vendors(id),
    original_purchase_id UUID NOT NULL REFERENCES purchase_invoices(id),
    warehouse_id UUID NOT NULL REFERENCES warehouses(id),
    total_amount NUMERIC(15,2) NOT NULL CHECK (total_amount > 0),
    reason TEXT NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'POSTED' CHECK (status IN ('POSTED','CANCELLED')),
    journal_id UUID REFERENCES journal_entries(id),
    created_by UUID NOT NULL REFERENCES users(id),
    approved_by UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE purchase_return_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    purchase_return_id UUID NOT NULL REFERENCES purchase_returns(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES products(id),
    quantity NUMERIC(15,4) NOT NULL CHECK (quantity > 0),
    rate NUMERIC(15,4) NOT NULL CHECK (rate >= 0),
    amount NUMERIC(15,2) NOT NULL
);

CREATE TABLE customer_receipts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    receipt_number VARCHAR(40) UNIQUE NOT NULL,
    receipt_date DATE NOT NULL,
    customer_id UUID NOT NULL REFERENCES customers(id),
    amount NUMERIC(15,2) NOT NULL CHECK (amount > 0),
    unallocated_advance NUMERIC(15,2) NOT NULL DEFAULT 0 CHECK (unallocated_advance >= 0),
    payment_method VARCHAR(20) NOT NULL CHECK (payment_method IN ('CASH','BANK','CHEQUE')),
    cash_bank_account_id UUID NOT NULL REFERENCES cash_bank_accounts(id),
    specific_invoice_id UUID REFERENCES sales_invoices(id),
    reference_number VARCHAR(100),
    remarks TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'POSTED' CHECK (status IN ('POSTED','CANCELLED')),
    journal_id UUID REFERENCES journal_entries(id),
    created_by UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    cancelled_by UUID REFERENCES users(id),
    cancelled_at TIMESTAMPTZ,
    cancellation_reason TEXT,
    cheque_id UUID UNIQUE
);

CREATE TABLE customer_payment_allocations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id UUID NOT NULL REFERENCES customers(id),
    customer_receipt_id UUID NOT NULL REFERENCES customer_receipts(id),
    sales_invoice_id UUID NOT NULL REFERENCES sales_invoices(id),
    allocated_amount NUMERIC(15,2) NOT NULL CHECK (allocated_amount > 0),
    invoice_remaining_after NUMERIC(15,2) NOT NULL CHECK (invoice_remaining_after >= 0),
    allocation_method VARCHAR(20) NOT NULL CHECK (allocation_method IN ('FIFO','SPECIFIC_INVOICE','ADVANCE_APPLY')),
    is_reversed BOOLEAN NOT NULL DEFAULT FALSE,
    allocated_by UUID NOT NULL REFERENCES users(id),
    allocated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX uq_active_customer_alloc ON customer_payment_allocations(customer_receipt_id, sales_invoice_id) WHERE is_reversed = FALSE;

CREATE TABLE vendor_payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    payment_number VARCHAR(40) UNIQUE NOT NULL,
    payment_date DATE NOT NULL,
    vendor_id UUID NOT NULL REFERENCES vendors(id),
    amount NUMERIC(15,2) NOT NULL CHECK (amount > 0),
    unallocated_advance NUMERIC(15,2) NOT NULL DEFAULT 0 CHECK (unallocated_advance >= 0),
    payment_method VARCHAR(20) NOT NULL CHECK (payment_method IN ('CASH','BANK','CHEQUE')),
    cash_bank_account_id UUID NOT NULL REFERENCES cash_bank_accounts(id),
    specific_purchase_id UUID REFERENCES purchase_invoices(id),
    reference_number VARCHAR(100),
    remarks TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'POSTED' CHECK (status IN ('POSTED','CANCELLED')),
    journal_id UUID REFERENCES journal_entries(id),
    created_by UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    cancelled_by UUID REFERENCES users(id),
    cancelled_at TIMESTAMPTZ,
    cancellation_reason TEXT,
    cheque_id UUID UNIQUE
);

CREATE TABLE vendor_payment_allocations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    vendor_id UUID NOT NULL REFERENCES vendors(id),
    vendor_payment_id UUID NOT NULL REFERENCES vendor_payments(id),
    purchase_invoice_id UUID NOT NULL REFERENCES purchase_invoices(id),
    allocated_amount NUMERIC(15,2) NOT NULL CHECK (allocated_amount > 0),
    bill_remaining_after NUMERIC(15,2) NOT NULL CHECK (bill_remaining_after >= 0),
    allocation_method VARCHAR(20) NOT NULL CHECK (allocation_method IN ('FIFO','SPECIFIC_BILL','ADVANCE_APPLY')),
    is_reversed BOOLEAN NOT NULL DEFAULT FALSE,
    allocated_by UUID NOT NULL REFERENCES users(id),
    allocated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX uq_active_vendor_alloc ON vendor_payment_allocations(vendor_payment_id, purchase_invoice_id) WHERE is_reversed = FALSE;

CREATE TABLE salesman_settlements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    settlement_number VARCHAR(40) UNIQUE NOT NULL,
    dispatch_date DATE NOT NULL,
    settlement_date DATE NOT NULL,
    salesman_id UUID NOT NULL REFERENCES salesmen(id),
    vehicle_id UUID NOT NULL REFERENCES vehicles(id),
    cash_bank_account_id UUID REFERENCES cash_bank_accounts(id),
    total_invoice_value NUMERIC(15,2) NOT NULL DEFAULT 0,
    total_payment_collected NUMERIC(15,2) NOT NULL DEFAULT 0,
    total_returned_goods NUMERIC(15,2) NOT NULL DEFAULT 0,
    total_damaged_goods NUMERIC(15,2) NOT NULL DEFAULT 0,
    shortage_amount NUMERIC(15,2) NOT NULL DEFAULT 0 CHECK (shortage_amount >= 0),
    extra_collection_amount NUMERIC(15,2) NOT NULL DEFAULT 0 CHECK (extra_collection_amount >= 0),
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','APPROVED','REJECTED')),
    remarks TEXT,
    journal_id UUID REFERENCES journal_entries(id),
    created_by UUID NOT NULL REFERENCES users(id),
    approved_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE salesman_settlement_lines (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    settlement_id UUID NOT NULL REFERENCES salesman_settlements(id) ON DELETE CASCADE,
    sales_invoice_id UUID NOT NULL REFERENCES sales_invoices(id),
    customer_id UUID NOT NULL REFERENCES customers(id),
    invoice_value NUMERIC(15,2) NOT NULL,
    goods_handed_over BOOLEAN NOT NULL DEFAULT TRUE,
    delivered_to_cust BOOLEAN NOT NULL DEFAULT TRUE,
    payment_collected NUMERIC(15,2) NOT NULL DEFAULT 0,
    returned_goods_val NUMERIC(15,2) NOT NULL DEFAULT 0,
    damaged_goods_val NUMERIC(15,2) NOT NULL DEFAULT 0,
    remarks TEXT
);

CREATE TABLE cheques (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    direction VARCHAR(10) NOT NULL CHECK (direction IN ('INWARD','OUTWARD')),
    cheque_number VARCHAR(60) NOT NULL,
    bank_name VARCHAR(150) NOT NULL,
    account_name VARCHAR(150) NOT NULL,
    cheque_date DATE NOT NULL,
    amount NUMERIC(15,2) NOT NULL CHECK (amount > 0),
    party_type VARCHAR(10) NOT NULL CHECK (party_type IN ('CUSTOMER','VENDOR')),
    customer_id UUID REFERENCES customers(id),
    vendor_id UUID REFERENCES vendors(id),
    cash_bank_account_id UUID REFERENCES cash_bank_accounts(id),
    status VARCHAR(20) NOT NULL CHECK (status IN ('RECEIVED','DEPOSITED','CLEARED','BOUNCED','CANCELLED','ISSUED')),
    remarks TEXT,
    journal_id UUID REFERENCES journal_entries(id),
    created_by UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE cheque_journal_links (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    cheque_id UUID NOT NULL REFERENCES cheques(id) ON DELETE RESTRICT,
    journal_id UUID NOT NULL REFERENCES journal_entries(id) ON DELETE RESTRICT,
    event_type VARCHAR(20) NOT NULL CHECK (event_type IN ('REGISTERED','CLEARED','BOUNCED','CANCELLED','LEGACY_CURRENT')),
    created_by UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (cheque_id,event_type),
    UNIQUE (journal_id)
);
CREATE INDEX idx_cheque_journal_links_cheque_created ON cheque_journal_links (cheque_id,created_at);

CREATE TABLE expense_categories (id SERIAL PRIMARY KEY, name VARCHAR(100) UNIQUE NOT NULL);
INSERT INTO expense_categories (name) VALUES
    ('Salary'),('Electricity'),('Rent'),('Petrol'),('Transport'),
    ('Vehicle Maintenance'),('Office Expenses'),('Telephone/Internet'),('Other Expenses')
ON CONFLICT (name) DO NOTHING;

CREATE TABLE expenses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    expense_number VARCHAR(40) UNIQUE NOT NULL,
    expense_date DATE NOT NULL,
    category_id INT NOT NULL REFERENCES expense_categories(id),
    description TEXT NOT NULL,
    amount NUMERIC(15,2) NOT NULL CHECK (amount > 0),
    payment_method VARCHAR(10) NOT NULL CHECK (payment_method IN ('CASH','BANK')),
    cash_bank_account_id UUID NOT NULL REFERENCES cash_bank_accounts(id),
    reference VARCHAR(100),
    status VARCHAR(20) NOT NULL DEFAULT 'POSTED' CHECK (status IN ('POSTED','CANCELLED')),
    journal_id UUID REFERENCES journal_entries(id),
    entered_by UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE attachments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    entity_type VARCHAR(40) NOT NULL,
    entity_id UUID NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    storage_key TEXT NOT NULL,
    mime_type VARCHAR(100) NOT NULL,
    size_bytes BIGINT NOT NULL,
    uploaded_by UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_attachments_entity ON attachments(entity_type, entity_id);

CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id),
    user_name VARCHAR(150) NOT NULL,
    action_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    entity_type VARCHAR(50) NOT NULL,
    entity_id UUID NOT NULL,
    action_type VARCHAR(30) NOT NULL,
    old_value JSONB,
    new_value JSONB,
    approved_by UUID REFERENCES users(id),
    reason TEXT
);
CREATE INDEX idx_audit_logs_entity ON audit_logs(entity_type, entity_id, action_at DESC);

CREATE TABLE backup_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    backup_type VARCHAR(20) NOT NULL CHECK (backup_type IN ('AUTOMATIC','MANUAL')),
    storage_key TEXT NOT NULL,
    size_bytes BIGINT,
    checksum_sha256 VARCHAR(64),
    status VARCHAR(20) NOT NULL CHECK (status IN ('SUCCESS','FAILED','VERIFIED')),
    error_message TEXT,
    triggered_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Step 9: staff master history and dedicated ledger accounts.
ALTER TABLE order_bookers ADD COLUMN IF NOT EXISTS joining_date DATE;
ALTER TABLE order_bookers ADD COLUMN IF NOT EXISTS leaving_date DATE;
ALTER TABLE order_bookers ADD COLUMN IF NOT EXISTS ledger_account_id INT REFERENCES chart_of_accounts(id);
ALTER TABLE salesmen ADD COLUMN IF NOT EXISTS joining_date DATE;
ALTER TABLE salesmen ADD COLUMN IF NOT EXISTS leaving_date DATE;
ALTER TABLE salesmen ADD COLUMN IF NOT EXISTS ledger_account_id INT REFERENCES chart_of_accounts(id);
ALTER TABLE journal_lines DROP CONSTRAINT IF EXISTS journal_lines_party_type_check;
ALTER TABLE journal_lines ADD CONSTRAINT journal_lines_party_type_check CHECK (party_type IN ('CUSTOMER','VENDOR','SALESMAN','ORDER_BOOKER','CASH_BANK'));

-- STEP135: report-performance indexes (also created by migration 046).
CREATE INDEX IF NOT EXISTS idx_sales_returns_invoice_date_posted
  ON sales_returns(original_invoice_id, return_date) WHERE status = 'POSTED';
CREATE INDEX IF NOT EXISTS idx_purchase_returns_invoice_date_posted
  ON purchase_returns(original_purchase_id, return_date) WHERE status = 'POSTED';
CREATE INDEX IF NOT EXISTS idx_customer_alloc_invoice_receipt_active
  ON customer_payment_allocations(sales_invoice_id, customer_receipt_id) WHERE is_reversed = FALSE;
CREATE INDEX IF NOT EXISTS idx_vendor_alloc_purchase_payment_active
  ON vendor_payment_allocations(purchase_invoice_id, vendor_payment_id) WHERE is_reversed = FALSE;
CREATE INDEX IF NOT EXISTS idx_customer_receipts_posted_date
  ON customer_receipts(receipt_date, id) WHERE status = 'POSTED';
CREATE INDEX IF NOT EXISTS idx_vendor_payments_posted_date
  ON vendor_payments(payment_date, id) WHERE status = 'POSTED';
CREATE INDEX IF NOT EXISTS idx_journal_entries_posted_date
  ON journal_entries(entry_date, id) WHERE status = 'POSTED';
CREATE INDEX IF NOT EXISTS idx_journal_lines_party_account_journal
  ON journal_lines(party_type, party_id, gl_account_id, journal_id)
  WHERE party_type IN ('CUSTOMER', 'VENDOR');

-- STEP4033-4042: ensure fresh installs and desktop startup provision persistent login throttling.
CREATE TABLE IF NOT EXISTS public.login_attempt_limits (
  key_hash CHAR(64) PRIMARY KEY,
  window_started_at TIMESTAMPTZ NOT NULL,
  attempt_count INTEGER NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
  blocked_until TIMESTAMPTZ NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS login_attempt_limits_updated_at_idx
  ON public.login_attempt_limits (updated_at);
