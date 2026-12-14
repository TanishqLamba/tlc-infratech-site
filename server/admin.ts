import { Router, type NextFunction, type Request, type Response } from 'express';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/**
 * Owner-only account management. Creating a staff or customer account needs the
 * Supabase service role key, so it never runs in the browser.
 *
 * Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY on the server. Without them
 * these routes answer 503 and the preview build keeps its on-device fallback.
 */

const SUPABASE_URL = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
const SERVICE_KEY = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
const configured = Boolean(SUPABASE_URL && SERVICE_KEY);

let admin: SupabaseClient | null = null;
const adminClient = () => {
  if (!configured) return null;
  if (!admin) {
    admin = createClient(SUPABASE_URL, SERVICE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return admin;
};

class AdminError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

const asyncRoute =
  (fn: (req: Request, res: Response) => Promise<unknown>) => (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res)).catch(next);
  };

const bearer = (req: Request): string => {
  const header = req.headers.authorization || '';
  if (!header.toLowerCase().startsWith('bearer ')) throw new AdminError(401, 'Sign in again.');
  return header.slice(7).trim();
};

/** The caller must hold a real Supabase session with the owner role. */
async function requireOwner(req: Request) {
  const client = adminClient();
  if (!client) throw new AdminError(503, 'Server admin keys are not set. Add SUPABASE_SERVICE_ROLE_KEY.');
  const token = bearer(req);
  const { data: userData, error } = await client.auth.getUser(token);
  if (error || !userData.user) throw new AdminError(401, 'Your session has expired. Sign in again.');
  const { data: profile } = await client.from('profiles').select('role, active').eq('id', userData.user.id).maybeSingle();
  if (!profile || profile.role !== 'owner' || profile.active === false) {
    throw new AdminError(403, 'Owner access required.');
  }
  return { client, ownerId: userData.user.id };
}

const text = (value: unknown, max: number): string =>
  String(value ?? '')
    .replace(/<[^>]*>/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const adminRouter = Router();

adminRouter.get(
  '/team',
  asyncRoute(async (req, res) => {
    const { client } = await requireOwner(req);
    const { data, error } = await client
      .from('profiles')
      .select('id, email, name, phone, role, active, created_at')
      .order('created_at', { ascending: true });
    if (error) throw new AdminError(400, error.message);
    res.json({ ok: true, people: data ?? [] });
  }),
);

adminRouter.post(
  '/team',
  asyncRoute(async (req, res) => {
    const { client } = await requireOwner(req);
    const role = String(req.body?.role ?? 'staff');
    if (!['staff', 'customer'].includes(role)) throw new AdminError(400, 'Choose staff or customer.');
    const name = text(req.body?.name, 80);
    const email = text(req.body?.email, 160).toLowerCase();
    const phone = text(req.body?.phone, 24);
    const password = String(req.body?.password ?? '');
    if (name.length < 2) throw new AdminError(400, 'Enter a full name.');
    if (!EMAIL.test(email)) throw new AdminError(400, 'Enter a valid email address.');
    if (password.length < 8) throw new AdminError(400, 'Password needs at least 8 characters.');

    const { data: created, error } = await client.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { name, phone },
    });
    if (error || !created.user) throw new AdminError(400, error?.message ?? 'Could not create the account.');

    const { error: profileError } = await client
      .from('profiles')
      .upsert({ id: created.user.id, email, name, phone, role, active: true });
    if (profileError) {
      await client.auth.admin.deleteUser(created.user.id);
      throw new AdminError(400, profileError.message);
    }
    res.json({ ok: true, id: created.user.id });
  }),
);

adminRouter.patch(
  '/team/:id',
  asyncRoute(async (req, res) => {
    const { client } = await requireOwner(req);
    const id = String(req.params.id);
    const patch: Record<string, unknown> = {};
    if (req.body?.name !== undefined) patch.name = text(req.body.name, 80);
    if (req.body?.phone !== undefined) patch.phone = text(req.body.phone, 24);
    if (req.body?.active !== undefined) patch.active = Boolean(req.body.active);
    if (req.body?.role !== undefined) {
      const role = String(req.body.role);
      if (!['customer', 'staff', 'owner'].includes(role)) throw new AdminError(400, 'Unknown role.');
      patch.role = role;
    }
    if (Object.keys(patch).length === 0) throw new AdminError(400, 'Nothing to change.');
    const { error } = await client.from('profiles').update(patch).eq('id', id);
    if (error) throw new AdminError(400, error.message);
    res.json({ ok: true });
  }),
);

adminRouter.delete(
  '/team/:id',
  asyncRoute(async (req, res) => {
    const { client, ownerId } = await requireOwner(req);
    const id = String(req.params.id);
    if (id === ownerId) throw new AdminError(400, 'You cannot remove your own owner account.');
    const { error } = await client.auth.admin.deleteUser(id);
    if (error) throw new AdminError(400, error.message);
    res.json({ ok: true });
  }),
);

adminRouter.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
  const status = error instanceof AdminError ? error.status : 500;
  const message = error instanceof Error ? error.message : 'Admin request failed.';
  if (status >= 500) console.error('[admin]', message);
  res.status(status).json({ error: message });
});
