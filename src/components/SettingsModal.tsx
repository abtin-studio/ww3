import React, { useState } from 'react';
import { GameRoomState } from '../../shared/types';
import { sound } from '../utils/sound';

export interface UserSettingsState {
  showDiagnosticsHUD: boolean;
  autoReplayModal: boolean;
  reduceMotion: boolean;
}

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: UserSettingsState;
  onUpdateSettings: (next: UserSettingsState) => void;
  room: GameRoomState | null;
  pingMs: number | null;
  jitterMs: number | null;
  transportName: string;
  lastPayloadKb: number;
  packetsReceived: number;
  serverUptimeSec: number | null;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  settings,
  onUpdateSettings,
  room,
  pingMs,
  jitterMs,
  transportName,
  lastPayloadKb,
  packetsReceived,
  serverUptimeSec,
}) => {
  const [muted, setMuted] = useState(() => sound.isMuted());
  const [volumePct, setVolumePct] = useState(() => Math.round(sound.getVolume() * 100));

  if (!isOpen) return null;

  const audioDiag = sound.getAudioDiagnostics();
  const perfMem = (performance as unknown as { memory?: { usedJSHeapSize: number; jsHeapSizeLimit: number } }).memory;
  const heapUsedMb = perfMem ? Math.round(perfMem.usedJSHeapSize / (1024 * 1024)) : null;
  const heapLimitMb = perfMem ? Math.round(perfMem.jsHeapSizeLimit / (1024 * 1024)) : null;
  const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 0 : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-md p-4 animate-panel-in"
      dir="rtl"
    >
      <div className="glass-panel rounded-3xl max-w-xl w-full p-5 sm:p-6 space-y-4 border border-cyan-500/35 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <h2 className="text-lg font-black text-white">⚙️ تنظیمات سیستم و جزئیات فنی</h2>
            <p className="text-xs text-slate-400 mt-0.5">شخصی‌سازی صدا، تجربه کاربری و پایش عملکرد موتور مدار قدرت</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-slate-200"
          >
            بستن ✕
          </button>
        </div>

        {/* Audio Studio Controls */}
        <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold text-cyan-200">🔊 موتور صوتی استودیویی</span>
            <button
              type="button"
              onClick={() => {
                const nextMuted = sound.toggleMute();
                setMuted(nextMuted);
                if (!nextMuted) sound.playNotification();
              }}
              className={`px-3 py-1 rounded-lg text-[11px] font-extrabold border ${
                !muted
                  ? 'bg-emerald-950/70 border-emerald-500/50 text-emerald-200'
                  : 'bg-rose-950/70 border-rose-500/50 text-rose-200'
              }`}
            >
              {!muted ? 'صدا فعال ✓' : 'بی‌صدا (Muted)'}
            </button>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-[11px] text-slate-300 shrink-0">حجم صدا: {volumePct}٪</span>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={volumePct}
              onChange={(e) => {
                const pct = Number(e.target.value);
                setVolumePct(pct);
                sound.setVolume(pct / 100);
              }}
              className="flex-1 accent-cyan-400"
            />
            <button
              type="button"
              onClick={() => sound.playMissionComplete()}
              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[10px] font-bold text-cyan-300 shrink-0"
            >
              تست صدا ▶
            </button>
          </div>
        </div>

        {/* Gameplay & UI Toggles */}
        <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-4 space-y-3">
          <div className="text-xs font-extrabold text-white">🎛️ تنظیمات رابط کاربری و تلگراف فنی</div>

          <label className="flex items-center justify-between gap-3 cursor-pointer p-2.5 rounded-xl bg-slate-950/70 border border-cyan-500/30">
            <div>
              <div className="text-xs font-extrabold text-cyan-200">
                🖥️ نمایش پنل زنده جزئیات فنی روی صفحه (FPS / Ping / RAM / Engine)
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5">
                نمایش نرخ فریم، تاخیر شبکه، مصرف حافظه JS، شتاب‌دهنده گرافیکی GPU و آمار دقیق موتور بازی برای سیستم شما
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.showDiagnosticsHUD}
              onChange={(e) => onUpdateSettings({ ...settings, showDiagnosticsHUD: e.target.checked })}
              className="w-4 h-4 accent-cyan-400 shrink-0"
            />
          </label>

          <label className="flex items-center justify-between gap-3 cursor-pointer p-2.5 rounded-xl bg-slate-950/70 border border-slate-800">
            <div>
              <div className="text-xs font-bold text-slate-200">🎬 پخش خودکار انیمیشن حوادث پایان ماه</div>
              <div className="text-[10px] text-slate-400 mt-0.5">
                نمایش خودکار صحنه‌های جنگ، پرتاب‌های فضایی شما و مصوبات شورای امنیت پس از هر راند
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.autoReplayModal}
              onChange={(e) => onUpdateSettings({ ...settings, autoReplayModal: e.target.checked })}
              className="w-4 h-4 accent-emerald-400 shrink-0"
            />
          </label>

          <label className="flex items-center justify-between gap-3 cursor-pointer p-2.5 rounded-xl bg-slate-950/70 border border-slate-800">
            <div>
              <div className="text-xs font-bold text-slate-200">✨ حالت کاهش انیمیشن‌های اضافی</div>
              <div className="text-[10px] text-slate-400 mt-0.5">
                بهینه‌سازی مصرف باتری و پردازنده در سیستم‌های ضعیف‌تر
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.reduceMotion}
              onChange={(e) => onUpdateSettings({ ...settings, reduceMotion: e.target.checked })}
              className="w-4 h-4 accent-amber-400 shrink-0"
            />
          </label>
        </div>

        {/* Live System Telemetry Snapshot inside Settings */}
        <div className="rounded-2xl bg-slate-950/90 border border-slate-800 p-4 space-y-2">
          <div className="text-xs font-extrabold text-emerald-300">📊 خلاصه مشخصات فنی لحظه‌ای سیستم شما</div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[10px] font-mono">
            <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
              <div className="text-slate-400">Ping / Jitter</div>
              <div className="text-cyan-300 font-bold">
                {pingMs !== null ? `${pingMs}ms` : '--'} / {jitterMs !== null ? `${jitterMs}ms` : '--'}
              </div>
            </div>
            <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
              <div className="text-slate-400">Transport / Payload</div>
              <div className="text-emerald-300 font-bold">
                {transportName} · {lastPayloadKb.toFixed(1)}KB
              </div>
            </div>
            <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
              <div className="text-slate-400">Packets / Server Up</div>
              <div className="text-amber-300 font-bold">
                #{packetsReceived} · {serverUptimeSec !== null ? `${serverUptimeSec}s` : '--'}
              </div>
            </div>
            <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
              <div className="text-slate-400">CPU Threads / DPR</div>
              <div className="text-slate-200 font-bold">
                {cores || '?'} Cores · {typeof window !== 'undefined' ? window.devicePixelRatio.toFixed(1) : '1.0'}x
              </div>
            </div>
            <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
              <div className="text-slate-400">JS Heap RAM</div>
              <div className="text-sky-300 font-bold">
                {heapUsedMb !== null ? `${heapUsedMb} / ${heapLimitMb} MB` : 'Browser Protected'}
              </div>
            </div>
            <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
              <div className="text-slate-400">Audio Engine</div>
              <div className="text-purple-300 font-bold">
                {audioDiag.state} · {audioDiag.sampleRate ? `${audioDiag.sampleRate}Hz` : '--'}
              </div>
            </div>
          </div>
          {room && (
            <div className="text-[10px] font-mono text-slate-400 pt-1 flex flex-wrap gap-3">
              <span>Room: {room.roomCode}</span>
              <span>Version: v7.2.0 • Schema: v{room.schemaVersion}</span>
              <span>Phase: {room.phase} (R{room.round})</span>
              <span>UN: {room.resolutions.filter((r) => r.status === 'ACTIVE').length}/{room.resolutions.length}</span>
              <span>News: {room.news.length}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
