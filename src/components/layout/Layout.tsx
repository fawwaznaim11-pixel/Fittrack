import { useEffect, useState, type ReactNode } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Apple,
  CalendarRange,
  Cloud,
  CloudOff,
  Dumbbell,
  HardDrive,
  LayoutDashboard,
  Library,
  LineChart,
  Menu,
  Play,
  Ruler,
  Settings,
  X,
} from 'lucide-react';
import { useData } from '../../store/data';
import RugbyBallIcon from '../RugbyBallIcon';
import { useAuth } from '../../store/auth';
import { cx, fmtDuration } from '../../lib/utils';

export const NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/plan', label: 'My Workout Plan', icon: CalendarRange },
  { to: '/workout', label: 'Start Workout', icon: Play },
  { to: '/library', label: 'Exercise Library', icon: Library },
  { to: '/rugby', label: 'Rugby', icon: RugbyBallIcon },
  { to: '/equipment', label: 'Equipment', icon: Dumbbell },
  { to: '/progress', label: 'Progress Tracker', icon: LineChart },
  { to: '/measurements', label: 'Body Measurements', icon: Ruler },
  { to: '/nutrition', label: 'Nutrition', icon: Apple },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export function Logo({ compact }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="grid h-7 w-7 place-items-center rounded-lg bg-lime text-onlime">
        <Dumbbell className="h-4 w-4" strokeWidth={2.5} />
      </div>
      {!compact && <span className="text-[15px] font-semibold tracking-tight">FITTRACK</span>}
    </div>
  );
}

function ActiveWorkoutPill() {
  const { active } = useData();
  const navigate = useNavigate();
  const [, tick] = useState(0);
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => tick((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, [active]);
  if (!active) return null;
  return (
    <button onClick={() => navigate('/workout')} className="flex w-full items-center gap-3 rounded-xl border border-line/60 px-3 py-2.5 text-left hover:bg-surface2">
      <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-lime" aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-xs font-medium">Workout in progress</span>
        <span className="block text-xs text-muted">{fmtDuration(Date.now() - new Date(active.startedAt).getTime())}</span>
      </span>
    </button>
  );
}

function SyncStatus() {
  const { saving, syncError, offline, syncing } = useData();
  const { mode, user } = useAuth();
  return (
    <div className="flex items-center gap-2 px-1 text-xs text-muted" title={syncError ?? undefined}>
      {mode === 'local' ? <HardDrive className="h-3.5 w-3.5" /> : offline ? <CloudOff className="h-3.5 w-3.5" /> : syncError ? <CloudOff className="h-3.5 w-3.5 text-danger" /> : <Cloud className="h-3.5 w-3.5" />}
      <span className="truncate">
        {mode === 'local' ? 'Saved on this device' : offline ? 'Offline — will sync when back online' : syncError ? 'Sync error — retrying on next change' : saving || syncing ? 'Syncing…' : `Synced · ${user?.email ?? ''}`}
      </span>
    </div>
  );
}

function NavItems({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav className="flex flex-col gap-0.5" aria-label="Main">
      {NAV.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          end={to === '/'}
          onClick={onNavigate}
          className={({ isActive }) =>
            cx(
              'group flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition',
              isActive ? 'bg-surface2 font-medium text-fg' : 'text-muted hover:text-fg',
            )
          }
        >
          {({ isActive }) => (
            <>
              <Icon className={cx('h-4 w-4', isActive && 'text-lime')} />
              {label}
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}

export default function Layout({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  useEffect(() => {
    setOpen(false);
    window.scrollTo({ top: 0 });
  }, [loc.pathname]);

  return (
    <div className="min-h-screen">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col border-r border-line/50 bg-bg px-4 py-6 lg:flex">
        <div className="mb-8 px-2">
          <Logo />
        </div>
        <NavItems />
        <div className="mt-auto space-y-3">
          <ActiveWorkoutPill />
          <SyncStatus />
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-40 flex items-center justify-between bg-bg/90 px-4 py-3 backdrop-blur lg:hidden">
        <Logo />
        <button onClick={() => setOpen(true)} aria-label="Open navigation menu" aria-expanded={open} className="grid h-10 w-10 place-items-center rounded-xl text-muted hover:text-fg">
          <Menu className="h-5 w-5" />
        </button>
      </header>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 right-0 flex w-[82%] max-w-xs animate-pop flex-col bg-surface px-4 py-5">
            <div className="mb-6 flex items-center justify-between px-2">
              <Logo />
              <button onClick={() => setOpen(false)} aria-label="Close navigation menu" className="grid h-10 w-10 place-items-center rounded-xl text-muted hover:text-fg">
                <X className="h-5 w-5" />
              </button>
            </div>
            <NavItems onNavigate={() => setOpen(false)} />
            <div className="mt-auto space-y-3">
              <ActiveWorkoutPill />
              <SyncStatus />
            </div>
          </div>
        </div>
      )}

      <main className="px-4 pb-28 pt-4 sm:px-6 lg:ml-60 lg:px-12 lg:pb-16 lg:pt-10">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>

      {/* Mobile bottom bar */}
      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-line/50 bg-bg/95 px-2 pb-[max(env(safe-area-inset-bottom),6px)] pt-1.5 backdrop-blur lg:hidden" aria-label="Quick">
        {[NAV[0], NAV[1], NAV[2], NAV[6], NAV[8]].map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => cx('flex flex-col items-center gap-0.5 rounded-lg py-1.5 text-[10px] font-medium', isActive ? 'text-fg' : 'text-muted')}>
            {to === '/workout' ? (
              <span className="grid h-9 w-9 place-items-center rounded-full bg-lime text-onlime">
                <Icon className="h-4 w-4 fill-current" />
              </span>
            ) : (
              <Icon className="h-5 w-5" />
            )}
            <span className={cx('truncate', to === '/workout' && 'sr-only')}>{label.replace('My ', '').replace(' Tracker', '').replace('Start ', '')}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
