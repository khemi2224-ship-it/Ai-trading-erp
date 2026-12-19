import { NextRequest, NextResponse } from "next/server";
import { verifySessionToken, SESSION_COOKIE_NAME, roleHasPermission, type ErpRole } from "@/lib/auth";
import { getDbPool } from "@/lib/db";
import { z } from "zod";

export const runtime = "nodejs";

const writeRoles: readonly ErpRole[] = ["SuperAdmin", "Admin", "Accounts"];

async function authorize(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try {
    const claims = await verifySessionToken(token);
    if (!roleHasPermission(claims.role, writeRoles)) {
      return NextResponse.json({ error: "Permission denied." }, { status: 403 });
    }
    return null;
  } catch {
    return NextResponse.json({ error: "Invalid or expired session." }, { status: 401 });
  }
}

const updateSchema = z.object({
  customerName: z.string().trim().min(1).max(200).optional(),
  mobileNumber: z.string().trim().max(30).nullable().optional(),
  address: z.string().trim().max(5000).nullable().optional(),
  openingBalance: z.number().finite().min(-999999999999).max(999999999999).optional(),
  creditLimit: z.number().finite().min(0).max(999999999999).optional(),
  advanceBalance: z.number().finite().min(0).max(999999999999).optional(),
  remarks: z.string().trim().max(5000).nullable().optional(),
  isActive: z.boolean().optional(),
}).refine(data => Object.keys(data).length > 0, { message: "At least one field is required." });

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const denied = await authorize(request);
  if (denied) return denied;

  const { id } = await context.params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
    return NextResponse.json({ error: "Invalid customer ID." }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid customer update.", details: parsed.error.flatten() }, { status: 400 });
  }

  const d = parsed.data;
  try {
    const result = await getDbPool().query(
      `UPDATE customers SET
        customer_name = COALESCE($2, customer_name),
        mobile_number = CASE WHEN $3::boolean THEN $4 ELSE mobile_number END,
        address = CASE WHEN $5::boolean THEN $6 ELSE address END,
        opening_balance = COALESCE($7, opening_balance),
        credit_limit = COALESCE($8, credit_limit),
        advance_balance = COALESCE($9, advance_balance),
        remarks = CASE WHEN $10::boolean THEN $11 ELSE remarks END,
        is_active = COALESCE($12, is_active),
        updated_at = NOW()
       WHERE id = $1
       RETURNING id, customer_code, customer_name, mobile_number, address,
                 opening_balance, credit_limit, advance_balance, remarks, is_active,
                 created_at, updated_at`,
      [id, d.customerName ?? null, d.mobileNumber !== undefined, d.mobileNumber ?? null,
       d.address !== undefined, d.address ?? null, d.openingBalance ?? null, d.creditLimit ?? null,
       d.advanceBalance ?? null, d.remarks !== undefined, d.remarks ?? null, d.isActive ?? null],
    );
    if (!result.rows[0]) return NextResponse.json({ error: "Customer not found." }, { status: 404 });
    return NextResponse.json({ customer: result.rows[0] });
  } catch (error) {
    console.error("Customers PATCH failed:", error);
    return NextResponse.json({ error: "Customer service unavailable." }, { status: 503 });
  }
}
