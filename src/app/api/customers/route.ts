import { NextRequest, NextResponse } from "next/server";
import { verifySessionToken, SESSION_COOKIE_NAME, roleHasPermission, type ErpRole } from "@/lib/auth";
import { getDbPool } from "@/lib/db";
import { z } from "zod";

export const runtime = "nodejs";

const customerViewRoles: readonly ErpRole[] = ["SuperAdmin", "Admin", "Accounts", "Salesman"];
const customerWriteRoles: readonly ErpRole[] = ["SuperAdmin", "Admin", "Accounts"];

async function getAuthorizedRole(request: NextRequest, allowed: readonly ErpRole[]) {
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return { response: NextResponse.json({ error: "Authentication required." }, { status: 401 }) };
  try {
    const claims = await verifySessionToken(token);
    if (!roleHasPermission(claims.role, allowed)) {
      return { response: NextResponse.json({ error: "Permission denied." }, { status: 403 }) };
    }
    return { role: claims.role };
  } catch {
    return { response: NextResponse.json({ error: "Invalid or expired session." }, { status: 401 }) };
  }
}

export async function GET(request: NextRequest) {
  const auth = await getAuthorizedRole(request, customerViewRoles);
  if (auth.response) return auth.response;

  const query = request.nextUrl.searchParams.get("q")?.trim().slice(0, 100) ?? "";
  try {
    const result = await getDbPool().query(
      `SELECT id, customer_code, customer_name, mobile_number, address,
              opening_balance, credit_limit, advance_balance, remarks, is_active,
              created_at, updated_at
       FROM customers
       WHERE ($1 = '' OR customer_code ILIKE $2 OR customer_name ILIKE $2 OR mobile_number ILIKE $2)
       ORDER BY customer_name ASC
       LIMIT 250`,
      [query, `%${query}%`],
    );
    return NextResponse.json({ customers: result.rows });
  } catch (error) {
    console.error("Customers GET failed:", error);
    return NextResponse.json({ error: "Customer service unavailable." }, { status: 503 });
  }
}

const createCustomerSchema = z.object({
  customerCode: z.string().trim().min(1).max(40),
  customerName: z.string().trim().min(1).max(200),
  mobileNumber: z.string().trim().max(30).optional().default(""),
  address: z.string().trim().max(5000).optional().default(""),
  openingBalance: z.number().finite().min(-999999999999).max(999999999999).optional().default(0),
  creditLimit: z.number().finite().min(0).max(999999999999).optional().default(0),
  remarks: z.string().trim().max(5000).optional().default(""),
});

export async function POST(request: NextRequest) {
  const auth = await getAuthorizedRole(request, customerWriteRoles);
  if (auth.response) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }
  const parsed = createCustomerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid customer data.", details: parsed.error.flatten() }, { status: 400 });
  }

  const customer = parsed.data;
  try {
    const result = await getDbPool().query(
      `INSERT INTO customers
        (customer_code, customer_name, mobile_number, address, opening_balance, credit_limit, remarks)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id, customer_code, customer_name, mobile_number, address,
                 opening_balance, credit_limit, advance_balance, remarks, is_active,
                 created_at, updated_at`,
      [customer.customerCode, customer.customerName, customer.mobileNumber || null, customer.address || null,
       customer.openingBalance, customer.creditLimit, customer.remarks || null],
    );
    return NextResponse.json({ customer: result.rows[0] }, { status: 201 });
  } catch (error) {
    const pgError = error as { code?: string };
    if (pgError.code === "23505") {
      return NextResponse.json({ error: "Customer code already exists." }, { status: 409 });
    }
    console.error("Customers POST failed:", error);
    return NextResponse.json({ error: "Customer service unavailable." }, { status: 503 });
  }
}
