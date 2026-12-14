import { useEffect, useRef, useState } from 'react';
import { useStore } from '../lib/StoreProvider';
import { money } from '../lib/format';
import { Sheet, SheetClose, useUi } from './UiProvider';
import { SearchIcon } from './Icons';

export function SearchOverlay() {
  const { materials } = useStore();
  const { searchOpen, setSearchOpen, openMaterial } = useUi();
  const [term, setTerm] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (searchOpen) {
      const timer = window.setTimeout(() => inputRef.current?.focus(), 120);
      return () => window.clearTimeout(timer);
    }
    setTerm('');
    return;
  }, [searchOpen]);

  const results = materials.filter((m) => {
    const haystack = `${m.name} ${m.brand} ${m.grade} ${m.category}`.toLowerCase();
    return haystack.includes(term.trim().toLowerCase());
  });

  return (
    <Sheet open={searchOpen} onClose={() => setSearchOpen(false)} label="Search materials" variant="top">
      <div className="p-5 sm:p-7">
        <div className="flex items-center gap-3 border-b border-white/15 pb-4 focus-within:border-white/50">
          <SearchIcon className="h-5 w-5 shrink-0 text-white/40" />
          <input
            ref={inputRef}
            value={term}
            onChange={(event) => setTerm(event.target.value)}
            placeholder="Search cement, TMT, sand, blocks…"
            aria-label="Search materials"
            className="w-full bg-transparent text-lg text-white outline-none focus:outline-none placeholder:text-white/25 sm:text-xl"
          />
          <SheetClose onClose={() => setSearchOpen(false)} />
        </div>

        <div className="mt-5 max-h-[58vh] overflow-y-auto pr-1">
          {results.length === 0 ? (
            <p className="py-10 text-center text-sm text-white/40">No material matches “{term}”. Try cement, steel or sand.</p>
          ) : (
            <ul className="divide-y divide-white/[0.07]">
              {results.map((material) => (
                <li key={material.id}>
                  <button
                    type="button"
                    onClick={() => openMaterial(material.id)}
                    className="flex w-full items-center gap-4 py-3 text-left transition-colors hover:bg-white/[0.03]"
                  >
                    <img src={material.image} alt="" className="h-12 w-12 shrink-0 rounded-[10px] object-cover" loading="lazy" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-medium text-white/90">{material.name}</span>
                      <span className="mt-0.5 block text-[10px] uppercase tracking-[0.12em] text-white/35">{material.grade}</span>
                    </span>
                    <span className="num shrink-0 text-[12px] tabular-nums text-white/60">
                      {money(material.price)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </Sheet>
  );
}
