import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useStore } from '../lib/StoreProvider';
import { useUi } from './UiProvider';
import { ArrowIcon, BagIcon, CloseIcon, MenuIcon, SearchIcon, UserIcon } from './Icons';

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `relative text-[11px] font-medium uppercase tracking-[0.14em] transition-colors duration-300 ${
    isActive ? 'text-white' : 'text-white/55 hover:text-white'
  }`;

export function Header() {
  const { cartCount, user, mode } = useStore();
  const { setCartOpen, setAccountOpen, setSearchOpen, menuOpen, setMenuOpen } = useUi();
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const location = useLocation();
  const catRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setCategoriesOpen(false);
    setMenuOpen(false);
  }, [location.pathname, setMenuOpen]);

  useEffect(() => {
    if (!categoriesOpen) return;
    const onClick = (event: MouseEvent) => {
      if (catRef.current && !catRef.current.contains(event.target as Node)) setCategoriesOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [categoriesOpen]);

  return (
    <>
      <header className="fixed inset-x-0 top-0 z-50 px-3 pt-3 sm:px-5 sm:pt-5">
        <div className="glass mx-auto flex h-[58px] max-w-[1440px] items-center justify-between gap-3 rounded-full px-4 sm:px-6">
          <nav className="hidden items-center gap-4 xl:gap-7 lg:flex" aria-label="Store">
            <NavLink to="/shop" className={linkClass} end>
              Shop
            </NavLink>
            <div className="relative" ref={catRef}>
              <button
                type="button"
                onClick={() => setCategoriesOpen((v) => !v)}
                className={`flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.14em] transition-colors duration-300 ${
                  categoriesOpen ? 'text-white' : 'text-white/55 hover:text-white'
                }`}
                aria-expanded={categoriesOpen}
                aria-haspopup="true"
              >
                Categories
                <svg viewBox="0 0 24 24" className={`h-3 w-3 transition-transform duration-300 ${categoriesOpen ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                  <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
              {categoriesOpen ? (
                <div className="glass absolute left-1/2 top-[calc(100%+20px)] w-64 -translate-x-1/2 rounded-[20px] p-2">
                  <Link to="/shop?category=core" className="flex items-center justify-between rounded-[14px] px-4 py-3 text-[12px] uppercase tracking-[0.1em] text-white/80 transition-colors hover:bg-white/10 hover:text-white">
                    Core materials <ArrowIcon className="h-3.5 w-3.5" />
                  </Link>
                  <Link to="/shop?category=bulk" className="flex items-center justify-between rounded-[14px] px-4 py-3 text-[12px] uppercase tracking-[0.1em] text-white/80 transition-colors hover:bg-white/10 hover:text-white">
                    Bulk structural <ArrowIcon className="h-3.5 w-3.5" />
                  </Link>
                </div>
              ) : null}
            </div>
            <NavLink to="/track" className={linkClass}>
              Track order
            </NavLink>
            <NavLink to="/orders" className={linkClass}>
              My orders
            </NavLink>
            {user?.role === 'owner' ? (
              <NavLink to="/owner" className={`${linkClass({ isActive: location.pathname === '/owner' })} hidden 2xl:inline`}>
                Owner console
              </NavLink>
            ) : null}
            {user?.role === 'staff' ? (
              <NavLink to="/staff" className={`${linkClass({ isActive: location.pathname === '/staff' })} hidden 2xl:inline`}>
                Staff page
              </NavLink>
            ) : null}
          </nav>

          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            className="grid h-9 w-9 place-items-center rounded-full border border-white/15 text-white/70 lg:hidden"
            aria-label="Open menu"
          >
            <MenuIcon />
          </button>

          <Link
            to="/"
            className="absolute left-1/2 -translate-x-1/2 whitespace-nowrap text-[13px] font-extrabold uppercase tracking-[0.2em] text-white sm:text-sm"
            aria-label="TLC INFRATECH home"
          >
            TLC INFRATECH
          </Link>

          <div className="flex items-center gap-1 sm:gap-3">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="hidden h-9 w-9 place-items-center rounded-full text-white/60 transition-colors hover:bg-white/10 hover:text-white sm:grid"
              aria-label="Search materials"
            >
              <SearchIcon />
            </button>
            <button
              type="button"
              onClick={() => setAccountOpen(true)}
              className="hidden h-9 items-center gap-2 rounded-full px-2 text-[11px] font-medium uppercase tracking-[0.14em] text-white/60 transition-colors hover:text-white sm:flex"
              aria-label={user ? `Account, signed in as ${user.name}` : 'Account'}
              title={user ? user.email : 'Account'}
            >
              <UserIcon className="h-4 w-4" />
              <span className="hidden xl:inline">Account</span>
            </button>
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="num flex h-9 items-center gap-2 rounded-full border border-white/15 bg-white/[0.04] px-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-white transition-colors hover:bg-white hover:text-black sm:px-4"
              aria-label={`Open cart, ${cartCount} items`}
            >
              <BagIcon className="h-4 w-4" />
              <span>({cartCount})</span>
            </button>
          </div>
        </div>
      </header>

      {menuOpen ? (
        <div className="fixed inset-0 z-[70] lg:hidden">
          <div className="absolute inset-0 bg-black/80" onClick={() => setMenuOpen(false)} aria-hidden="true" />
          <div
            className="menu-sheet absolute inset-x-3 top-3 max-h-[calc(100svh-1.5rem)] overflow-y-auto overscroll-contain rounded-[28px] p-5"
            style={{ animation: 'sheet-in 0.45s cubic-bezier(0.22,1,0.36,1) both' }}
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-extrabold uppercase tracking-[0.2em]">TLC INFRATECH</span>
              <button type="button" onClick={() => setMenuOpen(false)} aria-label="Close menu" className="grid h-9 w-9 place-items-center rounded-full border border-white/15">
                <CloseIcon />
              </button>
            </div>
            <nav className="mt-7 flex flex-col divide-y divide-white/10 border-y border-white/10" aria-label="Mobile">
              {[
                { label: 'Shop all materials', to: '/shop' },
                { label: 'Core materials', to: '/shop?category=core' },
                { label: 'Bulk structural', to: '/shop?category=bulk' },
                { label: 'Search materials', to: '#search' },
              { label: 'Track order', to: '/track' },
                { label: 'My orders', to: '/orders' },
                { label: user ? 'My account' : 'Account / owner login', to: '#account' },
                ...(user?.role === 'owner'
                  ? [{ label: 'Owner console', to: '/owner' }]
                  : user?.role === 'staff'
                    ? [{ label: 'Staff page', to: '/staff' }]
                    : [{ label: 'Owner portal', to: '/owner' }]),
              ].map((item) =>
                item.to === '#account' || item.to === '#search' ? (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      if (item.to === '#account') setAccountOpen(true);
                      else setSearchOpen(true);
                    }}
                    className="flex items-center justify-between py-4 text-left text-[13px] uppercase tracking-[0.1em] text-white/80"
                  >
                    {item.label}
                    <ArrowIcon className="h-4 w-4 text-white/40" />
                  </button>
                ) : (
                  <Link key={item.label} to={item.to} className="flex items-center justify-between py-4 text-[13px] uppercase tracking-[0.1em] text-white/80">
                    {item.label}
                    <ArrowIcon className="h-4 w-4 text-white/40" />
                  </Link>
                ),
              )}
            </nav>
            <div className="mt-5 flex items-center justify-between text-[10px] uppercase tracking-[0.16em] text-white/35">
              <span>{mode === 'supabase' ? 'Yard catalogue' : 'Preview build'}</span>
              <a href="tel:+917495014798" className="num hover:text-white">+91 7495014798</a>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
