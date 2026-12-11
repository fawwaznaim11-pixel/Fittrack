import { useEffect, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import clsx from 'clsx';
import type { Exercise } from '../types';
import { exerciseImages } from '../data/exerciseImages';
import BodyMap from './BodyMap';

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Start/end photos of an exercise that alternate like a slow animation. Falls back to the muscle map. */
export function ExerciseDemo({ exercise, className }: { exercise: Exercise; className?: string }) {
  const imgs = exerciseImages(exercise.id);
  const [frame, setFrame] = useState(0);
  const [playing, setPlaying] = useState(() => !reducedMotion());

  useEffect(() => {
    setFrame(0);
  }, [exercise.id]);
  const hasImages = !!imgs;
  useEffect(() => {
    if (!hasImages || !playing) return;
    const t = setInterval(() => setFrame((f) => 1 - f), 1400);
    return () => clearInterval(t);
  }, [hasImages, playing]);

  if (!imgs)
    return (
      <div className={clsx('grid place-items-center rounded-2xl bg-surface2 p-4', className)}>
        <BodyMap primary={exercise.muscle} secondary={exercise.secondary} className="h-full max-h-48" />
      </div>
    );

  return (
    <figure className={clsx('relative overflow-hidden rounded-2xl bg-black', className)}>
      {imgs.frames.map((src, i) => (
        <img
          key={src}
          src={src}
          alt={i === 0 ? `${exercise.name} — start position` : `${exercise.name} — end position`}
          loading="lazy"
          decoding="async"
          className={clsx('absolute inset-0 h-full w-full object-contain transition-opacity duration-500', frame === i ? 'opacity-100' : 'opacity-0')}
          aria-hidden={frame !== i}
        />
      ))}
      <div className="absolute inset-x-0 bottom-0 flex items-center gap-1 bg-gradient-to-t from-black/70 to-transparent p-2 pt-6">
        {(['Start', 'End'] as const).map((label, i) => (
          <button
            key={label}
            onClick={() => {
              setPlaying(false);
              setFrame(i);
            }}
            className={clsx('rounded-full px-2.5 py-1 text-[11px] font-medium', frame === i ? 'bg-white text-black' : 'text-white/80 hover:text-white')}
            aria-pressed={frame === i}
          >
            {label}
          </button>
        ))}
        <button onClick={() => setPlaying((p) => !p)} className="ml-auto rounded-full p-1.5 text-white/80 hover:text-white" aria-label={playing ? 'Pause' : 'Play'}>
          {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
        </button>
      </div>
      {imgs.similar && <figcaption className="absolute left-2 top-2 rounded-full bg-black/60 px-2 py-0.5 text-[10px] text-white/85">Similar variation shown</figcaption>}
    </figure>
  );
}

/** Small first-frame thumbnail for lists. Falls back to the muscle map. */
export function ExerciseThumb({ exercise, className }: { exercise: Exercise; className?: string }) {
  const imgs = exerciseImages(exercise.id);
  if (!imgs)
    return (
      <div className={clsx('h-full w-full p-1.5', className)}>
        <BodyMap primary={exercise.muscle} secondary={exercise.secondary} className="h-full" showBack={false} />
      </div>
    );
  return <img src={imgs.frames[1]} alt="" loading="lazy" decoding="async" className={clsx('h-full w-full object-cover', className)} />;
}
