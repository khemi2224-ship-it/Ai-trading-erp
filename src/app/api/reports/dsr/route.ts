import { withRequestDatabaseMode } from '@/lib/database-mode-session';
import { NextRequest, NextResponse } from 'next/server';
import { requirePermission, AuthError } from '@/lib/auth';
import { getDsrReport } from '@/services/reports.service';
async function GETImpl(req:NextRequest){try{await requirePermission('dsr','view');const data=await getDsrReport(req.nextUrl.searchParams.get('date'),req.nextUrl.searchParams.get('orderBookerId'));return NextResponse.json(data);}catch(e){const status=e instanceof AuthError?e.status:400;return NextResponse.json({error:e instanceof Error?e.message:'Unable to load DSR.'},{status});}}

export const GET = withRequestDatabaseMode(GETImpl);
