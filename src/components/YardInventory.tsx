import { useEffect, useState } from 'react';
import { useStore } from '../lib/StoreProvider';
import { useUi } from './UiProvider';
import { Sheet, SheetClose } from './UiProvider';
import { PlusIcon, TrashIcon } from './Icons';
import type { Material, UnitKey, UnitOption } from '../lib/types';

const IMAGE_CHOICES = [
  { src: '/images/cement.jpg', label: 'Cement' },
  { src: '/images/tmt.jpg', label: 'TMT steel' },
  { src: '/images/bricks.jpg', label: 'Bricks' },
  { src: '/images/sand.jpg', label: 'Sand' },
  { src: '/images/gravel.jpg', label: 'Aggregate' },
  { src: '/images/aac.jpg', label: 'Blocks' },
  { src: '/images/tiles.jpg', label: 'Tiles' },
];

const UNIT_LABELS: Record<UnitKey, string> = {
  bag: 'Bags',
  ton: 'Metric Tons',
  kg: 'Kilograms',
  cft: 'Cubic Feet',
  piece: 'Pieces',
  thousand: 'Thousands',
  pallet: 'Pallets',
  box: 'Boxes',
  sqft: 'Sq. Feet',
  litre: 'Litres',
  bucket: 'Buckets',
};

function unitsFor(base: UnitKey): UnitOption[] {
  const baseUnit = { key: base, label: UNIT_LABELS[base], factor: 1 };
  if (base === 'bag') return [baseUnit, { key: 'ton', label: 'Metric Tons', factor: 20 }];
  if (base === 'kg') return [baseUnit, { key: 'ton', label: 'Metric Tons', factor: 1000 }];
  if (base === 'cft') return [baseUnit, { key: 'ton', label: 'Metric Tons', factor: 20 }];
  if (base === 'piece') return [baseUnit, { key: 'thousand', label: 'Thousands', factor: 1000 }];
  if (base === 'sqft') return [baseUnit, { key: 'box', label: 'Boxes', factor: 16 }];
  if (base === 'litre') return [baseUnit, { key: 'bucket', label: 'Buckets', factor: 20 }];
  return [baseUnit];
}

interface MaterialDraft {
  id: string;
  name: string;
  brand: string;
  category: 'core' | 'bulk';
  grade: string;
  description: string;
  price: string;
  base_unit: UnitKey;
  stock: string;
  min_qty: string;
  image: string;
}

function emptyDraft(): MaterialDraft {
  return {
    id: '',
    name: '',
    brand: 'TLC Yard',
    category: 'core',
    grade: 'IS compliant',
    description: '',
    price: '',
    base_unit: 'bag',
    stock: '',
    min_qty: '1',
    image: '/images/cement.jpg',
  };
}

/** Materials add / edit / remove. The owner and the yard staff both use this. */
export function YardInventory() {
  const { materials, saveMaterial, removeMaterial } = useStore();
  const { toast } = useUi();
  const [draft, setDraft] = useState<MaterialDraft | null>(null);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[12px] text-white/35">{materials.length} materials in the yard catalogue</p>
        <button type="button" onClick={() => setDraft(emptyDraft())} className="btn btn-primary">
          <PlusIcon className="h-3.5 w-3.5" /> Add material
        </button>
      </div>

      <div className="mt-5 overflow-hidden rounded-[24px] border border-white/10">
        <div className="hidden grid-cols-[1.6fr_0.7fr_0.7fr_0.7fr_auto] gap-4 border-b border-white/10 bg-white/[0.02] px-5 py-3 text-[9px] uppercase tracking-[0.16em] text-white/30 sm:grid">
          <span>Material</span>
          <span>Rate (₹)</span>
          <span>Stock</span>
          <span>Unit</span>
          <span />
        </div>
        <ul className="divide-y divide-white/[0.07]">
          {materials.map((material) => (
            <InventoryRow
              key={material.id}
              material={material}
              onEdit={() =>
                setDraft({
                  id: material.id,
                  name: material.name,
                  brand: material.brand,
                  category: material.category,
                  grade: material.grade,
                  description: material.description,
                  price: String(material.price),
                  base_unit: material.base_unit,
                  stock: String(material.stock),
                  min_qty: String(material.min_qty),
                  image: material.image,
                })
              }
              onSave={async (patch) => {
                try {
                  await saveMaterial({ ...material, ...patch });
                  toast(`${material.brand} updated.`);
                } catch (error) {
                  toast(error instanceof Error ? error.message : 'Could not save.', 'error');
                }
              }}
              onDelete={async () => {
                try {
                  await removeMaterial(material.id);
                  toast('Material removed from the catalogue.');
                } catch (error) {
                  toast(error instanceof Error ? error.message : 'Could not remove.', 'error');
                }
              }}
            />
          ))}
        </ul>
      </div>
      <p className="mt-3 text-[10px] uppercase tracking-[0.1em] text-white/25">
        Price changes apply to new checkouts immediately. Existing orders keep their invoice value.
      </p>

      <Sheet open={Boolean(draft)} onClose={() => setDraft(null)} label="Material editor" className="max-w-[620px]">
        {draft ? (
          <MaterialForm
            draft={draft}
            onChange={setDraft}
            onClose={() => setDraft(null)}
            onSubmit={async (material) => {
              try {
                const existing = materials.find((m) => m.id === material.id);
                await saveMaterial(existing ? { ...material, specs: existing.specs, positions: existing.positions } : material);
                toast(`${material.brand} saved to the catalogue.`);
                setDraft(null);
              } catch (error) {
                toast(error instanceof Error ? error.message : 'Could not save.', 'error');
              }
            }}
          />
        ) : null}
      </Sheet>
    </div>
  );
}

