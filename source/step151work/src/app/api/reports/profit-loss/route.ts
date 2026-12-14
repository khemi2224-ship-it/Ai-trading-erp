import { withRequestDatabaseMode } from '@/lib/database-mode-session';
import { NextRequest, NextResponse } from 'next/server';
import { requirePermission, AuthError } from '@/lib/auth';
import { getProfitLossReport } from '@/services/reports.service';
async function GETImpl(req:NextRequest){try{await requirePermission('profit-loss','view');return NextResponse.json(await getProfitLossReport(req.nextUrl.searchParams.get('from'),req.nextUrl.searchParams.get('to')));}catch(e){const status=e instanceof AuthError?e.status:400;return NextResponse.json({error:e instanceof Error?e.message:'Unable to load Profit & Loss.'},{status});}}

export const GET = withRequestDatabaseMode(GETImpl);
