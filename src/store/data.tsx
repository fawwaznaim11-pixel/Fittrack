import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Exercise, UserData, WorkoutSession } from '../types';
import { emptyData, localRepository, supabaseRepository, type Repository } from '../lib/repository';
import { isCloud } from '../lib/supabase';
import { computePRs } from '../lib/stats';
import { useAuth } from './auth';
import { useToast } from './toast';
import { hasPendingChanges, isNetworkError, readCache, writeCache } from '../lib/offline';

interface DataCtx {
  data: UserData;
  status: 'loading' | 'ready' | 'error';
  error: string | null;
  saving: boolean;
  syncError: string | null;
  /** Cloud mode only: the server can't be reached, so changes are kept on this device until it can. */
  offline: boolean;
  /** A background sync with the server is running. */
  syncing: boolean;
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
  const [offline, setOffline] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [active, setActiveState] = useState<WorkoutSession | null>(null);

  const savedRef = useRef<UserData>(emptyData());
  const latestRef = useRef<UserData>(data);
  const timer = useRef<number | undefined>(undefined);
  const chain = useRef<Promise<void>>(Promise.resolve());
  const loadedFor = useRef<string | null>(null);
  const flushRef = useRef<() => void>(() => undefined);

  // Load data for the signed-in user.
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    // A background re-sync keeps the app on screen; only a first load shows the spinner.
    const background = loadedFor.current === userId;
    if (!background) {
      setStatus('loading');
      setError(null);
    }
    const ready = (synced: UserData, latest: UserData) => {
      savedRef.current = synced;
      latestRef.current = latest;
      setData(latest);
      setStatus('ready');
      loadedFor.current = userId;
      const raw = localStorage.getItem(`fittrack:active:${userId}`);
      setActiveState(raw ? (JSON.parse(raw) as WorkoutSession) : null);
    };
    const cache = isCloud ? readCache(userId) : null;
    // Show the copy saved on this device straight away, then sync with the server behind it.
    const fromCache = !background && !!cache?.latest?.profile;
    if (fromCache) ready(cache!.synced, cache!.latest);
    const startLatest = fromCache ? cache!.latest : latestRef.current;
    setSyncing(background || fromCache);
    (async () => {
      let d = await repo.load(userId);
      // Upload only what changed on this device while it was offline, then re-read,
      // so changes made on other devices in the meantime are kept.
      if (cache && hasPendingChanges(cache)) {
        await repo.save(userId, cache.synced, cache.latest);
        d = await repo.load(userId);
      }
      return d;
    })()
      .then((d) => {
        if (cancelled) return;
        setOffline(false);
        setSyncError(null);
        if ((background || fromCache) && latestRef.current !== startLatest) {
          // Edited while the sync ran: keep those edits and upload just them next.
          savedRef.current = startLatest;
          if (isCloud) writeCache(userId, { synced: startLatest, latest: latestRef.current });
          flushRef.current();
          return;
        }
        if (isCloud) writeCache(userId, { synced: d, latest: d });
        ready(d, d);
      })
      .finally(() => !cancelled && setSyncing(false))
      .catch((e: Error) => {
        if (cancelled) return;
        if (isCloud && isNetworkError(e) && (background || fromCache || cache)) {
          setOffline(true);
          if (!background && !fromCache && cache) ready(cache.synced, cache.latest);
          return;
        }
        if (background || fromCache) {
          setSyncError(e.message);
          return;
        }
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
      if (isCloud) writeCache(uid, { synced: savedRef.current, latest: next });
      setSaving(true);
      try {
        await repo.save(uid, savedRef.current, next);
        savedRef.current = next;
        if (isCloud) writeCache(uid, { synced: next, latest: latestRef.current });
        setSyncError(null);
        setOffline(false);
      } catch (e) {
        if (isCloud && isNetworkError(e)) {
          // Kept on the device; uploaded when the connection returns.
          setOffline(true);
          return;
        }
        const msg = (e as Error).message;
        setSyncError(msg);
        toast(`Couldn't save: ${msg}`, 'error');
      } finally {
        setSaving(false);
      }
    });
  }, [repo, userId, toast]);
  flushRef.current = flush;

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

  // Keep pending writes on the device before the tab closes or the app is backgrounded.
  useEffect(() => {
    const h = () => {
      if (!userId || latestRef.current === savedRef.current) return;
      if (isCloud) writeCache(userId, { synced: savedRef.current, latest: latestRef.current });
      else localStorage.setItem(`fittrack:data:${userId}`, JSON.stringify(latestRef.current));
    };
    const onHide = () => document.visibilityState === 'hidden' && h();
    window.addEventListener('beforeunload', h);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.removeEventListener('beforeunload', h);
      document.removeEventListener('visibilitychange', onHide);
    };
  }, [userId]);

  // Back online: re-sync with the server (uploads offline changes, then fetches the latest).
  useEffect(() => {
    if (!isCloud || !userId || !offline) return;
    const h = () => {
      if (latestRef.current !== savedRef.current) writeCache(userId, { synced: savedRef.current, latest: latestRef.current });
      setReloadKey((k) => k + 1);
    };
    window.addEventListener('online', h);
    const t = window.setInterval(() => navigator.onLine && h(), 60_000);
    return () => {
      window.removeEventListener('online', h);
      window.clearInterval(t);
    };
  }, [userId, offline]);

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
    () => ({ data, status, error, saving, syncError, offline, syncing, repo, userId, update, replaceAll, reload: () => setReloadKey((k) => k + 1), active, setActive, custom: data.customExercises }),
    [data, status, error, saving, syncError, offline, syncing, repo, userId, update, replaceAll, active, setActive],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useData() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useData outside provider');
  return c;
}
