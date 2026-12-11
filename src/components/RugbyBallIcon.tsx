import type { SVGProps } from 'react';

/** Rugby ball icon drawn to match the lucide icon set (24×24, 2px stroke). */
export default function RugbyBallIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden {...props}>
      <ellipse cx="12" cy="12" rx="10" ry="5.5" transform="rotate(-40 12 12)" />
      <path d="M9.2 14.8 14.8 9.2" />
      <path d="M10.4 11.6l2 2M11.6 10.4l2 2" />
    </svg>
  );
}
