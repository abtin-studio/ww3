import React from 'react';
import { CountryId } from '../../shared/types';

export const SHORT_NAME_FA: Record<CountryId, string> = {
  IR: 'ایران',
  US: 'آمریکا',
  RU: 'روسیه',
  CN: 'چین',
  GB: 'بریتانیا',
  FR: 'فرانسه',
  DE: 'آلمان',
  IL: 'اسرائیل',
  TR: 'ترکیه',
  SA: 'عربستان',
  IN: 'هند',
  PK: 'پاکستان',
  UA: 'اوکراین',
  JP: 'ژاپن',
  KP: 'کره‌شمالی',
  KR: 'کره‌جنوبی',
  EG: 'مصر',
  BR: 'برزیل',
  CA: 'کانادا',
  AU: 'استرالیا',
};

export const EMPIRE_COLORS: Record<CountryId, string> = {
  IR: '#10b981',
  US: '#2563eb',
  RU: '#dc2626',
  CN: '#e11d48',
  GB: '#4f46e5',
  FR: '#0284c7',
  DE: '#eab308',
  IL: '#38bdf8',
  TR: '#f43f5e',
  SA: '#16a34a',
  IN: '#f97316',
  PK: '#15803d',
  UA: '#facc15',
  JP: '#fb7185',
  KP: '#991b1b',
  KR: '#06b6d4',
  EG: '#d97706',
  BR: '#22c55e',
  CA: '#ef4444',
  AU: '#6366f1',
};

interface CountryFlagProps {
  countryId: CountryId;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  svgPos?: { x: number; y: number; width: number; height: number };
}

/** Crisp silk sheen & crisp inner edge frame (works inside HTML and SVG map pins cleanly) */
const FlagFinishOverlay = () => (
  <g pointerEvents="none">
    <rect x="0" y="0" width="36" height="10.5" fill="#ffffff" fillOpacity="0.09" />
    <rect x="0" y="18.5" width="36" height="5.5" fill="#000000" fillOpacity="0.09" />
    <rect
      x="0.35"
      y="0.35"
      width="35.3"
      height="23.3"
      rx="1.6"
      fill="none"
      stroke="#ffffff"
      strokeOpacity="0.34"
      strokeWidth="0.7"
    />
  </g>
);

