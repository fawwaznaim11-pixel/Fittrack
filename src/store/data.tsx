import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Exercise, UserData, WorkoutSession } from '../types';
import { emptyData, localRepository, supabaseRepository, type Repository } from '../lib/repository';
import { isCloud } from '../lib/supabase';
import { computePRs } from '../lib/stats';
import { useAuth } from './auth';
import { useToast } from './toast';

interface DataCtx {
  data: UserData;
  status: 'loading' | 'ready' | 'error';
  error: string | null;
  saving: boolean;
  syncError: string | null;
  repo: Repository;
  userId: string;
  update(fn: (d: UserData) => UserData): void;
  replaceAll(d: UserData): void;
  reload(): void;
  active: WorkoutSession | null;
  setActive(s: WorkoutSession | null | ((s: WorkoutSession | null) => WorkoutSession | null)): void;
  custom: Exercise[];
}

const Ctx = createContext<DataCtx | null>(null);

export function DataProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const toast = useToast();
  const repo = isCloud ? supabaseRepository : localRepository;
  const userId = user?.id ?? '';

  const [data, setData] = useState<UserData>(emptyData);
  const [status, setStatus] = useState<DataCtx['status']>('loading');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [active, setActiveState] = useState<WorkoutSession | null>(null);

  const savedRef = useRef<UserData>(emptyData());
  const latestRef = useRef<UserData>(data);
  const timer = useRef<number | undefined>(undefined);
  const chain = useRef<Promise<void>>(Promise.resolve());

  // Load data for the signed-in user.
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    setStatus('loading');
    setError(null);
    repo
      .load(userId)
      .then((d) => {
        if (cancelled) return;
        savedRef.current = d;
        latestRef.current = d;
        setData(d);
        setStatus('ready');
        const raw = localStorage.getItem(`fittrack:active:${userId}`);
        setActiveState(raw ? (JSON.parse(raw) as WorkoutSession) : null);
      })
      .catch((e: Error) => {
        if (cancelled) return;
        setError(e.message);
        setStatus('error');
      });
    return () => {
      cancelled = true;
    };
  }, [userId, repo, reloadKey]);

  const flush = useCallback(() => {
    window.clearTimeout(timer.current);
    const next = latestRef.current;
    const uid = userId;
    chain.current = chain.current.then(async () => {
      if (next === savedRef.current) return;
      setSaving(true);
      try {
        await repo.save(uid, savedRef.current, next);
        savedRef.current = next;
        setSyncError(null);
      } catch (e) {
        const msg = (e as Error).message;
        setSyncError(msg);
        toast(`Couldn't save: ${msg}`, 'error');
      } finally {
        setSaving(false);
      }
    });
  }, [repo, userId, toast]);

  const update = useCallback(
    (fn: (d: UserData) => UserData) => {
      setData((prev) => {
        let next = fn(prev);
        if (next.sessions !== prev.sessions) next = { ...next, personalRecords: computePRs(next.sessions) };
        latestRef.current = next;
        return next;
      });
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(flush, isCloud ? 700 : 150);
    },
    [flush],
  );

  const replaceAll = useCallback((d: UserData) => update(() => ({ ...d, personalRecords: computePRs(d.sessions) })), [update]);

  // Flush pending local writes before the tab closes.
  useEffect(() => {
    const h = () => {
      if (!isCloud && latestRef.current !== savedRef.current && userId) localStorage.setItem(`fittrack:data:${userId}`, JSON.stringify(latestRef.current));
    };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [userId]);

  // Theme
  useEffect(() => {
    document.documentElement.dataset.theme = data.settings.theme;
  }, [data.settings.theme]);

  const setActive = useCallback<DataCtx['setActive']>(
    (s) => {
      setActiveState((prev) => {
        const next = typeof s === 'function' ? s(prev) : s;
        const k = `fittrack:active:${userId}`;
        if (next) localStorage.setItem(k, JSON.stringify(next));
        else localStorage.removeItem(k);
        return next;
      });
    },
    [userId],
  );

  const value = useMemo<DataCtx>(
    () => ({ data, status, error, saving, syncError, repo, userId, update, replaceAll, reload: () => setReloadKey((k) => k + 1), active, setActive, custom: data.customExercises }),
    [data, status, error, saving, syncError, repo, userId, update, replaceAll, active, setActive],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useData() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useData outside provider');
  return c;
}
