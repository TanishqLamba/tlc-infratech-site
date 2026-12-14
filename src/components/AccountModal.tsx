import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useStore } from '../lib/StoreProvider';
import { dateOnly } from '../lib/format';
import { Sheet, SheetClose, useUi } from './UiProvider';
import { ArrowIcon, UserIcon } from './Icons';

type View = 'login' | 'signup' | 'otp' | 'forgot' | 'sent';

export function AccountModal() {
  const { accountOpen, setAccountOpen, toast } = useUi();
  const { user, login, signup, verifyOtp, resendOtp, requestPasswordReset, logout, mode, googleLogin } = useStore();
  const navigate = useNavigate();

  const [view, setView] = useState<View>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [devCode, setDevCode] = useState<string | undefined>();
  const [devLink, setDevLink] = useState<string | undefined>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (accountOpen) {
      setError('');
      if (!user) setView('login');
    }
  }, [accountOpen, user]);

  const close = () => setAccountOpen(false);
  const go = (to: string) => {
    close();
    navigate(to);
  };

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await fn();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const submitLogin = (event: React.FormEvent) => {
    event.preventDefault();
    void run(async () => {
      await login(email, password);
      toast('Signed in.');
      close();
    });
  };

  const submitSignup = (event: React.FormEvent) => {
    event.preventDefault();
    if (name.trim().length < 2) return setError('Enter your full name.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) return setError('Enter a valid email address.');
    if (password.length < 8) return setError('Use a password with at least 8 characters.');
    void run(async () => {
      const result = await signup({ name, email, phone, password });
      setDevCode(result.devCode);
      setView('otp');
      toast(result.devCode ? 'Account created. Use the preview code shown.' : 'Account created. Check your email for the code.');
    });
  };

  const submitOtp = (event: React.FormEvent) => {
    event.preventDefault();
    void run(async () => {
      await verifyOtp(email, otp);
      toast('Email verified. Welcome to TLC INFRATECH.');
      close();
    });
  };

  const submitForgot = (event: React.FormEvent) => {
    event.preventDefault();
    void run(async () => {
      const result = await requestPasswordReset(email);
      setDevLink(result.devLink);
      setView('sent');
    });
  };

  return (
    <Sheet open={accountOpen} onClose={close} label="Account" variant="center" className="max-w-[560px]">
      <div className="max-h-[92vh] overflow-y-auto p-6 sm:p-9">
        <div className="flex items-start justify-between">
          <div>
            <p className="label-xs">TLC INFRATECH</p>
            <h2 className="display mt-2 text-2xl">{user ? 'Your account' : view === 'signup' ? 'Create account' : view === 'forgot' || view === 'sent' ? 'Reset access' : view === 'otp' ? 'Verify email' : 'Sign in'}</h2>
          </div>
          <SheetClose onClose={close} />
        </div>

        {user ? (
          <div className="mt-8">
            <div className="flex items-center gap-4 rounded-[20px] border border-white/10 bg-white/[0.03] p-5">
              <span className="grid h-12 w-12 place-items-center rounded-full border border-white/15 text-white/70">
                <UserIcon className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{user.name}</p>
                <p className="truncate text-[12px] text-white/40">{user.email}</p>
                <p className="mt-1 text-[10px] uppercase tracking-[0.14em] text-white/30">
                  {user.role === 'owner' ? 'Owner · Tanishq Lamba' : `Customer since ${dateOnly(user.created_at)}`}
                </p>
              </div>
            </div>

            <div className="mt-5 grid gap-2">
              <button type="button" onClick={() => go('/orders')} className="btn btn-glass w-full justify-between">
                My orders <ArrowIcon className="h-4 w-4" />
              </button>
              <button type="button" onClick={() => go('/track')} className="btn btn-glass w-full justify-between">
                Track a delivery <ArrowIcon className="h-4 w-4" />
              </button>
              {user.role === 'owner' ? (
                <button type="button" onClick={() => go('/owner')} className="btn btn-primary w-full justify-between">
                  Owner console <ArrowIcon className="h-4 w-4" />
                </button>
              ) : null}
            </div>

            <button
              type="button"
              onClick={() => {
                void logout();
                toast('Signed out.');
                setView('login');
              }}
              className="btn btn-ghost mt-6 w-full"
            >
              Sign out
            </button>
            <p className="mt-4 text-center text-[10px] uppercase tracking-[0.14em] text-white/25">
              {mode === 'supabase' ? 'Secured by Supabase' : 'Preview mode · this browser only'}
            </p>
          </div>
        ) : view === 'otp' ? (
          <form onSubmit={submitOtp} className="mt-8">
            <p className="text-[13px] leading-relaxed text-white/50">
              Enter the 6-digit code sent to <span className="text-white/85">{email}</span>.
            </p>
            <p className="mt-2 text-[12px] leading-relaxed text-white/40">
              The code arrives in an email from TLC INFRATECH. It is valid for one hour. Check the spam folder if you do
              not see it.
            </p>
            {devCode ? (
              <div className="mt-5 rounded-[16px] border border-white/15 bg-white/[0.04] p-4">
                <p className="label-xs">Preview code · email service not connected</p>
                <p className="num mt-2 text-2xl font-bold tracking-[0.3em]">{devCode}</p>
                <p className="mt-1 text-[11px] text-white/35">Add SMTP details in .env to send this by email.</p>
              </div>
            ) : null}
            <input
              value={otp}
              onChange={(event) => setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))}
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="000000"
              aria-label="Six digit verification code"
              className="field num mt-5 text-center text-xl tracking-[0.4em]"
            />
            {error ? <p className="mt-3 text-[12px] text-red-300">{error}</p> : null}
            <button type="submit" className="btn btn-primary mt-5 w-full" disabled={busy || otp.length !== 6}>
              {busy ? <span className="spinner" /> : 'Verify and continue'}
            </button>
            <button
              type="button"
              className="btn btn-ghost mt-2 w-full"
              disabled={busy || mode !== 'supabase'}
              onClick={() =>
                void run(async () => {
                  await resendOtp(email);
                  toast('A new code is on the way.');
                })
              }
            >
              Send a new code
            </button>
            <button type="button" onClick={() => setView('login')} className="btn btn-ghost mt-1 w-full">
              Back to sign in
            </button>
          </form>
        ) : view === 'forgot' || view === 'sent' ? (
          <div className="mt-8">
            {view === 'sent' ? (
              <>
                <p className="text-[13px] leading-relaxed text-white/55">
                  If an account exists for <span className="text-white/85">{email}</span>, a secure reset link is on its way.
                </p>
                {devLink ? (
                  <div className="mt-5 rounded-[16px] border border-white/15 bg-white/[0.04] p-4">
                    <p className="label-xs">Preview reset link</p>
                    <Link to={devLink} onClick={close} className="mt-2 block break-words text-[12px] text-white underline decoration-white/30 underline-offset-4">
                      Open reset page →
                    </Link>
                  </div>
                ) : null}
                <button type="button" onClick={() => setView('login')} className="btn btn-glass mt-6 w-full">
                  Back to sign in
                </button>
              </>
            ) : (
              <form onSubmit={submitForgot}>
                <p className="text-[13px] leading-relaxed text-white/50">
                  Enter your account email. We send a secure link to set a new password.
                </p>
                <div className="mt-5">
                  <label className="field-label" htmlFor="forgot-email">Email</label>
                  <input
                    id="forgot-email"
                    type="email"
                    className="field"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="you@site.in"
                    autoComplete="email"
                    required
                  />
                </div>
                {error ? <p className="mt-3 text-[12px] text-red-300">{error}</p> : null}
                <button type="submit" className="btn btn-primary mt-5 w-full" disabled={busy}>
                  {busy ? <span className="spinner" /> : 'Send reset link'}
                </button>
                <button type="button" onClick={() => setView('login')} className="btn btn-ghost mt-2 w-full">
                  Back to sign in
                </button>
              </form>
            )}
          </div>
        ) : (
          <>
            <form onSubmit={view === 'signup' ? submitSignup : submitLogin} className="mt-8 space-y-4">
              {view === 'signup' ? (
                <>
                  <div>
                    <label className="field-label" htmlFor="acc-name">Full name</label>
                    <input id="acc-name" className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder="Site contact name" autoComplete="name" required />
                  </div>
                  <div>
                    <label className="field-label" htmlFor="acc-phone">Phone</label>
                    <input id="acc-phone" className="field num" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91" inputMode="tel" autoComplete="tel" />
                  </div>
                </>
              ) : null}
              <div>
                <label className="field-label" htmlFor="acc-email">Email</label>
                <input id="acc-email" type="email" className="field" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@site.in" autoComplete="email" required />
              </div>
              <div>
                <label className="field-label" htmlFor="acc-password">Password</label>
                <input
                  id="acc-password"
                  type="password"
                  className="field"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={view === 'signup' ? 'At least 8 characters' : 'Your password'}
                  autoComplete={view === 'signup' ? 'new-password' : 'current-password'}
                  required
                />
              </div>
              {error ? <p className="text-[12px] text-red-300">{error}</p> : null}
              <button type="submit" className="btn btn-primary w-full" disabled={busy}>
                {busy ? <span className="spinner" /> : view === 'signup' ? 'Create account' : 'Sign in'}
              </button>

              {mode === 'supabase' ? (
                <>
                  <div className="flex items-center gap-3 pt-1" aria-hidden="true">
                    <span className="h-px flex-1 bg-white/10" />
                    <span className="text-[10px] uppercase tracking-[0.16em] text-white/30">or</span>
                    <span className="h-px flex-1 bg-white/10" />
                  </div>
                  <button
                    type="button"
                    className="btn btn-glass w-full"
                    disabled={busy}
                    onClick={() =>
                      void run(async () => {
                        await googleLogin();
                      })
                    }
                  >
                    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
                      <path fill="#fff" fillOpacity="0.9" d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.9h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.4Z" />
                      <path fill="#fff" fillOpacity="0.6" d="M12 22c2.7 0 5-.9 6.6-2.4l-3.2-2.5c-.9.6-2 1-3.4 1a5.9 5.9 0 0 1-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22Z" />
                      <path fill="#fff" fillOpacity="0.45" d="M6.4 14a6 6 0 0 1 0-3.9V7.5H3.1a10 10 0 0 0 0 9l3.3-2.6Z" />
                      <path fill="#fff" d="M12 6.1c1.5 0 2.8.5 3.8 1.5l2.8-2.8A10 10 0 0 0 3.1 7.5l3.3 2.6A5.9 5.9 0 0 1 12 6.1Z" />
                    </svg>
                    Continue with Google
                  </button>
                </>
              ) : null}
            </form>

            <p className="mt-4 text-center text-[10.5px] leading-relaxed text-white/30">
              You stay signed in on this device until you sign out.
            </p>
            <div className="mt-3 flex items-center justify-between text-[11px] text-white/40">
              <button type="button" onClick={() => setView(view === 'signup' ? 'login' : 'signup')} className="uppercase tracking-[0.1em] transition-colors hover:text-white">
                {view === 'signup' ? 'I have an account' : 'Create account'}
              </button>
              <button type="button" onClick={() => setView('forgot')} className="transition-colors hover:text-white">
                Forgot password?
              </button>
            </div>
          </>
        )}
      </div>
    </Sheet>
  );
}
