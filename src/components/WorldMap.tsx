import React, { useMemo, useRef, useState } from 'react';
import { geoMercator, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import worldAtlas from 'world-atlas/countries-110m.json';
import {
  ChokepointId,
  CountryId,
  GameRoomState,
  MapVisualEvent,
} from '../../shared/types';
import { CountryFlag } from './CountryFlag';

type MapLayerMode = 'STRATEGIC' | 'DIPLOMATIC' | 'ENERGY';

interface WorldMapProps {
  room: GameRoomState;
  myCountryId: CountryId | null;
  selectedCountryId: CountryId | null;
  selectedMinorId?: string | null;
  onSelectCountry: (id: CountryId) => void;
  onSelectMinor?: (minorId: string) => void;
  onSelectMinorNation?: (minorId: string) => void;
  onSelectChokepoint?: (cpId: ChokepointId) => void;
  visualEvents?: MapVisualEvent[];
}

interface GeoFeature {
  id?: string | number;
  properties?: { name?: string };
  geometry: GeoJSON.Geometry;
}

const WIDTH = 1040;
const HEIGHT = 540;

const CHOKEPOINT_SHORT: Record<ChokepointId, string> = {
  HORMUZ: 'تنگه هرمز',
  MALACCA: 'تنگه مالاکا',
  SUEZ: 'کانال سوئز',
  GIBRALTAR: 'جبل‌الطارق',
  BOSPHORUS: 'تنگه بسفر',
};

export const WorldMap: React.FC<WorldMapProps> = ({
  room,
  myCountryId,
  selectedCountryId,
  selectedMinorId = null,
  onSelectCountry,
  onSelectMinor,
  onSelectMinorNation,
  onSelectChokepoint,
  visualEvents = [],
}) => {
  const handleSelectMinor = onSelectMinor || onSelectMinorNation;
  const [layer, setLayer] = useState<MapLayerMode>('STRATEGIC');
  const [showArcs, setShowArcs] = useState(true);
  const [showMinors, setShowMinors] = useState(true);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [hoveredCountry, setHoveredCountry] = useState<CountryId | null>(null);
  const [hoveredMinor, setHoveredMinor] = useState<string | null>(null);
  const draggingRef = useRef<{ active: boolean; sx: number; sy: number; px: number; py: number; moved: boolean }>({
    active: false,
    sx: 0,
    sy: 0,
    px: 0,
    py: 0,
    moved: false,
  });

  const projection = useMemo(
    () =>
      geoMercator()
        .scale(152)
        .center([18, 22])
        .translate([WIDTH / 2, HEIGHT / 2 + 24]),
    []
  );

  const pathGen = useMemo(() => geoPath().projection(projection), [projection]);

  const features = useMemo(() => {
    const topo = worldAtlas as unknown as {
      type: 'Topology';
      objects: { countries: Parameters<typeof feature>[1] };
    };
    const fc = feature(topo as unknown as Parameters<typeof feature>[0], topo.objects.countries) as unknown as {
      features: GeoFeature[];
    };
    return (fc.features || []).filter((f) => String(f.id) !== '010'); // omit Antarctica for clean framing
  }, []);

  const isoToMajorId = useMemo(() => {
    const map: Record<string, CountryId> = {};
    for (const c of Object.values(room.countries)) {
      map[String(c.isoNumeric).padStart(3, '0')] = c.id;
    }
    return map;
  }, [room.countries]);

  const isoToMinorId = useMemo(() => {
    const map: Record<string, string> = {};
    for (const m of Object.values(room.minorNations)) {
      map[String(m.isoNumeric).padStart(3, '0')] = m.id;
    }
    return map;
  }, [room.minorNations]);

  const myCountry = myCountryId ? room.countries[myCountryId] : null;
  const activeEvents = visualEvents.length > 0 ? visualEvents : room.visualEvents || [];

  // Which major country's empire/sphere is currently spotlighted?
  const focusPowerId: CountryId | null = selectedCountryId || myCountryId;

  const getMajorFill = (cId: CountryId): { fill: string; stroke: string; strokeWidth: number; opacity: number } => {
    const c = room.countries[cId];
    const isMe = cId === myCountryId;
    const isSel = cId === selectedCountryId;
    const isHover = cId === hoveredCountry;

    if (!c || c.isEliminated) {
      return {
        fill: '#0d1421',
        stroke: isSel ? '#94a3b8' : '#1e293b',
        strokeWidth: isSel ? 1.5 : 0.65,
        opacity: 0.72,
      };
    }

    if (layer === 'DIPLOMATIC' && myCountry) {
      if (isMe) {
        return { fill: '#10594d', stroke: '#34d399', strokeWidth: isSel ? 2 : 1.35, opacity: 1 };
      }
      const inSameCoalition = Boolean(myCountry.coalitionId && c.coalitionId === myCountry.coalitionId);
      const isAlly = myCountry.allies.includes(cId) || inSameCoalition;
      const isPact =
        (myCountry.economicTreaties || []).includes(cId) ||
        (myCountry.researchAllies || []).includes(cId) ||
        (myCountry.nonAggressionPacts?.[cId] || 0) >= room.round;
      const isEnemy =
        myCountry.sanctionedBy.includes(cId) ||
        c.sanctionedBy.includes(myCountry.id) ||
        (myCountry.relations[cId] ?? 0) <= -30 ||
        myCountry.lastAttackedBy === cId;

      const fill = isAlly
        ? '#124e3f'
        : isPact
        ? '#164563'
        : isEnemy
        ? '#521b27'
        : '#18263b';
      const stroke = isSel
        ? '#38bdf8'
        : isHover
        ? '#94a3b8'
        : isAlly
        ? '#34d399'
        : isPact
        ? '#38bdf8'
        : isEnemy
        ? '#fb7185'
        : '#273a57';
      return { fill, stroke, strokeWidth: isSel ? 2 : isHover ? 1.2 : 0.75, opacity: 1 };
    }

    if (layer === 'ENERGY') {
      const surplus = c.oilProduction - c.oilConsumption + (c.gasProduction - c.gasConsumption) * 0.5;
      const fill =
        c.oilProduction >= 95
          ? '#613c11'
          : surplus >= 25
          ? '#473316'
          : surplus >= 0
          ? '#1a2b42'
          : '#2b1d2e';
      const stroke = isSel
        ? '#38bdf8'
        : isMe
        ? '#34d399'
        : c.oilProduction >= 95
        ? '#f59e0b'
        : '#2a3e5c';
      return { fill, stroke, strokeWidth: isSel ? 2 : isHover ? 1.2 : 0.75, opacity: 1 };
    }

    // Default calm cohesive STRATEGIC palette — no jarring rainbow chaos!
    if (isMe) {
      return {
        fill: '#0f4c45',
        stroke: isSel ? '#fde68a' : '#34d399',
        strokeWidth: isSel ? 2.1 : 1.4,
        opacity: 1,
      };
    }
    if (isSel) {
      return {
        fill: '#133e63',
        stroke: '#38bdf8',
        strokeWidth: 2,
        opacity: 1,
      };
    }
    const isMyAlly = myCountry ? myCountry.allies.includes(cId) || (myCountry.coalitionId && c.coalitionId === myCountry.coalitionId) : false;
    const isHostileToMe = myCountry ? myCountry.lastAttackedBy === cId || c.lastAttackedBy === myCountry.id : false;

    return {
      fill: isHostileToMe ? '#381925' : isMyAlly ? '#133742' : '#16243a',
      stroke: isHover ? '#7dd3fc' : isHostileToMe ? '#f43f5e' : isMyAlly ? '#2dd4bf' : '#263a57',
      strokeWidth: isHover ? 1.3 : 0.75,
      opacity: focusPowerId && c.conqueredBy && c.conqueredBy === focusPowerId ? 1 : 0.96,
    };
  };

  const getMinorFill = (minorId: string): { fill: string; stroke: string; strokeWidth: number } => {
    const m = room.minorNations[minorId];
    const isSel = selectedMinorId === minorId;
    const isHover = hoveredMinor === minorId;
    if (!m) return { fill: '#121c2e', stroke: '#1e2e47', strokeWidth: 0.5 };

    if (m.conqueredBy) {
      if (m.conqueredBy === myCountryId) {
        return {
          fill: '#0e443d',
          stroke: isSel ? '#fde68a' : '#34d399',
          strokeWidth: isSel ? 1.8 : 1.1,
        };
      }
      if (m.conqueredBy === focusPowerId) {
        return {
          fill: '#143c5e',
          stroke: '#38bdf8',
          strokeWidth: 1.2,
        };
      }
      return {
        fill: '#2e1d2b',
        stroke: isSel ? '#38bdf8' : '#fb7185',
        strokeWidth: isSel ? 1.6 : 0.85,
      };
    }

    if (m.alignedWith) {
      if (m.alignedWith === myCountryId) {
        return { fill: '#123747', stroke: isSel ? '#fde68a' : '#2dd4bf', strokeWidth: isSel ? 1.7 : 0.95 };
      }
      if (m.alignedWith === focusPowerId) {
        return { fill: '#14304d', stroke: '#38bdf8', strokeWidth: 1.0 };
      }
    }

    if (m.occupationPct > 0) {
      return { fill: '#3b2c1a', stroke: '#f59e0b', strokeWidth: 1.1 };
    }

    if (layer === 'ENERGY' && m.oilBonus >= 10) {
      return { fill: '#3d2d14', stroke: '#d97706', strokeWidth: isSel ? 1.6 : 0.75 };
    }

    return {
      fill: isSel ? '#1d3659' : isHover ? '#1a2c47' : '#121d30',
      stroke: isSel ? '#38bdf8' : isHover ? '#64748b' : '#21324d',
      strokeWidth: isSel ? 1.6 : 0.55,
    };
  };

  const handleWheel: React.WheelEventHandler<HTMLDivElement> = (e) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.14 : 0.88;
    setZoom((z) => {
      const nz = Math.max(1, Math.min(3.6, Number((z * factor).toFixed(2))));
      if (nz === 1) setPan({ x: 0, y: 0 });
      return nz;
    });
  };

  const handleMouseDown: React.MouseEventHandler<HTMLDivElement> = (e) => {
    draggingRef.current = {
      active: true,
      sx: e.clientX,
      sy: e.clientY,
      px: pan.x,
      py: pan.y,
      moved: false,
    };
  };

  const handleMouseMove: React.MouseEventHandler<HTMLDivElement> = (e) => {
    if (!draggingRef.current.active) return;
    const dx = e.clientX - draggingRef.current.sx;
    const dy = e.clientY - draggingRef.current.sy;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) draggingRef.current.moved = true;
    if (zoom <= 1.02) return;
    const maxPanX = (WIDTH * (zoom - 1)) / 2;
    const maxPanY = (HEIGHT * (zoom - 1)) / 2;
    setPan({
      x: Math.max(-maxPanX, Math.min(maxPanX, draggingRef.current.px + dx)),
      y: Math.max(-maxPanY, Math.min(maxPanY, draggingRef.current.py + dy)),
    });
  };

  const handleMouseUp = () => {
    draggingRef.current.active = false;
  };

  const graticuleLines = useMemo(() => {
    const paths: string[] = [];
    for (let lon = -150; lon <= 150; lon += 30) {
      const p1 = projection([lon, -55]);
      const p2 = projection([lon, 75]);
      if (p1 && p2) paths.push(`M${p1[0].toFixed(1)},${p1[1].toFixed(1)} L${p2[0].toFixed(1)},${p2[1].toFixed(1)}`);
    }
    for (let lat = -30; lat <= 60; lat += 30) {
      const p1 = projection([-175, lat]);
      const p2 = projection([175, lat]);
      if (p1 && p2) paths.push(`M${p1[0].toFixed(1)},${p1[1].toFixed(1)} L${p2[0].toFixed(1)},${p2[1].toFixed(1)}`);
    }
    return paths;
  }, [projection]);

  return (
    <div
      className="relative w-full h-full overflow-hidden select-none rounded-2xl bg-[#040813] border border-slate-800/80 shadow-2xl"
      onWheel={handleWheel}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
    >
      {/* Subtle ocean atmosphere vignette */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse at 50% 42%, rgba(14, 42, 74, 0.34) 0%, rgba(4, 8, 19, 0.85) 75%, rgba(2, 5, 12, 0.96) 100%)',
        }}
      />

      {/* Map Toolbar: Layers & Filters */}
      <div className="absolute top-3 left-3 z-20 flex flex-wrap items-center gap-1.5" dir="rtl">
        <div className="flex items-center gap-1 bg-slate-950/85 backdrop-blur-md border border-slate-700/70 rounded-xl p-1 shadow-lg">
          {(
            [
              { id: 'STRATEGIC', label: '🗺️ راهبردی' },
              { id: 'DIPLOMATIC', label: '🤝 دیپلماتیک' },
              { id: 'ENERGY', label: '🛢️ انرژی و گلوگاه‌ها' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setLayer(item.id)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${
                layer === item.id
                  ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/50 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setShowArcs((v) => !v)}
          className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border backdrop-blur-md transition ${
            showArcs
              ? 'bg-slate-950/85 border-emerald-500/40 text-emerald-300'
              : 'bg-slate-950/75 border-slate-700/70 text-slate-400'
          }`}
          title="نمایش یا مخفی‌سازی مسیر حملات و عملیات ماه قبل"
        >
          {showArcs ? '🎯 خطوط نبرد: روشن' : '🎯 خطوط نبرد: خاموش'}
        </button>

        <button
          type="button"
          onClick={() => setShowMinors((v) => !v)}
          className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border backdrop-blur-md transition ${
            showMinors
              ? 'bg-slate-950/85 border-amber-500/40 text-amber-200'
              : 'bg-slate-950/75 border-slate-700/70 text-slate-400'
          }`}
          title="نمایش نشانگر کشورهای منطقه‌ای روی نقشه"
        >
          {showMinors ? '📍 کشورهای منطقه‌ای: روشن' : '📍 کشورهای منطقه‌ای: خاموش'}
        </button>
      </div>

      {/* Zoom Controls */}
      <div className="absolute bottom-3 left-3 z-20 flex items-center gap-1 bg-slate-950/85 backdrop-blur-md border border-slate-700/70 rounded-xl p-1 shadow-lg">
        <button
          type="button"
          onClick={() => setZoom((z) => Math.min(3.6, Number((z + 0.4).toFixed(2))))}
          className="w-7 h-7 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-200 font-bold text-sm"
          title="بزرگنمایی"
        >
          +
        </button>
        <span className="px-1.5 text-[11px] font-mono text-slate-300 tabular-nums">{zoom.toFixed(1)}×</span>
        <button
          type="button"
          onClick={() =>
            setZoom((z) => {
              const nz = Math.max(1, Number((z - 0.4).toFixed(2)));
              if (nz === 1) setPan({ x: 0, y: 0 });
              return nz;
            })
          }
          className="w-7 h-7 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-200 font-bold text-sm"
          title="کوچک‌نمایی"
        >
          −
        </button>
        {zoom > 1 && (
          <button
            type="button"
            onClick={() => {
              setZoom(1);
              setPan({ x: 0, y: 0 });
            }}
            className="px-2 h-7 rounded-lg bg-slate-900 hover:bg-slate-800 text-[10px] text-cyan-300 font-bold"
          >
            ریست
          </button>
        )}
      </div>

      {/* Cohesive Legend */}
      <div
        className="hidden sm:flex absolute bottom-3 right-3 z-20 items-center gap-3 bg-slate-950/85 backdrop-blur-md border border-slate-800 rounded-xl px-3 py-1.5 text-[10px] text-slate-300"
        dir="rtl"
      >
        <span className="inline-flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-sm bg-[#0f4c45] border border-emerald-400" />
          قلمرو شما
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-sm bg-[#133e63] border border-sky-400" />
          انتخاب‌شده / متحد
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-sm bg-[#381925] border border-rose-500" />
          متخاصم / اشغال‌شده
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-sm bg-[#3b2c1a] border border-amber-400" />
          درگیر نبرد
        </span>
      </div>

      {/* Main SVG World Map */}
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="w-full h-full cursor-grab active:cursor-grabbing"
        preserveAspectRatio="xMidYMid meet"
      >
        <defs>
          <pattern id="occupiedHatch" width="6" height="6" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">
            <line x1="0" y1="0" x2="0" y2="6" stroke="#f59e0b" strokeWidth="1.6" strokeOpacity="0.45" />
          </pattern>
          <filter id="softGlow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="2.2" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        <g transform={`translate(${WIDTH / 2 + pan.x}, ${HEIGHT / 2 + pan.y}) scale(${zoom}) translate(${-WIDTH / 2}, ${-HEIGHT / 2})`}>
          {/* Subtle cartographic graticule */}
          <g stroke="#13233d" strokeWidth={0.55 / zoom} strokeOpacity={0.55} fill="none">
            {graticuleLines.map((d, idx) => (
              <path key={idx} d={d} />
            ))}
          </g>

          {/* World landmasses */}
          <g>
            {features.map((feat, idx) => {
              const iso = feat.id !== undefined ? String(feat.id).padStart(3, '0') : '';
              const majorId = isoToMajorId[iso];
              const minorId = !majorId ? isoToMinorId[iso] : undefined;
              const d = pathGen(feat as unknown as GeoJSON.Feature) || '';
              if (!d) return null;

              if (majorId) {
                const style = getMajorFill(majorId);
                const c = room.countries[majorId];
                const isPartiallyOccupied = c && !c.isEliminated && c.integrityPct < 100;
                return (
                  <g
                    key={`maj-${majorId}-${idx}`}
                    className="cursor-pointer transition-colors duration-200"
                    onMouseEnter={() => setHoveredCountry(majorId)}
                    onMouseLeave={() => setHoveredCountry(null)}
                    onClick={() => {
                      if (!draggingRef.current.moved) onSelectCountry(majorId);
                    }}
                  >
                    <path
                      d={d}
                      fill={style.fill}
                      fillOpacity={style.opacity}
                      stroke={style.stroke}
                      strokeWidth={style.strokeWidth / Math.sqrt(zoom)}
                    />
                    {isPartiallyOccupied && (
                      <path d={d} fill="url(#occupiedHatch)" stroke="none" pointerEvents="none" />
                    )}
                  </g>
                );
              }

              if (minorId) {
                const style = getMinorFill(minorId);
                const m = room.minorNations[minorId];
                const isContested = m && m.occupationPct > 0 && !m.conqueredBy;
                return (
                  <g
                    key={`min-${minorId}-${idx}`}
                    className="cursor-pointer transition-colors duration-200"
                    onMouseEnter={() => setHoveredMinor(minorId)}
                    onMouseLeave={() => setHoveredMinor(null)}
                    onClick={() => {
                      if (!draggingRef.current.moved) handleSelectMinor?.(minorId);
                    }}
                  >
                    <path
                      d={d}
                      fill={style.fill}
                      stroke={style.stroke}
                      strokeWidth={style.strokeWidth / Math.sqrt(zoom)}
                    />
                    {isContested && (
                      <path d={d} fill="url(#occupiedHatch)" stroke="none" pointerEvents="none" />
                    )}
                  </g>
                );
              }

              return (
                <path
                  key={`bg-${idx}`}
                  d={d}
                  fill="#0b1322"
                  stroke="#162236"
                  strokeWidth={0.45 / Math.sqrt(zoom)}
                />
              );
            })}
          </g>

          {/* Naval Chokepoints */}
          <g>
            {Object.values(room.chokepoints).map((cp) => {
              const pt = projection(cp.coordinates);
              if (!pt) return null;
              const isBlockaded = cp.status === 'BLOCKADED';
              const isRestricted = cp.status === 'RESTRICTED';
              const color = isBlockaded ? '#f43f5e' : isRestricted ? '#f59e0b' : '#22d3ee';
              const showCpLabel = layer === 'ENERGY' || isBlockaded || isRestricted || zoom >= 1.45;
              return (
                <g
                  key={cp.id}
                  transform={`translate(${pt[0]}, ${pt[1]}) scale(${1 / Math.sqrt(zoom)})`}
                  className={onSelectChokepoint ? 'cursor-pointer' : ''}
                  onClick={() => onSelectChokepoint?.(cp.id)}
                >
                  {(isBlockaded || isRestricted) && (
                    <circle r="9" fill={color} fillOpacity={0.18}>
                      <animate attributeName="r" values="6;12;6" dur="2.2s" repeatCount="indefinite" />
                    </circle>
                  )}
                  <polygon
                    points="0,-4.5 4.5,0 0,4.5 -4.5,0"
                    fill="#060c18"
                    stroke={color}
                    strokeWidth="1.4"
                  />
                  {showCpLabel && (
                    <text
                      y="12"
                      textAnchor="middle"
                      fill={color}
                      fontSize="8.5"
                      fontWeight="700"
                      style={{ textShadow: '0 1px 4px #020617' }}
                    >
                      {CHOKEPOINT_SHORT[cp.id]}
                      {isBlockaded ? ' (بسته)' : isRestricted ? ' (بازرسی)' : ''}
                    </text>
                  )}
                </g>
              );
            })}
          </g>

          {/* Tactical / Combat Arcs (Toggleable for calm readability) */}
          {showArcs && (
            <g pointerEvents="none">
              {activeEvents.slice(0, 14).map((ev) => {
                const p1 = projection(ev.from);
                const p2 = projection(ev.to);
                if (!p1 || !p2) return null;
                const mx = (p1[0] + p2[0]) / 2;
                const my = (p1[1] + p2[1]) / 2 - Math.min(85, Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) * 0.28);
                const color =
                  ev.kind === 'NUCLEAR'
                    ? '#f43f5e'
                    : ev.kind === 'RECON'
                    ? '#38bdf8'
                    : ev.kind === 'CYBER'
                    ? '#c084fc'
                    : ev.intercepted
                    ? '#64748b'
                    : '#fb923c';
                return (
                  <g key={ev.id}>
                    <path
                      d={`M${p1[0]},${p1[1]} Q${mx},${my} ${p2[0]},${p2[1]}`}
                      fill="none"
                      stroke={color}
                      strokeWidth={1.6 / Math.sqrt(zoom)}
                      strokeOpacity={ev.intercepted ? 0.45 : 0.85}
                      className="animate-flight-arc"
                    />
                    <circle cx={p2[0]} cy={p2[1]} r={3.2 / Math.sqrt(zoom)} fill={color} filter="url(#softGlow)" />
                  </g>
                );
              })}
            </g>
          )}

          {/* Minor Nation Pins (Smart LOD so map never gets cluttered) */}
          {showMinors && (
            <g>
              {Object.values(room.minorNations).map((m) => {
                const pt = projection(m.coordinates);
                if (!pt) return null;
                const isSel = selectedMinorId === m.id;
                const isHover = hoveredMinor === m.id;
                const isContested = m.occupationPct > 0 && !m.conqueredBy;
                const isMine = m.conqueredBy === myCountryId || m.alignedWith === myCountryId;
                const showLabel = isSel || isHover || isContested || (isMine && zoom >= 1.15) || zoom >= 1.65;
                const pinColor =
                  m.conqueredBy === myCountryId
                    ? '#34d399'
                    : m.conqueredBy
                    ? '#fb7185'
                    : isContested
                    ? '#f59e0b'
                    : m.alignedWith
                    ? '#38bdf8'
                    : '#94a3b8';

                return (
                  <g
                    key={`mpin-${m.id}`}
                    transform={`translate(${pt[0]}, ${pt[1]}) scale(${1 / Math.sqrt(zoom)})`}
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredMinor(m.id)}
                    onMouseLeave={() => setHoveredMinor(null)}
                    onClick={() => {
                      if (!draggingRef.current.moved) handleSelectMinor?.(m.id);
                    }}
                  >
                    <circle
                      r={isSel || isContested ? 4.2 : 2.8}
                      fill="#071020"
                      stroke={pinColor}
                      strokeWidth={isSel ? 1.8 : 1.15}
                    />
                    {showLabel && (
                      <g transform="translate(0, -9)">
                        <rect
                          x="-30"
                          y="-11"
                          width="60"
                          height="13"
                          rx="4"
                          fill="#050b18"
                          fillOpacity="0.9"
                          stroke={pinColor}
                          strokeWidth="0.7"
                        />
                        <text
                          y="-2"
                          textAnchor="middle"
                          fill="#e2e8f0"
                          fontSize="7.5"
                          fontWeight="700"
                        >
                          {m.nameFa}
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}
            </g>
          )}

          {/* Major Country Capital Pins */}
          <g>
            {Object.values(room.countries).map((c) => {
              const pt = projection(c.coordinates);
              if (!pt) return null;
              const isMe = c.id === myCountryId;
              const isSel = c.id === selectedCountryId;
              const isHover = c.id === hoveredCountry;
              const ox = (c.labelOffset?.[0] || 0) * 0.6;
              const oy = (c.labelOffset?.[1] || 0) * 0.6;
              const badgeColor = c.isEliminated
                ? '#475569'
                : isMe
                ? '#34d399'
                : isSel
                ? '#38bdf8'
                : c.playerId !== null
                ? '#fbbf24'
                : '#94a3b8';

              return (
                <g
                  key={`pin-${c.id}`}
                  transform={`translate(${pt[0] + ox}, ${pt[1] + oy}) scale(${1 / Math.sqrt(zoom)})`}
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredCountry(c.id)}
                  onMouseLeave={() => setHoveredCountry(null)}
                  onClick={() => {
                    if (!draggingRef.current.moved) onSelectCountry(c.id);
                  }}
                >
                  {(isMe || isSel) && (
                    <circle r="11" fill="none" stroke={badgeColor} strokeWidth="1" strokeOpacity="0.55">
                      <animate attributeName="r" values="8;14;8" dur="2.5s" repeatCount="indefinite" />
                      <animate attributeName="stroke-opacity" values="0.7;0.1;0.7" dur="2.5s" repeatCount="indefinite" />
                    </circle>
                  )}
                  <foreignObject x="-44" y="-12" width="88" height="24" className="overflow-visible">
                    <div
                      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border text-[9px] font-bold shadow-md backdrop-blur-sm transition ${
                        isMe
                          ? 'bg-emerald-950/90 border-emerald-400 text-emerald-100'
                          : isSel
                          ? 'bg-sky-950/90 border-sky-400 text-sky-100'
                          : isHover
                          ? 'bg-slate-900/95 border-slate-400 text-white'
                          : 'bg-slate-950/85 border-slate-700/80 text-slate-200'
                      }`}
                    >
                      <CountryFlag countryId={c.id} size="xs" />
                      <span className="truncate max-w-[54px]">{c.nameFa}</span>
                      {c.playerId !== null && <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" />}
                    </div>
                  </foreignObject>
                </g>
              );
            })}
          </g>
        </g>
      </svg>
    </div>
  );
};
