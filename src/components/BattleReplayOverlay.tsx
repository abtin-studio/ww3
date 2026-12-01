import React, { useEffect, useMemo, useRef, useState } from 'react';
import { geoMercator, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import worldAtlas from 'world-atlas/countries-110m.json';
import { CinematicReplayEvent, CountryId, CountryState } from '../../shared/types';
import { sound } from '../utils/sound';
import { CountryFlag } from './CountryFlag';

interface BattleReplayOverlayProps {
  events: CinematicReplayEvent[];
  countries?: Record<CountryId, CountryState>;
  round?: number;
  roundNumber?: number;
  monthLabelFa?: string;
  onClose?: () => void;
  onFinish?: () => void;
}

const WIDTH = 1000;
const HEIGHT = 500;

export const BattleReplayOverlay: React.FC<BattleReplayOverlayProps> = ({
  events,
  countries,
  round,
  roundNumber,
  monthLabelFa,
  onClose,
  onFinish,
}) => {
  const displayRound = roundNumber ?? round ?? 1;
  const handleClose = onClose || onFinish || (() => {});
  // Defensive filter: NEVER show AI satellite launches in replay (only player satellite launches + major events)
  const safeEvents = useMemo(
    () =>
      (events || []).filter(
        (ev) => !(ev.kind === 'SPACE_LAUNCH' && ev.attackerId && countries?.[ev.attackerId]?.playerId === null)
      ),
    [events, countries]
  );

  const [currentIndex, setCurrentIndex] = useState(0);
  const [progress, setProgress] = useState(0); // 0..1 within current event
  const [paused, setPaused] = useState(false);
  const [speed, setSpeed] = useState<1 | 1.5 | 2>(1);
  const lastSoundIndexRef = useRef<number>(-1);
  const lastImpactSoundIndexRef = useRef<number>(-1);

  const projection = useMemo(
    () =>
      geoMercator()
        .scale(148)
        .center([18, 22])
        .translate([WIDTH / 2, HEIGHT / 2 + 22]),
    []
  );
  const pathGen = useMemo(() => geoPath().projection(projection), [projection]);

  const features = useMemo(() => {
    const topo = worldAtlas as unknown as {
      type: 'Topology';
      objects: { countries: Parameters<typeof feature>[1] };
    };
    const fc = feature(topo as unknown as Parameters<typeof feature>[0], topo.objects.countries) as unknown as {
      features: { id?: string | number; geometry: GeoJSON.Geometry }[];
    };
    return (fc.features || []).filter((f) => String(f.id) !== '010');
  }, []);

  const currentEvent = safeEvents[currentIndex] || null;

  // Dynamic duration per event kind
  const durationMs = useMemo(() => {
    if (!currentEvent) return 3200;
    const base =
      currentEvent.kind === 'NUCLEAR' || currentEvent.kind === 'SECRET_AMBUSH'
        ? 4100
        : currentEvent.kind === 'WORLD_HEADLINE' || currentEvent.kind === 'UN_DECISION'
        ? 3000
        : 3400;
    return Math.round(base / speed);
  }, [currentEvent, speed]);

  // Smooth rAF animation loop WITHOUT nested setState inside functional updater!
  useEffect(() => {
    if (safeEvents.length === 0 || paused) return;

    let rafId = 0;
    let startTs = performance.now() - progress * durationMs;

    const tick = (now: number) => {
      const nextP = (now - startTs) / durationMs;
      if (nextP >= 1) {
        if (currentIndex + 1 < safeEvents.length) {
          setCurrentIndex((idx) => Math.min(safeEvents.length - 1, idx + 1));
          setProgress(0);
        } else {
          setProgress(1);
          setPaused(true);
        }
        return;
      }
      setProgress(Math.max(0, Math.min(1, nextP)));
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [safeEvents.length, currentIndex, paused, durationMs]);

  // Launch/start sound per event
  useEffect(() => {
    if (!currentEvent || lastSoundIndexRef.current === currentIndex) return;
    lastSoundIndexRef.current = currentIndex;

    if (currentEvent.kind === 'SPACE_LAUNCH') {
      sound.playSatelliteTelemetry();
    } else if (currentEvent.kind === 'NUCLEAR' || currentEvent.kind === 'MISSILE') {
      sound.playMissileLaunch();
    } else if (currentEvent.kind === 'AIR') {
      sound.playJetSortie();
    } else if (currentEvent.kind === 'CHOKEPOINT' || currentEvent.kind === 'NAVAL') {
      sound.playNavalHorn();
    } else if (currentEvent.kind === 'UN_DECISION') {
      sound.playUNGavel();
    } else {
      sound.playRadarPing();
    }
  }, [currentEvent, currentIndex]);

  // Mid-flight impact / intercept sound
  useEffect(() => {
    if (!currentEvent || progress < 0.72 || lastImpactSoundIndexRef.current === currentIndex) return;
    lastImpactSoundIndexRef.current = currentIndex;

    if (currentEvent.kind === 'UN_DECISION' && !currentEvent.succeeded) {
      sound.playVetoStamp();
    } else if (currentEvent.intercepted) {
      sound.playInterceptShield();
    } else if (
      currentEvent.kind === 'MISSILE' ||
      currentEvent.kind === 'AIR' ||
      currentEvent.kind === 'NAVAL' ||
      currentEvent.kind === 'GROUND' ||
      currentEvent.kind === 'NUCLEAR' ||
      currentEvent.kind === 'ASAT' ||
      currentEvent.kind === 'SECRET_AMBUSH'
    ) {
      sound.playCinematicBoom(currentEvent.kind === 'NUCLEAR' || currentEvent.succeeded);
    }
  }, [currentEvent, currentIndex, progress]);

  // Camera viewBox centered gracefully around active theatre
  const cameraViewBox = useMemo(() => {
    if (!currentEvent) return `0 0 ${WIDTH} ${HEIGHT}`;
    const p1 = projection(currentEvent.from) || [WIDTH / 2, HEIGHT / 2];
    const p2 = projection(currentEvent.to) || [WIDTH / 2, HEIGHT / 2];
    const dist = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const zoomFactor = dist < 140 ? 1.55 : dist < 280 ? 1.3 : 1.12;
    const vw = WIDTH / zoomFactor;
    const vh = HEIGHT / zoomFactor;
    const cx = Math.max(vw / 2, Math.min(WIDTH - vw / 2, (p1[0] + p2[0]) / 2));
    const cy = Math.max(vh / 2, Math.min(HEIGHT - vh / 2, (p1[1] + p2[1]) / 2));
    return `${(cx - vw / 2).toFixed(1)} ${(cy - vh / 2).toFixed(1)} ${vw.toFixed(1)} ${vh.toFixed(1)}`;
  }, [currentEvent, projection]);

  const points = useMemo(() => {
    if (!currentEvent) return null;
    const p1 = projection(currentEvent.from) || [WIDTH * 0.45, HEIGHT * 0.5];
    const p2 = projection(currentEvent.to) || [WIDTH * 0.55, HEIGHT * 0.5];
    const dist = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const mx = (p1[0] + p2[0]) / 2;
    const my = (p1[1] + p2[1]) / 2 - Math.min(115, Math.max(42, dist * 0.34));
    return { p1, p2, mx, my };
  }, [currentEvent, projection]);

  if (!currentEvent || !points) return null;

  const flightT = Math.min(1, progress / 0.74);
  const invT = 1 - flightT;
  const curX = invT * invT * points.p1[0] + 2 * invT * flightT * points.mx + flightT * flightT * points.p2[0];
  const curY = invT * invT * points.p1[1] + 2 * invT * flightT * points.my + flightT * flightT * points.p2[1];
  const impactT = progress > 0.72 ? (progress - 0.72) / 0.28 : 0;

  const isCombat =
    currentEvent.kind === 'MISSILE' ||
    currentEvent.kind === 'AIR' ||
    currentEvent.kind === 'NAVAL' ||
    currentEvent.kind === 'GROUND' ||
    currentEvent.kind === 'NUCLEAR' ||
    currentEvent.kind === 'ASAT' ||
    currentEvent.kind === 'SECRET_AMBUSH';
  const isHeavyHit = impactT > 0 && currentEvent.succeeded && (currentEvent.kind === 'NUCLEAR' || currentEvent.kind === 'SECRET_AMBUSH');

  const accentColor =
    currentEvent.kind === 'NUCLEAR'
      ? '#f43f5e'
      : currentEvent.kind === 'SPACE_LAUNCH'
      ? '#22d3ee'
      : currentEvent.kind === 'UN_DECISION'
      ? currentEvent.succeeded
        ? '#38bdf8'
        : '#f43f5e'
      : currentEvent.kind === 'CHOKEPOINT'
      ? '#f59e0b'
      : currentEvent.intercepted
      ? '#38bdf8'
      : '#fb923c';

  const jumpTo = (idx: number) => {
    setCurrentIndex(Math.max(0, Math.min(safeEvents.length - 1, idx)));
    setProgress(0);
    setPaused(false);
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 backdrop-blur-md p-3 sm:p-5 ${
        isHeavyHit ? 'animate-shake-soft' : ''
      }`}
      dir="rtl"
    >
      <div className="relative w-full max-w-5xl rounded-3xl overflow-hidden border border-cyan-500/30 bg-[#040914] shadow-[0_25px_70px_-15px_rgba(0,0,0,0.9)]">
        {/* Top Broadcast Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-3 bg-slate-950/90 border-b border-slate-800/80">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-500/20 border border-rose-500/40 text-rose-300 text-[11px] font-extrabold">
              <span className="w-2 h-2 rounded-full bg-rose-400 animate-ping" />
              گزارش ماه {displayRound} {monthLabelFa ? `(${monthLabelFa})` : ''}
            </span>
            <span className="text-xs font-bold text-slate-300">
              رویداد {currentIndex + 1} از {safeEvents.length}
            </span>
            {currentEvent.categoryLabelFa && (
              <span className="hidden sm:inline-block px-2 py-0.5 rounded-lg bg-slate-800/80 text-cyan-300 text-[11px] font-semibold">
                {currentEvent.categoryLabelFa}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSpeed((s) => (s === 1 ? 1.5 : s === 1.5 ? 2 : 1))}
              className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-mono text-cyan-300"
            >
              {speed}×
            </button>
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-slate-200"
            >
              {paused ? '▶ ادامه' : '⏸ مکث'}
            </button>
            <button
              type="button"
              onClick={handleClose}
              className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold shadow"
            >
              ورود به اتاق فرماندهی ✕
            </button>
          </div>
        </div>

        {/* Interactive Camera Theatre */}
        <div className="relative h-[300px] sm:h-[390px] w-full bg-[#030711] overflow-hidden">
          <svg
            viewBox={cameraViewBox}
            className="w-full h-full transition-all duration-700 ease-out"
            preserveAspectRatio="xMidYMid slice"
          >
            <defs>
              <radialGradient id="blastGrad" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#fde68a" stopOpacity="0.95" />
                <stop offset="45%" stopColor={accentColor} stopOpacity="0.65" />
                <stop offset="100%" stopColor={accentColor} stopOpacity="0" />
              </radialGradient>
            </defs>

            {/* Map background */}
            <g>
              {features.map((f, idx) => (
                <path
                  key={idx}
                  d={pathGen(f as unknown as GeoJSON.Feature) || ''}
                  fill="#0f1b30"
                  stroke="#1c2f4f"
                  strokeWidth="0.6"
                />
              ))}
            </g>

            {/* Space Launch Bespoke Orbital Animation */}
            {currentEvent.kind === 'SPACE_LAUNCH' ? (
              <g>
                <circle cx={points.p1[0]} cy={points.p1[1]} r={8 + progress * 22} fill="none" stroke="#22d3ee" strokeOpacity={1 - progress * 0.6} strokeWidth="1.3" />
                <line
                  x1={points.p1[0]}
                  y1={points.p1[1]}
                  x2={points.p1[0]}
                  y2={points.p1[1] - progress * 85}
                  stroke="#fde68a"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
                <circle
                  cx={points.p1[0]}
                  cy={points.p1[1] - progress * 85}
                  r="4.5"
                  fill="#38bdf8"
                  stroke="#ffffff"
                  strokeWidth="1.2"
                />
                {impactT > 0 && (
                  <ellipse
                    cx={points.p1[0]}
                    cy={points.p1[1] - 78}
                    rx={18 + impactT * 26}
                    ry={6 + impactT * 9}
                    fill="none"
                    stroke="#fde68a"
                    strokeWidth="1.4"
                    strokeOpacity={1 - impactT * 0.4}
                  />
                )}
              </g>
            ) : (
              <>
                {/* Origin beacon */}
                <circle cx={points.p1[0]} cy={points.p1[1]} r="5" fill={accentColor} fillOpacity="0.9" />
                <circle cx={points.p1[0]} cy={points.p1[1]} r={5 + flightT * 18} fill="none" stroke={accentColor} strokeOpacity={Math.max(0, 1 - flightT)} strokeWidth="1.2" />

                {/* Trajectory Arc */}
                <path
                  d={`M${points.p1[0]},${points.p1[1]} Q${points.mx},${points.my} ${points.p2[0]},${points.p2[1]}`}
                  fill="none"
                  stroke={accentColor}
                  strokeWidth="2.2"
                  strokeDasharray="6 4"
                  strokeOpacity="0.8"
                />

                {/* Projectile / Envoy / Wave Marker */}
                {flightT < 1 && (
                  <g transform={`translate(${curX}, ${curY})`}>
                    <circle r="7" fill={accentColor} fillOpacity="0.32" />
                    <circle r="3.6" fill="#fef08a" stroke={accentColor} strokeWidth="1.5" />
                  </g>
                )}

                {/* Target Ring & Impact / Intercept Effect */}
                <circle cx={points.p2[0]} cy={points.p2[1]} r="6" fill="none" stroke={accentColor} strokeWidth="1.5" />

                {impactT > 0 && (
                  currentEvent.intercepted ? (
                    <g>
                      <circle
                        cx={points.p2[0]}
                        cy={points.p2[1]}
                        r={10 + impactT * 26}
                        fill="#38bdf8"
                        fillOpacity={Math.max(0, 0.35 - impactT * 0.3)}
                        stroke="#38bdf8"
                        strokeWidth="2.2"
                      />
                    </g>
                  ) : (
                    <g>
                      <circle
                        cx={points.p2[0]}
                        cy={points.p2[1]}
                        r={10 + impactT * (currentEvent.kind === 'NUCLEAR' ? 46 : 30)}
                        fill="url(#blastGrad)"
                      />
                      {isCombat && (
                        <circle
                          cx={points.p2[0]}
                          cy={points.p2[1]}
                          r={8 + impactT * 36}
                          fill="none"
                          stroke={accentColor}
                          strokeWidth="1.8"
                          strokeOpacity={Math.max(0, 1 - impactT)}
                        />
                      )}
                    </g>
                  )
                )}
              </>
            )}
          </svg>

          {/* Crisp HTML Overlay Cards — zero SVG text clipping/overflow! */}
          <div className="pointer-events-none absolute inset-x-0 top-3 px-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 bg-slate-950/90 border border-slate-700/80 rounded-xl px-3 py-1.5 backdrop-blur-md shadow-lg">
              {currentEvent.attackerId && <CountryFlag countryId={currentEvent.attackerId} size="sm" />}
              <span className="text-xs font-extrabold text-white">{currentEvent.attackerNameFa}</span>
              <span className="text-slate-400 text-xs">←</span>
              {currentEvent.defenderId && <CountryFlag countryId={currentEvent.defenderId} size="sm" />}
              <span className="text-xs font-extrabold text-cyan-200">{currentEvent.targetNameFa}</span>
            </div>

            {impactT > 0 && (
              <div
                className={`animate-card-pop px-3.5 py-1.5 rounded-xl border text-xs font-extrabold shadow-xl backdrop-blur-md ${
                  currentEvent.intercepted
                    ? 'bg-sky-950/95 border-sky-400/70 text-sky-200'
                    : currentEvent.kind === 'UN_DECISION' && !currentEvent.succeeded
                    ? 'bg-rose-950/95 border-rose-500 text-rose-200'
                    : 'bg-amber-950/95 border-amber-400/70 text-amber-100'
                }`}
              >
                {currentEvent.impactBadgeFa}
              </div>
            )}
          </div>

          {/* Bottom Headline Banner */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 p-4 bg-gradient-to-t from-slate-950 via-slate-950/85 to-transparent">
            <p className="text-sm sm:text-base font-extrabold text-white leading-relaxed drop-shadow">
              {currentEvent.headlineFa}
            </p>
          </div>
        </div>

        {/* Bottom Event Stepper & Progress Bar */}
        <div className="px-4 sm:px-6 py-3 bg-slate-950 border-t border-slate-800/80 space-y-2.5">
          <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-gradient-to-l from-cyan-400 to-emerald-400 transition-[width] duration-75"
              style={{ width: `${Math.round(progress * 100)}%` }}
            />
          </div>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                disabled={currentIndex === 0}
                onClick={() => jumpTo(currentIndex - 1)}
                className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-200 disabled:opacity-40"
              >
                قبلی
              </button>
              <button
                type="button"
                disabled={currentIndex >= safeEvents.length - 1}
                onClick={() => jumpTo(currentIndex + 1)}
                className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-200 disabled:opacity-40"
              >
                بعدی
              </button>
            </div>
            <div className="flex items-center gap-1 overflow-x-auto max-w-[70%] py-0.5">
              {safeEvents.map((ev, idx) => (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => jumpTo(idx)}
                  className={`h-2 rounded-full transition-all ${
                    idx === currentIndex
                      ? 'w-7 bg-cyan-400'
                      : idx < currentIndex
                      ? 'w-3 bg-emerald-500/70'
                      : 'w-3 bg-slate-700 hover:bg-slate-500'
                  }`}
                  title={ev.headlineFa}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
