import { useNavigate } from 'react-router-dom';
import { useStore } from '../lib/StoreProvider';
import { money } from '../lib/format';
import { FREE_DELIVERY_ABOVE } from '../lib/store';
import { Sheet, SheetClose, useUi } from './UiProvider';
import { Stepper } from './Stepper';
import { ArrowIcon, BagIcon, TrashIcon } from './Icons';

export function CartDrawer() {
  const { cartLines, cartSubtotal, setLineQty, removeLine } = useStore();
  const { cartOpen, setCartOpen } = useUi();
  const navigate = useNavigate();
  const close = () => setCartOpen(false);

  const remaining = Math.max(0, FREE_DELIVERY_ABOVE - cartSubtotal);

  return (
    <Sheet open={cartOpen} onClose={close} label="Shopping cart" variant="drawer">
      <div className="flex h-full flex-col">
        <div className="flex items-start justify-between border-b border-white/10 p-6">
          <div>
            <p className="label-xs">Your selection</p>
            <h2 className="display mt-2 text-2xl">Cart</h2>
          </div>
          <SheetClose onClose={close} />
        </div>

        {cartLines.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
            <span className="grid h-16 w-16 place-items-center rounded-full border border-white/10 text-white/30">
              <BagIcon className="h-6 w-6" />
            </span>
            <p className="mt-6 text-sm text-white/55">Your cart is empty.</p>
            <p className="mt-2 max-w-[24ch] text-[12px] leading-relaxed text-white/30">
              Add cement, steel or aggregates and the yard will queue your dispatch.
            </p>
            <button
              type="button"
              onClick={() => {
                close();
                navigate('/shop');
              }}
              className="btn btn-glass mt-7"
            >
              Shop materials
            </button>
          </div>
        ) : (
          <>
            <ul className="flex-1 divide-y divide-white/[0.07] overflow-y-auto px-6">
              {cartLines.map(({ line, material, unitLabel, unitPrice, lineTotal }) => (
                <li key={`${line.materialId}-${line.unit}`} className="flex gap-4 py-5">
                  <img src={material.image} alt="" className="h-[72px] w-[62px] shrink-0 rounded-[10px] object-cover" loading="lazy" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-3">
                      <p className="line-clamp-2 text-[12px] font-medium leading-snug text-white/90">{material.name}</p>
                      <button
                        type="button"
                        onClick={() => removeLine(line.materialId, line.unit)}
                        aria-label={`Remove ${material.name}`}
                        className="shrink-0 text-white/30 transition-colors hover:text-white"
                      >
                        <TrashIcon className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <p className="num mt-1 text-[10px] uppercase tracking-[0.1em] text-white/35">
                      {money(unitPrice)} / {unitLabel.replace(/s$/, '').toLowerCase()}
                    </p>
                    <div className="mt-3 flex items-center justify-between gap-3">
                      <Stepper
                        value={line.qty}
                        onChange={(next) => setLineQty(line.materialId, line.unit, next)}
                        min={1}
                        size="sm"
                        label={`${material.brand} quantity`}
                      />
                      <p className="num text-[13px] font-semibold tabular-nums">{money(lineTotal)}</p>
                    </div>
                  </div>
                </li>
              ))}
            </ul>

            <div className="border-t border-white/10 p-6">
              <div className="flex items-baseline justify-between">
                <p className="text-[11px] uppercase tracking-[0.14em] text-white/40">Subtotal</p>
                <p className="num text-lg font-bold tracking-tight">{money(cartSubtotal)}</p>
              </div>
              <p className="mt-2 text-[11px] text-white/35">
                {remaining > 0 ? `${money(remaining)} more for free delivery.` : 'Free yard delivery applied.'} GST calculated at checkout.
              </p>
              <button
                type="button"
                onClick={() => {
                  close();
                  navigate('/checkout');
                }}
                className="btn btn-primary mt-5 w-full"
              >
                Checkout <ArrowIcon className="h-4 w-4" />
              </button>
              <button type="button" onClick={close} className="btn btn-ghost mt-2 w-full">
                Continue shopping
              </button>
            </div>
          </>
        )}
      </div>
    </Sheet>
  );
}
