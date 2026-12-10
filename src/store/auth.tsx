import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { supabase, isCloud } from '../lib/supabase';

export interface AuthUser { id: string; email: string | null }

interface AuthCtx {
  user: AuthUser | null;
  loading: boolean;
  mode: 'local' | 'cloud';
  recovering: boolean;
  signIn(email: string, password: string): Promise<void>;
  signUp(email: string, password: string): Promise<{ needsConfirmation: boolean }>;
  signOut(): Promise<void>;
  resetPassword(email: string): Promise<void>;
  updatePassword(password: string): Promise<void>;
  continueLocal(): void;
  finishRecovery(): void;
}

const LOCAL_FLAG = 'fittrack:local-session';
const LAST_USER = 'fittrack:last-user';

/** Whether supabase-js still holds a saved sign-in (it deletes this itself when the sign-in is truly invalid). */
function hasStoredSession() {
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i) ?? '';
    if (k.startsWith('sb-') && k.endsWith('-auth-token')) return true;
  }
  return false;
}

function rememberUser(u: AuthUser) {
  localStorage.setItem(LAST_USER, JSON.stringify(u));
}

/** The last signed-in account, used when the saved sign-in can't be renewed right now (offline, weak signal). */
function lastKnownUser(): AuthUser | null {
  if (!hasStoredSession()) return null;
  try {
    return JSON.parse(localStorage.getItem(LAST_USER) ?? 'null') as AuthUser | null;
  } catch {
    return null;
  }
}
const Ctx = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [recovering, setRecovering] = useState(false);

  useEffect(() => {
    if (!supabase) {
      if (localStorage.getItem(LOCAL_FLAG)) setUser({ id: 'local', email: null });
      setLoading(false);
      return;
    }
    // Open straight away with the saved account; supabase-js confirms or renews it in the background.
    const known = lastKnownUser();
    if (known) {
      setUser(known);
      setLoading(false);
    }
    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        const u = data.session?.user;
        if (u) {
          const au = { id: u.id, email: u.email ?? null };
          rememberUser(au);
          setUser(au);
        } else {
          // A renewal that failed because of the network keeps the saved sign-in;
          // stay signed in and let supabase-js renew it once the connection is back.
          setUser(error ? lastKnownUser() : null);
        }
      })
      .catch(() => setUser(lastKnownUser()))
      .finally(() => setLoading(false));
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') setRecovering(true);
      const u = session?.user;
      if (u) {
        const au = { id: u.id, email: u.email ?? null };
        rememberUser(au);
        setUser((prev) => (prev?.id === u.id && prev.email === au.email ? prev : au));
      } else if (event === 'SIGNED_OUT' || !hasStoredSession()) {
        localStorage.removeItem(LAST_USER);
        setUser(null);
      }
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const value: AuthCtx = {
    user,
    loading,
    mode: isCloud ? 'cloud' : 'local',
    recovering,
    async signIn(email, password) {
      if (!supabase) throw new Error('Cloud accounts are not configured.');
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
    },
    async signUp(email, password) {
      if (!supabase) throw new Error('Cloud accounts are not configured.');
      const { data, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin } });
      if (error) throw error;
      return { needsConfirmation: !data.session };
    },
    async signOut() {
      if (supabase) await supabase.auth.signOut({ scope: 'local' });
      localStorage.removeItem(LOCAL_FLAG);
      localStorage.removeItem(LAST_USER);
      setUser(null);
    },
    async resetPassword(email) {
      if (!supabase) throw new Error('Password recovery requires cloud accounts (Supabase).');
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` });
      if (error) throw error;
    },
    async updatePassword(password) {
      if (!supabase) throw new Error('Cloud accounts are not configured.');
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      setRecovering(false);
    },
    continueLocal() {
      localStorage.setItem(LOCAL_FLAG, '1');
      setUser({ id: 'local', email: null });
    },
    finishRecovery() {
      setRecovering(false);
    },
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useAuth outside provider');
  return c;
}
