import type { UserData } from '../types';

/** True when an error looks like a dropped or missing connection rather than a real server error. */
export function isNetworkError(e: unknown): boolean {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return true;
  const msg = String((e as Error)?.message ?? e);
  return /failed to fetch|network ?error|network request failed|load failed|timed? ?out|connection|ERR_INTERNET|ERR_NETWORK/i.test(msg);
}

/**
 * Cloud mode keeps a copy of the user's data on the device so the app opens offline.
 * `synced` is the last state confirmed by the server; `latest` includes edits not yet uploaded.
 */
export interface CloudCache {
  synced: UserData;
  latest: UserData;
}

const key = (uid: string) => `fittrack:cloud-cache:${uid}`;

export function readCache(uid: string): CloudCache | null {
  try {
    const raw = localStorage.getItem(key(uid));
    return raw ? (JSON.parse(raw) as CloudCache) : null;
  } catch {
    return null;
  }
}

export function writeCache(uid: string, patch: Partial<CloudCache>) {
  try {
    const cur = readCache(uid);
    const next = { ...(cur ?? {}), ...patch } as CloudCache;
    if (!next.synced || !next.latest) return;
    localStorage.setItem(key(uid), JSON.stringify(next));
  } catch {
    // Storage full or unavailable: the app still works online, just not offline.
  }
}

export function hasPendingChanges(c: CloudCache | null): boolean {
  return !!c && JSON.stringify(c.synced) !== JSON.stringify(c.latest);
}

export function clearCache(uid: string) {
  localStorage.removeItem(key(uid));
}

/** Ask the browser not to clear this site's storage (sign-in and on-device data) when space is low. */
export function requestPersistentStorage() {
  navigator.storage?.persist?.().catch(() => undefined);
}
