import { createHash, randomBytes, randomInt, scryptSync, timingSafeEqual } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const FILE = fileURLToPath(new URL('./data/auth.json', import.meta.url));

export interface StoredUser {
  email: string;
  name: string;
  password_hash: string;
  verified: boolean;
  otp_hash?: string;
  otp_expires?: number;
  otp_attempts?: number;
  reset_hash?: string;
  reset_expires?: number;
  created_at: string;
}

interface Db {
  users: Record<string, StoredUser>;
}

function load(): Db {
  try {
    const raw = readFileSync(FILE, 'utf8');
    const parsed = JSON.parse(raw) as Db;
    if (parsed && typeof parsed.users === 'object') return parsed;
  } catch {
    /* first run */
  }
  return { users: {} };
}

function save(db: Db) {
  mkdirSync(dirname(FILE), { recursive: true });
  writeFileSync(FILE, JSON.stringify(db, null, 2), 'utf8');
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(':');
  if (!salt || !hash) return false;
  const candidate = scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, 'hex');
  return candidate.length === expected.length && timingSafeEqual(candidate, expected);
}

export const sha256 = (value: string): string => createHash('sha256').update(value).digest('hex');

export const newOtp = (): string => String(randomInt(100000, 1000000));
export const newToken = (): string => randomBytes(24).toString('hex');

export function getUser(email: string): StoredUser | undefined {
  return load().users[email.toLowerCase()];
}

export function upsertUser(user: StoredUser) {
  const db = load();
  db.users[user.email.toLowerCase()] = user;
  save(db);
}

export function updateUser(email: string, patch: Partial<StoredUser>) {
  const db = load();
  const key = email.toLowerCase();
  if (!db.users[key]) return;
  db.users[key] = { ...db.users[key], ...patch };
  save(db);
}
