import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useStore } from '../lib/StoreProvider';
import { ProductCard } from '../components/ProductCard';
import { MODE_LABEL } from '../lib/store';

export function Shop() {
  const { materials } = useStore();
  const [params, setParams] = useSearchParams();
  const category = params.get('category');

  const list = useMemo(() => {
    if (category === 'core' || category === 'bulk') return materials.filter((m) => m.category === category);
    return materials;
  }, [materials, category]);

  const filters = [
    { key: null, label: 'All materials' },
    { key: 'core', label: 'Core' },
    { key: 'bulk', label: 'Bulk structural' },
  ];

  return (
    <div className="container-page pb-24 pt-32 sm:pt-40">
      <div className="flex flex-wrap items-end justify-between gap-8 border-b border-white/10 pb-7">
        <div>
          <p className="label-xs">TLC INFRATECH · Catalogue</p>
          <h1 className="display mt-4 text-[clamp(2.6rem,7vw,5.4rem)]">
            {category === 'core' ? 'Core materials' : category === 'bulk' ? 'Bulk structural' : 'Shop materials'}
          </h1>
          <p className="mt-4 max-w-[52ch] text-[13px] leading-relaxed text-white/40">
            Prices are the Panipat yard rate, held for the day. GST and delivery are calculated at checkout after a server
            re-check of every line.
          </p>
        </div>
        <div className="text-right">
          <p className="label-xs">{list.length} materials</p>
          <p className="mt-2 text-[11px] text-white/35">{MODE_LABEL}</p>
        </div>
      </div>

      <div className="mt-7 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap gap-2">
          {filters.map((filter) => {
            const active = filter.key === null ? !category : category === filter.key;
            return (
              <button
                key={filter.label}
                type="button"
                onClick={() => {
                  if (filter.key) setParams({ category: filter.key });
                  else setParams({});
                }}
                className={`rounded-full border px-4 py-2 text-[10px] font-medium uppercase tracking-[0.14em] transition-all duration-300 ${
                  active ? 'border-white bg-white text-black' : 'border-white/15 text-white/50 hover:border-white/35 hover:text-white'
                }`}
              >
                {filter.label}
              </button>
            );
          })}
        </div>
        <Link to="/track" className="text-[10px] uppercase tracking-[0.14em] text-white/40 transition-colors hover:text-white">
          Track an existing order →
        </Link>
      </div>

      {list.length === 0 ? (
        <p className="py-24 text-center text-sm text-white/40">No materials in this category yet.</p>
      ) : (
        <div className="mt-12 grid grid-cols-2 gap-x-5 gap-y-12 sm:gap-x-7 lg:grid-cols-4">
          {list.map((material) => (
            <ProductCard key={material.id} material={material} />
          ))}
        </div>
      )}

      <div className="mt-24 grid gap-8 border-t border-white/10 pt-10 sm:grid-cols-3">
        <div>
          <p className="label-xs">Bulk enquiry</p>
          <p className="mt-2 text-[13px] leading-relaxed text-white/45">
            Above 20 metric tons, call the dispatch line for a dedicated rate.
          </p>
        </div>
        <div>
          <p className="label-xs">Delivery</p>
          <p className="mt-2 text-[13px] leading-relaxed text-white/45">
            Free within 25 km of Panipat above ₹15,000. Otherwise ₹450 flat.
          </p>
        </div>
        <div>
          <p className="label-xs">Invoicing</p>
          <p className="mt-2 text-[13px] leading-relaxed text-white/45">
            GST tax invoice issued at dispatch, with the vehicle number on the gate pass.
          </p>
        </div>
      </div>
    </div>
  );
}
