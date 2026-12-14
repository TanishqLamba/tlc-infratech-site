import { useState } from 'react';
import { Link } from 'react-router-dom';
import { STORE } from '../lib/seed';
import { useUi } from './UiProvider';
import { ArrowIcon, PhoneIcon } from './Icons';

export function Footer() {
  const { toast } = useUi();
  const [email, setEmail] = useState('');
  const [joined, setJoined] = useState(false);

  const subscribe = (event: React.FormEvent) => {
    event.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      toast('Enter a valid email address.', 'error');
      return;
    }
    try {
      const existing = JSON.parse(localStorage.getItem('tlc.rates.v1') || '[]') as string[];
      localStorage.setItem('tlc.rates.v1', JSON.stringify(Array.from(new Set([...existing, email.trim().toLowerCase()]))));
    } catch {
      /* storage is optional for the newsletter */
    }
    setJoined(true);
    setEmail('');
    toast('Rate alert active. The 7am rate lands in your inbox.');
  };

  return (
    <footer className="border-t border-white/10 bg-black">
      <div className="container-page py-16 sm:py-24">
        <div className="grid gap-14 lg:grid-cols-[1.25fr_1fr]">
          <div className="max-w-md">
            <p className="label-xs">Daily material rate alert</p>
            <h2 className="display mt-4 text-[clamp(1.7rem,3.4vw,2.6rem)]">
              The market moves.
              <br />
              Know before you pour.
            </h2>
            <p className="mt-5 text-sm leading-relaxed text-white/45">
              One email each morning with the Panipat yard rate for cement, steel, sand and aggregate. No offers, no noise.
            </p>
            <form onSubmit={subscribe} className="mt-7 flex items-center gap-2 border-b border-white/20 pb-2 focus-within:border-white/60">
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@site.in"
                aria-label="Email for daily material rate alert"
                className="w-full bg-transparent py-2 text-sm text-white outline-none placeholder:text-white/25"
                disabled={joined}
              />
              <button
                type="submit"
                aria-label="Subscribe to daily rates"
                className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-white/20 text-white transition-colors hover:bg-white hover:text-black disabled:opacity-40"
                disabled={joined}
              >
                <ArrowIcon className="h-4 w-4" />
              </button>
            </form>
            {joined ? <p className="mt-3 text-[11px] uppercase tracking-[0.14em] text-white/40">Subscribed · check your inbox at 7am</p> : null}
          </div>

          <div className="grid grid-cols-2 gap-10 sm:grid-cols-3">
            <div>
              <p className="label-xs">We are TLC INFRATECH</p>
              <ul className="mt-5 space-y-3 text-[13px] text-white/55">
                <li><Link to="/shop" className="transition-colors hover:text-white">All materials</Link></li>
                <li><Link to="/shop?category=core" className="transition-colors hover:text-white">Core materials</Link></li>
                <li><Link to="/shop?category=bulk" className="transition-colors hover:text-white">Bulk structural</Link></li>
                <li><Link to="/track" className="transition-colors hover:text-white">Delivery updates</Link></li>
              </ul>
            </div>
            <div>
              <p className="label-xs">Company</p>
              <ul className="mt-5 space-y-3 text-[13px] text-white/55">
                <li><Link to="/#yard" className="transition-colors hover:text-white">The yard</Link></li>
                <li><Link to="/orders" className="transition-colors hover:text-white">My orders</Link></li>
                <li><Link to="/owner" className="text-white/35 transition-colors hover:text-white">Owner portal</Link></li>
                <li><Link to="/privacy" className="transition-colors hover:text-white">Privacy</Link></li>
              </ul>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <p className="label-xs">Dispatch hub</p>
              <address className="mt-5 space-y-3 text-[13px] not-italic leading-relaxed text-white/55">
                <p>Panipat, Haryana</p>
                <p>{STORE.hours}</p>
                <a href={STORE.phoneHref} className="num inline-flex items-center gap-2 text-white/80 transition-colors hover:text-white">
                  <PhoneIcon className="h-3.5 w-3.5" />
                  {STORE.phone}
                </a>
                <p>
                  <a href={`mailto:${STORE.email}`} className="underline decoration-white/15 underline-offset-4 transition-colors hover:text-white">
                    {STORE.email}
                  </a>
                </p>
              </address>
            </div>
          </div>
        </div>

        <div className="mt-16 flex flex-col gap-3 border-t border-white/10 pt-6 text-[10px] uppercase tracking-[0.16em] text-white/30 sm:flex-row sm:items-center sm:justify-between">
          <p>All Rights Reserved © 2026 TLC INFRATECH</p>
          <p>Owned and operated by Tanishq Lamba · Panipat, Haryana</p>
        </div>
      </div>
    </footer>
  );
}
