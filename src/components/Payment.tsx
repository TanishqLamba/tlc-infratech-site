import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { useStore } from '../lib/StoreProvider';
import { useUi } from './UiProvider';
import { money } from '../lib/format';
import { PAYMENT_LABEL, type Order, type PaymentStatus } from '../lib/types';
import { CheckIcon } from './Icons';

const TONE: Record<PaymentStatus, string> = {
  unpaid: 'border-white/15 text-white/55',
  submitted: 'border-amber-300/40 text-amber-200',
  verified: 'border-emerald-400/40 text-emerald-300',
  rejected: 'border-red-400/40 text-red-300',
};

export function PaymentBadge({ status, className = '' }: { status: PaymentStatus; className?: string }) {
  const verified = status === 'verified';
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.14em] ${TONE[status]} ${className}`}
    >
      {verified ? (
        <span className="grid h-3.5 w-3.5 place-items-center rounded-full bg-emerald-400 text-black">
          <CheckIcon className="h-2.5 w-2.5" />
        </span>
      ) : (
        <span className={`h-1.5 w-1.5 rounded-full ${status === 'submitted' ? 'bg-amber-300' : status === 'rejected' ? 'bg-red-400' : 'bg-white/40'}`} aria-hidden="true" />
      )}
      {PAYMENT_LABEL[status]}
    </span>
  );
}

/** UPI QR, the reference form, and the current check state for one order. */
export function UpiPaymentPanel({ order }: { order: Order }) {
  const { upi, submitUtr } = useStore();
  const { toast } = useUi();
  const [qr, setQr] = useState('');
  const [utr, setUtr] = useState(order.payment?.utr ?? '');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const amount = order.total.toFixed(2);
  const link = `upi://pay?pa=${encodeURIComponent(upi.upi_id)}&pn=${encodeURIComponent(upi.payee)}&am=${amount}&cu=INR&tn=${encodeURIComponent(order.code)}`;

  useEffect(() => {
    let alive = true;
    QRCode.toDataURL(link, { margin: 1, width: 480, errorCorrectionLevel: 'M', color: { dark: '#000000', light: '#ffffff' } })
      .then((url) => {
        if (alive) setQr(url);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [link]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await submitUtr(order.id, utr, note);
      toast('Payment reference sent. The yard will check it.');
      setNote('');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not send the reference.';
      setError(message);
      toast(message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const done = order.payment_status === 'verified';

  return (
    <div className="rounded-[22px] border border-white/10 bg-white/[0.02] p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="label-xs">Payment · UPI</p>
        <PaymentBadge status={order.payment_status} />
      </div>

      <div className="mt-4 flex flex-col gap-5 sm:flex-row sm:items-start">
        <div className="shrink-0">
          {qr ? (
            <img src={qr} alt={`UPI QR for ${order.code}`} className="h-[168px] w-[168px] rounded-[14px] bg-white p-2" />
          ) : (
            <div className="h-[168px] w-[168px] animate-pulse rounded-[14px] bg-white/10" />
          )}
          <p className="mt-2 max-w-[168px] break-all text-center text-[10px] text-white/40">{upi.upi_id}</p>
        </div>

        <div className="min-w-0 flex-1">
          <p className="text-[12px] leading-relaxed text-white/55">
            Pay {money(order.total)} to <span className="num text-white/85">{upi.upi_id}</span> and add{' '}
            <span className="num text-white/85">{order.code}</span> in the note. {upi.note}
          </p>

          {order.payment ? (
            <dl className="mt-3 grid gap-1 text-[11px] text-white/45">
              <div className="flex justify-between gap-3">
                <dt>Reference</dt>
                <dd className="num text-white/75">{order.payment.utr}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt>Sent</dt>
                <dd>{new Date(order.payment.submitted_at).toLocaleString('en-IN')}</dd>
              </div>
              {order.payment.verified_by_name ? (
                <div className="flex justify-between gap-3">
                  <dt>Checked by</dt>
                  <dd>{order.payment.verified_by_name}</dd>
                </div>
              ) : null}
              {order.payment.reviewer_note ? (
                <div className="flex justify-between gap-3">
                  <dt>Note</dt>
                  <dd className="text-right text-white/70">{order.payment.reviewer_note}</dd>
                </div>
              ) : null}
            </dl>
          ) : null}

          {order.payment_status === 'submitted' && !done ? (
            <p className="mt-3 rounded-full border border-amber-300/30 bg-amber-300/10 px-3 py-1.5 text-[11px] text-amber-100">
              The yard is checking this reference. Dispatch opens once it matches.
            </p>
          ) : null}

          {done ? (
            <p className="mt-3 inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 py-1.5 text-[11px] text-emerald-200">
              <CheckIcon className="h-3 w-3" /> Payment received. The yard can dispatch.
            </p>
          ) : order.payment_status === 'submitted' ? null : (
            <form onSubmit={submit} className="mt-3 grid gap-2">
              <label className="field-label" htmlFor={`utr-${order.id}`}>
                {order.payment_status === 'rejected' ? 'Send a new UPI reference' : 'UPI reference (UTR)'}
              </label>
              <input
                id={`utr-${order.id}`}
                className="field num uppercase"
                value={utr}
                onChange={(event) => setUtr(event.target.value)}
                placeholder="12-digit reference from your app"
                autoComplete="off"
              />
              <input
                className="field"
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder="Optional — payer name or bank"
              />
              <button type="submit" className="btn btn-primary mt-1 justify-center" disabled={busy}>
                {busy ? <span className="spinner" /> : 'Send for verification'}
              </button>
              {error ? <p className="text-[11px] text-red-300">{error}</p> : null}
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
