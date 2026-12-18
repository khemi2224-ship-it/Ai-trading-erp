import { withRequestDatabaseMode } from '@/lib/database-mode-session';
import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db';
import { requirePermission, AuthError } from '@/lib/auth';
import { reverseVendorPayment } from '@/services/paymentReversal.service';
async function POSTImpl(req:NextRequest,{params}:{params:Promise<{id:string}>}) {
  try {
    const user=await requirePermission('payments','reverse'); const {id}=await params; const body=await req.json();
    const result=await reverseVendorPayment(pool,{sourceId:id,reversalDate:String(body.reversalDate||''),reason:String(body.reason||''),userId:user.userId});
    return NextResponse.json({reversal:result});
  } catch(error) { const status=error instanceof AuthError?error.status:400; return NextResponse.json({error:error instanceof Error?error.message:'Supplier payment reversal failed.'},{status}); }
}

export const POST = withRequestDatabaseMode(POSTImpl);
