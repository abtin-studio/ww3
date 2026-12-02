import React, { useEffect, useMemo, useRef, useState } from 'react';
import { geoNaturalEarth1, geoPath, GeoPermissibleObjects } from 'd3-geo';
import { ZoomIn, ZoomOut, RotateCcw, Crosshair, Tag } from 'lucide-react';
import * as topojson from 'topojson-client';
import worldAtlas from 'world-atlas/countries-110m.json';
import { ALL_COUNTRY_IDS } from '../../shared/realWorldData';
import {
  ChokepointId,
  ChokepointState,
  CountryId,
  CountryState,
  GameOrder,
  GameRoomState,
  MinorNationState,
} from '../../shared/types';
import { sound } from '../utils/sound';
import { CountryFlag, EMPIRE_COLORS, SHORT_NAME_FA } from './CountryFlag';

const CHOKEPOINT_SHORT_FA: Record<ChokepointId, string> = {
  HORMUZ: 'تنگه هرمز',
  SUEZ: 'کانال سوئز',
  MALACCA: 'تنگه مالاکا',
  BOSPHORUS: 'تنگه بسفر',
  GIBRALTAR: 'جبل‌الطارق',
};

interface WorldMapProps {
  room: GameRoomState;
  myCountryId: CountryId | null;
  selectedCountryId: CountryId | null;
  selectedMinorId: string | null;
  onSelectCountry: (countryId: CountryId) => void;
  onSelectMinorNation: (minorId: string) => void;
}

type ArcFilterMode = 'RELEVANT' | 'ALL' | 'NONE';
type MapColorLayer = 'STRATEGIC' | 'DIPLOMATIC' | 'ENERGY';

const MAP_W = 1000;
const MAP_H = 510;
const MAX_ZOOM = 12;

