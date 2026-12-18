import { withRequestDatabaseMode } from '@/lib/database-mode-session';
import { NextRequest, NextResponse } from 'next/server';
import { requirePermission, AuthError } from '@/lib/auth';
import { getAgeingReport } from '@/services/reports.service';
async function GETImpl(req:NextRequest){try{await requirePermission('ageing','view');const party=(req.nextUrl.searchParams.get('party')||'CUSTOMER').toUpperCase();if(party!=='CUSTOMER'&&party!=='VENDOR')throw new Error('party must be CUSTOMER or VENDOR.');return NextResponse.json(await getAgeingReport(req.nextUrl.searchParams.get('asOf'),party));}catch(e){const status=e instanceof AuthError?e.status:400;return NextResponse.json({error:e instanceof Error?e.message:'Unable to load ageing.'},{status});}}

export const GET = withRequestDatabaseMode(GETImpl);
