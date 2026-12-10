import { X } from 'lucide-react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { Button } from './ui';

/** Shows a small prompt when a new version of the app has been downloaded. */
export default function PwaUpdate() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, reg) {
      // Check for a new version every hour while the app stays open.
      if (reg) setInterval(() => reg.update().catch(() => undefined), 60 * 60 * 1000);
    },
  });

  if (!needRefresh) return null;

  return (
    <div role="status" className="fixed inset-x-3 top-3 z-[60] mx-auto flex max-w-sm items-center gap-3 rounded-xl border border-line/60 bg-surface2 py-2 pl-4 pr-2 shadow-xl">
      <p className="min-w-0 flex-1 text-sm">New version available</p>
      <Button size="sm" onClick={() => updateServiceWorker(true)}>
        Reload
      </Button>
      <button onClick={() => setNeedRefresh(false)} aria-label="Dismiss" className="rounded-lg p-1.5 text-muted hover:text-fg">
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