function InventoryRow({
  material,
  onEdit,
  onSave,
  onDelete,
}: {
  material: Material;
  onEdit: () => void;
  onSave: (patch: Partial<Material>) => Promise<void>;
  onDelete: () => Promise<void>;
}) {
  const [price, setPrice] = useState(String(material.price));
  const [stock, setStock] = useState(String(material.stock));

  useEffect(() => {
    setPrice(String(material.price));
    setStock(String(material.stock));
  }, [material.price, material.stock]);

  const dirty = Number(price) !== material.price || Number(stock) !== material.stock;

  return (
    <li className="grid items-center gap-3 px-4 py-4 sm:grid-cols-[1.6fr_0.7fr_0.7fr_0.7fr_auto] sm:gap-4 sm:px-5">
      <div className="flex min-w-0 items-center gap-3">
        <img src={material.image} alt="" className="h-10 w-10 shrink-0 rounded-[8px] object-cover" loading="lazy" />
        <div className="min-w-0">
          <p className="truncate text-[12px] font-medium text-white/85">{material.name}</p>
          <p className="mt-0.5 truncate text-[10px] uppercase tracking-[0.1em] text-white/30">
            {material.category} · {material.grade}
          </p>
        </div>
      </div>
      <label className="flex items-center gap-2 sm:block">
        <span className="text-[9px] uppercase tracking-[0.14em] text-white/30 sm:hidden">Rate</span>
        <input
          className="field num h-9 rounded-[10px] px-2 py-1 text-[12px]"
          value={price}
          inputMode="decimal"
          aria-label={`${material.brand} price`}
          onChange={(event) => setPrice(event.target.value.replace(/[^\d.]/g, ''))}
        />
      </label>
      <label className="flex items-center gap-2 sm:block">
        <span className="text-[9px] uppercase tracking-[0.14em] text-white/30 sm:hidden">Stock</span>
        <input
          className="field num h-9 rounded-[10px] px-2 py-1 text-[12px]"
          value={stock}
          inputMode="numeric"
          aria-label={`${material.brand} stock`}
          onChange={(event) => setStock(event.target.value.replace(/[^\d]/g, ''))}
        />
      </label>
      <span className="num text-[10px] uppercase tracking-[0.1em] text-white/35">{material.base_unit}</span>
      <div className="flex items-center gap-2 sm:justify-end">
        <button
          type="button"
          onClick={onEdit}
          className="rounded-full border border-white/10 px-3 py-1.5 text-[9px] font-semibold uppercase tracking-[0.12em] text-white/45 transition-colors hover:border-white/30 hover:text-white"
        >
          Edit
        </button>
        <button
          type="button"
          disabled={!dirty}
          onClick={() => void onSave({ price: Number(price) || 0, stock: Number(stock) || 0 })}
          className="rounded-full border border-white/20 px-3 py-1.5 text-[9px] font-semibold uppercase tracking-[0.12em] transition-colors hover:bg-white hover:text-black disabled:opacity-30"
        >
          Save
        </button>
        <button
          type="button"
          onClick={() => {
            if (window.confirm(`Remove ${material.name} from the catalogue?`)) void onDelete();
          }}
          aria-label={`Remove ${material.name}`}
          className="text-white/25 transition-colors hover:text-white"
        >
          <TrashIcon className="h-4 w-4" />
        </button>
      </div>
    </li>
  );
}

