import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type {
  CartLine,
  DeliveryLog,
  DeliveryStage,
  EventKind,
  Material,
  Order,
  OrderEvent,
  OrderItem,
  Payment,
  Profile,
  Role,
  UnitKey,
} from './types';
import { OWNER_EMAIL, SEED_MATERIALS } from './seed';

const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? '';
const SUPABASE_KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? '';
export const isSupabaseMode = Boolean(SUPABASE_URL && SUPABASE_KEY);

export const supabase: SupabaseClient | null = isSupabaseMode
  ? createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, autoRefreshToken: true } })
  : null;

export const MODE_LABEL = isSupabaseMode ? 'Connected' : 'Preview · on-device';

/** Google sign in. The browser comes back to this page with a session. */
export async function signInWithGoogle(): Promise<void> {
  if (!supabase) throw new Error('Google sign in needs the live site.');
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: `${window.location.origin}/orders`,
      queryParams: { prompt: 'select_account' },
    },
  });
  if (error) throw new Error(error.message);
}

/** UPI collection details shown at checkout. Owner can override them in the console. */
export const DEFAULT_UPI = {
  upi_id: '7495014798@fam',
  payee: 'TLC INFRATECH',
  note: 'Add the order code in the UPI note.',
};
export const RETENTION_YEARS = 10;

const K = {
  users: 'tlc.users.v1',
  session: 'tlc.session.v1',
  materials: 'tlc.materials.v1',
  orders: 'tlc.orders.v1',
  cart: 'tlc.cart.v1',
  pending: 'tlc.pending.v1',
  reset: 'tlc.reset.v1',
  ownerHash: 'tlc.owner.hash.v1',
  settings: 'tlc.settings.v1',
};

type LocalUser = Profile & { password_hash: string; verified: boolean };
export type LocalPerson = Profile;
type Pending = { email: string; mode: 'server' | 'local'; code?: string; expires?: number };

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full or blocked — app keeps working in memory */
  }
}