export const CountryFlag: React.FC<CountryFlagProps> = ({ countryId, size = 'md', svgPos }) => {
  const dims =
    size === 'xs'
      ? 'w-4 h-3 rounded-[2px]'
      : size === 'sm'
      ? 'w-6 h-4 rounded-[3px]'
      : size === 'lg'
      ? 'w-11 h-7 rounded-md'
      : 'w-7 h-5 rounded-[4px]';
  const baseCls = `${dims} shrink-0 inline-block border border-white/25 shadow-sm overflow-hidden`;

  const flagSvg = ((): React.ReactElement => {
    switch (countryId) {
      case 'IR':
        return (
          <svg viewBox="0 0 36 24" shapeRendering="geometricPrecision" className={baseCls}>
            <rect width="36" height="8" y="0" fill="#239f40" />
            <rect width="36" height="8" y="8" fill="#ffffff" />
            <rect width="36" height="8" y="16" fill="#da0000" />
            {/* Stylized Kufic Allahu Akbar architectural trim */}
            <line x1="0" y1="7.45" x2="36" y2="7.45" stroke="#ffffff" strokeWidth="0.55" strokeDasharray="1.4 0.7" />
            <line x1="0" y1="16.55" x2="36" y2="16.55" stroke="#ffffff" strokeWidth="0.55" strokeDasharray="1.4 0.7" />
            {/* Symmetrical 4-Crescent Tulip Emblem */}
            <g fill="none" stroke="#da0000" strokeWidth="0.95" strokeLinecap="round">
              <line x1="18" y1="8.9" x2="18" y2="15.1" />
              <path d="M17.3,9.2 L18,8.7 L18.7,9.2" />
              <path d="M16.1,9.7 C14.6,11.1 14.9,13.6 16.9,14.6" />
              <path d="M19.9,9.7 C21.4,11.1 21.1,13.6 19.1,14.6" />
              <path d="M17.1,10.1 C15.9,11.4 16.1,13.2 17.5,14.2" />
              <path d="M18.9,10.1 C20.1,11.4 19.9,13.2 18.5,14.2" />
            </g>
            <FlagFinishOverlay />
          </svg>
        );

      case 'US':
        return (
          <svg viewBox="0 0 36 24" shapeRendering="geometricPrecision" className={baseCls}>
            <rect width="36" height="24" fill="#b22234" />
            {[1, 3, 5, 7, 9, 11].map((i) => (
              <rect key={i} width="36" height={24 / 13} y={(i * 24) / 13} fill="#ffffff" />
            ))}
            <rect width="15.6" height={(7 * 24) / 13} x="0" y="0" fill="#3c3b6e" />
            {[0, 1, 2, 3].map((row) =>
              [1.8, 4.8, 7.8, 10.8, 13.8].map((x) => (
                <circle
                  key={`a-${row}-${x}`}
                  cx={x}
                  cy={1.6 + row * 2.95}
                  r="0.55"
                  fill="#ffffff"
                />
              ))
            )}
            {[0, 1, 2].map((row) =>
              [3.3, 6.3, 9.3, 12.3].map((x) => (
                <circle
                  key={`b-${row}-${x}`}
                  cx={x}
                  cy={3.05 + row * 2.95}
                  r="0.55"
                  fill="#ffffff"
                />
              ))
            )}
            <FlagFinishOverlay />
          </svg>
        );

      case 'RU':
        return (
          <svg viewBox="0 0 36 24" shapeRendering="geometricPrecision" className={baseCls}>
            <rect width="36" height="8" y="0" fill="#ffffff" />
            <rect width="36" height="8" y="8" fill="#0039a6" />
            <rect width="36" height="8" y="16" fill="#d52b1e" />
            <FlagFinishOverlay />
          </svg>
        );

      case 'CN':
        return (
          <svg viewBox="0 0 36 24" shapeRendering="geometricPrecision" className={baseCls}>
            <rect width="36" height="24" fill="#de2910" />
            <polygon
              points="6.6,3.1 7.6,6.1 10.8,6.1 8.2,8 9.2,11 6.6,9.2 4,11 5,8 2.4,6.1 5.6,6.1"
              fill="#ffde00"
            />
            {[
              [12.8, 2.7],
              [14.8, 4.9],
              [14.8, 8.2],
              [12.8, 10.6],
            ].map(([cx, cy], idx) => (
              <polygon
                key={idx}
                points={`${cx},${cy - 1.15} ${cx + 0.35},${cy - 0.35} ${cx + 1.15},${cy - 0.35} ${cx + 0.5},${cy + 0.15} ${cx + 0.75},${cy + 0.95} ${cx},${cy + 0.45} ${cx - 0.75},${cy + 0.95} ${cx - 0.5},${cy + 0.15} ${cx - 1.15},${cy - 0.35} ${cx - 0.35},${cy - 0.35}`}
                fill="#ffde00"
              />
            ))}
            <FlagFinishOverlay />
          </svg>
        );

      case 'GB':
        return (
          <svg viewBox="0 0 36 24" shapeRendering="geometricPrecision" className={baseCls}>
            <rect width="36" height="24" fill="#012169" />
            <path d="M0,0 L36,24 M36,0 L0,24" stroke="#ffffff" strokeWidth="4.6" />
            <path d="M0,0 L18,12" stroke="#c8102e" strokeWidth="1.7" transform="translate(0, 0.7)" />
            <path d="M18,12 L36,24" stroke="#c8102e" strokeWidth="1.7" transform="translate(0, -0.7)" />
            <path d="M36,0 L18,12" stroke="#c8102e" strokeWidth="1.7" transform="translate(0, 0.7)" />
            <path d="M18,12 L0,24" stroke="#c8102e" strokeWidth="1.7" transform="translate(0, -0.7)" />
            <path d="M18,0 V24 M0,12 H36" stroke="#ffffff" strokeWidth="6.8" />
            <path d="M18,0 V24 M0,12 H36" stroke="#c8102e" strokeWidth="4" />
            <FlagFinishOverlay />
          </svg>
        );

      case 'FR':
        return (
          <svg viewBox="0 0 36 24" shapeRendering="geometricPrecision" className={baseCls}>
            <rect width="12" height="24" x="0" fill="#002395" />
            <rect width="12" height="24" x="12" fill="#ffffff" />
            <rect width="12" height="24" x="24" fill="#ed2939" />
            <FlagFinishOverlay />
          </svg>
        );

      case 'DE':
        return (
          <svg viewBox="0 0 36 24" shapeRendering="geometricPrecision" className={baseCls}>
            <rect width="36" height="8" y="0" fill="#111111" />
            <rect width="36" height="8" y="8" fill="#dd0000" />
            <rect width="36" height="8" y="16" fill="#ffce00" />
            <FlagFinishOverlay />
          </svg>
        );

      case 'IL':
        return (
          <svg viewBox="0 0 36 24" shapeRendering="geometricPrecision" className={baseCls}>
            <rect width="36" height="24" fill="#ffffff" />
            <rect width="36" height="3.6" y="2.2" fill="#0038b8" />
            <rect width="36" height="3.6" y="18.2" fill="#0038b8" />
            <polygon points="18,7.1 22.3,14.5 13.7,14.5" fill="none" stroke="#0038b8" strokeWidth="1.2" />
            <polygon points="18,16.9 22.3,9.5 13.7,9.5" fill="none" stroke="#0038b8" strokeWidth="1.2" />
            <FlagFinishOverlay />
          </svg>
        );

      case 'TR':
        return (
          <svg viewBox="0 0 36 24" shapeRendering="geometricPrecision" className={baseCls}>
            <rect width="36" height="24" fill="#e30a17" />
            <circle cx="13.8" cy="12" r="5.8" fill="#ffffff" />
            <circle cx="15.3" cy="12" r="4.65" fill="#e30a17" />
            <polygon
              transform="translate(21.6, 12) rotate(-18)"
              points="2.9,0 0.9,0.7 0.9,2.8 -0.4,1.1 -2.4,1.7 -1.2,0 -2.4,-1.7 -0.4,-1.1 0.9,-2.8 0.9,-0.7"
              fill="#ffffff"
            />
            <FlagFinishOverlay />
          </svg>
        );

      case 'SA':
        return (
          <svg viewBox="0 0 36 24" shapeRendering="geometricPrecision" className={baseCls}>
            <rect width="36" height="24" fill="#006c35" />
            {/* Stylized Shahada calligraphy strokes */}
            <g fill="none" stroke="#ffffff" strokeWidth="1.25" strokeLinecap="round">
              <path d="M8.5,8.2 H15 M17,8.2 H21.5 M23.5,8.2 H27.5" />
              <path d="M10.2,11.2 H14.5 M16.5,11.2 H20.8 M22.6,11.2 H26.2" strokeWidth="1.15" />
              <line x1="12" y1="6.4" x2="12" y2="8.4" strokeWidth="1" />
              <line x1="19" y1="6.3" x2="19" y2="8.4" strokeWidth="1" />
              <line x1="25.2" y1="6.5" x2="25.2" y2="8.4" strokeWidth="1" />
            </g>
            {/* Scimitar Sword & Hilt */}
            <path d="M8.5,15.6 Q17,16.7 25.4,15.5" fill="none" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" />
            <path d="M24.4,14.2 L24.4,16.8 M24.4,15.5 L27.3,15.5" stroke="#ffffff" strokeWidth="1.35" strokeLinecap="round" />
            <FlagFinishOverlay />
          </svg>
        );

      case 'IN':
        return (
          <svg viewBox="0 0 36 24" shapeRendering="geometricPrecision" className={baseCls}>
            <rect width="36" height="8" y="0" fill="#ff9933" />
            <rect width="36" height="8" y="8" fill="#ffffff" />
            <rect width="36" height="8" y="16" fill="#138808" />
            <circle cx="18" cy="12" r="3.1" fill="none" stroke="#000080" strokeWidth="0.78" />
            <circle cx="18" cy="12" r="0.65" fill="#000080" />
            {[0, 30, 60, 90, 120, 150].map((deg) => (
              <line
                key={deg}
                x1="18"
                y1="9.1"
                x2="18"
                y2="14.9"
                stroke="#000080"
                strokeWidth="0.38"
                transform={`rotate(${deg} 18 12)`}
              />
            ))}
            <FlagFinishOverlay />
          </svg>
        );

      case 'PK':
        return (
          <svg viewBox="0 0 36 24" shapeRendering="geometricPrecision" className={baseCls}>
            <rect width="9" height="24" x="0" fill="#ffffff" />
            <rect width="27" height="24" x="9" fill="#01411c" />
            <circle cx="22.2" cy="12" r="5.5" fill="#ffffff" />
            <circle cx="23.8" cy="10.7" r="4.9" fill="#01411c" />
            <polygon
              transform="translate(25.2, 9.8) rotate(22)"
              points="0,-2.3 0.65,-0.7 2.3,-0.7 0.95,0.35 1.45,2 0,1 -1.45,2 -0.95,0.35 -2.3,-0.7 -0.65,-0.7"
              fill="#ffffff"
            />
            <FlagFinishOverlay />
          </svg>
        );

      case 'UA':
        return (
          <svg viewBox="0 0 36 24" shapeRendering="geometricPrecision" className={baseCls}>
            <rect width="36" height="12" y="0" fill="#005bbb" />
            <rect width="36" height="12" y="12" fill="#ffd500" />
            <FlagFinishOverlay />
          </svg>
        );

      case 'JP':
        return (
          <svg viewBox="0 0 36 24" shapeRendering="geometricPrecision" className={baseCls}>
            <rect width="36" height="24" fill="#ffffff" />
            <circle cx="18" cy="12" r="6.8" fill="#bc002d" />
            <FlagFinishOverlay />
          </svg>
        );

      case 'KP':
        return (
          <svg viewBox="0 0 36 24" shapeRendering="geometricPrecision" className={baseCls}>
            <rect width="36" height="4" y="0" fill="#024fa2" />
            <rect width="36" height="1.15" y="4" fill="#ffffff" />
            <rect width="36" height="13.7" y="5.15" fill="#ed1c27" />
            <rect width="36" height="1.15" y="18.85" fill="#ffffff" />
            <rect width="36" height="4" y="20" fill="#024fa2" />
            <circle cx="12.5" cy="12" r="4.8" fill="#ffffff" />
            <polygon
              points="12.5,7.7 13.6,10.7 16.8,10.7 14.2,12.5 15.2,15.5 12.5,13.7 9.8,15.5 10.8,12.5 8.2,10.7 11.4,10.7"
              fill="#ed1c27"
            />
            <FlagFinishOverlay />
          </svg>
        );

      case 'KR':
        return (
          <svg viewBox="0 0 36 24" shapeRendering="geometricPrecision" className={baseCls}>
            <rect width="36" height="24" fill="#ffffff" />
            <g transform="rotate(-33 18 12)">
              <path d="M12.6,12 A5.4,5.4 0 0,1 23.4,12 Z" fill="#cd2e3a" />
              <path d="M12.6,12 A5.4,5.4 0 0,0 23.4,12 Z" fill="#0047a0" />
              <circle cx="15.3" cy="12" r="2.7" fill="#cd2e3a" />
              <circle cx="20.7" cy="12" r="2.7" fill="#0047a0" />
            </g>
            <g stroke="#111111" strokeWidth="0.95">
              {/* Top-left: 3 solid */}
              <g transform="translate(8.8, 6.2) rotate(-55)">
                <line x1="-2.6" y1="-1.3" x2="2.6" y2="-1.3" />
                <line x1="-2.6" y1="0" x2="2.6" y2="0" />
                <line x1="-2.6" y1="1.3" x2="2.6" y2="1.3" />
              </g>
              {/* Top-right: broken, solid, broken */}
              <g transform="translate(27.2, 6.2) rotate(55)">
                <line x1="-2.6" y1="-1.3" x2="-0.4" y2="-1.3" />
                <line x1="0.4" y1="-1.3" x2="2.6" y2="-1.3" />
                <line x1="-2.6" y1="0" x2="2.6" y2="0" />
                <line x1="-2.6" y1="1.3" x2="-0.4" y2="1.3" />
                <line x1="0.4" y1="1.3" x2="2.6" y2="1.3" />
              </g>
              {/* Bottom-left: solid, broken, solid */}
              <g transform="translate(8.8, 17.8) rotate(55)">
                <line x1="-2.6" y1="-1.3" x2="2.6" y2="-1.3" />
                <line x1="-2.6" y1="0" x2="-0.4" y2="0" />
                <line x1="0.4" y1="0" x2="2.6" y2="0" />
                <line x1="-2.6" y1="1.3" x2="2.6" y2="1.3" />
              </g>
              {/* Bottom-right: 3 broken */}
              <g transform="translate(27.2, 17.8) rotate(-55)">
                <line x1="-2.6" y1="-1.3" x2="-0.4" y2="-1.3" />
                <line x1="0.4" y1="-1.3" x2="2.6" y2="-1.3" />
                <line x1="-2.6" y1="0" x2="-0.4" y2="0" />
                <line x1="0.4" y1="0" x2="2.6" y2="0" />
                <line x1="-2.6" y1="1.3" x2="-0.4" y2="1.3" />
                <line x1="0.4" y1="1.3" x2="2.6" y2="1.3" />
              </g>
            </g>
            <FlagFinishOverlay />
          </svg>
        );

      case 'EG':
        return (
          <svg viewBox="0 0 36 24" shapeRendering="geometricPrecision" className={baseCls}>
            <rect width="36" height="8" y="0" fill="#ce1126" />
            <rect width="36" height="8" y="8" fill="#ffffff" />
            <rect width="36" height="8" y="16" fill="#111111" />
            {/* Detailed Eagle of Saladin */}
            <path
              d="M18,8.7 L19.1,9.6 L21,9.7 L20.4,13.6 L19.3,14.8 L16.7,14.8 L15.6,13.6 L15,9.7 L16.9,9.6 Z"
              fill="#c09300"
            />
            <rect x="17.1" y="10.7" width="1.8" height="2.7" fill="#ffffff" opacity="0.7" />
            <FlagFinishOverlay />
          </svg>
        );

      case 'BR':
        return (
          <svg viewBox="0 0 36 24" shapeRendering="geometricPrecision" className={baseCls}>
            <rect width="36" height="24" fill="#009c3b" />
            <polygon points="18,2.8 32.2,12 18,21.2 3.8,12" fill="#ffdf00" />
            <circle cx="18" cy="12" r="4.8" fill="#002776" />
            <path d="M13.4,11.2 Q18,9.6 22.6,12.8" fill="none" stroke="#ffffff" strokeWidth="1.05" />
            <circle cx="16.2" cy="13.8" r="0.38" fill="#ffffff" />
            <circle cx="18" cy="14.5" r="0.4" fill="#ffffff" />
            <circle cx="19.8" cy="13.6" r="0.38" fill="#ffffff" />
            <FlagFinishOverlay />
          </svg>
        );

      case 'CA':
        return (
          <svg viewBox="0 0 36 24" shapeRendering="geometricPrecision" className={baseCls}>
            <rect width="9" height="24" x="0" fill="#ff0000" />
            <rect width="18" height="24" x="9" fill="#ffffff" />
            <rect width="9" height="24" x="27" fill="#ff0000" />
            <path
              d="M18,4.6 L19.3,8.1 L22.2,7.4 L20.8,10.5 L23.6,11.7 L20.2,14.2 L20.8,16.1 L18.5,15.7 L18.5,19.3 L17.5,19.3 L17.5,15.7 L15.2,16.1 L15.8,14.2 L12.4,11.7 L15.2,10.5 L13.8,7.4 L16.7,8.1 Z"
              fill="#ff0000"
            />
            <FlagFinishOverlay />
          </svg>
        );

      case 'AU':
        return (
          <svg viewBox="0 0 36 24" shapeRendering="geometricPrecision" className={baseCls}>
            <rect width="36" height="24" fill="#00008b" />
            <g>
              <rect width="16.2" height="11.2" x="0" y="0" fill="#012169" />
              <path d="M0,0 L16.2,11.2 M16.2,0 L0,11.2" stroke="#ffffff" strokeWidth="2.1" />
              <path d="M0,0 L16.2,11.2 M16.2,0 L0,11.2" stroke="#c8102e" strokeWidth="1" />
              <path d="M8.1,0 V11.2 M0,5.6 H16.2" stroke="#ffffff" strokeWidth="3.2" />
              <path d="M8.1,0 V11.2 M0,5.6 H16.2" stroke="#c8102e" strokeWidth="1.8" />
            </g>
            {/* 7-point Commonwealth Star & Southern Cross */}
            <polygon
              transform="translate(8.1, 17.5)"
              points="0,-2.4 0.6,-0.8 2.2,-1.1 1,0.1 2.1,1.4 0.4,1 0,2.5 -0.4,1 -2.1,1.4 -1,0.1 -2.2,-1.1 -0.6,-0.8"
              fill="#ffffff"
            />
            <circle cx="27" cy="5.4" r="1.15" fill="#ffffff" />
            <circle cx="23.4" cy="10.4" r="1.15" fill="#ffffff" />
            <circle cx="30.6" cy="9.8" r="1.1" fill="#ffffff" />
            <circle cx="27" cy="18.2" r="1.25" fill="#ffffff" />
            <circle cx="29" cy="13.3" r="0.7" fill="#ffffff" />
            <FlagFinishOverlay />
          </svg>
        );
    }
  })();

  if (svgPos) {
    return React.cloneElement(flagSvg as React.ReactElement<React.SVGProps<SVGSVGElement>>, {
      x: svgPos.x,
      y: svgPos.y,
      width: svgPos.width,
      height: svgPos.height,
      className: undefined,
    });
  }
  return flagSvg;
};
