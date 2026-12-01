import React from 'react';

interface Props {
  size?: number;
  className?: string;
  animate?: boolean;
}

export const BrandCrest: React.FC<Props> = ({ size = 44, className = '', animate = true }) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      className={`shrink-0 drop-shadow-[0_0_16px_rgba(56,189,248,0.32)] ${className}`}
      aria-label="نشان رسمی مدار قدرت"
    >
      <defs>
        <radialGradient id="crestBg" cx="50%" cy="38%" r="64%">
          <stop offset="0%" stopColor="#132d54" />
          <stop offset="65%" stopColor="#081327" />
          <stop offset="100%" stopColor="#040814" />
        </radialGradient>
        <linearGradient id="crestGold" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="48%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#22d3ee" />
        </linearGradient>
        <linearGradient id="crestOrbit" x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#06b6d4" stopOpacity="0.15" />
          <stop offset="55%" stopColor="#38bdf8" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#fde68a" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="url(#crestBg)" />
      <rect x="1.75" y="1.75" width="60.5" height="60.5" rx="14.25" stroke="url(#crestGold)" strokeOpacity="0.48" strokeWidth="1.5" />
      <circle cx="32" cy="32" r="22" stroke="#38bdf8" strokeOpacity="0.22" strokeWidth="1.1" strokeDasharray="3.5 3.5" />
      <circle cx="32" cy="32" r="14" fill="#0b1d3a" stroke="url(#crestGold)" strokeWidth="1.7" />
      <ellipse cx="32" cy="32" rx="6.5" ry="14" stroke="#38bdf8" strokeOpacity="0.42" strokeWidth="1" />
      <path d="M18.2 32H45.8" stroke="#38bdf8" strokeOpacity="0.42" strokeWidth="1" />
      <path d="M20.5 24.5C24.5 26 39.5 26 43.5 24.5" stroke="#38bdf8" strokeOpacity="0.32" strokeWidth="0.95" />
      <path d="M20.5 39.5C24.5 38 39.5 38 43.5 39.5" stroke="#38bdf8" strokeOpacity="0.32" strokeWidth="0.95" />
      <g className={animate ? 'origin-center' : ''}>
        <ellipse cx="32" cy="32" rx="24.5" ry="8.5" transform="rotate(-26 32 32)" stroke="url(#crestOrbit)" strokeWidth="2" />
        <circle cx="51" cy="22.5" r="2.8" fill="#fde68a" />
        <circle cx="51" cy="22.5" r="5.5" fill="#fbbf24" fillOpacity="0.24">
          {animate && <animate attributeName="r" values="4.5;7.5;4.5" dur="2.6s" repeatCount="indefinite" />}
        </circle>
      </g>
      <path d="M32 25L33.7 30.3L39 32L33.7 33.7L32 39L30.3 33.7L25 32L30.3 30.3L32 25Z" fill="#fde68a" />
    </svg>
  );
};