const WorldMapInner: React.FC<WorldMapProps> = ({
  room,
  myCountryId,
  selectedCountryId,
  selectedMinorId,
  onSelectCountry,
  onSelectMinorNation,
}) => {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [arcMode, setArcMode] = useState<ArcFilterMode>('RELEVANT');
  const [colorLayer, setColorLayer] = useState<MapColorLayer>('STRATEGIC');
  const [forceAllLabels, setForceAllLabels] = useState(false);
  const [hoveredMajorId, setHoveredMajorId] = useState<CountryId | null>(null);
  const [hoveredChokepointId, setHoveredChokepointId] = useState<ChokepointId | null>(null);
  const [hoveredInfo, setHoveredInfo] = useState<{
    nameFa: string;
    subtitleFa: string;
    tagFa: string;
    flagId?: CountryId | null;
  } | null>(null);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragRef = useRef<{
    pointerDown: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  }>({
    pointerDown: false,
    moved: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });

  const { projection, spherePath, features } = useMemo(() => {
    const topo = worldAtlas as unknown as { objects: { countries: unknown } };
    const rawFc = topojson.feature(
      worldAtlas as unknown as Parameters<typeof topojson.feature>[0],
      topo.objects.countries as Parameters<typeof topojson.feature>[1]
    ) as unknown as {
      type: 'FeatureCollection';
      features: Array<{
        id?: string | number;
        type: 'Feature';
        geometry: GeoPermissibleObjects;
        properties?: { name?: string };
      }>;
    };

    const filteredFeatures = rawFc.features.filter(
      (f) => String(f.id) !== '010' && String(f.id) !== '260'
    );
    const cleanFc = { type: 'FeatureCollection' as const, features: filteredFeatures };

    const proj = geoNaturalEarth1().fitExtent(
      [
        [14, 16],
        [MAP_W - 14, MAP_H - 14],
      ],
      cleanFc as unknown as GeoPermissibleObjects
    );
    const pathGen = geoPath(proj);

    return {
      projection: proj,
      spherePath: pathGen({ type: 'Sphere' }) || '',
      features: filteredFeatures.map((f) => {
        const rawName = f.properties?.name || 'Country';
        const iso =
          f.id !== undefined
            ? String(f.id).padStart(3, '0')
            : `99-${rawName.replace(/\s+/g, '_')}`;
        return {
          iso,
          d: pathGen(f as unknown as GeoPermissibleObjects) || '',
        };
      }),
    };
  }, []);

  const isoMajorMap = useMemo(() => {
    const m = new Map<string, CountryState>();
    for (const c of Object.values(room.countries)) {
      m.set(c.isoNumeric, c);
    }
    return m;
  }, [room.countries]);

  const projectPoint = (coords: [number, number]): [number, number] => {
    const pt = projection(coords);
    return pt ? [Number(pt[0].toFixed(1)), Number(pt[1].toFixed(1))] : [MAP_W / 2, MAP_H / 2];
  };

  const buildSmartArc = (
    from: [number, number],
    to: [number, number],
    slotIndex = 0
  ): string => {
    const [x1, y1] = projectPoint(from);
    const [x2, y2] = projectPoint(to);
    const dx = x2 - x1;
    const dy = y2 - y1;
    const dist = Math.max(1, Math.hypot(dx, dy));

    const nx = -dy / dist;
    const ny = dx / dist;
    const baseLift = Math.min(68, dist * 0.19);
    const slotShift = slotIndex * 12;
    const ctrlX = Math.max(20, Math.min(MAP_W - 20, (x1 + x2) / 2 + nx * slotShift));
    const ctrlY = Math.max(
      20,
      Math.min(MAP_H - 20, (y1 + y2) / 2 - baseLift + ny * slotShift)
    );

    return `M ${x1} ${y1} Q ${ctrlX.toFixed(1)} ${ctrlY.toFixed(1)} ${x2} ${y2}`;
  };

  const myCountry = myCountryId ? room.countries[myCountryId] : null;

  const attackedCountriesLastRound = useMemo(() => {
    const s = new Set<CountryId>();
    for (const ev of room.visualEvents) {
      if (ev.toCountry && ev.kind !== 'TRADE' && ev.kind !== 'RECON') {
        s.add(ev.toCountry);
      }
    }
    return s;
  }, [room.visualEvents]);

  const renderedArcs = useMemo(() => {
    if (arcMode === 'NONE') return [];
    const pairCounts = new Map<string, number>();
    const list: Array<{
      id: string;
      d: string;
      color: string;
      width: number;
      opacity: number;
      dashed: boolean;
    }> = [];

    // Cap visible arcs in ALL mode so map never turns into spaghetti
    const eventsToRender =
      arcMode === 'ALL' ? room.visualEvents.slice(0, 14) : room.visualEvents;

    for (const ev of eventsToRender) {
      if (arcMode === 'RELEVANT' && myCountryId) {
        const involvesMe =
          ev.fromCountry === myCountryId ||
          ev.toCountry === myCountryId ||
          ev.fromCountry === selectedCountryId ||
          ev.toCountry === selectedCountryId ||
          ev.kind === 'NUCLEAR';
        if (!involvesMe) continue;
      }

      const key = `${ev.from[0].toFixed(0)},${ev.from[1].toFixed(0)}-${ev.to[0].toFixed(0)},${ev.to[1].toFixed(0)}`;
      const slot = pairCounts.get(key) || 0;
      pairCounts.set(key, slot + 1);

      const color =
        ev.kind === 'NUCLEAR'
          ? '#f43f5e'
          : ev.kind === 'INVASION'
          ? '#fb923c'
          : ev.kind === 'NAVAL'
          ? '#22d3ee'
          : ev.kind === 'FLIGHT'
          ? '#60a5fa'
          : ev.kind === 'MISSILE' || ev.kind === 'DRONE'
          ? '#f87171'
          : ev.kind === 'CYBER'
          ? '#c084fc'
          : '#34d399';

      list.push({
        id: ev.id,
        d: buildSmartArc(ev.from, ev.to, slot % 2 === 0 ? slot / 2 : -Math.ceil(slot / 2)),
        color,
        width: ev.kind === 'NUCLEAR' ? 2.1 : 1.35,
        opacity: ev.intercepted ? 0.35 : 0.82,
        dashed: true,
      });
    }

    if (myCountry) {
      for (const ord of myCountry.orders) {
        const destCoords = ord.targetCountry
          ? room.countries[ord.targetCountry]?.coordinates
          : ord.targetMinorId
          ? room.minorNations[ord.targetMinorId]?.coordinates
          : null;
        if (!destCoords) continue;
        const key = `my-${destCoords[0].toFixed(0)},${destCoords[1].toFixed(0)}`;
        const slot = (pairCounts.get(key) || 0) + 1;
        pairCounts.set(key, slot);

        list.push({
          id: ord.id,
          d: buildSmartArc(myCountry.coordinates, destCoords, slot * 0.7),
          color: ord.kind === 'COVERT_OPERATION' ? '#d8b4fe' : '#34d399',
          width: 1.65,
          opacity: 0.95,
          dashed: true,
        });
      }
    }

    return list;
  }, [arcMode, room.visualEvents, myCountry, myCountryId, selectedCountryId, room.countries, room.minorNations]);

  const clampPan = (nx: number, ny: number, z: number) => {
    const maxPanX = MAP_W * (z - 1) + 140;
    const maxPanY = MAP_H * (z - 1) + 110;
    return {
      x: Math.max(-maxPanX, Math.min(140, nx)),
      y: Math.max(-maxPanY, Math.min(110, ny)),
    };
  };

  const applyZoom = (factor: number, focusX = MAP_W / 2, focusY = MAP_H / 2) => {
    setZoom((prev) => {
      const next = Math.max(1, Math.min(MAX_ZOOM, Number((prev * factor).toFixed(2))));
      if (next === 1) {
        setPan({ x: 0, y: 0 });
      } else {
        const ratio = next / prev;
        setPan((p) => clampPan(focusX - (focusX - p.x) * ratio, focusY - (focusY - p.y) * ratio, next));
      }
      return next;
    });
  };

  const focusOnCountry = (cid: CountryId | null) => {
    sound.playClick();
    if (!cid || !room.countries[cid]) {
      setZoom(1);
      setPan({ x: 0, y: 0 });
      return;
    }
    const [cx, cy] = projectPoint(room.countries[cid].coordinates);
    const nextZoom = 3.2;
    setZoom(nextZoom);
    setPan(clampPan(MAP_W / 2 - cx * nextZoom, MAP_H / 2 - cy * nextZoom, nextZoom));
  };

  const wheelHandlerRef = useRef<(deltaY: number, clientX: number, clientY: number) => void>(() => {});
  wheelHandlerRef.current = (deltaY: number, clientX: number, clientY: number) => {
    const svgEl = svgRef.current;
    if (!svgEl) return;
    const rect = svgEl.getBoundingClientRect();
    const mx = ((clientX - rect.left) / Math.max(1, rect.width)) * MAP_W;
    const my = ((clientY - rect.top) / Math.max(1, rect.height)) * MAP_H;
    applyZoom(deltaY < 0 ? 1.24 : 0.81, mx, my);
  };

  useEffect(() => {
    const el = mapContainerRef.current;
    if (!el) return;
    const onNativeWheel = (e: WheelEvent) => {
      // Unconditionally trap wheel scroll inside map so host page never scrolls during zoom
      e.preventDefault();
      e.stopPropagation();
      wheelHandlerRef.current(e.deltaY, e.clientX, e.clientY);
    };
    el.addEventListener('wheel', onNativeWheel, { passive: false });
    return () => el.removeEventListener('wheel', onNativeWheel);
  }, []);

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    dragRef.current = {
      pointerDown: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      origX: pan.x,
      origY: pan.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragRef.current.pointerDown) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (Math.hypot(dx, dy) > 6) {
      dragRef.current.moved = true;
      setPan(clampPan(dragRef.current.origX + dx * 0.9, dragRef.current.origY + dy * 0.9, zoom));
    }
  };

  const handlePointerUp = () => {
    dragRef.current.pointerDown = false;
  };

  const handleSelectMajorSafe = (cid: CountryId, e: React.MouseEvent) => {
    e.stopPropagation();
    if (dragRef.current.moved) return;
    sound.playRadarPing();
    onSelectCountry(cid);
  };

  const handleSelectMinorSafe = (minorId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (dragRef.current.moved) return;
    sound.playRadarPing();
    onSelectMinorNation(minorId);
  };

  const invScale = 1 / Math.pow(zoom, 0.66);
  const myPendingOrders: GameOrder[] = myCountry ? myCountry.orders : [];

  return (
    <div
      ref={mapContainerRef}
      className="relative w-full h-full min-h-[370px] sm:min-h-[480px] glass-panel rounded-2xl overflow-hidden select-none overscroll-none"
    >
      {/* Sleek Unified Top-Right Layer & Arc Switchers */}
      <div className="absolute top-2.5 right-2.5 z-10 flex flex-wrap items-center gap-1.5">
        <div className="p-0.5 rounded-xl bg-[#071529]/90 border border-slate-700/80 backdrop-blur-md flex items-center gap-0.5 text-[11px] font-bold shadow-lg">
          {(
            [
              ['STRATEGIC', '🗺️ راهبردی'],
              ['DIPLOMATIC', '🤝 دیپلماتیک'],
              ['ENERGY', '🛢️ انرژی'],
            ] as [MapColorLayer, string][]
          ).map(([lyr, lbl]) => (
            <button
              key={lyr}
              type="button"
              onClick={() => {
                sound.playClick();
                setColorLayer(lyr);
              }}
              className={`px-2.5 py-1 rounded-lg transition ${
                colorLayer === lyr
                  ? 'bg-cyan-500 text-slate-950 font-black shadow'
                  : 'text-slate-300 hover:bg-slate-800/80'
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>

        <div className="p-0.5 rounded-xl bg-[#071529]/90 border border-slate-700/80 backdrop-blur-md flex items-center gap-0.5 text-[11px] font-bold shadow-lg">
          {(
            [
              ['RELEVANT', '🎯 مرتبط با من'],
              ['ALL', '🌐 عملیات‌ها'],
              ['NONE', '✨ خلوت'],
            ] as [ArcFilterMode, string][]
          ).map(([mode, lbl]) => (
            <button
              key={mode}
              type="button"
              onClick={() => {
                sound.playClick();
                setArcMode(mode);
              }}
              className={`px-2.5 py-1 rounded-lg transition ${
                arcMode === mode
                  ? 'bg-emerald-500 text-slate-950 font-black shadow'
                  : 'text-slate-300 hover:bg-slate-800/80'
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>
      </div>

      {/* Crisp Hover Country Intel Card with Flag */}
      {hoveredInfo && (
        <div className="absolute top-12 right-2.5 z-10 px-3.5 py-2.5 rounded-xl bg-[#08172e]/96 border border-cyan-400/50 shadow-2xl backdrop-blur-md pointer-events-none max-w-xs animate-panel-in">
          <div className="flex items-center gap-2 flex-wrap">
            {hoveredInfo.flagId && <CountryFlag countryId={hoveredInfo.flagId} size="md" />}
            <span className="font-black text-sm text-white">{hoveredInfo.nameFa}</span>
            <span className="px-1.5 py-0.5 rounded-md bg-cyan-500/20 text-cyan-200 text-[11px] font-bold">
              {hoveredInfo.tagFa}
            </span>
          </div>
          <div className="text-xs text-slate-300 mt-1">{hoveredInfo.subtitleFa}</div>
        </div>
      )}

      {/* Sleek Floating Navigation & Deep 12x Zoom Dock (Top-Left) */}
      <div className="absolute top-2.5 left-2.5 z-10 flex items-center gap-1 p-1 rounded-xl bg-[#071529]/90 border border-slate-700/80 backdrop-blur-md shadow-lg">
        <button
          type="button"
          title="بزرگ‌نمایی (تا ۱۲ برابر)"
          onClick={() => {
            sound.playClick();
            applyZoom(1.38);
          }}
          className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-100"
        >
          <ZoomIn className="w-4 h-4" />
        </button>
        <span className="px-1.5 text-[11px] font-mono font-bold text-cyan-300 tabular-nums">
          {zoom.toFixed(1)}×
        </span>
        <button
          type="button"
          title="کوچک‌نمایی"
          onClick={() => {
            sound.playClick();
            applyZoom(0.72);
          }}
          className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-100"
        >
          <ZoomOut className="w-4 h-4" />
        </button>
        <button
          type="button"
          title="نمای کامل جهان"
          onClick={() => {
            sound.playClick();
            setZoom(1);
            setPan({ x: 0, y: 0 });
          }}
          className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-300"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
        {myCountryId && (
          <button
            type="button"
            title="تمرکز روی پایتخت من"
            onClick={() => focusOnCountry(myCountryId)}
            className="p-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300"
          >
            <Crosshair className="w-3.5 h-3.5" />
          </button>
        )}
        <button
          type="button"
          title="نمایش همه نام‌ها یا حالت هوشمند خلوت"
          onClick={() => {
            sound.playClick();
            setForceAllLabels((v) => !v);
          }}
          className={`px-2 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 ${
            forceAllLabels
              ? 'bg-cyan-500/25 text-cyan-200 border border-cyan-500/40'
              : 'text-slate-400 hover:bg-slate-800'
          }`}
        >
          <Tag className="w-3 h-3" />
          <span className="hidden sm:inline">{forceAllLabels ? 'همه نام‌ها' : 'هوشمند'}</span>
        </button>
      </div>

      {/* Ultra-Clean Minimal Legend Pill */}
      <div className="absolute bottom-2.5 inset-x-3 z-10 flex items-center justify-between pointer-events-none gap-2">
        <div className="px-3 py-1 rounded-full bg-[#050c1a]/88 border border-slate-800/90 text-[10px] text-slate-300 flex items-center gap-3 backdrop-blur-md">
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block" /> کشور شما
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-cyan-400 inline-block" /> متحد
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-amber-400 inline-block" /> بازیکن رقیب
          </span>
          <span className="flex items-center gap-1 text-emerald-300 font-bold">
            ◆ تنگه راهبردی
          </span>
          <span className="hidden md:inline text-slate-400">
            • زوم کنید تا برچسب تمام پایتخت‌ها باز شود
          </span>
        </div>
        {(renderedArcs.length > 0 || myPendingOrders.length > 0) && (
          <div className="hidden sm:block px-2.5 py-1 rounded-full bg-emerald-500/12 border border-emerald-500/30 text-[10px] text-emerald-300 font-bold">
            {myPendingOrders.length > 0 ? `${myPendingOrders.length} دستور آماده اجرا` : `${renderedArcs.length} خط عملیاتی`}
          </div>
        )}
      </div>

      <svg
        ref={svgRef}
        viewBox={`0 0 ${MAP_W} ${MAP_H}`}
        className="w-full h-full cursor-grab active:cursor-grabbing touch-none"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={() => {
          handlePointerUp();
          setHoveredMajorId(null);
          setHoveredInfo(null);
        }}
      >
        <defs>
          <radialGradient id="oceanModernV6" cx="50%" cy="46%" r="68%">
            <stop offset="0%" stopColor="#143a6b" />
            <stop offset="65%" stopColor="#0b2447" />
            <stop offset="100%" stopColor="#061428" />
          </radialGradient>

          <pattern id="occupiedHatch" width="6" height="6" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">
            <line x1="0" y1="0" x2="0" y2="6" stroke="#f59e0b" strokeWidth="1.6" strokeOpacity="0.45" />
          </pattern>

          {ALL_COUNTRY_IDS.map((cid) => (
            <linearGradient key={`front-grad-${cid}`} id={`front-grad-${cid}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#1c355c" stopOpacity="0.96" />
              <stop offset="58%" stopColor="#234373" stopOpacity="0.92" />
              <stop offset="100%" stopColor={EMPIRE_COLORS[cid]} stopOpacity="0.7" />
            </linearGradient>
          ))}
        </defs>

        <rect width={MAP_W} height={MAP_H} fill="#061326" />

        <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
          {spherePath && (
            <path d={spherePath} fill="url(#oceanModernV6)" stroke="#2b558a" strokeWidth={0.85 * invScale} />
          )}

          {/* ALL 195 World Country Polygons — Bright, Cohesive Strategic Atlas */}
          {features.map((f, idx) => {
            if (!f.d) return null;
            const gameCountry = isoMajorMap.get(f.iso);
            const minorCountry: MinorNationState | undefined = !gameCountry
              ? room.minorNations[f.iso]
              : undefined;

            if (!gameCountry) {
              const conqueror = minorCountry?.conqueredBy ? room.countries[minorCountry.conqueredBy] : null;
              const occupier =
                !conqueror && minorCountry?.occupierId && (minorCountry.occupationPct || 0) > 0
                  ? room.countries[minorCountry.occupierId]
                  : null;
              const protector = minorCountry?.alignedWith ? room.countries[minorCountry.alignedWith] : null;
              const isSelectedMinor = Boolean(minorCountry && minorCountry.id === selectedMinorId);
              const isMyConquest = Boolean(minorCountry && minorCountry.conqueredBy === myCountryId);
              const isMyProtectorate = Boolean(minorCountry && minorCountry.alignedWith === myCountryId);

              const fill = isSelectedMinor
                ? '#0284c7'
                : isMyConquest
                ? '#0d9488'
                : conqueror
                ? colorLayer === 'STRATEGIC'
                  ? '#4c263b'
                  : EMPIRE_COLORS[conqueror.id]
                : occupier
                ? `url(#front-grad-${occupier.id})`
                : isMyProtectorate
                ? '#0f5c6e'
                : protector
                ? '#1c3b61'
                : colorLayer === 'ENERGY' && minorCountry && minorCountry.oilBonus >= 10
                ? '#593d18'
                : '#213c61';

              const fillOpacity = isSelectedMinor
                ? 0.96
                : isMyConquest
                ? 0.85
                : conqueror
                ? 0.78
                : 0.96;

              const stroke = isSelectedMinor
                ? '#bae6fd'
                : isMyConquest
                ? '#5eead4'
                : conqueror
                ? EMPIRE_COLORS[conqueror.id]
                : occupier
                ? '#f59e0b'
                : '#3c6294';

              return (
                <path
                  key={`mnr-${f.iso}-${idx}`}
                  d={f.d}
                  fill={fill}
                  fillOpacity={fillOpacity}
                  stroke={stroke}
                  strokeWidth={(isSelectedMinor ? 1.2 : conqueror || occupier ? 0.72 : 0.48) * invScale}
                  strokeDasharray={occupier ? `${2 * invScale} ${1.3 * invScale}` : undefined}
                  className={minorCountry ? 'cursor-pointer transition-opacity duration-150 hover:opacity-100' : ''}
                  onMouseEnter={() => {
                    setHoveredMajorId(null);
                    if (!minorCountry) return;
                    setHoveredInfo({
                      nameFa: minorCountry.nameFa,
                      flagId: conqueror?.id || occupier?.id || protector?.id || null,
                      tagFa: conqueror
                        ? `🏴 قلمرو ${conqueror.nameFa}`
                        : occupier
                        ? `⚔️ خط مقدم (${minorCountry.occupationPct}٪ پیشروی ${occupier.nameFa})`
                        : protector
                        ? `🤝 هم‌پیمان ${protector.nameFa}`
                        : 'کشور مستقل',
                      subtitleFa: `اقتصاد: $${minorCountry.gdpB}B • نفت: +${minorCountry.oilBonus} • مدافع: ${minorCountry.garrisonPower}`,
                    });
                  }}
                  onClick={(e) => {
                    if (minorCountry) handleSelectMinorSafe(minorCountry.id, e);
                  }}
                />
              );
            }

            const isMine = gameCountry.id === myCountryId;
            const isSelected = gameCountry.id === selectedCountryId;
            const isHovered = gameCountry.id === hoveredMajorId;
            const isAlly = Boolean(
              myCountry?.allies.includes(gameCountry.id) ||
                myCountry?.secretAllies?.includes(gameCountry.id) ||
                (myCountry?.coalitionId && gameCountry.coalitionId === myCountry.coalitionId)
            );
            const isPact = Boolean(
              myCountry &&
                ((myCountry.economicTreaties || []).includes(gameCountry.id) ||
                  (myCountry.researchAllies || []).includes(gameCountry.id) ||
                  (myCountry.nonAggressionPacts?.[gameCountry.id] || 0) >= room.round)
            );
            const isEnemy = Boolean(
              myCountry &&
                (myCountry.sanctionedBy.includes(gameCountry.id) ||
                  gameCountry.sanctionedBy.includes(myCountry.id) ||
                  (myCountry.relations[gameCountry.id] ?? 0) <= -30 ||
                  myCountry.lastAttackedBy === gameCountry.id)
            );
            const isHumanOther = Boolean(gameCountry.playerId && !isMine);
            const conquerorOfMajor = gameCountry.conqueredBy ? room.countries[gameCountry.conqueredBy] : null;
            const partialInvader =
              !gameCountry.isEliminated && gameCountry.integrityPct < 100 && gameCountry.occupierId
                ? room.countries[gameCountry.occupierId]
                : null;

            const fill = gameCountry.isEliminated
              ? conquerorOfMajor
                ? EMPIRE_COLORS[conquerorOfMajor.id]
                : '#3f3f46'
              : isSelected
              ? '#0284c7'
              : partialInvader
              ? `url(#front-grad-${partialInvader.id})`
              : isMine
              ? '#059669'
              : colorLayer === 'DIPLOMATIC'
              ? isAlly
                ? '#0f766e'
                : isPact
                ? '#155e75'
                : isEnemy
                ? '#881337'
                : '#2b4a75'
              : colorLayer === 'ENERGY'
              ? gameCountry.oilProduction >= 95
                ? '#92400e'
                : gameCountry.oilProduction - gameCountry.oilConsumption >= 20
                ? '#78350f'
                : '#28456e'
              : isAlly
              ? '#0e7490'
              : isHumanOther
              ? '#b45309'
              : isHovered
              ? '#3b649c'
              : '#2b4d7c';

            const stroke = isSelected
              ? '#bae6fd'
              : isMine
              ? '#6ee7b7'
              : partialInvader
              ? EMPIRE_COLORS[partialInvader.id]
              : isHumanOther
              ? '#fcd34d'
              : isHovered
              ? '#93c5fd'
              : '#537cb3';

            return (
              <path
                key={`pwr-${gameCountry.id}-${idx}`}
                d={f.d}
                fill={fill}
                fillOpacity={gameCountry.isEliminated ? 0.62 : isSelected ? 0.98 : 0.94}
                stroke={stroke}
                strokeWidth={(isSelected || isMine ? 1.25 : 0.68) * invScale}
                strokeDasharray={partialInvader ? `${2.4 * invScale} ${1.4 * invScale}` : undefined}
                className="cursor-pointer transition-colors duration-150"
                onMouseEnter={() => {
                  setHoveredMajorId(gameCountry.id);
                  const myRel = myCountry ? myCountry.relations[gameCountry.id] : null;
                  const isSecretAlly = Boolean(myCountry?.secretAllies?.includes(gameCountry.id));
                  setHoveredInfo({
                    nameFa: `${gameCountry.nameFa}${gameCountry.playerName ? ` (${gameCountry.playerName})` : ''}`,
                    flagId: gameCountry.id,
                    tagFa: gameCountry.isEliminated
                      ? 'سقوط دولت!'
                      : isSecretAlly
                      ? '🕵️ متحد محرمانه شما'
                      : partialInvader
                      ? `⚔️ ${100 - gameCountry.integrityPct}٪ مرز درگیر با ${partialInvader.nameFa}`
                      : gameCountry.archetypeTagFa || 'قدرت راهبردی',
                    subtitleFa: `خاک: ${gameCountry.integrityPct}٪ • رضایت: ${gameCountry.approval}٪${
                      gameCountry.orbitalSatellites > 0 ? ` • 🛰️ ${gameCountry.orbitalSatellites}` : ''
                    }${myRel !== null && !isMine ? ` • رابطه: ${myRel > 0 ? `+${myRel}` : myRel}` : ''}`,
                  });
                }}
                onClick={(e) => handleSelectMajorSafe(gameCountry.id, e)}
              />
            );
          })}

          {/* Filtered Operational Trajectories */}
          {renderedArcs.map((arc) => (
            <path
              key={arc.id}
              d={arc.d}
              fill="none"
              stroke={arc.color}
              strokeWidth={arc.width * invScale}
              strokeOpacity={arc.opacity}
              strokeLinecap="round"
              className={arc.dashed ? 'animate-flight-arc' : undefined}
              pointerEvents="none"
            />
          ))}

          {/* Compact LOD Interactive Maritime Chokepoint Beacons */}
          {Object.values(room.chokepoints).map((cp: ChokepointState) => {
            const [x, y] = projectPoint(cp.coordinates);
            const color =
              cp.status === 'BLOCKADED'
                ? '#ef4444'
                : cp.status === 'RESTRICTED'
                ? '#f59e0b'
                : '#10b981';
            const shortLabel = CHOKEPOINT_SHORT_FA[cp.id] || cp.nameFa;
            const isLocked = Boolean(cp.lockedUntilRound && cp.lockedUntilRound >= room.round);
            const isHoveredCp = hoveredChokepointId === cp.id;
            const showStraitLabel =
              forceAllLabels || zoom >= 1.75 || isHoveredCp || cp.status !== 'OPEN';
            const pillText = `${shortLabel}${isLocked ? ' 🔒' : ''}`;
            const pillW = Math.max(38, Math.min(58, pillText.length * 3.6 + 16));
            const statusText =
              cp.status === 'OPEN'
                ? '🟢 آبراه آزاد بین‌المللی'
                : cp.status === 'RESTRICTED'
                ? '🟡 بازرسی و محدودیت نظامی'
                : '🔴 مسدودسازی کامل نظامی!';

            return (
              <g
                key={cp.id}
                transform={`translate(${x}, ${y}) scale(${invScale})`}
                className="cursor-pointer"
                onMouseEnter={() => {
                  setHoveredChokepointId(cp.id);
                  setHoveredInfo({
                    nameFa: `⚓ ${cp.nameFa}`,
                    subtitleFa: `کنترل‌کننده: ${room.countries[cp.controller]?.nameFa || cp.controller}${
                      isLocked ? ` • متعهد تا ماه ${cp.lockedUntilRound}` : ''
                    }`,
                    tagFa: statusText,
                    flagId: cp.controller,
                  });
                }}
                onMouseLeave={() => {
                  setHoveredChokepointId(null);
                  setHoveredInfo(null);
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  if (dragRef.current.moved) return;
                  sound.playNavalHorn();
                  onSelectCountry(cp.controller);
                }}
              >
                {cp.status !== 'OPEN' && (
                  <circle cx={0} cy={0} r={6.2} fill={color} fillOpacity={0.22}>
                    <animate attributeName="r" values="4;9.5;4" dur="2.1s" repeatCount="indefinite" />
                    <animate attributeName="fill-opacity" values="0.45;0.05;0.45" dur="2.1s" repeatCount="indefinite" />
                  </circle>
                )}
                {/* Sleek Compact Jewel Diamond Marker */}
                <polygon
                  points="0,-3.4 3.4,0 0,3.4 -3.4,0"
                  fill="#071428"
                  stroke={color}
                  strokeWidth={isHoveredCp ? 1.45 : 1.1}
                />
                <circle cx={0} cy={0} r={1.3} fill={color} />
                {/* Compact Glass Pill Revealed on Zoom, Hover, or Alert */}
                {showStraitLabel && (
                  <g transform="translate(0, 7.6)">
                    <rect
                      x={-pillW / 2}
                      y={-4.1}
                      width={pillW}
                      height={8.2}
                      rx={4.1}
                      fill="#040d1d"
                      fillOpacity={0.92}
                      stroke={color}
                      strokeWidth={0.65}
                    />
                    <CountryFlag
                      countryId={cp.controller}
                      svgPos={{ x: -pillW / 2 + 2.2, y: -2.5, width: 7.5, height: 5 }}
                    />
                    <text
                      x={4.2}
                      y={1.6}
                      textAnchor="middle"
                      fill="#f8fafc"
                      fontSize={4.8}
                      fontWeight="bold"
                    >
                      {pillText}
                    </text>
                  </g>
                )}
              </g>
            );
          })}

          {/* Smart Level-of-Detail (LOD) Capital Pins — Zero Overlap Clutter at Default Zoom! */}
          {Object.values(room.countries).map((c) => {
            const [ax, ay] = projectPoint(c.coordinates);
            const isMine = c.id === myCountryId;
            const isSelected = c.id === selectedCountryId;
            const isHovered = c.id === hoveredMajorId;
            const isHuman = Boolean(c.playerId);
            const wasHit = attackedCountriesLastRound.has(c.id);
            const hasSats = (c.orbitalSatellites || 0) > 0;

            // Smart LOD: Show full pill ONLY when relevant, zoomed in (>= 1.5), or explicitly toggled!
            const showFullPill =
              forceAllLabels ||
              zoom >= 1.5 ||
              isMine ||
              isHuman ||
              isSelected ||
              isHovered ||
              wasHit;

            const [rawDx, rawDy] = showFullPill && (zoom >= 1.5 || forceAllLabels) ? c.labelOffset || [0, 0] : [0, -11];
            const bx = ax + rawDx * invScale;
            const by = ay + rawDy * invScale;

            return (
              <g
                key={`pin-${c.id}`}
                onMouseEnter={() => setHoveredMajorId(c.id)}
              >
                <g
                  transform={`translate(${ax}, ${ay}) scale(${invScale})`}
                  className="cursor-pointer"
                  onClick={(e) => handleSelectMajorSafe(c.id, e)}
                >
                  {wasHit && !c.isEliminated && (
                    <circle cx={0} cy={0} r={9} fill="#ef4444" fillOpacity={0.35}>
                      <animate attributeName="r" values="4;14;4" dur="1.8s" repeatCount="indefinite" />
                      <animate attributeName="fill-opacity" values="0.5;0.05;0.5" dur="1.8s" repeatCount="indefinite" />
                    </circle>
                  )}
                  {isMine && !c.isEliminated && (
                    <circle cx={0} cy={0} r={9} fill="#10b981" fillOpacity={0.28}>
                      <animate attributeName="r" values="4;13;4" dur="2.4s" repeatCount="indefinite" />
                      <animate attributeName="fill-opacity" values="0.4;0.05;0.4" dur="2.4s" repeatCount="indefinite" />
                    </circle>
                  )}
                  <circle
                    cx={0}
                    cy={0}
                    r={isMine || isSelected ? 3.5 : 2.6}
                    fill={
                      c.isEliminated
                        ? '#64748b'
                        : isMine
                        ? '#34d399'
                        : isSelected
                        ? '#38bdf8'
                        : isHuman
                        ? '#fbbf24'
                        : '#e2e8f0'
                    }
                    stroke="#020617"
                    strokeWidth={0.9}
                  />
                </g>

                {showFullPill && (
                  <g
                    transform={`translate(${bx}, ${by}) scale(${invScale})`}
                    className="cursor-pointer"
                    onClick={(e) => handleSelectMajorSafe(c.id, e)}
                  >
                    <rect
                      x={-30}
                      y={-8}
                      width={60}
                      height={16}
                      rx={5}
                      fill={
                        c.isEliminated
                          ? '#18181b'
                          : isSelected
                          ? '#0284c7'
                          : isMine
                          ? '#065f46'
                          : isHuman
                          ? '#92400e'
                          : '#0b1930'
                      }
                      fillOpacity={0.95}
                      stroke={
                        c.isEliminated
                          ? '#52525b'
                          : isSelected
                          ? '#bae6fd'
                          : isMine
                          ? '#6ee7b7'
                          : isHuman
                          ? '#fcd34d'
                          : '#476ea3'
                      }
                      strokeWidth={isSelected || isMine ? 1.15 : 0.75}
                    />
                    <CountryFlag
                      countryId={c.id}
                      svgPos={{ x: 15, y: -4.2, width: 12, height: 8.2 }}
                    />
                    {hasSats && !c.isEliminated && (
                      <circle cx={-25} cy={-4.5} r={1.8} fill="#38bdf8" />
                    )}
                    <text
                      x={-5.5}
                      y={2.4}
                      textAnchor="middle"
                      fontSize={6.5}
                      fontWeight="bold"
                      fill={c.isEliminated ? '#71717a' : '#f8fafc'}
                      pointerEvents="none"
                    >
                      {SHORT_NAME_FA[c.id]}
                    </text>
                  </g>
                )}
              </g>
            );
          })}

          {/* Minor Nation Capital Labels appear cleanly when deeply zoomed in (>= 2.6x) */}
          {zoom >= 2.6 &&
            Object.values(room.minorNations).map((m) => {
              const [mx, my] = projectPoint(m.coordinates);
              const isSel = m.id === selectedMinorId;
              const isMine = m.conqueredBy === myCountryId || m.alignedWith === myCountryId;
              return (
                <g
                  key={`mnrlbl-${m.id}`}
                  transform={`translate(${mx}, ${my}) scale(${invScale})`}
                  className="cursor-pointer"
                  onClick={(e) => handleSelectMinorSafe(m.id, e)}
                >
                  <circle r={1.8} fill={isMine ? '#34d399' : isSel ? '#38bdf8' : '#94a3b8'} />
                  <rect
                    x={-22}
                    y={-12}
                    width={44}
                    height={10.5}
                    rx={3}
                    fill="#081427"
                    fillOpacity={0.92}
                    stroke={isMine ? '#34d399' : isSel ? '#7dd3fc' : '#334e75'}
                    strokeWidth={0.55}
                  />
                  <text
                    x={0}
                    y={-4.8}
                    textAnchor="middle"
                    fontSize={5.5}
                    fontWeight="bold"
                    fill="#e2e8f0"
                    pointerEvents="none"
                  >
                    {m.nameFa}
                  </text>
                </g>
              );
            })}
        </g>
      </svg>
    </div>
  );
};

export const WorldMap = React.memo(WorldMapInner);
