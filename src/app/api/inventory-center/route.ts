import {NextRequest,NextResponse} from "next/server";
import {verifySessionToken,SESSION_COOKIE_NAME,roleHasPermission,type ErpRole} from "@/lib/auth";
import {getDbPool} from "@/lib/db";
export const runtime="nodejs";
const roles:readonly ErpRole[]=["SuperAdmin","Admin","Accounts","Warehouse"];
export async function GET(request:NextRequest){const token=request.cookies.get(SESSION_COOKIE_NAME)?.value;if(!token)return NextResponse.json({error:"Authentication required."},{status:401});let claims;try{claims=await verifySessionToken(token)}catch{return NextResponse.json({error:"Invalid or expired session."},{status:401})}if(!roleHasPermission(claims.role,roles))return NextResponse.json({error:"Permission denied."},{status:403});
const from=request.nextUrl.searchParams.get("dateOpen"),to=request.nextUrl.searchParams.get("dateClosed"),q=request.nextUrl.searchParams.get("q")?.trim().slice(0,100)??"",warehouse=request.nextUrl.searchParams.get("warehouse")??"";
const validDate=(value:string|null)=>{if(!value)return true;if(!/^\\d{4}-\\d{2}-\\d{2}$/.test(value))return false;const parsed=new Date(value+"T00:00:00.000Z");return !Number.isNaN(parsed.getTime())&&parsed.toISOString().slice(0,10)===value};if(!validDate(from)||!validDate(to))return NextResponse.json({error:"Dates must be valid calendar dates in YYYY-MM-DD format."},{status:400});
try{const result=await getDbPool().query(`SELECT p.id,p.product_code,p.product_name,p.unit_id,u.name AS unit_name,p.purchase_rate,p.sale_rate,p.avg_cost_rate,p.is_active,w.id warehouse_id,w.code warehouse_code,w.name warehouse_name,COALESCE(ws.qty_saleable,0) qty_saleable,COALESCE(ws.qty_damaged,0) qty_damaged
FROM products p JOIN units u ON u.id=p.unit_id LEFT JOIN warehouse_stock ws ON ws.product_id=p.id LEFT JOIN warehouses w ON w.id=ws.warehouse_id
WHERE ($1='' OR p.product_code ILIKE $2 OR p.product_name ILIKE $2) AND ($3='' OR w.id::text=$3) ORDER BY p.product_name,w.name NULLS FIRST LIMIT 1000`,[q,`%${q}%`,warehouse]);return NextResponse.json({items:result.rows},{headers:{"Cache-Control":"no-store"}})}catch(e){console.error("Inventory center GET",e);return NextResponse.json({error:"Inventory center unavailable."},{status:503})}}
