import React from 'react';
import { X, Flag, Swords, Eye, Handshake, Shield, Building2, Flame } from 'lucide-react';
import { evaluateMinorOpDetails, MINOR_BASE_GDP_SHARE, MINOR_GOVERNANCE_SPECS } from '../../shared/advisor';
import { CountryId, GameRoomState, MinorGovernanceAction, MinorNationOpType } from '../../shared/types';
import { sound } from '../utils/sound';
import { CountryFlag } from './CountryFlag';

interface MinorNationDrawerProps {
  room: GameRoomState;
  myCountryId: CountryId | null;
  minorId: string;
  onClose: () => void;
  onQueueMinorOrder: (minorId: string, minorOpType: MinorNationOpType) => void;
  onInstantMinorPact: (minorId: string) => void;
  onMinorGovernance?: (minorId: string, action: MinorGovernanceAction) => void;
}

export const MinorNationDrawer: React.FC<MinorNationDrawerProps> = ({
  room,
  myCountryId,
  minorId,
  onClose,
  onQueueMinorOrder,
  onInstantMinorPact,
  onMinorGovernance,
}) => {
  const minor = room.minorNations[minorId];
  const me = myCountryId ? room.countries[myCountryId] : null;
  if (!minor) return null;

  const conqueror = minor.conqueredBy ? room.countries[minor.conqueredBy] : null;
  const occupier =
    !conqueror && minor.occupierId && minor.occupationPct > 0
      ? room.countries[minor.occupierId]
      : null;
  const protector = minor.alignedWith ? room.countries[minor.alignedWith] : null;

  const isMyAnnexed = Boolean(me && minor.conqueredBy === me.id);
  const isMyAlly = Boolean(me && !minor.conqueredBy && minor.alignedWith === me.id);
  const isRivalAnnexed = Boolean(me && minor.conqueredBy && minor.conqueredBy !== me.id);

  const annexEval = me
    ? evaluateMinorOpDetails(me, minor, 'CONQUER_ANNEX', room.countries, room.minorNations)
    : { winPct: 0, canExecute: false, errorFa: null, expectedProgressPct: 50 };
  const coupEval = me
    ? evaluateMinorOpDetails(me, minor, 'COVERT_COUP', room.countries, room.minorNations)
    : { winPct: 0, canExecute: false, errorFa: null, expectedProgressPct: 0 };

  const pactCostB = Math.max(18, Math.round(minor.gdpB * 0.095));
  const devLv = minor.developmentLevel || 0;
  const monthlyGdpGainB = Math.round(minor.gdpB * MINOR_BASE_GDP_SHARE * (1 + devLv * 0.35));
  const devSpec = MINOR_GOVERNANCE_SPECS.DEVELOP_TERRITORY;
  const fortSpec = MINOR_GOVERNANCE_SPECS.FORTIFY_GARRISON;
  const maxDevReached = devLv >= devSpec.maxLevel;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-2xl max-h-[90vh] flex flex-col glass-panel rounded-t-3xl sm:rounded-3xl overflow-hidden animate-panel-in shadow-2xl"
      >
        {/* Header */}
        <div className="p-4 sm:p-5 bg-[#060c18] border-b border-slate-800 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-indigo-500/15 border border-indigo-500/35 flex items-center justify-center text-indigo-300 font-mono font-black text-sm">
              {minor.code}
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg sm:text-xl font-black text-white">{minor.nameFa}</h2>
                <span className="px-2 py-0.5 rounded-md bg-slate-800 text-slate-300 text-[11px] font-bold">
                  {minor.regionFa}
                </span>
              </div>
              <div className="text-xs text-slate-400 mt-1 flex items-center gap-2 flex-wrap">
                {conqueror ? (
                  <span className="text-rose-300 font-bold flex items-center gap-1">
                    🏴 ضمیمه‌شده کامل به: <CountryFlag countryId={conqueror.id} size="sm" /> {conqueror.nameFa}
                  </span>
                ) : occupier ? (
                  <span className="text-amber-300 font-bold flex items-center gap-1">
                    ⚔️ در جریان نبرد ({minor.occupationPct}٪ در اشغال <CountryFlag countryId={occupier.id} size="sm" /> {occupier.nameFa})
                  </span>
                ) : protector ? (
                  <span className="text-cyan-300 font-bold flex items-center gap-1">
                    🤝 هم‌پیمان راهبردی: <CountryFlag countryId={protector.id} size="sm" /> {protector.nameFa}
                  </span>
                ) : (
                  <span className="text-emerald-300 font-semibold">کشور مستقل</span>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto flex-1">
          {/* Occupation Progress Bar */}
          {(minor.occupationPct > 0 || minor.conqueredBy) && (
            <div className="p-3 rounded-2xl bg-[#060c18] border border-slate-800 space-y-1.5 text-xs sm:text-sm">
              <div className="flex justify-between font-bold">
                <span className="text-slate-300">پیشرفت تصرف نظامی خاک:</span>
                <span className="font-mono text-amber-300">{minor.conqueredBy ? 100 : minor.occupationPct}٪ / ۱۰۰٪</span>
              </div>
              <div className="w-full h-2.5 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-l from-rose-500 to-amber-400 transition-all"
                  style={{ width: `${minor.conqueredBy ? 100 : minor.occupationPct}%` }}
                />
              </div>
            </div>
          )}

          {/* Real Economic & Strategic Value */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center text-xs sm:text-sm">
            <div className="p-2.5 rounded-xl bg-[#060c18] border border-slate-800">
              <div className="text-slate-400 text-xs">اقتصاد (GDP)</div>
              <div className="font-mono font-black text-emerald-300 mt-0.5 text-sm sm:text-base">${minor.gdpB}B</div>
            </div>
            <div className="p-2.5 rounded-xl bg-[#060c18] border border-slate-800">
              <div className="text-slate-400 text-xs">نفت ماهانه</div>
              <div className="font-mono font-black text-amber-300 mt-0.5 text-sm sm:text-base">+{minor.oilBonus}</div>
            </div>
            <div className="p-2.5 rounded-xl bg-[#060c18] border border-slate-800">
              <div className="text-slate-400 text-xs">غذا و آب</div>
              <div className="font-mono font-black text-cyan-300 mt-0.5 text-sm sm:text-base">
                +{minor.foodBonus + (minor.waterBonus || 4)}
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-[#060c18] border border-slate-800">
              <div className="text-slate-400 text-xs">ارتش مدافع</div>
              <div className="font-mono font-black text-rose-300 mt-0.5 text-sm sm:text-base flex items-center justify-center gap-1">
                <Shield className="w-4 h-4" /> {minor.garrisonPower}
              </div>
            </div>
          </div>

          {me && !me.isEliminated && (
            <div className="space-y-3">
              {/* CASE A: Conquered by Me — Territorial Governance Only (NO Coup / Conquest / Foreign Pact) */}
              {isMyAnnexed && (
                <div className="space-y-2.5">
                  <div className="p-3 rounded-xl bg-emerald-950/35 border border-emerald-500/40 text-xs sm:text-sm text-emerald-200 font-bold flex items-center gap-2">
                    <Flag className="w-4 h-4 text-emerald-400 shrink-0" />
                    این سرزمین رسماً ضمیمه قلمرو شماست. گزینه‌های کودتا و حمله غیرفعال شده و پنل حکمرانی فعال است:
                  </div>

                  {onMinorGovernance && (
                    <div className="grid grid-cols-1 gap-2.5">
                      <div className="p-3.5 rounded-2xl bg-emerald-950/25 border border-emerald-500/35 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="space-y-1">
                          <div className="font-black text-sm sm:text-base text-white flex items-center gap-1.5">
                            <Building2 className="w-4 h-4 text-emerald-400" />
                            توسعه اقتصادی و عمرانی استان (سطح {devLv}/{devSpec.maxLevel})
                          </div>
                          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                            سرمایه‌گذاری زیرساختی در «{minor.nameFa}»: +۳۵٪ درآمد استان، +۱۵ ثبات و +۳٪ رضایت عمومی.
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={maxDevReached || me.treasuryB < devSpec.costB}
                          onClick={() => {
                            sound.playLevelUp();
                            onMinorGovernance(minor.id, 'DEVELOP_TERRITORY');
                          }}
                          className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs sm:text-sm shrink-0 disabled:opacity-40"
                        >
                          {maxDevReached ? `حداکثر سطح (${devLv}/${devSpec.maxLevel})` : `توسعه ($${devSpec.costB}B)`}
                        </button>
                      </div>

                      <div className="p-3.5 rounded-2xl bg-cyan-950/25 border border-cyan-500/35 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="space-y-1">
                          <div className="font-black text-sm sm:text-base text-white flex items-center gap-1.5">
                            <Shield className="w-4 h-4 text-cyan-400" />
                            تقویت پادگان و پدافند مرزی
                          </div>
                          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                            تقویت پدافند بومی (+۴۵ قدرت پادگان و +۱۲ ثبات) و خنثی‌سازی شورش‌های احتمالی رقبا.
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={me.treasuryB < fortSpec.costB}
                          onClick={() => {
                            sound.playOrderConfirm();
                            onMinorGovernance(minor.id, 'FORTIFY_GARRISON');
                          }}
                          className="px-4 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-xs sm:text-sm shrink-0 disabled:opacity-40"
                        >
                          تحکیم پادگان (${fortSpec.costB}B)
                        </button>
                      </div>

                      <div className="p-3.5 rounded-2xl bg-amber-950/25 border border-amber-500/35 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="space-y-1">
                          <div className="font-black text-sm sm:text-base text-white flex items-center gap-1.5">
                            <Handshake className="w-4 h-4 text-amber-400" />
                            اعطای خودمختاری و تبدیل به هم‌پیمان
                          </div>
                          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                            +۱۸ ثبات، حذف جریمه بیش‌گسترش و +۴٪ رضایت ضمن حفظ پایگاه نظامی و هم‌سویی دائمی.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            sound.playTreatySigned();
                            onMinorGovernance(minor.id, 'GRANT_AUTONOMY');
                          }}
                          className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs sm:text-sm shrink-0"
                        >
                          اعطای خودمختاری (رایگان)
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* CASE B: My Aligned Ally — Governance + Optional Annex (NO Coup!) */}
              {isMyAlly && (
                <div className="space-y-2.5">
                  <div className="p-3 rounded-xl bg-cyan-950/35 border border-cyan-500/40 text-xs sm:text-sm text-cyan-200 font-bold flex items-center gap-2">
                    <Handshake className="w-4 h-4 text-cyan-400 shrink-0" />
                    «{minor.nameFa}» هم‌پیمان رسمی و پایگاه مقدم شماست (کودتا علیه هم‌پیمان غیرفعال است).
                  </div>

                  {onMinorGovernance && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        disabled={maxDevReached || me.treasuryB < devSpec.costB}
                        onClick={() => {
                          sound.playLevelUp();
                          onMinorGovernance(minor.id, 'DEVELOP_TERRITORY');
                        }}
                        className="p-3.5 rounded-2xl bg-emerald-950/25 hover:bg-emerald-900/35 border border-emerald-500/40 text-right space-y-1 disabled:opacity-40 transition"
                      >
                        <div className="font-black text-sm text-emerald-300 flex items-center gap-1.5">
                          <Building2 className="w-4 h-4" />{' '}
                          {maxDevReached
                            ? `حداکثر توسعه (${devLv}/${devSpec.maxLevel})`
                            : `سرمایه‌گذاری توسعه ($${devSpec.costB}B • سطح ${devLv}/${devSpec.maxLevel})`}
                        </div>
                        <div className="text-xs text-slate-300">+۳۵٪ درآمد استان، +۱۵ ثبات و +۳٪ رضایت</div>
                      </button>

                      <button
                        type="button"
                        disabled={me.treasuryB < fortSpec.costB}
                        onClick={() => {
                          sound.playOrderConfirm();
                          onMinorGovernance(minor.id, 'FORTIFY_GARRISON');
                        }}
                        className="p-3.5 rounded-2xl bg-cyan-950/25 hover:bg-cyan-900/35 border border-cyan-500/40 text-right space-y-1 disabled:opacity-40 transition"
                      >
                        <div className="font-black text-sm text-cyan-300 flex items-center gap-1.5">
                          <Shield className="w-4 h-4" /> تقویت پادگان متحد (${fortSpec.costB}B)
                        </div>
                        <div className="text-xs text-slate-300">+۴۵ قدرت پادگان و +۱۲ ثبات در برابر رقبا</div>
                      </button>
                    </div>
                  )}

                  <details className="p-3 rounded-2xl bg-rose-950/20 border border-rose-500/30">
                    <summary className="text-xs sm:text-sm font-bold text-rose-300 cursor-pointer select-none">
                      ⚠️ گزینه اضطراری: الحاق نظامی و لغو اتحاد با «{minor.nameFa}»
                    </summary>
                    <div className="mt-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <p className="text-xs text-slate-300">
                        پیشروی نظامی به کشور هم‌پیمان ({annexEval.winPct}٪ شانس — +{annexEval.expectedProgressPct}٪ پیشروی).
                      </p>
                      <button
                        type="button"
                        disabled={!annexEval.canExecute}
                        onClick={() => {
                          sound.playOrderConfirm();
                          onQueueMinorOrder(minor.id, 'CONQUER_ANNEX');
                        }}
                        className="px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-400 text-slate-950 font-black text-xs sm:text-sm shrink-0 disabled:opacity-40"
                      >
                        ثبت پیشروی ($28B)
                      </button>
                    </div>
                  </details>
                </div>
              )}

              {/* CASE C: Rival-Annexed Territory — Liberation War & Resistance Insurgency (NO Peacetime Pact) */}
              {isRivalAnnexed && conqueror && (
                <div className="space-y-2.5">
                  <div className="p-3 rounded-xl bg-rose-950/40 border border-rose-500/45 text-xs sm:text-sm text-rose-200 font-bold flex items-center gap-2 flex-wrap">
                    <Flame className="w-4 h-4 text-rose-400 shrink-0" />
                    این سرزمین تحت اشغال کامل <CountryFlag countryId={conqueror.id} size="xs" /> {conqueror.nameFa} است.
                  </div>

                  <div className="p-3.5 rounded-2xl bg-rose-950/25 border border-rose-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-black text-sm sm:text-base text-white flex items-center gap-1.5">
                          <Swords className="w-4 h-4 text-rose-400" />
                          ۱. عملیات آزادسازی و بازپس‌گیری خاک
                        </span>
                        {annexEval.canExecute && (
                          <span className="px-2 py-0.5 rounded-md bg-rose-500/20 text-rose-200 font-mono text-xs font-bold">
                            شانس: {annexEval.winPct}٪ (+{annexEval.expectedProgressPct}٪)
                          </span>
                        )}
                      </div>
                      <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                        نبرد با پادگان اشغالگر {conqueror.nameFa} برای آزادسازی و تصرف «{minor.nameFa}».
                      </p>
                      {annexEval.errorFa && (
                        <div className="text-xs text-amber-300 font-bold">⚠️ {annexEval.errorFa}</div>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={!annexEval.canExecute}
                      onClick={() => {
                        sound.playOrderConfirm();
                        onQueueMinorOrder(minor.id, 'CONQUER_ANNEX');
                      }}
                      className="px-4 py-2.5 rounded-xl bg-rose-500 hover:bg-rose-400 text-slate-950 font-black text-xs sm:text-sm shrink-0 disabled:opacity-40"
                    >
                      عملیات آزادسازی ($28B)
                    </button>
                  </div>

                  <div className="p-3.5 rounded-2xl glass-card border-purple-500/35 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-black text-sm sm:text-base text-white flex items-center gap-1.5">
                          <Flame className="w-4 h-4 text-purple-400" />
                          ۲. حمایت از شورش و مقاومت مردمی (ضداشغال)
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-purple-500/20 text-purple-200 font-mono text-xs font-bold">
                          شانس موفقیت: {coupEval.winPct}٪
                        </span>
                      </div>
                      <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                        تشکیل هسته‌های مقاومت برای پایان اشغال {conqueror.nameFa} و هم‌سویی فوری با شما.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        sound.playOrderConfirm();
                        onQueueMinorOrder(minor.id, 'COVERT_COUP');
                      }}
                      className="px-4 py-2.5 rounded-xl bg-purple-500 hover:bg-purple-400 text-slate-950 font-black text-xs sm:text-sm shrink-0"
                    >
                      حمایت از مقاومت ($18B)
                    </button>
                  </div>
                </div>
              )}

              {/* CASE D: Independent or Contested — Full 3 Diplomatic/Military/Covert Options */}
              {!isMyAnnexed && !isMyAlly && !isRivalAnnexed && (
                <div className="space-y-3">
                  {/* 1. Progressive Military Conquest */}
                  <div className="p-3.5 rounded-2xl bg-rose-950/25 border border-rose-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-black text-sm sm:text-base text-white flex items-center gap-1.5">
                          <Swords className="w-4 h-4 text-rose-400" />
                          ۱. لشکرکشی مرحله‌ای به «{minor.nameFa}»
                        </span>
                        {annexEval.canExecute && (
                          <span className="px-2 py-0.5 rounded-md bg-rose-500/20 text-rose-200 font-mono text-xs font-bold">
                            شانس: {annexEval.winPct}٪ (+{annexEval.expectedProgressPct}٪ پیشروی)
                          </span>
                        )}
                      </div>
                      <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                        هر عملیات موفق حدود {annexEval.expectedProgressPct}٪ خاک را اشغال می‌کند (در ۱۰۰٪ الحاق کامل: +${monthlyGdpGainB}B درآمد ماهانه و منابع نفت/آب/غذا). نیازمند ۱۲ سوخت نفت.
                      </p>
                      {annexEval.errorFa && (
                        <div className="text-xs text-amber-300 font-bold">⚠️ {annexEval.errorFa}</div>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={!annexEval.canExecute}
                      onClick={() => {
                        sound.playOrderConfirm();
                        onQueueMinorOrder(minor.id, 'CONQUER_ANNEX');
                      }}
                      className="px-4 py-2.5 rounded-xl bg-rose-500 hover:bg-rose-400 text-slate-950 font-black text-xs sm:text-sm shrink-0 disabled:opacity-40"
                    >
                      ثبت پیشروی ($28B)
                    </button>
                  </div>

                  {/* 2. Covert Coup d'État */}
                  <div className="p-3.5 rounded-2xl glass-card border-purple-500/35 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-black text-sm sm:text-base text-white flex items-center gap-1.5">
                          <Eye className="w-4 h-4 text-purple-400" />
                          ۲. کودتای اطلاعاتی و روی کار آوردن دولت هم‌سو
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-purple-500/20 text-purple-200 font-mono text-xs font-bold">
                          شانس موفقیت: {coupEval.winPct}٪
                        </span>
                      </div>
                      <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                        خارج کردن کشور از نفوذ رقبا و تبدیل آن به پایگاه مقدم لجستیکی برای عبور ارتش شما.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        sound.playOrderConfirm();
                        onQueueMinorOrder(minor.id, 'COVERT_COUP');
                      }}
                      className="px-4 py-2.5 rounded-xl bg-purple-500 hover:bg-purple-400 text-slate-950 font-black text-xs sm:text-sm shrink-0"
                    >
                      ثبت کودتا ($18B)
                    </button>
                  </div>

                  {/* 3. Instant Diplomatic Base & Economic Pact */}
                  <div className="p-3.5 rounded-2xl glass-card border-emerald-500/35 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="font-black text-sm sm:text-base text-white flex items-center gap-1.5">
                        <Handshake className="w-4 h-4 text-emerald-400" />
                        ۳. پیمان سرمایه‌گذاری و پایگاه برون‌مرزی (فوری)
                      </div>
                      <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                        احداث پایگاه لجستیکی برای دسترسی زمینی به کشورهای همسایه + سهم اقتصادی ماهانه.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        sound.playLevelUp();
                        onInstantMinorPact(minor.id);
                      }}
                      className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs sm:text-sm shrink-0"
                    >
                      {`امضای پیمان ($${pactCostB}B)`}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {me?.isEliminated && (
            <div className="p-3 rounded-xl bg-rose-950/30 border border-rose-500/30 text-xs sm:text-sm text-rose-200 text-center flex items-center justify-center gap-2">
              <Flag className="w-4 h-4" /> دولت شما سقوط کرده است (حالت نظاره‌گر فعال).
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
