import { dateTime } from '../lib/format';
import type { Order, OrderEvent } from '../lib/types';

const KIND_LABEL: Record<OrderEvent['kind'], string> = {
  created: 'Order placed',
  status: 'Status changed',
  payment: 'Payment update',
  vehicle: 'Vehicle assigned',
  cancel: 'Order cancelled',
  note: 'Note added',
  archive: 'Archived',
};

const ROLE_LABEL: Record<string, string> = {
  owner: 'Owner',
  staff: 'Staff',
  customer: 'Customer',
  system: 'System',
};

/** Who changed what, and when. Append-only, so it cannot be edited later. */
export function OrderHistory({ order, title = 'Change history' }: { order: Order; title?: string }) {
  const events = order.events ?? [];
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <p className="label-xs">{title}</p>
        <p className="num text-[10px] text-white/25">{events.length} entries</p>
      </div>
      {events.length === 0 ? (
        <p className="mt-3 text-[12px] text-white/30">No changes recorded yet.</p>
      ) : (
        <ul className="mt-3 space-y-2.5 border-l border-white/10 pl-4">
          {[...events].reverse().map((event) => (
            <li key={event.id} className="relative">
              <span className="absolute -left-[21px] top-1.5 h-1.5 w-1.5 rounded-full bg-white/40" aria-hidden="true" />
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <p className="text-[11.5px] text-white/75">
                  {KIND_LABEL[event.kind]}
                  {event.from_value || event.to_value ? (
                    <span className="num text-white/40">
                      {' '}
                      {event.from_value || '—'} → {event.to_value || '—'}
                    </span>
                  ) : null}
                </p>
                <p className="num text-[10px] text-white/30">{dateTime(event.created_at)}</p>
              </div>
              <p className="mt-0.5 text-[10.5px] text-white/35">
                {event.actor_name || 'Yard team'} · {ROLE_LABEL[event.actor_role] ?? event.actor_role}
                {event.note ? ` · ${event.note}` : ''}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
