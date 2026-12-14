import { useStore } from '../lib/StoreProvider';
import { money } from '../lib/format';
import type { Material } from '../lib/types';
import { useUi } from './UiProvider';
import { PlusIcon } from './Icons';

export function ProductCard({ material }: { material: Material }) {
  const { addToCart } = useStore();
  const { openMaterial, toast } = useUi();
  const unit = material.units[0];

  const add = (event: React.MouseEvent) => {
    event.stopPropagation();
    if (material.stock <= 0) {
      toast('This material is out of stock at the yard.', 'error');
      return;
    }
    addToCart(material.id, unit.key, 1);
    toast(`${material.brand} added to cart.`);
  };

  return (
    <article className="group flex flex-col">
      <button
        type="button"
        onClick={() => openMaterial(material.id)}
        className="frame aspect-[4/5] w-full text-left"
        aria-label={`View ${material.name}`}
      >
        <img src={material.image} alt={material.name} loading="lazy" />
      </button>
      <h3 className="mt-4 truncate text-[13px] font-semibold leading-snug tracking-[-0.01em] text-white/95" title={material.name}>
        {material.name}
      </h3>
      <div className="mt-1.5 flex items-center justify-between gap-2">
        <p className="num min-w-0 truncate text-[13px] text-white/55">
          {money(material.price)}
          <span className="ml-1 hidden text-[10px] uppercase tracking-[0.08em] text-white/30 sm:inline">/ {unit.label.replace(/s$/, '').toLowerCase()}</span>
        </p>
        <button type="button" onClick={add} className="add-pill shrink-0" aria-label={`Add ${material.name} to cart`}>
          <PlusIcon className="mr-1 h-3 w-3" /> Add
        </button>
      </div>
    </article>
  );
}
