import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../lib/StoreProvider';
import { Tracker, LiveBadge } from '../components/Tracker';
import { PaymentBadge, UpiPaymentPanel } from '../components/Payment';
import { OrderHistory } from '../components/OrderHistory';
import { useUi } from '../components/UiProvider';
import { ArrowIcon } from '../components/Icons';
import { dateTime, money } from '../lib/format';
import { stageMeta } from '../lib/types';

export function MyOrders() {
  const { user, orders, ready } = useStore();
  const { setAccountOpen } = useUi();
  const [openId, setOpenId] = useState<string | null>(null);

  if (!ready) {
    return <div className="container-page min-h-[70svh] pt-40 text-sm text-white/40">Loading orders…</div>;
  }

  if (!user) {
    return (
      <div className="container-page flex min-h-[80svh] flex-col items-center justify-center pb-24 pt-32 text-center">
        <p className="label-xs">My orders</p>
        <h1 className="display mt-4 text-[clamp(2.2rem,6vw,4.2rem)]">Sign in to see your dispatches</h1>
        <p className="mt-4 max-w-[38ch] text-[13px] leading-relaxed text-white/40">
          Order history, tax invoices and the live yard tracker stay with your account.
        </p>
        <button type="button" onClick={() => setAccountOpen(true)} className="btn btn-primary mt-8">
          Sign in or create account
        </button>
      </div>
    );
  }

  const active = orders.filter((o) => o.status !== 'reached').length;

  return (
    <div className="container-page pb-24 pt-32 sm:pt-40">
      <div className="flex flex-wrap items-end justify-between gap-6 border-b border-white/10 pb-7">
        <div>
          <p className="label-xs">Account</p>
          <h1 className="display mt-4 text-[clamp(2.4rem,6.5vw,4.8rem)]">My orders</h1>
          <p className="mt-3 text-[13px] text-white/40">
            {orders.length} order{orders.length === 1 ? '' : 's'} · {active} in progress · {user.name}
          </p>
        </div>
        <Link to="/shop" className="group inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.14em] text-white/55 hover:text-white">
          Reorder materials <ArrowIcon className="h-4 w-4 transition-transform group-hover:translate-x-1" />
        </Link>
      </div>

      {orders.length === 0 ? (
        <div className="mt-12 rounded-[28px] border border-dashed border-white/15 p-10 text-center sm:p-16">
          <p className="display text-2xl">Nothing dispatched yet</p>
          <p className="mx-auto mt-3 max-w-[40ch] text-[13px] leading-relaxed text-white/40">
            Your first yard order starts the live tracker. Cement, steel, sand and aggregate ship same day before the 4pm
            cut-off.
          </p>
          <Link to="/shop" className="btn btn-primary mt-7">Shop materials</Link>
        </div>
      ) : (
        <div className="mt-8 space-y-3">
          {orders.map((order) => {
            const open = openId === order.id;
            return (
              <div key={order.id} className="overflow-hidden rounded-[24px] border border-white/10 bg-white/[0.015]">
                <button
                  type="button"
                  onClick={() => setOpenId(open ? null : order.id)}
                  className="flex w-full flex-wrap items-center gap-4 p-5 text-left transition-colors hover:bg-white/[0.03] sm:p-6"
                  aria-expanded={open}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-3">
                      <p className="num text-[13px] font-semibold tracking-[0.02em]">{order.code}</p>
                      <LiveBadge status={order.status} />
                      <PaymentBadge status={order.payment_status} />
                    </div>
                    <p className="mt-1.5 text-[12px] text-white/35">
                      {dateTime(order.created_at)} · {order.items.length} line{order.items.length === 1 ? '' : 's'} ·{' '}
                      {stageMeta(order.status).label}
                    </p>
                  </div>
                  <div className="flex items-center gap-5">
                    <p className="num text-[14px] font-semibold tabular-nums">{money(order.total)}</p>
                    <span className={`grid h-8 w-8 place-items-center rounded-full border border-white/15 transition-transform duration-500 ${open ? 'rotate-90' : ''}`}>
                      <ArrowIcon className="h-4 w-4" />
                    </span>
                  </div>
                </button>
                {open ? (
                  <div className="space-y-5 border-t border-white/10 p-5 sm:p-7">
                    <Tracker order={order} />
                    <UpiPaymentPanel order={order} />
                    <OrderHistory order={order} />
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
