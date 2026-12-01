import React, { useEffect, useMemo, useState } from 'react';
import { GameRoomState } from '../../shared/types';
import { sound } from '../utils/sound';

interface TechnicalDiagnosticsHUDProps {
  visible: boolean;
  onClose: () => void;
  room: GameRoomState | null;
  pingMs: number | null;
  jitterMs: number | null;
  transportName: string;
  lastPayloadKb: number;
  packetsReceived: number;
  serverUptimeSec: number | null;
}

export const TechnicalDiagnosticsHUD: React.FC<TechnicalDiagnosticsHUDProps> = ({
  visible,
  onClose,
  room,
  pingMs,
  jitterMs,
  transportName,
  lastPayloadKb,
  packetsReceived,
  serverUptimeSec,
}) => {
  const [expanded, setExpanded] = useState(true);
  const [fps, setFps] = useState(60);
  const [low1Fps, setLow1Fps] = useState(60);
  const [frameMs, setFrameMs] = useState(16.7);
  const [domStats, setDomStats] = useState({ nodes: 0, svgs: 0 });
  const [viewport, setViewport] = useState({ w: 0, h: 0, dpr: 1 });

  const gpuRenderer = useMemo(() => {
    if (typeof document === 'undefined') return 'N/A';
    try {
      const canvas = document.createElement('canvas');
      const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
      if (!gl) return 'Canvas 2D';
      const webgl = gl as WebGLRenderingContext;
      const ext = webgl.getExtension('WEBGL_debug_renderer_info');
      if (ext) {
        return String(webgl.getParameter(ext.UNMASKED_RENDERER_WEBGL)).slice(0, 36);
      }
      return String(webgl.getParameter(webgl.RENDERER)).slice(0, 36);
    } catch {
      return 'Protected';
    }
  }, []);

  useEffect(() => {
    if (!visible) return;

    let rafId = 0;
    let lastTs = performance.now();
    const samples: number[] = [];
    let lastUiCommit = performance.now();

    const loop = (now: number) => {
      const dt = now - lastTs;
      lastTs = now;
      if (dt > 0 && dt < 250) {
        samples.push(dt);
        if (samples.length > 60) samples.shift();
      }

      if (now - lastUiCommit >= 500 && samples.length > 0) {
        lastUiCommit = now;
        const avgDt = samples.reduce((a, b) => a + b, 0) / samples.length;
        const sorted = [...samples].sort((a, b) => b - a);
        const worstDt = sorted[0] || avgDt;
        setFps(Math.min(240, Math.round(1000 / Math.max(1, avgDt))));
        setLow1Fps(Math.min(240, Math.round(1000 / Math.max(1, worstDt))));
        setFrameMs(Number(avgDt.toFixed(1)));
        setDomStats({
          nodes: document.getElementsByTagName('*').length,
          svgs: document.getElementsByTagName('path').length,
        });
        setViewport({
          w: window.innerWidth,
          h: window.innerHeight,
          dpr: Number(window.devicePixelRatio.toFixed(2)),
        });
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [visible]);

  if (!visible) return null;

  const perfMem = (performance as unknown as { memory?: { usedJSHeapSize: number; jsHeapSizeLimit: number } }).memory;
  const heapUsed = perfMem ? Math.round(perfMem.usedJSHeapSize / (1024 * 1024)) : null;
  const heapLimit = perfMem ? Math.round(perfMem.jsHeapSizeLimit / (1024 * 1024)) : null;
  const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || '?' : '?';
  const audioDiag = sound.getAudioDiagnostics();

  const totalQueuedOrders = room
    ? Object.values(room.countries).reduce((s, c) => s + (c.orders?.length || 0), 0)
    : 0;

  return (
    <div
      className="fixed bottom-3 left-3 z-40 w-[310px] sm:w-[340px] rounded-2xl bg-slate-950/92 backdrop-blur-lg border border-cyan-500/45 shadow-[0_16px_45px_rgba(0,0,0,0.85)] text-slate-100 overflow-hidden"
      dir="ltr"
    >
      <div className="flex items-center justify-between px-3 py-2 bg-slate-900/90 border-b border-slate-800">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span className="text-[11px] font-mono font-bold text-cyan-300">
            TELEMETRY · {fps} FPS · {pingMs !== null ? `${pingMs}ms` : '--'}
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setExpanded((e) => !e)}
            className="px-1.5 py-0.5 rounded bg-slate-800 text-[10px] font-mono text-slate-300 hover:text-white"
          >
            {expanded ? '−' : '+'}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-1.5 py-0.5 rounded bg-slate-800 text-[10px] font-mono text-rose-300 hover:text-rose-200"
          >
            ×
          </button>
        </div>
      </div>

      {expanded && (
        <div className="p-3 space-y-2 text-[10px] font-mono">
          {/* Rendering */}
          <div className="rounded-lg bg-slate-900/70 border border-slate-800 p-2 space-y-1">
            <div className="text-cyan-400 font-bold">RENDERING & DOM</div>
            <div className="flex justify-between">
              <span className="text-slate-400">FPS / 1% Low:</span>
              <span className="text-emerald-300">
                {fps} / {low1Fps} ({frameMs} ms)
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Viewport / DPR:</span>
              <span className="text-slate-200">
                {viewport.w}×{viewport.h} @ {viewport.dpr}x
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">DOM / SVG Paths:</span>
              <span className="text-slate-200">
                {domStats.nodes} / {domStats.svgs}
              </span>
            </div>
          </div>

          {/* Network & Socket */}
          <div className="rounded-lg bg-slate-900/70 border border-slate-800 p-2 space-y-1">
            <div className="text-emerald-400 font-bold">NETWORK & WEBSOCKET</div>
            <div className="flex justify-between">
              <span className="text-slate-400">RTT / Jitter:</span>
              <span className="text-cyan-300">
                {pingMs !== null ? `${pingMs} ms` : '--'} / {jitterMs !== null ? `${jitterMs} ms` : '--'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Transport / Size:</span>
              <span className="text-slate-200">
                {transportName} · {lastPayloadKb.toFixed(1)} KB
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Packets / Server Up:</span>
              <span className="text-amber-300">
                #{packetsReceived} · {serverUptimeSec !== null ? `${serverUptimeSec}s` : '--'}
              </span>
            </div>
          </div>

          {/* Client Hardware & Audio */}
          <div className="rounded-lg bg-slate-900/70 border border-slate-800 p-2 space-y-1">
            <div className="text-amber-400 font-bold">HARDWARE & AUDIO</div>
            <div className="flex justify-between">
              <span className="text-slate-400">JS Heap RAM:</span>
              <span className="text-sky-300">
                {heapUsed !== null ? `${heapUsed} / ${heapLimit} MB` : 'Protected'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">CPU / GPU:</span>
              <span className="text-slate-200 truncate max-w-[195px]" title={gpuRenderer}>
                {cores}T · {gpuRenderer}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">AudioContext:</span>
              <span className="text-purple-300">
                {audioDiag.state} · {audioDiag.sampleRate || 0}Hz · {audioDiag.volumePct}%
              </span>
            </div>
          </div>

          {/* Game Engine */}
          {room && (
            <div className="rounded-lg bg-slate-900/70 border border-slate-800 p-2 space-y-1">
              <div className="text-purple-400 font-bold">ENGINE STATE</div>
              <div className="flex justify-between">
                <span className="text-slate-400">Room / Round:</span>
                <span className="text-white">
                  {room.roomCode} · R{room.round} ({room.phase})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Orders / Replays:</span>
                <span className="text-slate-200">
                  {totalQueuedOrders} / {room.lastRoundReplay?.length || 0}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">UN / News / Chat:</span>
                <span className="text-slate-200">
                  {room.resolutions.length} / {room.news.length} / {room.messages.length}
                </span>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