export async function hashPassword(password: string): Promise<string> {
  const data = new TextEncoder().encode(`tlc::${password}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

const uid = (): string =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;

export const TAX_RATE = 0.18;
export const FREE_DELIVERY_ABOVE = 15000;
export const DELIVERY_FEE = 450;

export const charges = (subtotal: number) => {
  const gst = Math.round(subtotal * TAX_RATE * 100) / 100;
  const delivery = subtotal === 0 || subtotal >= FREE_DELIVERY_ABOVE ? 0 : DELIVERY_FEE;
  return { gst, delivery, total: Math.round((subtotal + gst + delivery) * 100) / 100 };
};

export interface PricedLine {
  material_id: string;
  name: string;
  unit: UnitKey;
  qty: number;
  unit_price: number;
  line_total: number;
}

export function priceLines(materials: Material[], lines: CartLine[]) {
  const items: PricedLine[] = [];
  for (const line of lines) {
    const material = materials.find((m) => m.id === line.materialId);
    if (!material) continue;
    const unit = material.units.find((u) => u.key === line.unit);
    if (!unit) continue;
    const unitPrice = Math.round(material.price * unit.factor * 100) / 100;
    const lineTotal = Math.round(unitPrice * line.qty * 100) / 100;
    items.push({
      material_id: material.id,
      name: material.name,
      unit: unit.key,
      qty: line.qty,
      unit_price: unitPrice,
      line_total: lineTotal,
    });
  }
  const subtotal = Math.round(items.reduce((sum, i) => sum + i.line_total, 0) * 100) / 100;
  return { items, subtotal, ...charges(subtotal) };
}

export function loadMaterials(): Material[] {
  const stored = read<Material[] | null>(K.materials, null);
  if (!stored || !Array.isArray(stored) || stored.length === 0) {
    write(K.materials, SEED_MATERIALS);
    return SEED_MATERIALS;
  }
  return stored;
}

export function loadCart(): CartLine[] {
  return read<CartLine[]>(K.cart, []);
}

export function loadLocalOrders(): Order[] {
  return read<Order[]>(K.orders, []);
}

export function saveCart(lines: CartLine[]) {
  write(K.cart, lines);
}

function loadUsers(): LocalUser[] {
  return read<LocalUser[]>(K.users, []);
}

function saveUsers(users: LocalUser[]) {
  write(K.users, users);
}

function loadSession(): Profile | null {
  return read<Profile | null>(K.session, null);
}

function saveSession(profile: Profile | null) {
  if (profile) write(K.session, profile);
  else localStorage.removeItem(K.session);
}

const channel: BroadcastChannel | null = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('tlc-sync') : null;
const notifyPeers = () => channel?.postMessage({ at: Date.now() });

export function onPeerSync(handler: () => void): () => void {
  if (!channel) return () => undefined;
  const listener = () => handler();
  channel.addEventListener('message', listener);
  return () => channel.removeEventListener('message', listener);
}

/* ────────────────────────────── API helpers ────────────────────────────── */

async function postJson<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string; message?: string };
  if (!res.ok) throw new Error(data.error || data.message || `Request failed (${res.status})`);
  return data;
}

export interface QuoteResult {
  items: PricedLine[];
  subtotal: number;
  gst: number;
  delivery: number;
  total: number;
  verifiedBy?: 'server' | 'device';
}

export async function requestQuote(materials: Material[], lines: CartLine[]): Promise<QuoteResult> {
  try {
    const data = await postJson<QuoteResult>('/api/orders/quote', {
      items: lines.map((l) => ({ id: l.materialId, unit: l.unit, qty: l.qty })),
    });
    return { ...data, verifiedBy: 'server' };
  } catch {
    return { ...priceLines(materials, lines), verifiedBy: 'device' };
  }
}

/* ────────────────────────────── Auth ────────────────────────────── */

export interface SignupResult {
  needsOtp: true;
  devCode?: string;
  devLink?: string;
}

export async function signUpLocal(input: {
  name: string;
  email: string;
  phone: string;
  password: string;
}): Promise<SignupResult> {
  const email = input.email.trim().toLowerCase();
  const users = loadUsers();
  if (email === OWNER_EMAIL) throw new Error('This email is reserved for the store owner.');
  if (users.some((u) => u.email === email)) throw new Error('An account with this email already exists. Log in instead.');

  const password_hash = await hashPassword(input.password);
  const user: LocalUser = {
    id: uid(),
    email,
    name: input.name.trim(),
    phone: input.phone.trim(),
    role: 'customer',
    created_at: new Date().toISOString(),
    password_hash,
    verified: false,
  };
  saveUsers([...users, user]);

  let pending: Pending;
  let devCode: string | undefined;
  try {
    const res = await postJson<{ ok: boolean; demoCode?: string }>('/api/auth/signup', {
      name: user.name,
      email,
      password: input.password,
    });
    pending = { email, mode: 'server' };
    devCode = res.demoCode;
  } catch {
    const code = String(Math.floor(100000 + Math.random() * 900000));
    pending = { email, mode: 'local', code, expires: Date.now() + 10 * 60 * 1000 };
    devCode = code;
  }
  write(K.pending, pending);
  return { needsOtp: true, devCode };
}

export async function verifyLocalOtp(email: string, code: string): Promise<Profile> {
  const pending = read<Pending | null>(K.pending, null);
  if (!pending || pending.email !== email.trim().toLowerCase()) {
    throw new Error('No pending verification. Create the account again.');
  }
  const entered = code.replace(/\D/g, '');
  if (entered.length !== 6) throw new Error('Enter the 6-digit code.');

  if (pending.mode === 'server') {
    await postJson<{ ok: boolean }>('/api/auth/verify-otp', { email: pending.email, code: entered });
  } else {
    if (!pending.code || pending.code !== entered) throw new Error('That code is not correct. Check the email and retry.');
    if (!pending.expires || pending.expires < Date.now()) throw new Error('That code expired. Request a new one.');
  }

  const users = loadUsers();
  const index = users.findIndex((u) => u.email === pending.email);
  if (index < 0) throw new Error('Account record missing.');
  const updated = { ...users[index], verified: true };
  users[index] = updated;
  saveUsers(users);

  const profile: Profile = {
    id: updated.id,
    email: updated.email,
    name: updated.name,
    phone: updated.phone,
    role: updated.role,
    created_at: updated.created_at,
  };
  saveSession(profile);
  localStorage.removeItem(K.pending);
  return profile;
}

export async function ownerLogin(email: string, password: string): Promise<Profile> {
  const data = await postJson<{ profile: Profile }>('/api/auth/owner-login', {
    email: email.trim().toLowerCase(),
    password,
  });
  if (!data.profile || data.profile.role !== 'owner') throw new Error('Owner access was not granted.');
  saveSession(data.profile);
  return data.profile;
}

export async function loginLocal(email: string, password: string): Promise<Profile> {
  const target = email.trim().toLowerCase();
  if (target === OWNER_EMAIL) throw new Error('Owner sign-in uses the secure server check.');
  const user = loadUsers().find((u) => u.email === target);
  if (!user) throw new Error('No account found with this email.');
  if (!user.verified) throw new Error('Verify your email first. Use the code we sent you.');
  const hash = await hashPassword(password);
  if (hash !== user.password_hash) throw new Error('Password is not correct.');
  const profile: Profile = {
    id: user.id,
    email: user.email,
    name: user.name,
    phone: user.phone,
    role: user.role,
    created_at: user.created_at,
  };
  saveSession(profile);
  return profile;
}

export function logoutLocal() {
  saveSession(null);
  if (supabase) void supabase.auth.signOut();
}

export async function requestResetLocal(email: string): Promise<{ devLink?: string }> {
  const target = email.trim().toLowerCase();
  if (target === OWNER_EMAIL) throw new Error('The owner password changes from the owner console, not here.');
  const user = loadUsers().find((u) => u.email === target);
  if (!user) throw new Error('No account found with this email.');
  try {
    const res = await postJson<{ ok: boolean; demoLink?: string }>('/api/auth/forgot-password', { email: target });
    return { devLink: res.demoLink };
  } catch {
    const token = String(Math.floor(100000 + Math.random() * 900000));
    write(K.reset, { email: target, token, expires: Date.now() + 15 * 60 * 1000 });
    return { devLink: `/reset-password?mode=local&email=${encodeURIComponent(target)}&token=${token}` };
  }
}

export async function resetLocalPassword(email: string, token: string, password: string) {
  const target = email.trim().toLowerCase();
  const record = read<{ email: string; token: string; expires: number } | null>(K.reset, null);
  if (!record || record.email !== target || record.token !== token.trim() || record.expires < Date.now()) {
    throw new Error('This reset code is not valid or has expired.');
  }
  const users = loadUsers();
  const index = users.findIndex((u) => u.email === target);
  if (index < 0) throw new Error('No account found with this email.');
  const hash = await hashPassword(password);
  users[index] = { ...users[index], password_hash: hash, verified: true };
  saveUsers(users);
  localStorage.removeItem(K.reset);
}

export function loadLocalSession(): Profile | null {
  return loadSession();
}

/**
 * Preview mode keeps its own password hashes. When the server (or email link)
 * resets a password, mirror it into this browser so the next sign-in works.
 */
export async function applyLocalPassword(email: string, password: string) {
  const target = email.trim().toLowerCase();
  const users = loadUsers();
  const index = users.findIndex((u) => u.email === target);
  if (index < 0) return;
  users[index] = { ...users[index], password_hash: await hashPassword(password), verified: true };
  saveUsers(users);
}

export function loadPendingVerification(): Pending | null {
  return read<Pending | null>(K.pending, null);
}

/* ────────────────────────────── Supabase mapping ────────────────────────────── */

const mapEvent = (row: Record<string, unknown>): OrderEvent => ({
  id: String(row.id),
  order_id: String(row.order_id),
  actor_id: String(row.actor_id ?? ''),
  actor_name: String(row.actor_name ?? ''),
  actor_role: (row.actor_role as Role | 'system') ?? 'system',
  kind: row.kind as EventKind,
  from_value: String(row.from_value ?? ''),
  to_value: String(row.to_value ?? ''),
  note: String(row.note ?? ''),
  created_at: String(row.created_at),
});

const mapPayment = (row: Record<string, unknown>): Payment => ({
  id: String(row.id),
  order_id: String(row.order_id),
  amount: Number(row.amount ?? 0),
  method: (row.method as Payment['method']) ?? 'upi',
  upi_id: String(row.upi_id ?? ''),
  utr: String(row.utr ?? ''),
  status: (row.status as Payment['status']) ?? 'submitted',
  payer_note: String(row.payer_note ?? ''),
  reviewer_note: String(row.reviewer_note ?? ''),
  submitted_at: String(row.submitted_at ?? ''),
  verified_at: row.verified_at ? String(row.verified_at) : null,
  verified_by_name: String(row.verified_by_name ?? ''),
});

const rowToOrder = (row: Record<string, unknown>): Order => {
  const items = ((row.order_items as Record<string, unknown>[]) || []).map((i) => ({
    id: String(i.id),
    material_id: String(i.material_id),
    name: String(i.name),
    unit: i.unit as UnitKey,
    qty: Number(i.qty),
    unit_price: Number(i.unit_price),
    line_total: Number(i.line_total),
  }));
  const logs = ((row.delivery_logs as Record<string, unknown>[]) || [])
    .map((l) => ({
      id: String(l.id),
      order_id: String(l.order_id),
      stage: l.stage as DeliveryStage,
      note: String(l.note ?? ''),
      vehicle_no: String(l.vehicle_no ?? ''),
      created_at: String(l.created_at),
    }))
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
  const events = ((row.order_events as Record<string, unknown>[]) || [])
    .map(mapEvent)
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
  // A unique order_id makes this a to-one relation, so Supabase returns an object.
  const paymentRows = Array.isArray(row.payments)
    ? (row.payments as Record<string, unknown>[])
    : row.payments
      ? [row.payments as Record<string, unknown>]
      : [];
  const payment = paymentRows.length > 0 ? mapPayment(paymentRows[0]) : null;
  return {
    id: String(row.id),
    code: String(row.code),
    user_id: String(row.user_id),
    customer_name: String(row.customer_name),
    email: String(row.email),
    phone: String(row.phone),
    address: String(row.address),
    city: String(row.city),
    pincode: String(row.pincode),
    notes: String(row.notes ?? ''),
    items,
    subtotal: Number(row.subtotal),
    gst: Number(row.gst),
    delivery: Number(row.delivery),
    total: Number(row.total),
    status: row.status as DeliveryStage,
    payment_status: (row.payment_status as Order['payment_status']) ?? 'unpaid',
    cancelled_at: row.cancelled_at ? String(row.cancelled_at) : null,
    cancel_reason: String(row.cancel_reason ?? ''),
    archived_at: row.archived_at ? String(row.archived_at) : null,
    vehicle_no: String(row.vehicle_no ?? ''),
    driver_name: String(row.driver_name ?? ''),
    driver_phone: String(row.driver_phone ?? ''),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
    logs,
    events,
    payment,
  };
};

export async function fetchSupabaseMaterials(): Promise<Material[]> {
  if (!supabase) return loadMaterials();
  const { data, error } = await supabase.from('materials').select('*').order('created_at', { ascending: true });
  if (error || !data || data.length === 0) return loadMaterials();
  return (data as Record<string, unknown>[]).map((m) => ({
    id: String(m.id),
    name: String(m.name),
    brand: String(m.brand ?? 'TLC Yard'),
    category: (m.category as Material['category']) ?? 'core',
    grade: String(m.grade ?? ''),
    description: String(m.description ?? ''),
    specs: (m.specs as Material['specs']) ?? [],
    price: Number(m.price),
    base_unit: m.base_unit as UnitKey,
    units: (m.units as Material['units']) ?? [],
    stock: Number(m.stock ?? 0),
    image: String(m.image ?? '/images/cement.jpg'),
    min_qty: Number(m.min_qty ?? 1),
    positions: (m.positions as Material['positions']) ?? [],
  }));
}

export async function fetchSupabaseOrders(user: Profile): Promise<Order[]> {
  if (!supabase) return [];
  let query = supabase
    .from('orders')
    .select('*, order_items(*), delivery_logs(*), payments(*), order_events(*)')
    .order('created_at', { ascending: false });
  if (user.role === 'customer') query = query.eq('user_id', user.id);
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return (data || []).map((row) => rowToOrder(row as Record<string, unknown>));
}

export async function insertSupabaseOrder(
  user: Profile,
  input: { name: string; email: string; phone: string; address: string; city: string; pincode: string; notes: string },
  quote: QuoteResult,
  code: string,
): Promise<Order> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const now = new Date().toISOString();
  const { data, error } = await supabase
    .from('orders')
    .insert({
      code,
      user_id: user.id,
      customer_name: input.name,
      email: input.email,
      phone: input.phone,
      address: input.address,
      city: input.city,
      pincode: input.pincode,
      notes: input.notes,
      subtotal: quote.subtotal,
      gst: quote.gst,
      delivery: quote.delivery,
      total: quote.total,
      status: 'waiting',
      vehicle_no: '',
      driver_name: '',
      driver_phone: '',
    })
    .select()
    .single();
  if (error) throw new Error(error.message);
  const orderId = String(data.id);

  const items = quote.items.map((i) => ({
    order_id: orderId,
    material_id: i.material_id,
    name: i.name,
    unit: i.unit,
    qty: i.qty,
    unit_price: i.unit_price,
    line_total: i.line_total,
  }));
  const { error: itemsError } = await supabase.from('order_items').insert(items);
  if (itemsError) throw new Error(itemsError.message);

  // The database adds up the validated lines and writes the invoice itself.
  const { error: invoiceError } = await supabase.rpc('finalize_order', { p_order: orderId });
  if (invoiceError) throw new Error(invoiceError.message);

  await supabase.from('delivery_logs').insert({
    order_id: orderId,
    stage: 'waiting',
    note: 'Order confirmed and queued at TLC Yard, Panipat.',
    vehicle_no: '',
  });

  await supabase.from('order_events').insert({
    order_id: orderId,
    kind: 'created',
    to_value: 'waiting',
    note: 'Order placed from the storefront.',
  });

  return {
    id: orderId,
    code,
    user_id: user.id,
    ...input,
    customer_name: input.name,
    items: quote.items.map((i) => ({ ...i, id: `${orderId}-${i.material_id}` })),
    subtotal: quote.subtotal,
    gst: quote.gst,
    delivery: quote.delivery,
    total: quote.total,
    status: 'waiting',
    payment_status: 'unpaid',
    cancelled_at: null,
    cancel_reason: '',
    archived_at: null,
    vehicle_no: '',
    driver_name: '',
    driver_phone: '',
    created_at: now,
    updated_at: now,
    logs: [],
    events: [],
    payment: null,
  };
}

export async function updateSupabaseStage(
  order: Order,
  stage: DeliveryStage,
  patch: { vehicle_no: string; driver_name: string; driver_phone: string; note: string },
) {
  if (!supabase) throw new Error('Supabase is not configured.');
  const now = new Date().toISOString();
  const { error } = await supabase
    .from('orders')
    .update({
      status: stage,
      vehicle_no: patch.vehicle_no,
      driver_name: patch.driver_name,
      driver_phone: patch.driver_phone,
      updated_at: now,
    })
    .eq('id', order.id);
  if (error) throw new Error(error.message);
  const { error: logError } = await supabase.from('delivery_logs').insert({
    order_id: order.id,
    stage,
    note: patch.note,
    vehicle_no: patch.vehicle_no,
  });
  if (logError) throw new Error(logError.message);
  await supabase.from('order_events').insert({
    order_id: order.id,
    kind: 'status',
    from_value: order.status,
    to_value: stage,
    note: patch.note,
  });
  if (patch.vehicle_no && patch.vehicle_no !== order.vehicle_no) {
    await supabase.from('order_events').insert({
      order_id: order.id,
      kind: 'vehicle',
      from_value: order.vehicle_no,
      to_value: patch.vehicle_no,
      note: patch.driver_name ? `Driver ${patch.driver_name}` : '',
    });
  }
}

export async function upsertSupabaseMaterial(material: Material) {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { error } = await supabase.from('materials').upsert({
    id: material.id,
    name: material.name,
    brand: material.brand,
    category: material.category,
    grade: material.grade,
    description: material.description,
    specs: material.specs,
    price: material.price,
    base_unit: material.base_unit,
    units: material.units,
    stock: material.stock,
    image: material.image,
    min_qty: material.min_qty,
    positions: material.positions ?? [],
  });
  if (error) throw new Error(error.message);
}

export async function deleteSupabaseMaterial(id: string) {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { error } = await supabase.from('materials').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

/* ────────────────────────────── Local order writes ────────────────────────────── */

export function saveLocalOrder(order: Order): Order[] {
  const orders = loadLocalOrders();
  const next = [order, ...orders];
  write(K.orders, next);
  notifyPeers();
  return next;
}

export function persistLocalOrders(orders: Order[]) {
  write(K.orders, orders);
  notifyPeers();
}

export function persistLocalMaterials(materials: Material[]) {
  write(K.materials, materials);
  notifyPeers();
}

export function makeOrderCode(): string {
  const d = new Date();
  const stamp = `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  const rand = String(Math.floor(1000 + Math.random() * 9000));
  return `TLC-${stamp}-${rand}`;
}

export async function sendOrderNotification(payload: {
  to: string;
  customerName: string;
  orderCode: string;
  status: DeliveryStage;
  total: number;
  vehicleNo?: string;
  note?: string;
  kind: 'confirmation' | 'milestone';
}) {
  try {
    await postJson<{ ok: boolean }>('/api/orders/notify', payload);
  } catch {
    /* email is best-effort; the order itself is already committed */
  }
}

/* ────────────────────────────── Payments & audit ────────────────────────────── */

export async function submitSupabaseUtr(order: Order, utr: string, note: string) {
  if (!supabase) throw new Error('Supabase is not configured.');
  const row = {
    utr: utr.trim().toUpperCase(),
    payer_note: note.trim(),
    status: 'submitted' as const,
    method: 'upi' as const,
    upi_id: DEFAULT_UPI.upi_id,
  };
  const existing = order.payment;
  let error = null;
  if (existing) {
    ({ error } = await supabase.from('payments').update(row).eq('id', existing.id));
  } else {
    ({ error } = await supabase.from('payments').insert({ order_id: order.id, ...row }));
    // A payment row may already exist (for example after a rejected reference).
    if (error && /duplicate key|23505/i.test(`${error.code} ${error.message}`)) {
      ({ error } = await supabase.from('payments').update(row).eq('order_id', order.id));
    }
  }
  if (error) throw new Error(error.message);
  await supabase.from('order_events').insert({
    order_id: order.id,
    kind: 'payment',
    to_value: 'submitted',
    note: `UPI reference ${row.utr}`,
  });
}

export async function reviewSupabasePayment(
  order: Order,
  paymentId: string,
  status: 'verified' | 'rejected',
  note: string,
) {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { error } = await supabase.from('payments').update({ status, reviewer_note: note.trim() }).eq('id', paymentId);
  if (error) throw new Error(error.message);
  await supabase.from('order_events').insert({
    order_id: order.id,
    kind: 'payment',
    from_value: order.payment_status,
    to_value: status,
    note: note.trim() || (status === 'verified' ? 'Payment matched in the bank statement.' : 'Reference not found.'),
  });
}

export async function cancelSupabaseOrder(order: Order, reason: string) {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { error } = await supabase
    .from('orders')
    .update({ status: 'cancelled', cancelled_at: new Date().toISOString(), cancel_reason: reason.trim() })
    .eq('id', order.id);
  if (error) throw new Error(error.message);
  await supabase.from('order_events').insert({
    order_id: order.id,
    kind: 'cancel',
    from_value: order.status,
    to_value: 'cancelled',
    note: reason.trim(),
  });
}

export async function archiveSupabaseOrders(ids: string[]) {
  if (!supabase || ids.length === 0) return;
  const { error } = await supabase.from('orders').update({ archived_at: new Date().toISOString() }).in('id', ids);
  if (error) throw new Error(error.message);
}

export async function fetchSupabaseSettings(): Promise<{ upi: typeof DEFAULT_UPI; retentionYears: number }> {
  if (!supabase) return { upi: loadLocalSettings(), retentionYears: RETENTION_YEARS };
  const { data } = await supabase.from('settings').select('key, value');
  const rows = (data as { key: string; value: Record<string, unknown> }[] | null) ?? [];
  const payments = rows.find((r) => r.key === 'payments')?.value ?? {};
  const retention = rows.find((r) => r.key === 'retention')?.value ?? {};
  return {
    upi: {
      upi_id: String(payments.upi_id ?? DEFAULT_UPI.upi_id),
      payee: String(payments.payee ?? DEFAULT_UPI.payee),
      note: String(payments.note ?? DEFAULT_UPI.note),
    },
    retentionYears: Number(retention.years ?? RETENTION_YEARS),
  };
}

export async function saveUpiSettings(upi: typeof DEFAULT_UPI) {
  if (!supabase) {
    write(K.settings, upi);
    notifyPeers();
    return;
  }
  const { error } = await supabase.from('settings').upsert({ key: 'payments', value: upi, updated_at: new Date().toISOString() });
  if (error) throw new Error(error.message);
}

export function loadLocalSettings(): typeof DEFAULT_UPI {
  return { ...DEFAULT_UPI, ...read<Partial<typeof DEFAULT_UPI>>(K.settings, {}) };
}

/* ────────────────────────────── People (owner console) ────────────────────────────── */

async function adminFetch<T>(path: string, init?: RequestInit): Promise<T> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error('Sign in again to manage accounts.');
  const res = await fetch(path, {
    ...init,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
  });
  const json = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(json.error || `Request failed (${res.status})`);
  return json;
}

