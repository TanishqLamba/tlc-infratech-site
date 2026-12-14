import 'dotenv/config';
import { createServer as createHttpServer } from 'node:http';
import express, { type NextFunction, type Request, type Response } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { getCatalog } from './catalog';
import { adminRouter } from './admin';
import { getUser, hashPassword, newOtp, newToken, sha256, updateUser, upsertUser, verifyPassword } from './authStore';
import { escapeHtml, mailConfigured, orderEmail, otpEmail, resetEmail, sendMail } from './mailer';
import type { DeliveryStage, UnitKey } from '../src/lib/types';

const isProd = process.env.NODE_ENV === 'production';
const requestedPort = Number(process.env.PORT ?? 5173);
const port = Number.isFinite(requestedPort) && requestedPort > 0 ? requestedPort : 5173;
const host = process.env.HOST || '127.0.0.1';
const appUrl = (process.env.APP_URL || `http://${host === '0.0.0.0' ? '127.0.0.1' : host}:${port}`).replace(/\/$/, '');

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(express.json({ limit: '64kb' }));
/* Privacy and security headers. Private pages also tell search engines to stay out. */
const CSP = isProd
  ? "default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' https://*.supabase.co wss://*.supabase.co; upgrade-insecure-requests"
  : "default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' ws: https://*.supabase.co wss://*.supabase.co";

const PRIVATE_PATHS = [/^\/owner/, /^\/staff/, /^\/orders/, /^\/checkout/, /^\/reset-password/];

app.use((req, res, next) => {
  res.setHeader('Content-Security-Policy', CSP);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  if (isProd) res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  if (PRIVATE_PATHS.some((p) => p.test(req.path))) res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  if (req.path.startsWith('/api/')) res.setHeader('Cache-Control', 'no-store');
  next();
});

class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

const asyncRoute =
  (fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };

const clean = (max: number) =>
  z
    .string()
    .max(max)
    .transform((value) => value.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim());

const emailField = z.string().trim().toLowerCase().email('Enter a valid email address.').max(160);

const limit = (count: number, windowMinutes = 10) =>
  rateLimit({
    windowMs: windowMinutes * 60 * 1000,
    limit: count,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: 'Too many requests. Wait a few minutes and try again.' },
  });

const authLimiter = limit(14);
const mailLimiter = limit(8);
const notifyLimiter = limit(30);

function body<T extends z.ZodTypeAny>(schema: T, data: unknown): z.infer<T> {
  const parsed = schema.safeParse(data);
  if (!parsed.success) {
    throw new HttpError(400, parsed.error.issues[0]?.message ?? 'Check the details and try again.');
  }
  return parsed.data;
}

/* ───────────────────────────── Health ───────────────────────────── */

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, mode: isProd ? 'production' : 'development', mail: mailConfigured ? 'smtp' : 'preview' });
});

/* Owner-only team management (staff and customer accounts). */
app.use('/api/admin', adminRouter);

/* ───────────────────────────── Auth ───────────────────────────── */

const OWNER_EMAIL = (process.env.OWNER_EMAIL || 'tanishqlamba16@gmail.com').trim().toLowerCase();
const OWNER_PASSWORD_HASH = (process.env.OWNER_PASSWORD_HASH || '').trim();

const ownerLoginSchema = z.object({
  email: emailField,
  password: z.string().min(1, 'Enter the password.').max(128),
});

app.post(
  '/api/auth/owner-login',
  authLimiter,
  asyncRoute(async (req, res) => {
    const input = body(ownerLoginSchema, req.body);
    if (!OWNER_PASSWORD_HASH) {
      throw new HttpError(503, 'Owner sign-in is not configured on this server.');
    }
    if (input.email !== OWNER_EMAIL || !verifyPassword(input.password, OWNER_PASSWORD_HASH)) {
      await new Promise((resolve) => setTimeout(resolve, 350));
      throw new HttpError(401, 'Email or password is not correct.');
    }
    res.json({
      ok: true,
      profile: {
        id: 'owner-tanishq',
        email: OWNER_EMAIL,
        name: 'Tanishq Lamba',
        phone: '+91 7495014798',
        role: 'owner',
        created_at: '2016-01-01T00:00:00.000Z',
      },
    });
  }),
);