function MaterialForm({
  draft,
  onChange,
  onClose,
  onSubmit,
}: {
  draft: MaterialDraft;
  onChange: (draft: MaterialDraft) => void;
  onClose: () => void;
  onSubmit: (material: Material) => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const update = (patch: Partial<MaterialDraft>) => onChange({ ...draft, ...patch });

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!draft.name.trim() || !draft.price) return;
    setBusy(true);
    const material: Material = {
      id: draft.id || `mat-${Date.now().toString(36)}`,
      name: draft.name.trim(),
      brand: draft.brand.trim() || 'TLC Yard',
      category: draft.category,
      grade: draft.grade.trim() || 'IS compliant',
      description: draft.description.trim() || 'Yard-stocked material supplied direct to site.',
      specs: [
        { label: 'Grade', value: draft.grade.trim() || 'IS compliant' },
        { label: 'Unit', value: UNIT_LABELS[draft.base_unit] },
        { label: 'Yard stock', value: `${draft.stock || 0} ${draft.base_unit}` },
      ],
      price: Number(draft.price) || 0,
      base_unit: draft.base_unit,
      units: unitsFor(draft.base_unit),
      stock: Number(draft.stock) || 0,
      image: draft.image,
      min_qty: Number(draft.min_qty) || 1,
      positions: [],
    };
    await onSubmit(material);
    setBusy(false);
  };

  return (
    <form onSubmit={submit} className="max-h-[90vh] overflow-y-auto p-6 sm:p-8">
      <div className="flex items-start justify-between">
        <div>
          <p className="label-xs">{draft.id ? 'Edit material' : 'New material'}</p>
          <h2 className="display mt-2 text-2xl">{draft.id ? 'Update the yard listing' : 'Add to the catalogue'}</h2>
        </div>
        <SheetClose onClose={onClose} />
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className="field-label" htmlFor="mf-name">Material name</label>
          <input id="mf-name" className="field" value={draft.name} onChange={(e) => update({ name: e.target.value })} placeholder="UltraTech OPC 53 Grade Cement — 50kg" required />
        </div>
        <div>
          <label className="field-label" htmlFor="mf-brand">Brand</label>
          <input id="mf-brand" className="field" value={draft.brand} onChange={(e) => update({ brand: e.target.value })} />
        </div>
        <div>
          <label className="field-label" htmlFor="mf-grade">Grade / standard</label>
          <input id="mf-grade" className="field" value={draft.grade} onChange={(e) => update({ grade: e.target.value })} />
        </div>
        <div>
          <label className="field-label" htmlFor="mf-price">Rate in ₹</label>
          <input id="mf-price" className="field num" value={draft.price} inputMode="decimal" onChange={(e) => update({ price: e.target.value.replace(/[^\d.]/g, '') })} required />
        </div>
        <div>
          <label className="field-label" htmlFor="mf-stock">Stock</label>
          <input id="mf-stock" className="field num" value={draft.stock} inputMode="numeric" onChange={(e) => update({ stock: e.target.value.replace(/[^\d]/g, '') })} />
        </div>
        <div>
          <label className="field-label" htmlFor="mf-unit">Base unit</label>
          <select id="mf-unit" className="field" value={draft.base_unit} onChange={(e) => update({ base_unit: e.target.value as UnitKey })}>
            {Object.entries(UNIT_LABELS).map(([value, label]) => (
              <option key={value} value={value} className="bg-black">{label}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="field-label" htmlFor="mf-category">Section</label>
          <select id="mf-category" className="field" value={draft.category} onChange={(e) => update({ category: e.target.value as 'core' | 'bulk' })}>
            <option value="core" className="bg-black">Core materials</option>
            <option value="bulk" className="bg-black">Bulk structural</option>
          </select>
        </div>
        <div>
          <label className="field-label" htmlFor="mf-min">Minimum order</label>
          <input id="mf-min" className="field num" value={draft.min_qty} inputMode="numeric" onChange={(e) => update({ min_qty: e.target.value.replace(/[^\d]/g, '') })} />
        </div>
        <div className="sm:col-span-2">
          <label className="field-label" htmlFor="mf-desc">Description</label>
          <textarea id="mf-desc" className="field min-h-[80px] resize-y" value={draft.description} onChange={(e) => update({ description: e.target.value })} placeholder="Short, factual yard description." />
        </div>
        <div className="sm:col-span-2">
          <p className="field-label">Photograph</p>
          <div className="flex flex-wrap gap-2">
            {IMAGE_CHOICES.map((choice) => (
              <button
                key={choice.src}
                type="button"
                onClick={() => update({ image: choice.src })}
                className={`overflow-hidden rounded-[10px] border-2 transition-colors ${draft.image === choice.src ? 'border-white' : 'border-transparent opacity-50 hover:opacity-100'}`}
                aria-label={`Use ${choice.label} photograph`}
              >
                <img src={choice.src} alt="" className="h-14 w-14 object-cover" loading="lazy" />
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-6">
        <button type="submit" className="btn btn-primary w-full" disabled={busy}>
          {busy ? <span className="spinner" /> : 'Save material'}
        </button>
      </div>
    </form>
  );
}
