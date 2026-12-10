import type { MuscleGroup } from '../types';
import { Heart } from 'lucide-react';

type Region = 'chest' | 'abs' | 'delts' | 'biceps' | 'forearms' | 'quads' | 'shins' | 'back' | 'lowback' | 'triceps' | 'glutes' | 'hams' | 'calves';

const MAP: Record<MuscleGroup, Region[]> = {
  chest: ['chest'],
  back: ['back', 'lowback'],
  shoulders: ['delts'],
  biceps: ['biceps'],
  triceps: ['triceps'],
  forearms: ['forearms'],
  quads: ['quads'],
  hamstrings: ['hams'],
  glutes: ['glutes'],
  calves: ['calves', 'shins'],
  abs: ['abs'],
  cardio: [],
  full_body: ['chest', 'abs', 'delts', 'quads', 'back', 'glutes', 'hams', 'biceps', 'triceps'],
};

/**
 * Stylised front/back anatomy illustration that highlights the target (solid lime)
 * and secondary (translucent lime) muscles of an exercise.
 */
export default function BodyMap({ primary, secondary = [], className = 'h-40', showBack = true }: { primary: MuscleGroup; secondary?: MuscleGroup[]; className?: string; showBack?: boolean }) {
  const p = new Set(MAP[primary]);
  const s = new Set(secondary.flatMap((m) => MAP[m]));
  const fill = (r: Region) => (p.has(r) ? 'rgb(var(--lime))' : s.has(r) ? 'rgb(var(--lime) / 0.38)' : 'rgb(var(--line))');
  const base = 'rgb(var(--surface2))';
  const outline = 'rgb(var(--muted) / 0.35)';

  const Silhouette = () => (
    <g stroke={outline} strokeWidth="0.6" fill={base}>
      <circle cx="50" cy="15" r="10" />
      <rect x="45" y="24" width="10" height="7" rx="2" />
      <path d="M28 34 Q50 28 72 34 L74 92 Q50 100 26 92 Z" />
      <path d="M26 92 Q50 100 74 92 L70 200 L54 200 L50 120 L46 200 L30 200 Z" />
      <path d="M28 36 L14 110 L22 112 L34 50 Z" />
      <path d="M72 36 L86 110 L78 112 L66 50 Z" />
    </g>
  );

  return (
    <div className={`relative flex items-center justify-center gap-2 ${className}`} aria-hidden="true">
      <svg viewBox="0 0 100 210" className="h-full">
        <Silhouette />
        {/* Front */}
        <ellipse cx="30" cy="42" rx="7.5" ry="7" fill={fill('delts')} />
        <ellipse cx="70" cy="42" rx="7.5" ry="7" fill={fill('delts')} />
        <path d="M36 36 Q43 34 49 37 L49 52 Q42 55 36 50 Z" fill={fill('chest')} />
        <path d="M64 36 Q57 34 51 37 L51 52 Q58 55 64 50 Z" fill={fill('chest')} />
        {[0, 1, 2, 3].map((i) => (
          <g key={i}>
            <rect x="40.5" y={57 + i * 8.5} width="8.5" height="7" rx="2" fill={fill('abs')} />
            <rect x="51" y={57 + i * 8.5} width="8.5" height="7" rx="2" fill={fill('abs')} />
          </g>
        ))}
        <ellipse cx="25" cy="62" rx="4.6" ry="10" fill={fill('biceps')} transform="rotate(14 25 62)" />
        <ellipse cx="75" cy="62" rx="4.6" ry="10" fill={fill('biceps')} transform="rotate(-14 75 62)" />
        <ellipse cx="19.5" cy="88" rx="4" ry="12" fill={fill('forearms')} transform="rotate(12 19.5 88)" />
        <ellipse cx="80.5" cy="88" rx="4" ry="12" fill={fill('forearms')} transform="rotate(-12 80.5 88)" />
        <ellipse cx="40" cy="128" rx="8" ry="22" fill={fill('quads')} transform="rotate(4 40 128)" />
        <ellipse cx="60" cy="128" rx="8" ry="22" fill={fill('quads')} transform="rotate(-4 60 128)" />
        <ellipse cx="39" cy="174" rx="4.5" ry="15" fill={fill('shins')} />
        <ellipse cx="61" cy="174" rx="4.5" ry="15" fill={fill('shins')} />
      </svg>
      {showBack && (
        <svg viewBox="0 0 100 210" className="h-full">
          <Silhouette />
          {/* Back */}
          <ellipse cx="30" cy="42" rx="7.5" ry="7" fill={fill('delts')} />
          <ellipse cx="70" cy="42" rx="7.5" ry="7" fill={fill('delts')} />
          <path d="M38 33 L50 30 L62 33 L66 52 L58 72 L50 76 L42 72 L34 52 Z" fill={fill('back')} />
          <rect x="42" y="76" width="16" height="14" rx="4" fill={fill('lowback')} />
          <ellipse cx="25" cy="62" rx="4.6" ry="10" fill={fill('triceps')} transform="rotate(14 25 62)" />
          <ellipse cx="75" cy="62" rx="4.6" ry="10" fill={fill('triceps')} transform="rotate(-14 75 62)" />
          <ellipse cx="19.5" cy="88" rx="4" ry="12" fill={fill('forearms')} transform="rotate(12 19.5 88)" />
          <ellipse cx="80.5" cy="88" rx="4" ry="12" fill={fill('forearms')} transform="rotate(-12 80.5 88)" />
          <ellipse cx="42" cy="101" rx="8.5" ry="9" fill={fill('glutes')} />
          <ellipse cx="58" cy="101" rx="8.5" ry="9" fill={fill('glutes')} />
          <ellipse cx="40" cy="134" rx="7.5" ry="19" fill={fill('hams')} transform="rotate(4 40 134)" />
          <ellipse cx="60" cy="134" rx="7.5" ry="19" fill={fill('hams')} transform="rotate(-4 60 134)" />
          <ellipse cx="39" cy="172" rx="5.5" ry="14" fill={fill('calves')} />
          <ellipse cx="61" cy="172" rx="5.5" ry="14" fill={fill('calves')} />
        </svg>
      )}
      {primary === 'cardio' && (
        <div className="absolute inset-0 grid place-items-center">
          <span className="grid h-12 w-12 animate-pulse place-items-center rounded-full bg-lime/20 text-lime">
            <Heart className="h-6 w-6 fill-current" />
          </span>
        </div>
      )}
    </div>
  );
}
