import { MinusIcon, PlusIcon } from './Icons';

interface StepperProps {
  value: number;
  onChange: (next: number) => void;
  step?: number;
  min?: number;
  max?: number;
  label?: string;
  size?: 'sm' | 'md';
}

export function Stepper({ value, onChange, step = 1, min = 1, max = 999999, label = 'Quantity', size = 'md' }: StepperProps) {
  const pad = size === 'sm' ? 'h-8 w-8' : 'h-11 w-11';
  return (
    <div className="flex items-center gap-1 rounded-full border border-white/15 bg-white/[0.04] p-1" aria-label={label} role="group">
      <button
        type="button"
        className={`grid place-items-center rounded-full text-white/80 transition-colors duration-300 hover:bg-white/10 hover:text-white ${pad}`}
        onClick={() => onChange(Math.max(min, Math.round((value - step) * 100) / 100))}
        aria-label={`Decrease ${label.toLowerCase()}`}
      >
        <MinusIcon />
      </button>
      <input
        className={`num w-14 bg-transparent text-center text-sm font-semibold tabular-nums outline-none ${size === 'sm' ? 'text-xs' : ''}`}
        value={value}
        inputMode="decimal"
        aria-label={label}
        onChange={(event) => {
          const parsed = Number(event.target.value.replace(/[^\d.]/g, ''));
          if (!Number.isNaN(parsed)) onChange(Math.min(max, Math.max(min, parsed)));
        }}
      />
      <button
        type="button"
        className={`grid place-items-center rounded-full text-white/80 transition-colors duration-300 hover:bg-white/10 hover:text-white ${pad}`}
        onClick={() => onChange(Math.min(max, Math.round((value + step) * 100) / 100))}
        aria-label={`Increase ${label.toLowerCase()}`}
      >
        <PlusIcon />
      </button>
    </div>
  );
}
