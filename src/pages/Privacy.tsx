import { Link } from 'react-router-dom';
import { STORE } from '../lib/seed';

const blocks: { title: string; body: string }[] = [
  {
    title: 'What we collect',
    body:
      'Your name, phone number, email address, site delivery address, the materials you order, and the UPI reference you submit for payment. We do not collect card numbers or bank passwords.',
  },
  {
    title: 'Why we collect it',
    body:
      'To confirm your order, to send the correct material to the correct site, to check your UPI payment against our bank statement, and to keep the invoice the law asks us to keep.',
  },
  {
    title: 'Who can see it',
    body:
      'You see your own orders and payment state. Yard staff see the order and delivery details they need to load and dispatch. The owner sees all records. Each record is protected by database rules, so one customer cannot read another customer’s order.',
  },
  {
    title: 'Google sign-in',
    body:
      'If you sign in with Google, Google tells us your name, email address and profile photo link. We do not read your Gmail, contacts, files or calendar. We never post to your account.',
  },
  {
    title: 'How long we keep it',
    body:
      'Order and payment records are kept for ten years, as required for tax and accounting. Your sign-in session stays on your own device until you sign out or clear the browser data.',
  },
  {
    title: 'What we never do',
    body: 'We do not sell your data, rent it, or send it to advertisers. There are no third-party tracking or advertising scripts on this site.',
  },
  {
    title: 'Your choices',
    body:
      'Write to us to see, correct or close your account. You can also ask us to delete your details; we keep only the order records the law requires us to keep.',
  },
];

export function Privacy() {
  return (
    <div className="container-page pb-24 pt-32 sm:pt-40">
      <p className="label-xs">Privacy</p>
      <h1 className="display mt-4 text-[clamp(2.2rem,6vw,4.6rem)]">Your data stays yours.</h1>
      <p className="mt-6 max-w-2xl text-[13px] leading-relaxed text-white/45">
        TLC INFRATECH runs this storefront from Panipat, Haryana. This page says, in plain words, what we keep and who
        can see it. Last updated 14 December 2026.
      </p>

      <div className="mt-14 grid gap-px overflow-hidden rounded-2xl border border-white/10 bg-white/10 sm:grid-cols-2">
        {blocks.map((block) => (
          <section key={block.title} className="bg-black p-7 sm:p-9">
            <h2 className="text-sm font-semibold uppercase tracking-[0.12em] text-white">{block.title}</h2>
            <p className="mt-4 text-[13px] leading-relaxed text-white/50">{block.body}</p>
          </section>
        ))}
        <section className="bg-black p-7 sm:p-9">
          <h2 className="text-sm font-semibold uppercase tracking-[0.12em] text-white">Talk to a person</h2>
          <p className="mt-4 text-[13px] leading-relaxed text-white/50">
            Questions about your data go to{' '}
            <a className="underline decoration-white/20 underline-offset-4 hover:text-white" href={`mailto:${STORE.email}`}>
              {STORE.email}
            </a>{' '}
            or{' '}
            <a className="underline decoration-white/20 underline-offset-4 hover:text-white" href={STORE.phoneHref}>
              {STORE.phone}
            </a>
            . Panipat, Haryana, India.
          </p>
        </section>
      </div>

      <Link to="/" className="btn btn-glass mt-12">
        Back to the storefront
      </Link>
    </div>
  );
}
