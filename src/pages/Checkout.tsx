import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useStore } from '../lib/StoreProvider';
import type { QuoteResult } from '../lib/store';
import { money } from '../lib/format';
import { useUi } from '../components/UiProvider';
import { ArrowIcon, CheckIcon } from '../components/Icons';

export function Checkout() {
  const { user, cartLines, cartSubtotal, quote, placeOrder, cart, ready, upi } = useStore();
  const { setAccountOpen, toast } = useUi();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    address: '',
    city: 'Panipat',
    pincode: '',
    notes: '',
  });
  const [quoteData, setQuoteData] = useState<QuoteResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (user) {
      setForm((prev) => ({
        ...prev,
        name: prev.name || user.name,
        email: prev.email || user.email,
        phone: prev.phone || user.phone,
      }));
    }
  }, [user]);

  useEffect(() => {
    let alive = true;
    if (cart.length === 0) {
      setQuoteData(null);
      return;
    }
    quote(cart).then((result) => {
      if (alive) setQuoteData(result);
    });
    return () => {
      alive = false;
    };
  }, [cart, quote]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    if (!user) {
      setAccountOpen(true);
      return;
    }
    if (!form.name.trim() || !form.address.trim() || !form.pincode.trim() || !form.phone.trim()) {
      setError('Complete the site name, phone, address and pincode.');
      return;
    }
    setBusy(true);
    try {
      const order = await placeOrder({ ...form, name: form.name.trim(), address: form.address.trim() });
      toast('Order placed. The yard has been notified.');
      navigate(`/track?code=${encodeURIComponent(order.code)}&placed=1`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not place the order.');
    } finally {
      setBusy(false);
    }
  };

  if (ready && cartLines.length === 0) {
    return (
      <div className="container-page flex min-h-[80svh] flex-col items-center justify-center pb-24 pt-32 text-center">
        <p className="label-xs">Checkout</p>
        <h1 className="display mt-4 text-[clamp(2.2rem,6vw,4.4rem)]">Your cart is empty</h1>
        <p className="mt-4 max-w-[38ch] text-[13px] leading-relaxed text-white/40">
          Choose materials from the yard. The live rate and stock count appear on each material sheet.
        </p>
        <Link to="/shop" className="btn btn-primary mt-8">
          Shop materials <ArrowIcon className="h-4 w-4" />
        </Link>
      </div>
    );
  }

  return (
    <div className="container-page pb-24 pt-32 sm:pt-40">
      <div className="border-b border-white/10 pb-7">
        <p className="label-xs">Secure checkout</p>
        <h1 className="display mt-4 text-[clamp(2.4rem,6vw,4.6rem)]">Dispatch details</h1>
      </div>

      <div className="mt-10 grid gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:gap-16">
        <form onSubmit={submit} className="space-y-5">
          {!user ? (
            <div className="rounded-[20px] border border-white/15 bg-white/[0.04] p-5">
              <p className="text-[13px] font-medium">Sign in to complete the order</p>
              <p className="mt-1 text-[12px] leading-relaxed text-white/40">
                Orders are tied to your account so the live tracker and invoice history stay available.
              </p>
              <button type="button" onClick={() => setAccountOpen(true)} className="btn btn-primary mt-4">
                Sign in or create account
              </button>
            </div>
          ) : null}

          <div className="grid gap-5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="field-label" htmlFor="co-name">Site contact name</label>
              <input id="co-name" className="field" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoComplete="name" required />
            </div>
            <div>
              <label className="field-label" htmlFor="co-phone">Phone</label>
              <input id="co-phone" className="field num" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} inputMode="tel" autoComplete="tel" required />
            </div>
            <div>
              <label className="field-label" htmlFor="co-email">Email</label>
              <input id="co-email" type="email" className="field" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} autoComplete="email" required />
            </div>
            <div className="sm:col-span-2">
              <label className="field-label" htmlFor="co-address">Site address</label>
              <textarea id="co-address" className="field min-h-[92px] resize-y" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="Plot, sector, landmark, gate instructions" autoComplete="street-address" required />
            </div>
            <div>
              <label className="field-label" htmlFor="co-city">City</label>
              <input id="co-city" className="field" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} autoComplete="address-level2" required />
            </div>
            <div>
              <label className="field-label" htmlFor="co-pin">Pincode</label>
              <input id="co-pin" className="field num" value={form.pincode} onChange={(e) => setForm({ ...form, pincode: e.target.value })} inputMode="numeric" autoComplete="postal-code" required />
            </div>
            <div className="sm:col-span-2">
              <label className="field-label" htmlFor="co-notes">Unloading notes</label>
              <input id="co-notes" className="field" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Optional — crane, gate width, site timings" />
            </div>
          </div>

          <div className="rounded-[20px] border border-white/10 bg-white/[0.02] p-5">
            <p className="label-xs">Payment</p>
            <div className="mt-3 flex items-start gap-3">
              <span className="mt-0.5 grid h-5 w-5 place-items-center rounded-full border border-white/40 text-white">
                <CheckIcon className="h-3 w-3" />
              </span>
              <div>
                <p className="text-[13px] font-medium text-white/85">UPI to {upi.payee}</p>
                <p className="mt-1 text-[12px] leading-relaxed text-white/40">
                  After you place the order, a UPI QR and a reference form open on the order page. The yard verifies the
                  reference, and only then does the material leave for dispatch.
                </p>
                <p className="num mt-2 text-[12px] text-white/70">{upi.upi_id}</p>
              </div>
            </div>
          </div>

          {error ? <p className="text-[12px] text-red-300">{error}</p> : null}

          <button type="submit" className="btn btn-primary w-full" disabled={busy}>
            {busy ? <span className="spinner" /> : `Place order · ${money(quoteData?.total ?? cartSubtotal)}`}
          </button>
          <p className="text-center text-[10px] uppercase tracking-[0.12em] text-white/25">
            Totals are recalculated on the server before the order is written.
          </p>
        </form>

        <aside className="lg:sticky lg:top-28 lg:self-start">
          <div className="glass rounded-[28px] p-6 sm:p-7">
            <p className="label-xs">Order summary</p>
            <ul className="mt-5 space-y-4">
              {cartLines.map(({ line, material, unitLabel, lineTotal }) => (
                <li key={`${line.materialId}-${line.unit}`} className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="truncate text-[12px] text-white/80">{material.name}</p>
                    <p className="num mt-1 text-[10px] uppercase tracking-[0.1em] text-white/30">
                      {line.qty} × {unitLabel.replace(/s$/, '').toLowerCase()}
                    </p>
                  </div>
                  <p className="num shrink-0 text-[12px] tabular-nums text-white/80">{money(lineTotal)}</p>
                </li>
              ))}
            </ul>

            <div className="mt-6 space-y-2.5 border-t border-white/10 pt-5 text-[12px]">
              <div className="flex justify-between text-white/50">
                <span>Subtotal</span>
                <span className="num tabular-nums">{money(quoteData?.subtotal ?? cartSubtotal)}</span>
              </div>
              <div className="flex justify-between text-white/50">
                <span>GST · 18%</span>
                <span className="num tabular-nums">{money(quoteData?.gst ?? 0)}</span>
              </div>
              <div className="flex justify-between text-white/50">
                <span>Yard delivery</span>
                <span className="num tabular-nums">{quoteData?.delivery === 0 ? 'Free' : money(quoteData?.delivery ?? 0)}</span>
              </div>
              <div className="flex items-baseline justify-between border-t border-white/10 pt-3">
                <span className="text-[11px] uppercase tracking-[0.14em] text-white/70">Total</span>
                <span className="num text-xl font-bold tracking-tight">{money(quoteData?.total ?? cartSubtotal)}</span>
              </div>
            </div>

            <p className="mt-4 text-[10px] uppercase tracking-[0.1em] text-white/25">
              {quoteData?.verifiedBy === 'server' ? 'Server-verified price' : 'Device-calculated price'} · {quoteData?.items.length ?? 0} lines
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
