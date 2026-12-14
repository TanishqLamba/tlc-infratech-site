import { STAGES, stageIndex, stageMeta } from '../lib/types';
import type { Order } from '../lib/types';
import { dateTime, money } from '../lib/format';
import { CheckIcon, PhoneIcon, TruckIcon } from './Icons';

export function LiveBadge({ status }: { status: Order['status'] }) {
  return (
    <span className="inline-flex items-center rounded-full border border-white/15 bg-white/[0.04] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-white/80">
      {stageMeta(status).label}
    </span>
  );
}

export function Tracker({ order }: { order: Order }) {
  const current = stageIndex(order.status);
  const percent = current === 0 ? 0 : (current / (STAGES.length - 1)) * 100;

  return (
    <div className="grid gap-8 lg:grid-cols-[1.25fr_0.75fr]">
      <div>
        <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-5">
          <div>
            <p className="label-xs">Order</p>
            <p className="num mt-1 text-lg font-semibold tracking-tight">{order.code}</p>
            <p className="mt-1 text-xs text-white/45">Placed {dateTime(order.created_at)}</p>
          </div>
          <LiveBadge status={order.status} />
        </div>

        <ol className="relative mt-7 space-y-6 pl-8">
          <span className="tl-rail" aria-hidden="true">
            <span className="tl-rail-fill" style={{ height: `${percent}%` }} />
          </span>
          {STAGES.map((stage, index) => {
            const log = [...order.logs].reverse().find((l) => l.stage === stage.key);
            const done = index < current;
            const active = index === current;
            return (
              <li key={stage.key} className="relative">
                <span
                  className={`absolute -left-8 top-1 grid h-[19px] w-[19px] place-items-center rounded-full border transition-colors duration-500 ${
                    done
                      ? 'border-white bg-white text-black'
                      : active
                        ? 'border-white bg-black text-white'
                        : 'border-white/20 bg-black text-transparent'
                  }`}
                  aria-hidden="true"
                >
                  {done ? <CheckIcon className="h-3 w-3" /> : active ? <span className="h-1.5 w-1.5 rounded-full bg-white" /> : null}
                </span>
                <div className={`transition-opacity duration-500 ${index > current ? 'opacity-35' : 'opacity-100'}`}>
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                    <p
                      className={`text-[13px] font-semibold uppercase tracking-[0.08em] ${
                        active ? 'text-white' : done ? 'text-white/85' : 'text-white/70'
                      }`}
                    >
                      {stage.label}
                    </p>
                    <p className="num text-[11px] tabular-nums text-white/40">
                      {log ? dateTime(log.created_at) : active ? 'In progress' : 'Pending'}
                    </p>
                  </div>
                  <p className="mt-1 max-w-[46ch] text-[13px] leading-relaxed text-white/45">{log?.note || stage.detail}</p>
                </div>
              </li>
            );
          })}
        </ol>
      </div>

      <div className="space-y-4">
        <div className="rounded-[20px] border border-white/10 bg-white/[0.025] p-5">
          <div className="flex items-center gap-2 text-white/50">
            <TruckIcon className="h-4 w-4" />
            <p className="label-xs">Vehicle & driver</p>
          </div>
          {order.vehicle_no ? (
            <div className="mt-3 space-y-2">
              <p className="num text-2xl font-bold tracking-tight">{order.vehicle_no}</p>
              {order.driver_name ? <p className="text-sm text-white/60">{order.driver_name}</p> : null}
              {order.driver_phone ? (
                <a href={`tel:${order.driver_phone.replace(/\s/g, '')}`} className="inline-flex items-center gap-2 text-sm text-white/80 underline decoration-white/20 underline-offset-4 hover:text-white">
                  <PhoneIcon className="h-3.5 w-3.5" />
                  <span className="num">{order.driver_phone}</span>
                </a>
              ) : null}
            </div>
          ) : (
            <p className="mt-3 text-sm leading-relaxed text-white/40">
              The yard assigns a vehicle when loading starts. The number and driver contact appear here.
            </p>
          )}
        </div>

        <div className="rounded-[20px] border border-white/10 bg-white/[0.025] p-5">
          <p className="label-xs">Delivering to</p>
          <p className="mt-2 text-sm font-medium text-white/90">{order.customer_name}</p>
          <p className="mt-1 text-[13px] leading-relaxed text-white/50">
            {order.address}
            <br />
            {order.city} — {order.pincode}
          </p>
          <p className="num mt-3 text-[13px] text-white/70">{order.phone}</p>
        </div>

        <div className="rounded-[20px] border border-white/10 bg-white/[0.025] p-5">
          <p className="label-xs">Order value</p>
          <p className="num mt-2 text-2xl font-bold tracking-tight">{money(order.total)}</p>
          <p className="mt-1 text-[11px] text-white/35">{order.items.length} line{order.items.length === 1 ? '' : 's'} · GST inclusive</p>
        </div>
      </div>
    </div>
  );
}
