import { NextRequest, NextResponse } from "next/server";
import { verifySessionToken, SESSION_COOKIE_NAME, roleHasPermission, type ErpRole } from "@/lib/auth";
import { getDbPool } from "@/lib/db";
import { z } from "zod";

export const runtime = "nodejs";

const vendorViewRoles: readonly ErpRole[] = ["SuperAdmin", "Admin", "Accounts", "Salesman"];
const vendorWriteRoles: readonly ErpRole[] = ["SuperAdmin", "Admin", "Accounts"];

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
  const auth = await getAuthorizedRole(request, vendorViewRoles);
  if (auth.response) return auth.response;

  const query = request.nextUrl.searchParams.get("q")?.trim().slice(0, 100) ?? "";
  try {
    const result = await getDbPool().query(
      `SELECT id, vendor_code, vendor_name, mobile_number, address,
              opening_balance, advance_balance, remarks, is_active,
              created_at, updated_at
       FROM vendors
       WHERE ($1 = '' OR vendor_code ILIKE $2 OR vendor_name ILIKE $2 OR mobile_number ILIKE $2 OR address ILIKE $2 OR remarks ILIKE $2)
       ORDER BY vendor_name ASC
       LIMIT 250`,
      [query, `%${query}%`],
    );
    return NextResponse.json({ vendors: result.rows });
  } catch (error) {
    console.error("Vendors GET failed:", error);
    return NextResponse.json({ error: "Vendor service unavailable." }, { status: 503 });
  }
}

const createVendorSchema = z.object({
  vendorCode: z.string().trim().min(1).max(40),
  vendorName: z.string().trim().min(1).max(200),
  mobileNumber: z.string().trim().max(30).optional().default(""),
  address: z.string().trim().max(5000).optional().default(""),
  openingBalance: z.number().finite().min(-999999999999).max(999999999999).optional().default(0),
  advanceBalance: z.number().finite().min(0).max(999999999999).optional().default(0),
  remarks: z.string().trim().max(5000).optional().default(""),
});

export async function POST(request: NextRequest) {
  const auth = await getAuthorizedRole(request, vendorWriteRoles);
  if (auth.response) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }
  const parsed = createVendorSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid vendor data.", details: parsed.error.flatten() }, { status: 400 });
  }

  const vendor = parsed.data;
  try {
    const result = await getDbPool().query(
      `INSERT INTO vendors
        (vendor_code, vendor_name, mobile_number, address, opening_balance, advance_balance, remarks)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id, vendor_code, vendor_name, mobile_number, address,
                 opening_balance, advance_balance, remarks, is_active,
                 created_at, updated_at`,
      [vendor.vendorCode, vendor.vendorName, vendor.mobileNumber || null, vendor.address || null,
       vendor.openingBalance, vendor.advanceBalance, vendor.remarks || null],
    );
    return NextResponse.json({ vendor: result.rows[0] }, { status: 201 });
  } catch (error) {
    const pgError = error as { code?: string };
    if (pgError.code === "23505") {
      return NextResponse.json({ error: "Vendor code already exists." }, { status: 409 });
    }
    console.error("Vendors POST failed:", error);
    return NextResponse.json({ error: "Vendor service unavailable." }, { status: 503 });
  }
}
