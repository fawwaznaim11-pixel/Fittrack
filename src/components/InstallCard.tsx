import { CheckCircle2, Share, Smartphone, SquarePlus } from 'lucide-react';
import { Button, Card, CardHeader } from './ui';
import { isIOS, useInstallPrompt } from '../lib/install';
import { useToast } from '../store/toast';

export default function InstallCard() {
  const { installed, canPrompt, install } = useInstallPrompt();
  const toast = useToast();

  return (
    <Card>
      <CardHeader icon={<Smartphone className="h-4 w-4" />} title="Install app" subtitle={installed ? 'Running as an installed app' : 'Add FITTRACK to your home screen'} />
      {installed ? (
        <p className="flex items-center gap-2 text-sm text-muted">
          <CheckCircle2 className="h-4 w-4 text-lime" /> Installed. It opens full-screen and works offline.
        </p>
      ) : canPrompt ? (
        <>
          <p className="mb-3 text-xs text-muted">Opens full-screen from your home screen and works offline. Your data stays the same.</p>
          <Button
            className="w-full"
            onClick={async () => {
              const ok = await install();
              if (ok) toast('FITTRACK installed', 'success');
            }}
          >
            <SquarePlus className="h-4 w-4" /> Install FITTRACK
          </Button>
        </>
      ) : isIOS() ? (
        <ol className="space-y-2 text-sm text-muted">
          <li>1. Open this page in <span className="text-fg">Safari</span>.</li>
          <li className="flex items-center gap-1">2. Tap <Share className="inline h-4 w-4 text-fg" aria-label="Share" /> <span className="text-fg">Share</span>.</li>
          <li>3. Choose <span className="text-fg">Add to Home Screen</span>.</li>
        </ol>
      ) : (
        <p className="text-sm text-muted">
          In Chrome or Edge, use the install icon in the address bar, or the browser menu → <span className="text-fg">Install app</span> / <span className="text-fg">Add to Home screen</span>.
        </p>
      )}
    </Card>
  );
}