const signupSchema = z.object({
  name: clean(80).pipe(z.string().min(2, 'Enter your full name.')),
  email: emailField,
  password: z.string().min(8, 'Password needs at least 8 characters.').max(128),
});

app.post(
  '/api/auth/signup',
  authLimiter,
  asyncRoute(async (req, res) => {
    const input = body(signupSchema, req.body);
    const existing = getUser(input.email);
    if (existing) {
      throw new HttpError(409, 'An account with this email already exists. Sign in or reset the password.');
    }

    const code = newOtp();
    upsertUser({
      email: input.email,
      name: input.name,
      password_hash: hashPassword(input.password),
      verified: false,
      otp_hash: sha256(code),
      otp_expires: Date.now() + 10 * 60 * 1000,
      otp_attempts: 0,
      created_at: new Date().toISOString(),
    });

    const mail = otpEmail(input.name, code);
    const { delivered } = await sendMail({ to: input.email, ...mail });
    res.status(201).json({
      ok: true,
      delivered,
      demoCode: delivered || isProd ? undefined : code,
    });
  }),
);

const otpSchema = z.object({
  email: emailField,
  code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit code.'),
});

app.post(
  '/api/auth/verify-otp',
  mailLimiter,
  asyncRoute(async (req, res) => {
    const input = body(otpSchema, req.body);
    const user = getUser(input.email);
    if (!user) throw new HttpError(404, 'No pending account for this email.');
    if (user.verified) {
      res.json({ ok: true, alreadyVerified: true });
      return;
    }
    if (!user.otp_hash || !user.otp_expires) throw new HttpError(400, 'Request a new verification code.');
    if (user.otp_expires < Date.now()) throw new HttpError(410, 'That code expired. Start the sign-in again.');
    if ((user.otp_attempts ?? 0) >= 5) throw new HttpError(429, 'Too many incorrect codes. Create the account again.');
    if (sha256(input.code) !== user.otp_hash) {
      updateUser(input.email, { otp_attempts: (user.otp_attempts ?? 0) + 1 });
      throw new HttpError(400, 'That code is not correct.');
    }
    updateUser(input.email, {
      verified: true,
      otp_hash: undefined,
      otp_expires: undefined,
      otp_attempts: 0,
    });
    res.json({ ok: true });
  }),
);

const forgotSchema = z.object({ email: emailField });

app.post(
  '/api/auth/forgot-password',
  mailLimiter,
  asyncRoute(async (req, res) => {
    const input = body(forgotSchema, req.body);
    const user = getUser(input.email);
    let demoLink: string | undefined;

    if (user) {
      const token = newToken();
      updateUser(input.email, {
        reset_hash: sha256(token),
        reset_expires: Date.now() + 15 * 60 * 1000,
      });
      const link = `${appUrl}/reset-password?mode=server&email=${encodeURIComponent(input.email)}&token=${encodeURIComponent(token)}`;
      const mail = resetEmail(user.name, link);
      const { delivered } = await sendMail({ to: input.email, ...mail });
      if (!delivered && !isProd) demoLink = `/reset-password?mode=server&email=${encodeURIComponent(input.email)}&token=${encodeURIComponent(token)}`;
      if (!delivered) console.info(`[auth] reset link for ${input.email}: ${link}`);
    }

    res.json({ ok: true, demoLink });
  }),
);

const resetSchema = z.object({
  email: emailField,
  token: z.string().trim().min(8, 'Reset link is not valid.').max(120),
  password: z.string().min(8, 'Password needs at least 8 characters.').max(128),
});

app.post(
  '/api/auth/reset-password',
  authLimiter,
  asyncRoute(async (req, res) => {
    const input = body(resetSchema, req.body);
    const user = getUser(input.email);
    if (!user || !user.reset_hash || !user.reset_expires) throw new HttpError(400, 'This reset link is not valid.');
    if (user.reset_expires < Date.now()) throw new HttpError(410, 'This reset link expired. Request a new one.');
    if (sha256(input.token) !== user.reset_hash) throw new HttpError(400, 'This reset link is not valid.');

    updateUser(input.email, {
      password_hash: hashPassword(input.password),
      verified: true,
      reset_hash: undefined,
      reset_expires: undefined,
    });
    res.json({ ok: true });
  }),
);

