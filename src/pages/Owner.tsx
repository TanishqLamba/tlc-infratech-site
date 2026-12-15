import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../lib/StoreProvider';
import { useUi } from '../components/UiProvider';
import { PaymentBadge } from '../components/Payment';
import { OrderHistory } from '../components/OrderHistory';
import { LiveBadge } from '../components/Tracker';
import { YardInventory } from '../components/YardInventory';
import { ArrowIcon, CheckIcon, PlusIcon, TrashIcon } from '../components/Icons';
import { dateTime, money, moneyShort, qty as fmtQty } from '../lib/format';
import { STAGES, stageIndex, stageMeta, needsPayment, type DeliveryStage, type Profile } from '../lib/types';
import { MODE_LABEL, RETENTION_YEARS } from '../lib/store';
import {
  breakdown,
  dailySeries,
  dayKey,
  inRange,
  monthKey,
  monthLabel,
  monthRange,
  monthlySeries,
  summarise,
  topMaterials,
} from '../lib/analytics';

type Tab = 'dispatch' | 'approvals' | 'analytics' | 'customers' | 'staff' | 'materials' | 'settings';

const TABS: [Tab, string][] = [
  ['dispatch', 'Dispatch'],
  ['approvals', 'Payment approvals'],
  ['analytics', 'Sales & analytics'],
  ['customers', 'Customers'],
  ['staff', 'Staff'],
  ['materials', 'Materials'],
  ['settings', 'Settings'],
];

