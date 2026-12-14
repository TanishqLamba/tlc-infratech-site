import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useStore } from '../lib/StoreProvider';
import { Tracker } from '../components/Tracker';
import { UpiPaymentPanel } from '../components/Payment';
import { OrderHistory } from '../components/OrderHistory';
import { ArrowIcon, SearchIcon } from '../components/Icons';
import { money, dateOnly } from '../lib/format';
import { useUi } from '../components/UiProvider';

export function Track() {
  const { orders, user, findOrder, ready } = useStore();
  const { setAccountOpen } = useUi();
  const [params] = useSearchParams();
  const paramCode = params.get('code') ?? '';
  const placed = params.get('placed') === '1';

  const [code, setCode] = useState(paramCode);
  const [attempted, setAttempted] = useState(Boolean(paramCode));

  const selected = useMemo(() => {
    if (!code.trim()) return undefined;
    return findOrder(code) ?? orders.find((o) => o.code.toLowerCase().includes(code.trim().toLowerCase()));
  }, [code, findOrder, orders]);

  useEffect(() => {
    if (paramCode) {
      setCode(paramCode);
      setAttempted(true);
    }
  }, [paramCode]);

  useEffect(() => {
    if (!code && orders.length > 0) {
      setCode(orders[0].code);
      setAttempted(false);
    }
  }, [orders, code]);

  return (
    <div className="container-page pb-24 pt-32 sm:pt-40">
      <div className="grid gap-10 border-b border-white/10 pb-9 lg:grid-cols-[1fr_auto] lg:items-end">
        <div>
          <p className="label-xs">Delivery updates</p>
          <h1 className="display mt-4 text-[clamp(2.6rem,7vw,5rem)]">Track order</h1>
          <p className="mt-4 max-w-[50ch] text-[13px] leading-relaxed text-white/40">
            Every gate pass, vehicle movement and driver note is pushed from the yard to this timeline. Updates appear
            without a refresh.
          </p>
        </div>

        <form
          onSubmit={(event) => {
            event.preventDefault();
            setAttempted(true);
          }}
          className="flex w-full items-center gap-2 border-b border-white/20 pb-2 focus-within:border-white/60 lg:w-[340px]"
        >
          <SearchIcon className="h-4 w-4 shrink-0 text-white/35" />
          <input
            value={code}
            onChange={(event) => {
              setCode(event.target.value.toUpperCase());
              setAttempted(false);
            }}
            placeholder="TLC-XXXXXX-XXXX"
            aria-label="Order code"
            className="num w-full bg-transparent py-2 text-sm uppercase tracking-[0.08em] outline-none placeholder:text-white/25"
          />
          <button type="submit" aria-label="Find order" className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-white/20 transition-colors hover:bg-white hover:text-black">
            <ArrowIcon className="h-4 w-4" />
          </button>
        </form>
      </div>

      {placed ? (
        <div className="mt-8 rounded-[20px] border border-white/20 bg-white/[0.05] p-5">
          <p className="text-[11px] uppercase tracking-[0.14em] text-white/60">Order received</p>
          <p className="mt-2 text-sm text-white/80">
            The yard is preparing your dispatch. Keep this code: <span className="num font-semibold text-white">{selected?.code ?? code}</span>
          </p>
        </div>
      ) : null}

      <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_300px]">
        <div>
          {selected ? (
            <div className="space-y-4">
              <div className="glass rounded-[28px] p-6 sm:p-8">
                <Tracker order={selected} />
              </div>
              {user ? <UpiPaymentPanel order={selected} /> : null}
              {user ? (
                <div className="rounded-[22px] border border-white/10 bg-white/[0.02] p-5">
                  <OrderHistory order={selected} />
                </div>
              ) : null}
            </div>
          ) : (
            <div className="rounded-[28px] border border-dashed border-white/15 p-8 sm:p-12">
              <p className="display text-[clamp(1.5rem,3vw,2.2rem)]">
                {attempted && code ? 'No order with that code' : 'No order selected'}
              </p>
              <p className="mt-3 max-w-[46ch] text-[13px] leading-relaxed text-white/40">
                {user
                  ? 'Choose an order below or enter the code from your confirmation email.'
                  : 'Sign in to see your orders, or enter the code from your confirmation email.'}
              </p>
              {!user ? (
                <button type="button" onClick={() => setAccountOpen(true)} className="btn btn-primary mt-6">
                  Sign in to see orders
                </button>
              ) : null}
            </div>
          )}
        </div>

        <aside>
          <p className="label-xs">Your orders</p>
          {!ready ? (
            <p className="mt-4 text-[12px] text-white/35">Loading…</p>
          ) : orders.length === 0 ? (
            <div className="mt-4 text-[12px] leading-relaxed text-white/35">
              {user ? (
                <>
                  No orders yet.{' '}
                  <Link to="/shop" className="text-white/70 underline decoration-white/20 underline-offset-4">Shop materials</Link>
                </>
              ) : (
                <button type="button" onClick={() => setAccountOpen(true)} className="text-white/70 underline decoration-white/20 underline-offset-4">
                  Sign in
                </button>
              )}
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-white/10 border-y border-white/10">
              {orders.map((order) => (
                <li key={order.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setCode(order.code);
                      setAttempted(true);
                    }}
                    className={`w-full py-3.5 text-left transition-colors ${order.code === selected?.code ? 'text-white' : 'text-white/55 hover:text-white'}`}
                  >
                    <span className="num block text-[12px] font-medium tracking-[0.04em]">{order.code}</span>
                    <span className="mt-1 flex items-center justify-between text-[10px] uppercase tracking-[0.1em] text-white/30">
                      <span>{dateOnly(order.created_at)}</span>
                      <span className="num">{money(order.total)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-8 rounded-[20px] border border-white/10 p-5">
            <p className="label-xs">Six yard stages</p>
            <ol className="mt-3 space-y-2 text-[12px] text-white/45">
              <li>1 · Waiting</li>
              <li>2 · Loading the material</li>
              <li>3 · Dispatching</li>
              <li>4 · Dispatched</li>
              <li>5 · On the way</li>
              <li>6 · Reached</li>
            </ol>
            <a href="tel:+917495014798" className="num mt-5 block text-[12px] text-white/60 underline decoration-white/15 underline-offset-4">
              +91 7495014798
            </a>
          </div>
        </aside>
      </div>
    </div>
  );
}
