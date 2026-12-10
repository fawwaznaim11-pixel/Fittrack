import { RefreshCw, CloudOff, X } from 'lucide-react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { Button } from './ui';

/** Shows a banner when a new version is downloaded, or once the app is ready to work offline. */
export default function PwaUpdate() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, reg) {
      // Check for a new version every hour while the app stays open.
      if (reg) setInterval(() => reg.update().catch(() => undefined), 60 * 60 * 1000);
    },
  });

  if (!needRefresh && !offlineReady) return null;
  const close = () => {
    setNeedRefresh(false);
    setOfflineReady(false);
  };

  return (
    <div role="status" className="fixed inset-x-3 bottom-20 z-[60] mx-auto flex max-w-md items-center gap-3 rounded-2xl border border-line bg-surface2 p-3 shadow-2xl lg:bottom-6">
      <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-lime/15 text-lime">
        {needRefresh ? <RefreshCw className="h-4 w-4" /> : <CloudOff className="h-4 w-4" />}
      </div>
      <p className="min-w-0 flex-1 text-sm">
        {needRefresh ? 'A new version of FITTRACK is available.' : 'FITTRACK is ready to work offline.'}
      </p>
      {needRefresh && (
        <Button size="sm" onClick={() => updateServiceWorker(true)}>
          Reload
        </Button>
      )}
      <button onClick={close} aria-label="Dismiss" className="rounded-lg p-1.5 text-muted hover:text-fg">
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