export function Owner() {
  const { user, orders, ready, reviewPayment, cancelOrder, updateStage, archiveMonth } = useStore();
  const { toast } = useUi();
  const [tab, setTab] = useState<Tab>('dispatch');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const selected = useMemo(() => orders.find((o) => o.id === selectedId) ?? orders[0], [orders, selectedId]);

  if (!ready) return <div className="container-page min-h-[70svh] pt-40 text-sm text-white/40">Opening console…</div>;

  if (!user || user.role !== 'owner') {
    return (
      <div className="container-page flex min-h-[85svh] flex-col items-center justify-center pb-24 pt-32 text-center">
        <p className="label-xs">Restricted area</p>
        <h1 className="display mt-4 max-w-[16ch] text-[clamp(2.2rem,6vw,4.2rem)]">Owner console</h1>
        <p className="mt-4 max-w-[42ch] text-[13px] leading-relaxed text-white/40">
          Sign in with the owner account to open the books, the approvals and the team.
        </p>
        <Link to="/" className="btn btn-ghost mt-8">Return to storefront</Link>
      </div>
    );
  }

  const open = orders.filter((o) => o.status !== 'reached' && o.status !== 'cancelled');
  // A payment row can land before the order row is stamped, so check both.
  const waitingPayment = orders.filter((o) => o.payment_status === 'submitted' || o.payment?.status === 'submitted');

  const advance = async (orderId: string, stage: DeliveryStage) => {
    const target = orders.find((o) => o.id === orderId);
    if (!target) return;
    if (needsPayment(stage) && target.payment_status !== 'verified') {
      toast('Verify the payment before dispatch.', 'error');
      return;
    }
    setBusy(true);
    try {
      await updateStage(orderId, stage, {
        vehicle_no: target.vehicle_no,
        driver_name: target.driver_name,
        driver_phone: target.driver_phone,
        note: stageMeta(stage).detail,
      });
      toast(`${target.code} → ${stageMeta(stage).label}.`);
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Could not update the order.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="container-page pb-24 pt-32 sm:pt-40">
      <div className="flex flex-wrap items-end justify-between gap-6 border-b border-white/10 pb-7">
        <div>
          <p className="label-xs">Owner console · {MODE_LABEL}</p>
          <h1 className="display mt-4 text-[clamp(2.4rem,6vw,4.6rem)]">The books and the yard</h1>
          <p className="mt-3 text-[13px] text-white/40">
            {user.name} · {open.length} open · {waitingPayment.length} awaiting payment check · {orders.length} records
          </p>
        </div>
        <Link to="/" className="btn btn-ghost">Storefront</Link>
      </div>

      {waitingPayment.length > 0 && tab !== 'approvals' ? (
        <button
          type="button"
          onClick={() => setTab('approvals')}
          className="mt-5 flex w-full items-center justify-between gap-3 rounded-[16px] border border-amber-300/40 bg-amber-300/10 px-4 py-3 text-left text-[12px] text-amber-100"
        >
          <span>
            {waitingPayment.length} payment {waitingPayment.length === 1 ? 'check is' : 'checks are'} waiting for approval.
          </span>
          <span className="shrink-0 text-[10px] font-semibold uppercase tracking-[0.12em]">Open approvals →</span>
        </button>
      ) : null}

      <div className="no-scrollbar mt-6 flex gap-2 overflow-x-auto pb-1">
        {TABS.map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`shrink-0 rounded-full border px-5 py-2 text-[10px] font-medium uppercase tracking-[0.14em] transition-all duration-300 ${
              tab === key ? 'border-white bg-white text-black' : 'border-white/15 text-white/50 hover:text-white'
            }`}
          >
            {label}
            {key === 'approvals' && waitingPayment.length > 0 ? (
              <span className={`num ml-2 rounded-full px-1.5 py-0.5 text-[9px] ${tab === key ? 'bg-black text-white' : 'bg-white/15'}`}>
                {waitingPayment.length}
              </span>
            ) : null}
          </button>
        ))}
      </div>

      {tab === 'dispatch' ? (
        <div className="mt-7 grid gap-6 lg:grid-cols-[320px_1fr]">
          <ul className="no-scrollbar max-h-[70vh] space-y-2 overflow-y-auto pr-1">
            {orders.length === 0 ? (
              <li className="rounded-[24px] border border-dashed border-white/15 p-8 text-[13px] text-white/40">
                No orders yet. They appear here the moment a customer checks out.
              </li>
            ) : (
              orders.map((order) => (
                <li key={order.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(order.id)}
                    className={`w-full rounded-[18px] border p-4 text-left transition-all duration-300 ${
                      selected?.id === order.id ? 'border-white/30 bg-white/[0.07]' : 'border-white/10 bg-white/[0.015] hover:border-white/20'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="num text-[12px] font-semibold">{order.code}</span>
                      <PaymentBadge status={order.payment_status} />
                    </div>
                    <p className="mt-1.5 truncate text-[12px] text-white/60">{order.customer_name}</p>
                    <div className="mt-2 flex items-center justify-between text-[10px] uppercase tracking-[0.1em] text-white/30">
                      <span>{order.status === 'cancelled' ? 'Cancelled' : stageMeta(order.status).label}</span>
                      <span className="num">{money(order.total)}</span>
                    </div>
                  </button>
                </li>
              ))
            )}
          </ul>

          {selected ? (
            <div className="glass rounded-[28px] p-6 sm:p-8">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-5">
                <div>
                  <p className="label-xs">Order</p>
                  <p className="num mt-1 text-xl font-bold tracking-tight">{selected.code}</p>
                  <p className="mt-1 text-[11px] text-white/35">Placed {dateTime(selected.created_at)}</p>
                </div>
                <div className="flex flex-col items-end gap-2">
                  <LiveBadge status={selected.status} />
                  <PaymentBadge status={selected.payment_status} />
                </div>
              </div>

              <div className="mt-5 grid gap-5 sm:grid-cols-2">
                <div>
                  <p className="label-xs">Customer</p>
                  <p className="mt-2 text-[13px] text-white/85">{selected.customer_name}</p>
                  <p className="num mt-1 text-[12px] text-white/45">{selected.phone}</p>
                  <p className="mt-0.5 text-[12px] text-white/45">{selected.email}</p>
                </div>
                <div>
                  <p className="label-xs">Site</p>
                  <p className="mt-2 text-[12px] leading-relaxed text-white/60">
                    {selected.address}, {selected.city} — {selected.pincode}
                  </p>
                  {selected.notes ? <p className="mt-1 text-[11px] text-white/35">Note: {selected.notes}</p> : null}
                </div>
              </div>

              <ul className="mt-5 divide-y divide-white/[0.07] border-y border-white/[0.07]">
                {selected.items.map((item) => (
                  <li key={item.id} className="flex items-baseline justify-between gap-4 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-[12px] text-white/75">{item.name}</p>
                      <p className="num mt-0.5 text-[10px] uppercase tracking-[0.1em] text-white/30">
                        {fmtQty(item.qty)} {item.unit} × {money(item.unit_price)}
                      </p>
                    </div>
                    <p className="num shrink-0 text-[12px] tabular-nums text-white/75">{money(item.line_total)}</p>
                  </li>
                ))}
              </ul>
              <div className="mt-3 flex items-baseline justify-between text-[12px]">
                <span className="text-white/35">Order total · GST & delivery</span>
                <span className="num font-semibold">{money(selected.total)}</span>
              </div>

              <div className="mt-6 border-t border-white/10 pt-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="label-xs">Delivery stage</p>
                  {selected.status !== 'cancelled' ? (
                    <button
                      type="button"
                      className="rounded-full border border-red-400/30 px-3 py-1.5 text-[9px] font-semibold uppercase tracking-[0.12em] text-red-300 transition-colors hover:bg-red-400/10"
                      onClick={async () => {
                        const reason = window.prompt('Why is this order cancelled?', 'Customer request');
                        if (reason === null) return;
                        try {
                          await cancelOrder(selected.id, reason || 'Customer request');
                          toast(`${selected.code} cancelled.`);
                        } catch (error) {
                          toast(error instanceof Error ? error.message : 'Could not cancel.', 'error');
                        }
                      }}
                    >
                      Cancel order
                    </button>
                  ) : null}
                </div>
                {selected.cancelled_at ? (
                  <p className="mt-2 text-[11px] text-red-300/80">
                    Cancelled {dateTime(selected.cancelled_at)} · {selected.cancel_reason}
                  </p>
                ) : null}
                <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                  {STAGES.map((item) => {
                    const passed = stageIndex(selected.status) >= stageIndex(item.key);
                    const locked = needsPayment(item.key) && selected.payment_status !== 'verified';
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => void advance(selected.id, item.key)}
                        disabled={busy || locked}
                        title={locked ? 'Verify the payment first' : undefined}
                        className={`flex items-center justify-between gap-2 rounded-[14px] border px-4 py-3 text-left text-[11px] transition-all duration-300 ${
                          selected.status === item.key
                            ? 'border-white/40 bg-white text-black'
                            : passed
                              ? 'border-white/20 bg-white/[0.05] text-white/80'
                              : 'border-white/10 bg-transparent text-white/45 hover:border-white/25 hover:text-white'
                        } ${locked ? 'cursor-not-allowed opacity-35' : ''}`}
                      >
                        <span className="font-medium">{item.label}</span>
                        <span className="num text-[9px] uppercase tracking-[0.1em] opacity-60">
                          {locked ? 'pay first' : selected.status === item.key ? 'current' : ''}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-6 border-t border-white/10 pt-5">
                <OrderHistory order={selected} />
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {tab === 'approvals' ? (
        <div className="mt-7 space-y-3">
          {waitingPayment.length === 0 ? (
            <div className="rounded-[24px] border border-dashed border-white/15 p-10 text-center text-[13px] text-white/40">
              No payment is waiting for a check.
            </div>
          ) : (
            waitingPayment.map((order) => (
              <div key={order.id} className="flex flex-wrap items-center gap-4 rounded-[22px] border border-white/10 bg-white/[0.02] p-5">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="num text-[12.5px] font-semibold">{order.code}</p>
                    <PaymentBadge status={order.payment_status} />
                  </div>
                  <p className="mt-1 text-[11.5px] text-white/45">
                    {order.customer_name} · {money(order.payment?.amount ?? order.total)} · ref{' '}
                    <span className="num">{order.payment?.utr}</span>
                  </p>
                  <p className="mt-0.5 text-[10.5px] text-white/30">
                    Sent {order.payment ? dateTime(order.payment.submitted_at) : '—'}
                    {order.payment?.payer_note ? ` · ${order.payment.payer_note}` : ''}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={busy}
                    onClick={async () => {
                      if (!order.payment) return;
                      setBusy(true);
                      try {
                        await reviewPayment(order.id, order.payment.id, 'verified', 'Matched in the bank statement.');
                        toast(`${order.code} paid. Dispatch is open.`);
                      } catch (error) {
                        toast(error instanceof Error ? error.message : 'Could not verify.', 'error');
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    <CheckIcon className="h-3.5 w-3.5" /> Verify
                  </button>
                  <button
                    type="button"
                    className="btn btn-glass"
                    disabled={busy}
                    onClick={async () => {
                      if (!order.payment) return;
                      const reason = window.prompt('Why is this payment rejected?', 'Reference not found in the bank statement.');
                      if (reason === null) return;
                      setBusy(true);
                      try {
                        await reviewPayment(order.id, order.payment.id, 'rejected', reason);
                        toast('Payment rejected. The customer can send a new reference.');
                      } catch (error) {
                        toast(error instanceof Error ? error.message : 'Could not reject.', 'error');
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      ) : null}

      {tab === 'analytics' ? <Analytics onArchive={archiveMonth} /> : null}

      {tab === 'customers' ? <PeoplePanel roles={['customer']} title="Customers" /> : null}
      {tab === 'staff' ? <PeoplePanel roles={['staff']} title="Staff" /> : null}

      {tab === 'materials' ? (
        <div className="mt-7">
          <YardInventory />
        </div>
      ) : null}

      {tab === 'settings' ? <SettingsPanel /> : null}
    </div>
  );
}

/* ───────────────────────────── Analytics ───────────────────────────── */

function Analytics({ onArchive }: { onArchive: (ids: string[]) => Promise<void> }) {
  const { orders } = useStore();
  const { toast } = useUi();
  const months = monthlySeries(orders);
  const latest = months.length > 0 ? months[months.length - 1].key : monthKey(new Date().toISOString());
  const [month, setMonth] = useState(latest);
  const [metric, setMetric] = useState<'revenue' | 'orders'>('revenue');
  const [day, setDay] = useState<string | null>(null);

  const options = useMemo(() => {
    const set = new Set(months.map((m) => m.key));
    set.add(monthKey(new Date().toISOString()));
    return [...set].sort().reverse();
  }, [months]);

  const range = monthRange(month);
  const monthOrders = inRange(orders, range.from, range.to);
  const stats = summarise(monthOrders);
  const points = dailySeries(monthOrders, range.from, range.to);
  const peak = Math.max(1, ...points.map((p) => p[metric]));
  const materials = topMaterials(monthOrders, 5);
  const cities = breakdown(monthOrders, (o) => o.city || 'Other', 5);
  const paidPct = Math.round(stats.paidRatio);
  const dayOrders = day ? monthOrders.filter((o) => dayKey(o.created_at) === day) : [];

  return (
    <div className="mt-7 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            className="field h-9 w-auto rounded-full px-4 py-1 text-[11px] uppercase tracking-[0.1em]"
            value={month}
            onChange={(event) => {
              setMonth(event.target.value);
              setDay(null);
            }}
            aria-label="Month"
          >
            {options.map((key) => (
              <option key={key} value={key} className="bg-black">
                {monthLabel(key)}
              </option>
            ))}
          </select>
          <div className="flex rounded-full border border-white/15 p-1">
            {(['revenue', 'orders'] as const).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setMetric(key)}
                className={`rounded-full px-3 py-1 text-[9px] font-semibold uppercase tracking-[0.12em] transition-colors ${
                  metric === key ? 'bg-white text-black' : 'text-white/50 hover:text-white'
                }`}
              >
                {key === 'revenue' ? 'Amount' : 'Orders'}
              </button>
            ))}
          </div>
        </div>
        <button
          type="button"
          className="btn btn-glass"
          onClick={async () => {
            if (monthOrders.length === 0) return;
            if (!window.confirm(`Archive ${monthOrders.length} orders of ${monthLabel(month)}? They leave the working list and stay in history.`)) return;
            try {
              await onArchive(monthOrders.map((o) => o.id));
              toast(`${monthLabel(month)} archived. History is kept.`);
            } catch (error) {
              toast(error instanceof Error ? error.message : 'Could not archive.', 'error');
            }
          }}
        >
          Close month & start a new record
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label="Sales this month" value={moneyShort(stats.revenue)} note={`${stats.orders} orders`} />
        <Kpi label="Collected" value={moneyShort(stats.collected)} note={`${paidPct}% paid`} />
        <Kpi label="Outstanding" value={moneyShort(stats.pending)} note={`${stats.cancelled} cancelled`} />
        <Kpi label="Average order" value={moneyShort(stats.average)} note={`${stats.customers} customers`} />
      </div>

      <div className="glass rounded-[26px] p-5 sm:p-7">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="label-xs">Day by day · {monthLabel(month)}</p>
          <p className="text-[10.5px] text-white/30">Tap a bar to read that day</p>
        </div>
        <div className="mt-5 flex h-40 items-end gap-1">
          {points.map((point) => {
            const value = metric === 'revenue' ? point.revenue : point.orders;
            const height = Math.max(2, Math.round((value / peak) * 100));
            const active = day === point.key;
            return (
              <button
                key={point.key}
                type="button"
                onClick={() => setDay(active ? null : point.key)}
                title={`${point.label} · ${money(point.revenue)} · ${point.orders} orders`}
                className="group flex h-full flex-1 flex-col justify-end"
                aria-label={`${point.label}: ${point.orders} orders, ${money(point.revenue)}`}
              >
                <span
                  className={`w-full rounded-t-[3px] transition-all duration-500 ${
                    active ? 'bg-white' : value > 0 ? 'bg-white/45 group-hover:bg-white/80' : 'bg-white/10'
                  }`}
                  style={{ height: `${height}%` }}
                />
              </button>
            );
          })}
        </div>
        <div className="mt-2 flex justify-between text-[9px] uppercase tracking-[0.1em] text-white/25">
          <span>01</span>
          <span>{monthLabel(month)}</span>
          <span>{points.length}</span>
        </div>
      </div>

      {day ? (
        <div className="rounded-[26px] border border-white/12 bg-white/[0.03] p-5 sm:p-6">
          <div className="flex items-baseline justify-between gap-3">
            <p className="label-xs">Orders on {new Date(`${day}T00:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'long' })}</p>
            <button type="button" className="text-[10px] uppercase tracking-[0.12em] text-white/40 hover:text-white" onClick={() => setDay(null)}>
              Close
            </button>
          </div>
          {dayOrders.length === 0 ? (
            <p className="mt-3 text-[12px] text-white/35">No orders on this day.</p>
          ) : (
            <ul className="mt-4 space-y-3">
              {dayOrders.map((order) => (
                <li key={order.id} className="rounded-[16px] border border-white/10 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="num text-[12px] font-semibold">{order.code}</p>
                    <span className="num text-[12px] text-white/70">{money(order.total)}</span>
                  </div>
                  <p className="mt-1 text-[11px] text-white/40">
                    {order.customer_name} · {order.city} · {order.status === 'cancelled' ? 'Cancelled' : stageMeta(order.status).label}
                  </p>
                  <div className="mt-3">
                    <OrderHistory order={order} title="Who changed what" />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Top materials by value">
          {materials.length === 0 ? (
            <p className="text-[12px] text-white/30">No sales this month.</p>
          ) : (
            materials.map((row) => (
              <BarRow key={row.label} label={row.label} value={moneyShort(row.value)} ratio={row.value / (materials[0].value || 1)} />
            ))
          )}
        </Panel>
        <Panel title="Where the orders go">
          {cities.length === 0 ? (
            <p className="text-[12px] text-white/30">No sales this month.</p>
          ) : (
            cities.map((row) => (
              <BarRow key={row.label} label={row.label} value={moneyShort(row.value)} ratio={row.value / (cities[0].value || 1)} />
            ))
          )}
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="All months on record">
          {months.length === 0 ? (
            <p className="text-[12px] text-white/30">Nothing recorded yet.</p>
          ) : (
            <ul className="divide-y divide-white/[0.07]">
              {[...months].reverse().map((row) => (
                <li key={row.key} className="flex items-baseline justify-between gap-3 py-2.5">
                  <button
                    type="button"
                    className="text-[12px] text-white/70 hover:text-white"
                    onClick={() => {
                      setMonth(row.key);
                      setDay(null);
                    }}
                  >
                    {row.label}
                  </button>
                  <span className="num text-[11.5px] text-white/45">
                    {moneyShort(row.revenue)} · {row.orders}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-[10px] uppercase tracking-[0.1em] text-white/25">
            History is kept for {RETENTION_YEARS} years. Nothing is deleted.
          </p>
        </Panel>
        <Panel title="Month at a glance">
          <div className="grid grid-cols-2 gap-3 text-[11.5px]">
            <Stat label="Orders" value={String(stats.orders)} />
            <Stat label="Cancelled" value={String(stats.cancelled)} />
            <Stat label="Customers" value={String(stats.customers)} />
            <Stat label="Paid" value={`${paidPct}%`} />
          </div>
          <p className="mt-4 text-[10.5px] leading-relaxed text-white/30">
            A month can be closed when the books are settled. Closing a month archives those orders and keeps them
            in history, so the next month starts with a clean list.
          </p>
        </Panel>
      </div>
    </div>
  );
}

function Kpi({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="rounded-[22px] border border-white/10 bg-white/[0.025] p-5">
      <p className="label-xs">{label}</p>
      <p className="num mt-2 text-[26px] font-bold leading-none tracking-tight">{value}</p>
      <p className="mt-2 text-[10.5px] uppercase tracking-[0.1em] text-white/30">{note}</p>
    </div>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-[24px] border border-white/10 bg-white/[0.02] p-5">
      <p className="label-xs">{title}</p>
      <div className="mt-3 space-y-2.5">{children}</div>
    </div>
  );
}

function BarRow({ label, value, ratio }: { label: string; value: string; ratio: number }) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <p className="truncate text-[11.5px] text-white/70">{label}</p>
        <p className="num shrink-0 text-[11px] text-white/45">{value}</p>
      </div>
      <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/10">
        <div className="h-full rounded-full bg-white/60" style={{ width: `${Math.max(4, Math.round(ratio * 100))}%` }} />
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[14px] border border-white/10 p-3">
      <p className="text-[9px] uppercase tracking-[0.12em] text-white/30">{label}</p>
      <p className="num mt-1 text-[16px] font-semibold">{value}</p>
    </div>
  );
}

/* ───────────────────────────── People ───────────────────────────── */

function PeoplePanel({ roles, title }: { roles: ('customer' | 'staff')[]; title: string }) {
  const { people, peopleError, createPerson, updatePerson, removePerson } = useStore();
  const { toast } = useUi();
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' });
  const [busy, setBusy] = useState(false);
  const list = people.filter((p) => roles.includes(p.role as 'customer' | 'staff'));

  const add = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      await createPerson({ ...form, role: roles[0] });
      toast(`${form.name} added as ${roles[0]}.`);
      setForm({ name: '', email: '', phone: '', password: '' });
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Could not add the account.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-7 grid gap-6 lg:grid-cols-[1fr_320px]">
      <div>
        <p className="text-[12px] text-white/35">{list.length} {title.toLowerCase()} on record</p>
        {peopleError ? <p className="mt-2 text-[11.5px] text-amber-200">{peopleError}</p> : null}
        <div className="mt-4 overflow-hidden rounded-[24px] border border-white/10">
          <ul className="divide-y divide-white/[0.07]">
            {list.map((person) => (
              <PersonRow key={person.id} person={person} onSave={updatePerson} onRemove={removePerson} isOwner />
            ))}
            {list.length === 0 ? <li className="p-6 text-[12px] text-white/35">No accounts here yet.</li> : null}
          </ul>
        </div>

        {roles[0] === 'staff' ? (
          <div className="mt-5 rounded-[22px] border border-white/10 bg-white/[0.02] p-5">
            <p className="label-xs">Staff powers</p>
            <p className="mt-2 text-[11.5px] leading-relaxed text-white/40">
              Staff load materials, move orders, verify payments and edit customer contacts. They never see the sales
              graphs, the books or the owner account.
            </p>
          </div>
        ) : null}
      </div>

      <form onSubmit={add} className="h-fit rounded-[24px] border border-white/10 bg-white/[0.02] p-5">
        <p className="label-xs">Add {roles[0]}</p>
        <div className="mt-3 space-y-2.5">
          <input
            className="field"
            placeholder="Full name"
            value={form.name}
            onChange={(event) => setForm({ ...form, name: event.target.value })}
            required
          />
          <input
            className="field"
            type="email"
            placeholder="Email"
            value={form.email}
            onChange={(event) => setForm({ ...form, email: event.target.value })}
            required
          />
          <input
            className="field num"
            placeholder="Phone"
            value={form.phone}
            onChange={(event) => setForm({ ...form, phone: event.target.value })}
          />
          <input
            className="field"
            type="password"
            placeholder="Temporary password (8+)"
            value={form.password}
            onChange={(event) => setForm({ ...form, password: event.target.value })}
            required
          />
        </div>
        <button type="submit" className="btn btn-primary mt-3 w-full justify-center" disabled={busy}>
          {busy ? <span className="spinner" /> : <><PlusIcon className="h-3.5 w-3.5" /> Add {roles[0]}</>}
        </button>
        <p className="mt-3 text-[10px] leading-relaxed text-white/30">
          Share the password with them, then ask them to change it after the first sign-in.
        </p>
      </form>
    </div>
  );
}

function PersonRow({
  person,
  onSave,
  onRemove,
  isOwner,
}: {
  person: Profile;
  onSave: (id: string, patch: { name?: string; phone?: string; active?: boolean; role?: 'customer' | 'staff' }) => Promise<void>;
  onRemove: (id: string) => Promise<void>;
  isOwner: boolean;
}) {
  const [name, setName] = useState(person.name);
  const [phone, setPhone] = useState(person.phone);
  const dirty = name.trim() !== person.name || phone.trim() !== person.phone;

  return (
    <li className="flex flex-wrap items-center gap-3 px-4 py-3.5 sm:px-5">
      <div className="min-w-0 flex-1">
        <input
          className="field h-8 max-w-[220px] rounded-[8px] px-2 py-1 text-[12px]"
          value={name}
          aria-label={`Name for ${person.email}`}
          onChange={(event) => setName(event.target.value)}
        />
        <p className="mt-1 truncate text-[10.5px] text-white/35">
          {person.email} · {person.role} · joined {dateTime(person.created_at)}
        </p>
      </div>
      <input
        className="field num h-8 max-w-[150px] rounded-[8px] px-2 py-1 text-[12px]"
        value={phone}
        aria-label={`Phone for ${person.email}`}
        onChange={(event) => setPhone(event.target.value)}
      />
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={!dirty}
          className="rounded-full border border-white/20 px-3 py-1.5 text-[9px] font-semibold uppercase tracking-[0.12em] disabled:opacity-30"
          onClick={() => void onSave(person.id, { name: name.trim(), phone: phone.trim() })}
        >
          Save
        </button>
        {isOwner && person.role !== 'owner' ? (
          <button
            type="button"
            className="rounded-full border border-white/12 px-3 py-1.5 text-[9px] font-semibold uppercase tracking-[0.12em] text-white/50 hover:text-white"
            onClick={() =>
              void onSave(person.id, { role: person.role === 'staff' ? 'customer' : 'staff' })
            }
          >
            {person.role === 'staff' ? 'Make customer' : 'Make staff'}
          </button>
        ) : null}
        <button
          type="button"
          aria-label={`Remove ${person.email}`}
          className="text-white/25 transition-colors hover:text-red-300"
          onClick={() => {
            if (window.confirm(`Remove ${person.email}? Their orders are removed too.`)) void onRemove(person.id);
          }}
        >
          <TrashIcon className="h-4 w-4" />
        </button>
      </div>
    </li>
  );
}

/* ───────────────────────────── Settings ───────────────────────────── */

function SettingsPanel() {
  const { upi, saveUpi } = useStore();
  const { toast } = useUi();
  const [form, setForm] = useState(upi);
  const [busy, setBusy] = useState(false);

  return (
    <div className="mt-7 grid gap-4 lg:grid-cols-2">
      <div className="rounded-[24px] border border-white/10 bg-white/[0.02] p-5">
        <p className="label-xs">UPI collection</p>
        <p className="mt-2 text-[11.5px] leading-relaxed text-white/40">
          The QR at checkout and on every order pays into this address.
        </p>
        <div className="mt-4 space-y-2.5">
          <div>
            <label className="field-label" htmlFor="set-upi">UPI ID</label>
            <input
              id="set-upi"
              className="field num"
              value={form.upi_id}
              onChange={(event) => setForm({ ...form, upi_id: event.target.value })}
            />
          </div>
          <div>
            <label className="field-label" htmlFor="set-payee">Payee name</label>
            <input
              id="set-payee"
              className="field"
              value={form.payee}
              onChange={(event) => setForm({ ...form, payee: event.target.value })}
            />
          </div>
          <div>
            <label className="field-label" htmlFor="set-note">Note shown to the customer</label>
            <input
              id="set-note"
              className="field"
              value={form.note}
              onChange={(event) => setForm({ ...form, note: event.target.value })}
            />
          </div>
        </div>
        <button
          type="button"
          className="btn btn-primary mt-3 w-full justify-center"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await saveUpi(form);
              toast('UPI details saved.');
            } catch (error) {
              toast(error instanceof Error ? error.message : 'Could not save.', 'error');
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy ? <span className="spinner" /> : 'Save UPI details'}
        </button>
      </div>

      <div className="rounded-[24px] border border-white/10 bg-white/[0.02] p-5">
        <p className="label-xs">Records & rules</p>
        <ul className="mt-3 space-y-3 text-[11.5px] leading-relaxed text-white/45">
          <li className="flex gap-2"><ArrowIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-white/30" /> Every order change is stamped with the person, the role and the time. History cannot be edited.</li>
          <li className="flex gap-2"><ArrowIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-white/30" /> Records stay for {RETENTION_YEARS} years. Nothing is deleted by the app.</li>
          <li className="flex gap-2"><ArrowIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-white/30" /> A dispatch is blocked until the payment is verified.</li>
          <li className="flex gap-2"><ArrowIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-white/30" /> Staff see the yard and the customers, never the sales graphs.</li>
        </ul>
      </div>
    </div>
  );
}
