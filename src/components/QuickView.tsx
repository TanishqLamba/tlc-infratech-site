import { useEffect, useMemo, useState } from 'react';
import { useStore } from '../lib/StoreProvider';
import { money, qty as fmtQty } from '../lib/format';
import type { UnitKey } from '../lib/types';
import { Sheet, SheetClose, useUi } from './UiProvider';
import { Stepper } from './Stepper';
import { ArrowIcon, CheckIcon, TruckIcon } from './Icons';

export function QuickView() {
  const { materials, addToCart } = useStore();
  const { quickViewId, closeMaterial, toast } = useUi();
  const material = materials.find((m) => m.id === quickViewId);
  const [unit, setUnit] = useState<UnitKey>('bag');
  const [amount, setAmount] = useState(1);

  useEffect(() => {
    if (material) {
      setUnit(material.units[0].key);
      setAmount(material.min_qty > 1 ? Math.min(material.min_qty, 10) : 1);
    }
  }, [material?.id]);

  const activeUnit = useMemo(() => material?.units.find((u) => u.key === unit) ?? material?.units[0], [material, unit]);
  const unitPrice = material && activeUnit ? Math.round(material.price * activeUnit.factor * 100) / 100 : 0;
  const lineTotal = Math.round(unitPrice * amount * 100) / 100;
  const baseUsed = activeUnit ? amount * activeUnit.factor : 0;
  const overStock = material ? baseUsed > material.stock : false;

  const add = () => {
    if (!material || !activeUnit) return;
    if (overStock) {
      toast(`Only ${fmtQty(material.stock)} ${material.base_unit === 'piece' ? 'pieces' : 'base units'} in stock.`, 'error');
      return;
    }
    addToCart(material.id, activeUnit.key, amount);
    toast(`${material.brand} added to cart.`);
    closeMaterial();
  };

  return (
    <Sheet open={Boolean(material)} onClose={closeMaterial} label="Material details">
      {material && activeUnit ? (
        <div className="grid max-h-[92vh] grid-cols-1 overflow-y-auto sm:max-h-[88vh] sm:grid-cols-[0.9fr_1.1fr]">
          <div className="relative min-h-[280px]">
            <div className="frame h-[280px] rounded-none border-0 sm:absolute sm:inset-0 sm:h-auto sm:min-h-full sm:rounded-l-[28px] sm:rounded-r-none">
              <img src={material.image} alt={material.name} className="h-full w-full object-cover" />
            </div>
            <div className="absolute left-5 top-5 z-10">
              <SheetClose onClose={closeMaterial} light />
            </div>
          </div>

          <div className="flex flex-col p-6 sm:p-9">
            <div>
              <p className="eyebrow">{material.category === 'core' ? 'Core material' : 'Bulk structural'} · {material.brand} · {material.grade}</p>
              <h2 className="display mt-3 text-[clamp(1.5rem,2.6vw,2.3rem)] leading-[1.02]">{material.name}</h2>
              <p className="mt-4 max-w-[46ch] text-[13px] leading-relaxed text-white/50">{material.description}</p>
            </div>

            <div className="mt-7 border-y border-white/10 py-5">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="label-xs">Rate</p>
                  <p className="num mt-1 text-3xl font-bold tracking-tight">{money(unitPrice)}</p>
                  <p className="mt-1 text-[11px] text-white/35">per {activeUnit.label.replace(/s$/, '').toLowerCase()} · excluding GST</p>
                </div>
                <div className="text-right">
                  <p className="label-xs">Yard stock</p>
                  <p className="num mt-1 text-sm font-semibold text-white/80">{fmtQty(material.stock)} {material.base_unit}</p>
                  <p className="mt-1 text-[11px] text-white/35">Stock at the Panipat yard</p>
                </div>
              </div>

              <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="label-xs mb-2">Order unit</p>
                  <div className="inline-flex rounded-full border border-white/15 bg-white/[0.04] p-1">
                    {material.units.map((u) => (
                      <button
                        key={u.key}
                        type="button"
                        onClick={() => setUnit(u.key)}
                        className={`rounded-full px-4 py-2 text-[11px] font-medium uppercase tracking-[0.1em] transition-all duration-300 ${
                          unit === u.key ? 'bg-white text-black' : 'text-white/55 hover:text-white'
                        }`}
                      >
                        {u.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="label-xs mb-2">Quantity</p>
                  <Stepper value={amount} onChange={setAmount} min={1} max={99999} label={`Quantity in ${activeUnit.label}`} />
                </div>
              </div>
            </div>

            <div className="mt-5 flex items-center justify-between">
              <div>
                <p className="label-xs">Line total</p>
                <p className="num mt-1 text-xl font-bold tracking-tight">{money(lineTotal)}</p>
              </div>
              <button type="button" onClick={add} className="btn btn-primary" disabled={material.stock <= 0}>
                {material.stock <= 0 ? 'Out of stock' : 'Add to cart'}
                <ArrowIcon className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3 flex items-center gap-2 text-[11px] text-white/35">
              <TruckIcon className="h-3.5 w-3.5" />
              Dispatch from TLC Yard · free delivery above ₹15,000
            </div>

            <div className="mt-7">
              <p className="label-xs">Technical specification</p>
              <dl className="mt-3 divide-y divide-white/[0.07] border-y border-white/[0.07]">
                {material.specs.map((spec) => (
                  <div key={spec.label} className="flex items-baseline justify-between gap-6 py-2.5">
                    <dt className="text-[12px] text-white/40">{spec.label}</dt>
                    <dd className="num text-right text-[12px] font-medium text-white/80">{spec.value}</dd>
                  </div>
                ))}
              </dl>
            </div>

            {material.positions && material.positions.length > 0 ? (
              <div className="mt-6">
                <p className="label-xs">Specified for</p>
                <ul className="mt-3 grid gap-2">
                  {material.positions.map((position) => (
                    <li key={position.name} className="flex items-start gap-2.5 text-[12px] text-white/60">
                      <CheckIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-white/40" />
                      <span>
                        <span className="text-white/85">{position.name}</span>
                        <span className="text-white/35"> — {position.detail}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </Sheet>
  );
}
