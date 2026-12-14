import { withRequestDatabaseMode } from '@/lib/database-mode-session';
import { NextRequest, NextResponse } from 'next/server';
import { pool, withTransaction } from '@/lib/db';
import { hashPassword, getSessionUser, AuthError } from '@/lib/auth';

const MODULES = ['customers','vendors','order-bookers','salesmen','vehicles','inventory','stock-operations','sales','sales-returns','purchases','purchase-returns','cash-bank','cash-book','daily-cash-closing','cash-adjustments','advance-adjustments','salesman-settlements','bank-reconciliation','cheques','receipts','payments','ageing','dsr','expenses','trial-balance','balance-sheet','general-ledger','journal-vouchers','profit-loss','reports','audit','settings'] as const;
const ACTIONS = ['view','create','edit','approve','reverse'] as const;
type Action = typeof ACTIONS[number];
function fail(error: unknown) { const status = error instanceof AuthError ? error.status : 400; return NextResponse.json({ error: error instanceof Error ? error.message : 'User request failed.' }, { status }); }
async function requireSuperAdmin() { const user = await getSessionUser(); if (!user) throw new AuthError('Unauthenticated.',401); if (user.roleCode !== 'SUPER_ADMIN') throw new AuthError('Only Super Admin can manage employee login accounts and permissions.',403); return user; }
function normalizePermissions(input: unknown) {
  if (!Array.isArray(input)) throw new Error('Permission list is required.');
  return input.map((item:any) => {
    const module = String(item?.module || ''); if (!(MODULES as readonly string[]).includes(module)) throw new Error(`Invalid module: ${module}`);
    const p: Record<Action,boolean> = {view:false,create:false,edit:false,approve:false,reverse:false};
    for (const a of ACTIONS) p[a] = item?.[a] === true;
    if ((p.create || p.edit || p.approve || p.reverse) && !p.view) throw new Error(`${module}: View permission is required before other permissions.`);
    return {module,...p};
  });
}
async function GETImpl() {
  try {
    await requireSuperAdmin();
    const [users,roles] = await Promise.all([
      pool.query(`SELECT u.id,u.full_name,u.username,u.role_id,r.code AS role_code,u.preferred_lang,u.can_give_discount,u.is_active,u.created_at FROM users u JOIN roles r ON r.id=u.role_id ORDER BY u.created_at DESC`),
      pool.query(`SELECT id,code,name FROM roles ORDER BY CASE WHEN code='SUPER_ADMIN' THEN 0 ELSE 1 END,name`)
    ]);
    const ids = users.rows.map((u:any)=>u.id);
    const perms = ids.length ? await pool.query(`SELECT user_id,module_code,can_view,can_create,can_edit,can_approve,can_reverse FROM user_permissions WHERE user_id=ANY($1::uuid[])`,[ids]) : {rows:[]};
    const byUser = new Map<string,any[]>();
    for (const p of perms.rows) { const list=byUser.get(p.user_id)||[]; list.push({module:p.module_code,view:p.can_view,create:p.can_create,edit:p.can_edit,approve:p.can_approve,reverse:p.can_reverse}); byUser.set(p.user_id,list); }
    return NextResponse.json({users:users.rows.map((u:any)=>({...u,permissions:byUser.get(u.id)||[]})),roles:roles.rows,modules:MODULES,actions:ACTIONS});
  } catch(e) { return fail(e); }
}
async function POSTImpl(req: NextRequest) {
  try {
    await requireSuperAdmin(); const b=await req.json();
    const fullName=String(b.fullName||'').trim(), username=String(b.username||'').trim().toLowerCase(), password=String(b.password||'');
    const roleId=Number(b.roleId); const lang=b.preferredLang==='ur'?'ur':'en';
    if (!fullName || fullName.length>150) throw new Error('Full name is required (maximum 150 characters).');
    if (!/^[a-zA-Z0-9._-]{3,80}$/.test(username)) throw new Error('Username must be 3–80 characters and use letters, numbers, dot, underscore or hyphen.');
    if (password.length<10 || password.length>200) throw new Error('Password must be at least 10 characters.');
    if (!Number.isInteger(roleId)) throw new Error('Select a valid role.');
    const permissions=normalizePermissions(b.permissions||[]); const passwordHash=await hashPassword(password);
    const created=await withTransaction(async client=>{
      const role=await client.query('SELECT code FROM roles WHERE id=$1',[roleId]); if(!role.rows.length) throw new Error('Selected role does not exist.'); if(role.rows[0].code==='SUPER_ADMIN') throw new AuthError('A second Super Admin login cannot be created. The primary Super Admin must manage all employee accounts.',403);
      const inserted=await client.query(`INSERT INTO users(full_name,username,password_hash,role_id,preferred_lang,can_give_discount) VALUES($1,$2,$3,$4,$5,$6) RETURNING id,full_name,username,role_id,preferred_lang,can_give_discount,is_active`,[fullName,username,passwordHash,roleId,lang,b.canGiveDiscount===true]);
      for(const p of permissions) await client.query(`INSERT INTO user_permissions(user_id,module_code,can_view,can_create,can_edit,can_approve,can_reverse) VALUES($1,$2,$3,$4,$5,$6,$7)`,[inserted.rows[0].id,p.module,p.view,p.create,p.edit,p.approve,p.reverse]);
      return {...inserted.rows[0],role_code:role.rows[0].code,permissions};
    });
    return NextResponse.json({user:created},{status:201});
  } catch(e) { return fail(e); }
}
async function PATCHImpl(req: NextRequest) {
  try {
    const actor=await requireSuperAdmin(); const b=await req.json(); const id=String(b.id||'');
    if(!id) throw new Error('User ID is required.');
    if(b.isActive!==undefined && typeof b.isActive!=='boolean') throw new Error('Invalid active status.');
    if(id===actor.userId && b.isActive===false) throw new Error('You cannot deactivate your own active Super Admin account.');
    const permissions=b.permissions===undefined?null:normalizePermissions(b.permissions);
    const password= b.password===undefined ? null : String(b.password);
    if(password!==null && (password.length<10 || password.length>200)) throw new Error('New password must be at least 10 characters.');
    const hash=password===null?null:await hashPassword(password);
    const result=await withTransaction(async client=>{
      const current=await client.query(`SELECT u.id,u.is_active,u.session_version,r.code FROM users u JOIN roles r ON r.id=u.role_id WHERE u.id=$1 FOR UPDATE OF u`,[id]); if(!current.rows.length) throw new Error('User not found.');
      if(b.isActive===false && current.rows[0].code==='SUPER_ADMIN') { const n=await client.query(`SELECT count(*)::int AS n FROM users u JOIN roles r ON r.id=u.role_id WHERE r.code='SUPER_ADMIN' AND u.is_active=true`); if(n.rows[0].n<=1) throw new Error('The last active Super Admin cannot be deactivated.'); }
      if(current.rows[0].code==='SUPER_ADMIN' && permissions) throw new AuthError('Super Admin permissions are fixed and cannot be edited.',403);
      // Revoke all existing sessions whenever credentials or active status changes.
      // A deactivate-then-reactivate cycle must not resurrect an old JWT.
      if(b.isActive!==undefined || hash) {
        await client.query(
          `UPDATE users
           SET is_active=COALESCE($2,is_active),
               password_hash=COALESCE($3,password_hash),
               session_version=session_version + CASE
                 WHEN ($2::boolean IS NOT NULL AND is_active IS DISTINCT FROM $2::boolean) OR $3::text IS NOT NULL THEN 1
                 ELSE 0
               END,
               updated_at=NOW()
           WHERE id=$1`,
          [id,b.isActive===undefined?null:b.isActive,hash]
        );
      }
      if(permissions) { await client.query('DELETE FROM user_permissions WHERE user_id=$1',[id]); for(const p of permissions) await client.query(`INSERT INTO user_permissions(user_id,module_code,can_view,can_create,can_edit,can_approve,can_reverse) VALUES($1,$2,$3,$4,$5,$6,$7)`,[id,p.module,p.view,p.create,p.edit,p.approve,p.reverse]); }
      const u=await client.query(`SELECT u.id,u.full_name,u.username,u.is_active,r.code AS role_code FROM users u JOIN roles r ON r.id=u.role_id WHERE u.id=$1`,[id]); return u.rows[0];
    });
    return NextResponse.json({user:result});
  } catch(e) { return fail(e); }
}

export const GET = withRequestDatabaseMode(GETImpl);
export const POST = withRequestDatabaseMode(POSTImpl);
export const PATCH = withRequestDatabaseMode(PATCHImpl);
