import { SEED_MATERIALS } from '../src/lib/seed';
import type { Material, UnitKey } from '../src/lib/types';

const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim().replace(/\/$/, '');
const key = (process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '').trim();

const mapRow = (row: Record<string, unknown>): Material => ({
  id: String(row.id),
  name: String(row.name),
  brand: String(row.brand ?? 'TLC Yard'),
  category: (row.category as Material['category']) ?? 'core',
  grade: String(row.grade ?? ''),
  description: String(row.description ?? ''),
  specs: (row.specs as Material['specs']) ?? [],
  price: Number(row.price),
  base_unit: row.base_unit as UnitKey,
  units: (row.units as Material['units']) ?? [],
  stock: Number(row.stock ?? 0),
  image: String(row.image ?? '/images/cement.jpg'),
  min_qty: Number(row.min_qty ?? 1),
  positions: (row.positions as Material['positions']) ?? [],
});

/**
 * Canonical price catalogue for checkout validation.
 * Reads the live Supabase materials table when configured, else the seed catalogue.
 */
export async function getCatalog(): Promise<Material[]> {
  if (!url || !key) return SEED_MATERIALS;
  try {
    const res = await fetch(`${url}/rest/v1/materials?select=*`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(3500),
    });
    if (!res.ok) throw new Error(`catalog ${res.status}`);
    const rows = (await res.json()) as Record<string, unknown>[];
    if (!Array.isArray(rows) || rows.length === 0) return SEED_MATERIALS;
    return rows.map(mapRow);
  } catch (error) {
    console.warn('[catalog] using seed prices:', error instanceof Error ? error.message : error);
    return SEED_MATERIALS;
  }
}
