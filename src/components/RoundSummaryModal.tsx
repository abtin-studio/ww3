import React from 'react';
import { GameRoomState, RoundSummaryForCountry } from '../../shared/types';
import { CountryFlag } from './CountryFlag';

interface Props {
  room?: GameRoomState;
  summary: RoundSummaryForCountry;
  hasReplay?: boolean;
  onRewatchReplay?: () => void;
  onDismiss?: () => void;
  onAcknowledge?: () => void;
}

export const RoundSummaryModal: React.FC<Props> = ({
  summary,
  hasReplay = false,
  onRewatchReplay,
  onDismiss,
  onAcknowledge,
}) => {
  // Fix double-counting: netIncomeB ALREADY includes energyExportRevenueB (autoSoldOilB)!
  const totalNetCash = summary.netIncomeB;
  const handleClose = onDismiss || onAcknowledge || (() => {});

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-md p-4 animate-panel-in"
      dir="rtl"
    >
      <div className="glass-panel rounded-3xl max-w-2xl w-full p-5 sm:p-6 space-y-4 border border-cyan-500/35 shadow-2xl max-h-[88vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div>
            <h2 className="text-lg font-black text-white">
              📊 گزارش جامع پایان ماه {summary.roundResolved} ({summary.monthLabelFa})
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">خلاصه تحولات اقتصادی، نظامی و ژئوپولیتیک کشور شما</p>
          </div>
          <div className="flex items-center gap-1.5">
            {hasReplay && onRewatchReplay && (
              <button
                type="button"
                onClick={onRewatchReplay}
                className="px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-xs font-extrabold text-white"
              >
                🎬 بازپخش نبردها
              </button>
            )}
            <button
              type="button"
              onClick={handleClose}
              className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-extrabold text-white"
            >
              تایید و ادامه ✕
            </button>
          </div>
        </div>

        {/* Economy & Stability Summary Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div className="glass-card rounded-xl p-3 text-center">
            <div className="text-[10px] text-slate-400">تغییر خالص خزانه</div>
            <div
              className={`text-sm font-black tabular-nums mt-0.5 ${
                totalNetCash >= 0 ? 'text-emerald-300' : 'text-rose-300'
              }`}
            >
              {totalNetCash >= 0 ? `+$${totalNetCash}B` : `-$${Math.abs(totalNetCash)}B`}
            </div>
            {summary.autoSoldOilB > 0 && (
              <div className="text-[9px] text-amber-300 mt-0.5">
                شامل +${summary.autoSoldOilB}B صادرات انرژی
              </div>
            )}
          </div>
          <div className="glass-card rounded-xl p-3 text-center">
            <div className="text-[10px] text-slate-400">تراز نفت / غذا / آب</div>
            <div className="text-xs font-bold text-cyan-200 font-mono mt-1">
              {summary.netOilDelta >= 0 ? `+${summary.netOilDelta}` : summary.netOilDelta} /{' '}
              {summary.netFoodDelta >= 0 ? `+${summary.netFoodDelta}` : summary.netFoodDelta} /{' '}
              {summary.netWaterDelta >= 0 ? `+${summary.netWaterDelta}` : summary.netWaterDelta}
            </div>
          </div>
          <div className="glass-card rounded-xl p-3 text-center">
            <div className="text-[10px] text-slate-400">تغییر رضایت عمومی</div>
            <div
              className={`text-sm font-black tabular-nums mt-0.5 ${
                summary.approvalDelta >= 0 ? 'text-emerald-300' : 'text-rose-300'
              }`}
            >
              {summary.approvalDelta >= 0 ? `+${summary.approvalDelta}٪` : `${summary.approvalDelta}٪`}
            </div>
          </div>
          <div className="glass-card rounded-xl p-3 text-center">
            <div className="text-[10px] text-slate-400">تغییر سطح ویرانی</div>
            <div
              className={`text-sm font-black tabular-nums mt-0.5 ${
                summary.devastationDelta <= 0 ? 'text-emerald-300' : 'text-rose-300'
              }`}
            >
              {summary.devastationDelta > 0 ? `+${summary.devastationDelta}٪` : `${summary.devastationDelta}٪`}
            </div>
          </div>
        </div>

        {/* My Operations */}
        {summary.myOperations.length > 0 && (
          <div className="space-y-1.5">
            <div className="text-xs font-extrabold text-cyan-200">🎯 نتایج عملیات‌های شما</div>
            {summary.myOperations.map((op, i) => (
              <div
                key={i}
                className={`p-2.5 rounded-xl border text-[11px] flex items-start gap-2 ${
                  op.succeeded
                    ? 'bg-emerald-950/35 border-emerald-500/40 text-emerald-100'
                    : 'bg-rose-950/35 border-rose-500/40 text-rose-100'
                }`}
              >
                {op.targetId && <CountryFlag countryId={op.targetId} size="xs" />}
                <div>
                  <div className="font-extrabold">{op.titleFa}</div>
                  <div className="text-[10px] opacity-90 mt-0.5">{op.detailFa}</div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Incoming Attacks */}
        {summary.incomingAttacks.length > 0 && (
          <div className="space-y-1.5">
            <div className="text-xs font-extrabold text-rose-300">🚨 حملات و تهدیدات دریافتی</div>
            {summary.incomingAttacks.map((atk, i) => (
              <div
                key={i}
                className={`p-2.5 rounded-xl border text-[11px] flex items-start gap-2 ${
                  atk.repelled
                    ? 'bg-sky-950/40 border-sky-500/40 text-sky-100'
                    : 'bg-rose-950/50 border-rose-500/50 text-rose-100'
                }`}
              >
                {atk.attackerId && <CountryFlag countryId={atk.attackerId} size="xs" />}
                <div>
                  <div className="font-extrabold">{atk.titleFa}</div>
                  <div className="text-[10px] opacity-90 mt-0.5">{atk.detailFa}</div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* World Highlights */}
        {summary.worldHighlightsFa.length > 0 && (
          <div className="space-y-1.5">
            <div className="text-xs font-extrabold text-amber-200">🌍 سرخط‌های مهم جهان</div>
            <div className="rounded-xl bg-slate-900/75 border border-slate-800 p-2.5 space-y-1">
              {summary.worldHighlightsFa.map((h, i) => (
                <div key={i} className="text-[10px] text-slate-300 leading-relaxed">
                  • {h}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