/* ───────────────────────────── Orders ───────────────────────────── */

const unitKeys = ['bag', 'ton', 'kg', 'cft', 'piece', 'thousand', 'pallet', 'box', 'sqft', 'litre', 'bucket'] as const;

const quoteSchema = z.object({
  items: z
    .array(
      z.object({
        id: z.string().trim().min(1).max(80),
        unit: z.enum(unitKeys),
        qty: z.number().positive().max(1_000_000),
      }),
    )
    .min(1, 'Cart is empty.')
    .max(40, 'Too many lines in one order.'),
});

const round2 = (value: number) => Math.round(value * 100) / 100;

app.post(
  '/api/orders/quote',
  limit(80),
  asyncRoute(async (req, res) => {
    const input = body(quoteSchema, req.body);
    const catalog = await getCatalog();
    const items = [];
    for (const line of input.items) {
      const material = catalog.find((m) => m.id === line.id);
      if (!material) throw new HttpError(409, `A material in the cart is no longer stocked (${line.id}).`);
      const unit = material.units.find((u) => u.key === (line.unit as UnitKey));
      if (!unit) throw new HttpError(400, `Invalid unit for ${material.name}.`);
      const unitPrice = round2(material.price * unit.factor);
      const lineTotal = round2(unitPrice * line.qty);
      items.push({
        material_id: material.id,
        name: material.name,
        unit: unit.key,
        qty: line.qty,
        unit_price: unitPrice,
        line_total: lineTotal,
      });
    }
    const subtotal = round2(items.reduce((sum, item) => sum + item.line_total, 0));
    const gst = round2(subtotal * 0.18);
    const delivery = subtotal >= 15000 ? 0 : 450;
    res.json({ items, subtotal, gst, delivery, total: round2(subtotal + gst + delivery) });
  }),
);

const notifySchema = z.object({
  to: emailField,
  customerName: clean(80),
  orderCode: z.string().trim().regex(/^TLC-[A-Za-z0-9-]{4,24}$/, 'Invalid order code.'),
  status: z.enum(['waiting', 'loading', 'dispatching', 'dispatched', 'on_the_way', 'reached']),
  total: z.number().nonnegative().max(100_000_000),
  vehicleNo: clean(20).optional(),
  note: clean(400).optional(),
  kind: z.enum(['confirmation', 'milestone']),
});

app.post(
  '/api/orders/notify',
  notifyLimiter,
  asyncRoute(async (req, res) => {
    const input = body(notifySchema, req.body);
    const mail = orderEmail({
      customerName: input.customerName || 'there',
      orderCode: input.orderCode.toUpperCase(),
      status: input.status as DeliveryStage,
      total: input.total,
      vehicleNo: input.vehicleNo ? escapeHtml(input.vehicleNo) : undefined,
      note: input.note,
      kind: input.kind,
    });
    const { delivered } = await sendMail({ to: input.to, ...mail });
    res.json({ ok: true, delivered });
  }),
);

/* ───────────────────────────── Fallbacks ───────────────────────────── */

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API route not found.' });
});

app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (error instanceof HttpError) {
    res.status(error.status).json({ error: error.message });
    return;
  }
  console.error('[server]', error);
  res.status(500).json({ error: 'Something went wrong at the yard. Try again.' });
});

const httpServer = createHttpServer(app);

async function start() {
  if (isProd) {
    const { default: path } = await import('node:path');
    const { default: fs } = await import('node:fs');
    const dist = path.resolve(process.cwd(), 'dist');
    if (!fs.existsSync(dist)) {
      console.error('[server] dist/ not found. Run `npm run build` first.');
      process.exit(1);
    }
    app.use(express.static(dist, { index: false, maxAge: '1h' }));
    app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html')));
  } else {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true, hmr: { server: httpServer } },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  httpServer.listen(port, host, () => {
    console.info(`\n  TLC INFRATECH → http://${host}:${port}`);
    console.info(`  Mode: ${isProd ? 'production' : 'development'} · Email: ${mailConfigured ? 'SMTP configured' : 'preview (console)'}\n`);
  });
}

start().catch((error) => {
  console.error('[server] failed to start:', error);
  process.exit(1);
});
