import { useState, type FormEvent } from 'react';
import { HardDrive, KeyRound, Lock, Mail, ShieldCheck } from 'lucide-react';
import { useAuth } from '../store/auth';
import { Button, Input, Segmented } from '../components/ui';
import { Logo } from '../components/layout/Layout';
import { useToast } from '../store/toast';

const emailOk = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative grid min-h-screen place-items-center overflow-hidden px-4 py-10">
      <div className="pointer-events-none absolute -left-40 -top-40 h-[480px] w-[480px] rounded-full bg-lime/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-40 -right-40 h-[420px] w-[420px] rounded-full bg-lime/5 blur-3xl" />
      <div className="relative w-full max-w-md animate-fadeUp">
        <div className="mb-8 flex justify-center">
          <Logo />
        </div>
        {children}
      </div>
    </div>
  );
}

export function AuthPage() {
  const auth = useAuth();
  const toast = useToast();
  const [tab, setTab] = useState<'in' | 'up' | 'forgot'>('in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  if (auth.mode === 'local') {
    return (
      <Shell>
        <div className="card space-y-5 p-7">
          <div>
            <h1 className="text-2xl font-bold">Your personal fitness coach</h1>
            <p className="mt-2 text-sm text-muted">Plan smarter workouts, log every set and watch your progress add up.</p>
          </div>
          <Button size="lg" className="w-full" onClick={auth.continueLocal}>
            Get started
          </Button>
          <div className="flex gap-3 rounded-xl border border-line bg-surface2/60 p-3.5 text-xs text-muted">
            <HardDrive className="h-4 w-4 shrink-0 text-lime" />
            <p>
              Running in <b className="text-fg">local mode</b>: your data is stored privately in this browser only. To enable accounts, login, password recovery and cloud sync, add your Supabase URL and anon key to <code className="text-fg">.env</code> (see README).
            </p>
          </div>
        </div>
      </Shell>
    );
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    if (!emailOk(email)) return setError('Enter a valid email address.');
    if (tab !== 'forgot') {
      if (password.length < 8) return setError('Password must be at least 8 characters.');
      if (tab === 'up' && password !== confirm) return setError('Passwords do not match.');
    }
    setBusy(true);
    try {
      if (tab === 'in') await auth.signIn(email, password);
      else if (tab === 'up') {
        const r = await auth.signUp(email, password);
        if (r.needsConfirmation) setInfo('Check your inbox to confirm your email, then sign in.');
        else toast('Account created — welcome!');
      } else {
        await auth.resetPassword(email);
        setInfo('If an account exists for that email, a reset link is on its way.');
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Shell>
      <form onSubmit={submit} className="card space-y-5 p-7" noValidate>
        <div>
          <h1 className="text-2xl font-bold">{tab === 'in' ? 'Welcome back' : tab === 'up' ? 'Create your account' : 'Reset password'}</h1>
          <p className="mt-1 text-sm text-muted">{tab === 'forgot' ? "We'll email you a secure reset link." : 'Your training data is private and synced securely.'}</p>
        </div>
        {tab !== 'forgot' && (
          <Segmented
            className="w-full [&>button]:flex-1"
            value={tab}
            onChange={(v) => {
              setTab(v);
              setError(null);
              setInfo(null);
            }}
            options={[
              { value: 'in', label: 'Sign in' },
              { value: 'up', label: 'Sign up' },
            ]}
          />
        )}
        <Input label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
        {tab !== 'forgot' && (
          <Input label="Password" type="password" autoComplete={tab === 'in' ? 'current-password' : 'new-password'} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 8 characters" />
        )}
        {tab === 'up' && <Input label="Confirm password" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />}
        {error && <p className="rounded-lg bg-danger/10 px-3 py-2 text-sm text-danger" role="alert">{error}</p>}
        {info && <p className="rounded-lg bg-lime/10 px-3 py-2 text-sm text-lime" role="status">{info}</p>}
        <Button type="submit" size="lg" className="w-full" loading={busy}>
          {tab === 'in' ? <Lock className="h-4 w-4" /> : tab === 'up' ? <ShieldCheck className="h-4 w-4" /> : <Mail className="h-4 w-4" />}
          {tab === 'in' ? 'Sign in' : tab === 'up' ? 'Create account' : 'Send reset link'}
        </Button>
        <div className="text-center text-sm">
          {tab === 'forgot' ? (
            <button type="button" className="text-muted hover:text-lime" onClick={() => setTab('in')}>
              Back to sign in
            </button>
          ) : (
            tab === 'in' && (
              <button type="button" className="text-muted hover:text-lime" onClick={() => setTab('forgot')}>
                Forgot your password?
              </button>
            )
          )}
        </div>
      </form>
    </Shell>
  );
}

export function ResetPasswordPage() {
  const auth = useAuth();
  const toast = useToast();
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (pw.length < 8) return setError('Password must be at least 8 characters.');
    if (pw !== pw2) return setError('Passwords do not match.');
    setBusy(true);
    try {
      await auth.updatePassword(pw);
      toast('Password updated');
      window.history.replaceState(null, '', '/');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Shell>
      <form onSubmit={submit} className="card space-y-5 p-7">
        <div className="flex items-center gap-3">
          <KeyRound className="h-6 w-6 text-lime" />
          <h1 className="text-2xl font-bold">Choose a new password</h1>
        </div>
        <Input label="New password" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
        <Input label="Confirm new password" type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} />
        {error && <p className="text-sm text-danger" role="alert">{error}</p>}
        <Button type="submit" size="lg" className="w-full" loading={busy}>
          Update password
        </Button>
        <button type="button" className="w-full text-center text-sm text-muted hover:text-fg" onClick={auth.finishRecovery}>
          Skip for now
        </button>
      </form>
    </Shell>
  );
}
