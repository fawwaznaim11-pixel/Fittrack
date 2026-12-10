import { useRef, useState } from 'react';
import { Cloud, Database, Download, HardDrive, LogOut, Moon, Save, Sun, Trash2, Upload, User } from 'lucide-react';
import type { Profile, UserData } from '../types';
import { useData } from '../store/data';
import { useAuth } from '../store/auth';
import { useToast } from '../store/toast';
import { Button, Card, CardHeader, PageHeader, Segmented, Stepper, Toggle, useConfirm } from '../components/ui';
import { GoalFields, LimitationFields, PersonalFields, ScheduleFields, validateProfile, type Errors } from '../components/ProfileFields';
import BodyStats from '../components/BodyStats';
import InstallCard from '../components/InstallCard';
import { upsertWeight } from '../components/WeightLogger';
import { generatePlan } from '../lib/generator';
import { suggestedTargets } from '../lib/calculations';
import { DATA_VERSION, emptyData } from '../lib/repository';
import { toISODate } from '../lib/utils';

type Tab = 'personal' | 'goal' | 'schedule' | 'limits';
const PLAN_FIELDS: (keyof Profile)[] = ['goal', 'experience', 'daysPerWeek', 'durationMin', 'location', 'limitations', 'avoidText'];

export default function SettingsPage() {
  const { data, update, replaceAll, custom, repo } = useData();
  const auth = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const [tab, setTab] = useState<Tab>('personal');
  const [p, setP] = useState<Profile>(data.profile!);
  const [errors, setErrors] = useState<Errors>({});
  const fileRef = useRef<HTMLInputElement>(null);
  const dirty = JSON.stringify(p) !== JSON.stringify(data.profile);

  const save = async () => {
    const e = validateProfile(p);
    setErrors(e);
    if (Object.keys(e).length) {
      setTab('personal');
      return toast('Please fix the highlighted fields', 'error');
    }
    const old = data.profile!;
    const planChanged = PLAN_FIELDS.some((k) => JSON.stringify(old[k]) !== JSON.stringify(p[k]));
    const profile = { ...p, name: p.name.trim() };
    update((d) => {
      let next: UserData = { ...d, profile };
      if (profile.weightKg !== old.weightKg) next = upsertWeight(next, toISODate(), profile.weightKg);
      if (!d.nutritionTargets?.custom) next.nutritionTargets = suggestedTargets(profile);
      return next;
    });
    toast('Profile saved');
    if (planChanged && (await confirm({ title: 'Update your workout plan?', message: 'You changed settings that affect your training. Generate a new plan to match? (Your history is kept.)', confirmLabel: 'Regenerate plan' }))) {
      update((d) => ({ ...d, plan: generatePlan({ profile, equipment: d.equipment, custom }) }));
      toast('Plan regenerated');
    }
  };

  const exportData = () => {
    const blob = new Blob([JSON.stringify({ ...data, exportedAt: new Date().toISOString() }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `fittrack-backup-${toISODate()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  const importData = async (file?: File) => {
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as Partial<UserData>;
      if (typeof parsed !== 'object' || !parsed || !Array.isArray(parsed.sessions) || !('profile' in parsed)) throw new Error('This does not look like a FITTRACK backup.');
      if (!(await confirm({ title: 'Import backup?', message: 'This replaces all current data in this account with the backup contents.', confirmLabel: 'Import', danger: true }))) return;
      const base = emptyData();
      replaceAll({ ...base, ...parsed, photos: [], version: DATA_VERSION, settings: { ...base.settings, ...(parsed.settings ?? {}) } } as UserData);
      if (parsed.profile) setP(parsed.profile);
      toast('Backup imported (progress photos are not included in backups)');
    } catch (e) {
      toast(`Import failed: ${(e as Error).message}`, 'error');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const resetAll = async () => {
    if (!(await confirm({ title: 'Delete all data?', message: 'This permanently removes your profile, plan, workouts, measurements and nutrition logs. This cannot be undone.', confirmLabel: 'Delete everything', danger: true }))) return;
    for (const ph of data.photos) await repo.deletePhoto(ph.storagePath).catch(() => undefined);
    replaceAll(emptyData());
    toast('All data deleted', 'info');
  };

  const s = data.settings;
  const setSettings = (patch: Partial<typeof s>) => update((d) => ({ ...d, settings: { ...d.settings, ...patch } }));

  return (
    <div>
      <PageHeader
        title="Settings"
        subtitle="Edit your profile, preferences and data."
        action={
          <Button onClick={save} disabled={!dirty}>
            <Save className="h-4 w-4" /> Save profile
          </Button>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
        <div className="space-y-4">
          <Card>
            <CardHeader icon={<User className="h-4 w-4" />} title="Profile" subtitle={dirty ? 'Unsaved changes' : 'All changes saved'} />
            <Segmented
              className="mb-5 flex w-full overflow-x-auto [&>button]:flex-1"
              value={tab}
              onChange={setTab}
              options={[
                { value: 'personal', label: 'Personal' },
                { value: 'goal', label: 'Goal' },
                { value: 'schedule', label: 'Schedule' },
                { value: 'limits', label: 'Limitations' },
              ]}
            />
            {tab === 'personal' && <PersonalFields p={p} set={(x) => setP({ ...p, ...x })} errors={errors} />}
            {tab === 'goal' && <GoalFields p={p} set={(x) => setP({ ...p, ...x })} />}
            {tab === 'schedule' && <ScheduleFields p={p} set={(x) => setP({ ...p, ...x })} />}
            {tab === 'limits' && <LimitationFields p={p} set={(x) => setP({ ...p, ...x })} />}
            <div className="mt-6 flex justify-end gap-2">
              {dirty && (
                <Button variant="ghost" onClick={() => setP(data.profile!)}>
                  Discard
                </Button>
              )}
              <Button onClick={save} disabled={!dirty}>
                <Save className="h-4 w-4" /> Save profile
              </Button>
            </div>
          </Card>
          <Card>
            <CardHeader title="Body calculations" subtitle="Based on your saved profile and latest weight" />
            <BodyStats profile={data.profile!} weights={data.weights} />
          </Card>
        </div>

        <div className="space-y-4">
          <InstallCard />

          <Card>
            <CardHeader title="Preferences" />
            <div className="mb-3 flex items-center justify-between">
              <span className="text-sm font-medium">Theme</span>
              <Segmented
                size="sm"
                value={s.theme}
                onChange={(theme) => setSettings({ theme })}
                options={[
                  { value: 'dark', label: (<span className="flex items-center gap-1"><Moon className="h-3.5 w-3.5" /> Dark</span>) },
                  { value: 'light', label: (<span className="flex items-center gap-1"><Sun className="h-3.5 w-3.5" /> Light</span>) },
                ]}
              />
            </div>
            <Toggle label="Auto-start rest timer" description="Starts after you complete a set" checked={s.autoStartRest} onChange={(v) => setSettings({ autoStartRest: v })} />
            <Toggle label="Timer sound" description="Beep when rest is over" checked={s.timerSound} onChange={(v) => setSettings({ timerSound: v })} />
            <div className="mt-3">
              <Stepper label="Default rest (seconds)" value={s.defaultRestSec} min={15} max={600} step={15} onChange={(v) => setSettings({ defaultRestSec: v })} />
            </div>
          </Card>

          <Card>
            <CardHeader icon={auth.mode === 'cloud' ? <Cloud className="h-4 w-4" /> : <HardDrive className="h-4 w-4" />} title="Account" subtitle={auth.mode === 'cloud' ? auth.user?.email ?? '' : 'Local mode — data stays on this device'} />
            {auth.mode === 'local' && <p className="mb-4 text-xs text-muted">To enable sign-up, login, password recovery and cloud sync across devices, configure Supabase (see README → “Connecting Supabase”).</p>}
            <Button variant="secondary" className="w-full" onClick={auth.signOut}>
              <LogOut className="h-4 w-4" /> {auth.mode === 'cloud' ? 'Log out' : 'Exit to welcome screen'}
            </Button>
          </Card>

          <Card>
            <CardHeader icon={<Database className="h-4 w-4" />} title="Your data" />
            <div className="space-y-2">
              <Button variant="secondary" className="w-full" onClick={exportData}>
                <Download className="h-4 w-4" /> Export backup (JSON)
              </Button>
              <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => importData(e.target.files?.[0])} />
              <Button variant="secondary" className="w-full" onClick={() => fileRef.current?.click()}>
                <Upload className="h-4 w-4" /> Import backup
              </Button>
              <Button variant="danger" className="w-full" onClick={resetAll}>
                <Trash2 className="h-4 w-4" /> Delete all data
              </Button>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
