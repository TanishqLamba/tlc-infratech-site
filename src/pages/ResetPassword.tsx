import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useStore } from '../lib/StoreProvider';
import { applyLocalPassword, isSupabaseMode } from '../lib/store';
import { ArrowIcon } from '../components/Icons';

export function ResetPassword() {
  const [params] = useSearchParams();
  const email = params.get('email') ?? '';
  const token = params.get('token') ?? '';
  const transport = params.get('mode') ?? '';

  const { resetPassword, updatePassword } = useStore();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    if (password.length < 8) return setError('Use a password with at least 8 characters.');
    if (password !== confirm) return setError('The two passwords do not match.');
    setBusy(true);
    try {
      if (transport === 'server' && token) {
        const res = await fetch('/api/auth/reset-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, token, password }),
        });
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) throw new Error(data.error || 'Reset link is not valid.');
        if (!isSupabaseMode) await applyLocalPassword(email, password);
      } else if (transport === 'local') {
        await resetPassword(email, token, password);
      } else {
        await updatePassword(password);
      }
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reset the password.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="container-page flex min-h-[85svh] flex-col items-center justify-center pb-24 pt-32">
      <div className="glass w-full max-w-[480px] rounded-[28px] p-7 sm:p-9">
        <p className="label-xs">Account recovery</p>
        <h1 className="display mt-3 text-3xl">{done ? 'Password updated' : 'Set a new password'}</h1>

        {done ? (
          <>
            <p className="mt-4 text-[13px] leading-relaxed text-white/50">
              Your new password is active. Sign in to continue to the yard storefront.
            </p>
            <Link to="/" className="btn btn-primary mt-7 w-full">
              Back to storefront <ArrowIcon className="h-4 w-4" />
            </Link>
          </>
        ) : (
          <form onSubmit={submit} className="mt-6">
            {email ? <p className="num text-[12px] text-white/40">{email}</p> : null}
            <div className="mt-4">
              <label className="field-label" htmlFor="rp-pass">New password</label>
              <input id="rp-pass" type="password" className="field" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" required />
            </div>
            <div className="mt-4">
              <label className="field-label" htmlFor="rp-confirm">Confirm password</label>
              <input id="rp-confirm" type="password" className="field" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" required />
            </div>
            {error ? <p className="mt-3 text-[12px] text-red-300">{error}</p> : null}
            <button type="submit" className="btn btn-primary mt-5 w-full" disabled={busy}>
              {busy ? <span className="spinner" /> : 'Update password'}
            </button>
            {!token && !transport ? (
              <p className="mt-3 text-[11px] leading-relaxed text-white/30">
                Open this page from the reset link in your email. The link is valid for 15 minutes.
              </p>
            ) : null}
          </form>
        )}
      </div>
    </div>
  );
}