export async function fetchSupabasePeople(): Promise<Profile[]> {
  const { people } = await adminFetch<{ people: Record<string, unknown>[] }>('/api/admin/team');
  return people.map((p) => ({
    id: String(p.id),
    email: String(p.email),
    name: String(p.name ?? ''),
    phone: String(p.phone ?? ''),
    role: p.role as Role,
    active: p.active !== false,
    created_at: String(p.created_at),
  }));
}

export async function createSupabaseAccount(input: {
  role: 'staff' | 'customer';
  name: string;
  email: string;
  phone: string;
  password: string;
}) {
  await adminFetch('/api/admin/team', { method: 'POST', body: JSON.stringify(input) });
}

export async function patchSupabaseAccount(id: string, patch: { name?: string; phone?: string; active?: boolean; role?: Role }) {
  await adminFetch(`/api/admin/team/${id}`, { method: 'PATCH', body: JSON.stringify(patch) });
}

export async function deleteSupabaseAccount(id: string) {
  await adminFetch(`/api/admin/team/${id}`, { method: 'DELETE' });
}

export function loadLocalPeople(): Profile[] {
  return loadUsers().map(({ password_hash: _hash, verified: _verified, ...rest }) => rest);
}

export async function createLocalAccount(input: {
  role: 'staff' | 'customer';
  name: string;
  email: string;
  phone: string;
  password: string;
}) {
  const email = input.email.trim().toLowerCase();
  if (email === OWNER_EMAIL) throw new Error('This email belongs to the owner.');
  const users = loadUsers();
  if (users.some((u) => u.email === email)) throw new Error('An account with this email already exists.');
  if (input.password.length < 8) throw new Error('Password needs at least 8 characters.');
  users.push({
    id: uid(),
    email,
    name: input.name.trim(),
    phone: input.phone.trim(),
    role: input.role,
    active: true,
    created_at: new Date().toISOString(),
    password_hash: await hashPassword(input.password),
    verified: true,
  });
  saveUsers(users);
  notifyPeers();
}

export function updateLocalPerson(id: string, patch: { name?: string; phone?: string; active?: boolean; role?: Role }) {
  const users = loadUsers();
  const index = users.findIndex((u) => u.id === id);
  if (index < 0) throw new Error('Person not found.');
  users[index] = { ...users[index], ...patch };
  saveUsers(users);
  notifyPeers();
}

export function deleteLocalPerson(id: string) {
  saveUsers(loadUsers().filter((u) => u.id !== id));
  write(K.orders, loadLocalOrders().filter((o) => o.user_id !== id));
  notifyPeers();
}

export { OWNER_EMAIL, SEED_MATERIALS };
export type { CartLine, DeliveryLog, DeliveryStage, Material, Order, OrderEvent, OrderItem, Payment, Profile, Role, UnitKey };
export { uid };
