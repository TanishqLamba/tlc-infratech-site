import type { Order } from './types';

export const monthKey = (iso: string): string => iso.slice(0, 7);

export const monthLabel = (key: string): string => {
  const [year, month] = key.split('-').map(Number);
  const date = new Date(Date.UTC(year, (month || 1) - 1, 1));
  return date.toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' });
};

export const dayKey = (iso: string): string => iso.slice(0, 10);

const live = (orders: Order[]) => orders.filter((o) => o.status !== 'cancelled');

export interface Summary {
  orders: number;
  revenue: number;
  collected: number;
  pending: number;
  cancelled: number;
  customers: number;
  average: number;
  paidRatio: number;
}

export function summarise(orders: Order[]): Summary {
  const active = live(orders);
  const revenue = active.reduce((sum, o) => sum + o.total, 0);
  const collected = active.filter((o) => o.payment_status === 'verified').reduce((sum, o) => sum + o.total, 0);
  return {
    orders: orders.length,
    revenue,
    collected,
    pending: revenue - collected,
    cancelled: orders.filter((o) => o.status === 'cancelled').length,
    customers: new Set(active.map((o) => o.user_id)).size,
    average: active.length > 0 ? revenue / active.length : 0,
    paidRatio: active.length > 0 ? (active.filter((o) => o.payment_status === 'verified').length / active.length) * 100 : 0,
  };
}

export interface Point {
  key: string;
  label: string;
  orders: number;
  revenue: number;
}

export function dailySeries(orders: Order[], from: string, to: string): Point[] {
  const start = new Date(`${from}T00:00:00`);
  const end = new Date(`${to}T00:00:00`);
  const points: Point[] = [];
  const map = new Map<string, { orders: number; revenue: number }>();
  for (const order of live(orders)) {
    const key = dayKey(order.created_at);
    const cell = map.get(key) ?? { orders: 0, revenue: 0 };
    cell.orders += 1;
    cell.revenue += order.total;
    map.set(key, cell);
  }
  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const cell = map.get(key) ?? { orders: 0, revenue: 0 };
    points.push({
      key,
      label: d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }),
      orders: cell.orders,
      revenue: cell.revenue,
    });
  }
  return points;
}

export function monthlySeries(orders: Order[]): Point[] {
  const map = new Map<string, { orders: number; revenue: number }>();
  for (const order of live(orders)) {
    const key = monthKey(order.created_at);
    const cell = map.get(key) ?? { orders: 0, revenue: 0 };
    cell.orders += 1;
    cell.revenue += order.total;
    map.set(key, cell);
  }
  return [...map.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([key, cell]) => ({ key, label: monthLabel(key), orders: cell.orders, revenue: cell.revenue }));
}

export function breakdown(orders: Order[], pick: (order: Order) => string, limit = 5): { label: string; value: number }[] {
  const map = new Map<string, number>();
  for (const order of live(orders)) {
    const key = pick(order);
    map.set(key, (map.get(key) ?? 0) + order.total);
  }
  return [...map.entries()]
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, limit);
}

export function topMaterials(orders: Order[], limit = 5): { label: string; value: number; qty: number }[] {
  const map = new Map<string, { value: number; qty: number }>();
  for (const order of live(orders)) {
    for (const item of order.items) {
      const cell = map.get(item.name) ?? { value: 0, qty: 0 };
      cell.value += item.line_total;
      cell.qty += item.qty;
      map.set(item.name, cell);
    }
  }
  return [...map.entries()]
    .map(([label, cell]) => ({ label, ...cell }))
    .sort((a, b) => b.value - a.value)
    .slice(0, limit);
}

export const statusSplit = (orders: Order[]) => {
  const counts = new Map<string, number>();
  for (const order of orders) {
    const key = order.status === 'cancelled' ? 'Cancelled' : order.status;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts.entries()].map(([label, value]) => ({ label, value }));
};

export const paymentSplit = (orders: Order[]) => {
  const map = new Map<string, number>();
  for (const order of live(orders)) {
    map.set(order.payment_status, (map.get(order.payment_status) ?? 0) + 1);
  }
  return [...map.entries()].map(([label, value]) => ({ label, value }));
};

export const monthRange = (key: string): { from: string; to: string } => {
  const [year, month] = key.split('-').map(Number);
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return { from: `${key}-01`, to: `${key}-${String(last).padStart(2, '0')}` };
};

export const inRange = (orders: Order[], from: string, to: string): Order[] =>
  orders.filter((o) => {
    const key = dayKey(o.created_at);
    return key >= from && key <= to;
  });
