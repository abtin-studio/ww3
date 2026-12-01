import React, { useState } from 'react';
import { evaluateMinorOpDetails } from '../../shared/advisor';
import {
  CountryId,
  CountryState,
  GameRoomState,
  MinorGovernanceAction,
  MinorNationOpType,
  MinorNationState,
} from '../../shared/types';
import { CountryFlag } from './CountryFlag';

interface MinorNationDrawerProps {
  minor?: MinorNationState;
  minorId?: string;
  me?: CountryState;
  myCountryId?: CountryId | null;
  room: GameRoomState;
  onClose: () => void;
  onMinorPact?: (minorId: string) => void;
  onInstantMinorPact?: (minorId: string) => void;
  onQueueMinorOp?: (minorId: string, opType: MinorNationOpType) => void;
  onQueueMinorOrder?: (minorId: string, opType: MinorNationOpType) => void;
  onMinorGovernance?: (minorId: string, action: MinorGovernanceAction) => void;
}

export const MinorNationDrawer: React.FC<MinorNationDrawerProps> = ({
  minor: minorProp,
  minorId,
  me: meProp,
  myCountryId,
  room,
  onClose,
  onMinorPact,
  onInstantMinorPact,
  onQueueMinorOp,
  onQueueMinorOrder,
  onMinorGovernance,
}) => {
  const minor = minorProp || (minorId ? room.minorNations[minorId] : undefined);
  const me = meProp || (myCountryId ? room.countries[myCountryId] : undefined);
  const handlePact = onMinorPact || onInstantMinorPact || (() => {});
  const handleQueueOp = onQueueMinorOp || onQueueMinorOrder || (() => {});
  const handleGov = onMinorGovernance || (() => {});
  const [showAllyAnnexConfirm, setShowAllyAnnexConfirm] = useState(false);

  if (!minor || !me) return null;

  const isMyAnnexed = minor.conqueredBy === me.id;
  const isMyAlly = !minor.conqueredBy && minor.alignedWith === me.id;
  const foreignOwner = minor.conqueredBy && minor.conqueredBy !== me.id ? room.countries[minor.conqueredBy] : null;
  const foreignAlly = !minor.conqueredBy && minor.alignedWith && minor.alignedWith !== me.id ? room.countries[minor.alignedWith] : null;
  const currentOccupier = minor.occupierId ? room.countries[minor.occupierId] : null;

  const isOccupierAlliedWithMe = Boolean(
    currentOccupier &&
      (currentOccupier.id === me.id ||
        me.allies.includes(currentOccupier.id) ||
        (me.coalitionId && currentOccupier.coalitionId === me.coalitionId))
  );

  const coupEval = evaluateMinorOpDetails(me, minor, 'COVERT_COUP', room.countries, room.minorNations);
  const conqEval = evaluateMinorOpDetails(me, minor, 'CONQUER_ANNEX', room.countries, room.minorNations);

  const pactCostB = Math.max(18, Math.round(minor.gdpB * 0.095));
  const pendingOrders = me.orders.filter((o) => o.kind === 'MINOR_NATION_OPERATION' && o.targetMinorId === minor.id);
  const devLv = minor.developmentLevel || 0;

  return (
    <div
      className="glass-panel rounded-2xl p-4 sm:p-5 text-slate-100 space-y-4 animate-panel-in max-h-[82vh] overflow-y-auto"
      dir="rtl"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3 border-b border-slate-800/80 pb-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-lg font-black text-white">{minor.nameFa}</span>
            <span className="px-2 py-0.5 rounded-md bg-slate-800 text-[10px] font-mono text-slate-300">
              {minor.code}
            </span>
            <span className="px-2 py-0.5 rounded-md bg-slate-900 border border-slate-700 text-[10px] text-cyan-300">
              {minor.regionFa}
            </span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            قدرت پادگان بومی: <strong className="text-amber-300">{minor.garrisonPower}</strong> · ثبات:{' '}
            <strong className="text-emerald-300">{minor.stability}٪</strong> · توسعه:{' '}
            <strong className="text-cyan-300">{devLv}/۲</strong>
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs text-slate-300"
        >
          بستن ✕
        </button>
      </div>

      {/* Resource & GDP Contribution Cards */}
      <div className="grid grid-cols-5 gap-1.5 text-center">
        <div className="glass-card rounded-xl p-2">
          <div className="text-[10px] text-slate-400">GDP</div>
          <div className="text-xs font-extrabold text-emerald-300 tabular-nums">${minor.gdpB}B</div>
        </div>
        <div className="glass-card rounded-xl p-2">
          <div className="text-[10px] text-slate-400">نفت</div>
          <div className="text-xs font-extrabold text-amber-300 tabular-nums">+{minor.oilBonus}</div>
        </div>
        <div className="glass-card rounded-xl p-2">
          <div className="text-[10px] text-slate-400">گاز</div>
          <div className="text-xs font-extrabold text-sky-300 tabular-nums">+{minor.gasBonus}</div>
        </div>
        <div className="glass-card rounded-xl p-2">
          <div className="text-[10px] text-slate-400">غذا</div>
          <div className="text-xs font-extrabold text-lime-300 tabular-nums">+{minor.foodBonus}</div>
        </div>
        <div className="glass-card rounded-xl p-2">
          <div className="text-[10px] text-slate-400">آب</div>
          <div className="text-xs font-extrabold text-cyan-300 tabular-nums">+{minor.waterBonus}</div>
        </div>
      </div>

      {/* Sovereignty Branching Banner */}
      {isMyAnnexed && (
        <div className="rounded-xl bg-emerald-950/55 border border-emerald-500/45 p-3 space-y-1">
          <div className="flex items-center gap-2 text-xs font-extrabold text-emerald-300">
            <CountryFlag countryId={me.id} size="xs" />
            <span>🏴 استان ضمیمه‌شده قلمرو شما (حاکمیت ۱۰۰٪)</span>
          </div>
          <p className="text-[11px] text-emerald-100/80 leading-relaxed">
            کلیه درآمد اقتصادی، نفت، گاز، آب و غذای این سرزمین به‌صورت ماهانه مستقیماً به خزانه شما واریز می‌شود.
          </p>
        </div>
      )}

      {isMyAlly && (
        <div className="rounded-xl bg-cyan-950/55 border border-cyan-500/45 p-3 space-y-1">
          <div className="flex items-center gap-2 text-xs font-extrabold text-cyan-200">
            <CountryFlag countryId={me.id} size="xs" />
            <span>🤝 متحد راهبردی و پایگاه برون‌مرزی شما</span>
          </div>
          <p className="text-[11px] text-cyan-100/80 leading-relaxed">
            دولت این کشور با شما هم‌پیمان است و نیمی از ظرفیت منابع و درآمد منطقه‌ای آن در اختیار شما قرار دارد.
          </p>
        </div>
      )}

      {foreignOwner && (
        <div className="rounded-xl bg-rose-950/55 border border-rose-500/45 p-3 space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-extrabold text-rose-200">
            <CountryFlag countryId={foreignOwner.id} size="xs" />
            <span>⚠️ در اشغال کامل نظامی {foreignOwner.nameFa}</span>
          </div>
          <p className="text-[11px] text-rose-100/80 leading-relaxed">
            هرگونه اقدام نظامی یا حمایت از مقاومت ضداشغال، خشم مستقیم {foreignOwner.nameFa} را برمی‌انگیزد و روابط دوجانبه را کاهش می‌دهد.
          </p>
        </div>
      )}

      {!foreignOwner && foreignAlly && (
        <div className="rounded-xl bg-amber-950/45 border border-amber-500/40 p-3 space-y-1">
          <div className="flex items-center gap-2 text-xs font-extrabold text-amber-200">
            <CountryFlag countryId={foreignAlly.id} size="xs" />
            <span>🏛️ تحت الحمایه و متحد {foreignAlly.nameFa}</span>
          </div>
          <p className="text-[11px] text-amber-100/80">
            در صورت لشکرکشی، نیروهای {foreignAlly.nameFa} از این کشور پشتیبانی دفاعی خواهند کرد.
          </p>
        </div>
      )}

      {!minor.conqueredBy && minor.occupationPct > 0 && currentOccupier && (
        <div className="rounded-xl bg-amber-950/50 border border-amber-400/50 p-3 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-bold text-amber-200">
            <span>⚔️ درگیری جاری: پیشروی {currentOccupier.nameFa}</span>
            <span className="tabular-nums">{minor.occupationPct}٪</span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-slate-900 overflow-hidden">
            <div className="h-full bg-amber-400" style={{ width: `${minor.occupationPct}%` }} />
          </div>
          <p className="text-[10px] text-amber-100/80">
            {currentOccupier.id === me.id
              ? 'ستون‌های شما در حال پیشروی هستند؛ با عملیات جدید کنترل را به ۱۰۰٪ برسانید.'
              : isOccupierAlliedWithMe
              ? 'نیروهای متحد/ائتلاف شما در میدان حاضرند؛ لشکرکشی شما به‌صورت عملیات مشترک با پیشرفت ترکیبی اجرا می‌شود.'
              : `لشکرکشی همزمان علیه مواضع رقیب (${currentOccupier.nameFa}) ابتدا به نبرد مستقیم ستون‌های دو قدرت می‌انجامد.`}
          </p>
        </div>
      )}

      {/* Pending Queue Feedback */}
      {pendingOrders.length > 0 && (
        <div className="rounded-xl bg-slate-900/90 border border-cyan-500/40 p-2.5 text-[11px] text-cyan-200">
          ⏳ {pendingOrders.length} عملیات در صف اجرای پایان ماه برای این سرزمین ثبت شده است.
        </div>
      )}

      {/* STATE A & STATE B: Post-Capture / Allied Governance */}
      {(isMyAnnexed || isMyAlly) && (
        <div className="space-y-2.5">
          <h4 className="text-xs font-extrabold text-slate-200">🏛️ مدیریت و توسعه سرزمین تحت کنترل</h4>
          <div className="grid grid-cols-1 gap-2">
            <button
              type="button"
              disabled={devLv >= 2 || me.treasuryB < 24}
              onClick={() => handleGov(minor.id, 'DEVELOP_TERRITORY')}
              className="flex items-center justify-between gap-2 p-3 rounded-xl bg-emerald-950/50 hover:bg-emerald-900/60 border border-emerald-500/40 disabled:opacity-45 text-right"
            >
              <div>
                <div className="text-xs font-extrabold text-emerald-200">
                  🏗️ سرمایه‌گذاری و توسعه عمرانی ({devLv}/۲)
                </div>
                <div className="text-[10px] text-slate-300 mt-0.5">
                  افزایش دائمی +۲۵٪ تولید GDP، نفت و محصولات غذایی این سرزمین
                </div>
              </div>
              <span className="px-2 py-1 rounded-lg bg-slate-950/80 text-[11px] font-mono text-emerald-300 shrink-0">
                $24B
              </span>
            </button>

            <button
              type="button"
              disabled={me.treasuryB < 18}
              onClick={() => handleGov(minor.id, 'FORTIFY_GARRISON')}
              className="flex items-center justify-between gap-2 p-3 rounded-xl bg-sky-950/45 hover:bg-sky-900/55 border border-sky-500/35 disabled:opacity-45 text-right"
            >
              <div>
                <div className="text-xs font-extrabold text-sky-200">
                  🛡️ تقویت پادگان و استحکامات مرزی
                </div>
                <div className="text-[10px] text-slate-300 mt-0.5">
                  +۴۵ قدرت دفاعی پادگان و +۱۲٪ ثبات امنیت داخلی در برابر تهاجم و شورش
                </div>
              </div>
              <span className="px-2 py-1 rounded-lg bg-slate-950/80 text-[11px] font-mono text-sky-300 shrink-0">
                $18B
              </span>
            </button>

            {isMyAnnexed && (
              <button
                type="button"
                onClick={() => handleGov(minor.id, 'GRANT_AUTONOMY')}
                className="flex items-center justify-between gap-2 p-3 rounded-xl bg-slate-900/80 hover:bg-slate-800 border border-slate-700 text-right"
              >
                <div>
                  <div className="text-xs font-extrabold text-amber-200">
                    🕊️ اعطای خودمختاری هم‌پیمان
                  </div>
                  <div className="text-[10px] text-slate-300 mt-0.5">
                    تبدیل استان اشغالی به متحد خودمختار (+۴٪ رضایت عمومی و +۱۸٪ ثبات، بدون جریمه بیش‌گسترش)
                  </div>
                </div>
                <span className="px-2 py-1 rounded-lg bg-emerald-950 text-[11px] font-bold text-emerald-300 shrink-0">
                  رایگان
                </span>
              </button>
            )}

            {isMyAlly && (
              <div className="pt-1 border-t border-slate-800/80">
                {!showAllyAnnexConfirm ? (
                  <button
                    type="button"
                    onClick={() => setShowAllyAnnexConfirm(true)}
                    className="text-[11px] text-slate-400 hover:text-amber-300 underline"
                  >
                    گزینه فوق‌العاده: الحاق مستقیم خاک متحد...
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={!conqEval.canExecute || me.treasuryB < 28 || me.oilReserve < 12}
                    onClick={() => handleQueueOp(minor.id, 'CONQUER_ANNEX')}
                    className="w-full flex items-center justify-between gap-2 p-3 rounded-xl bg-rose-950/45 hover:bg-rose-900/55 border border-rose-500/40 disabled:opacity-45 text-right"
                  >
                    <div>
                      <div className="text-xs font-extrabold text-rose-200">
                        ⚔️ لغو پیمان و الحاق کامل نظامی
                      </div>
                      <div className="text-[10px] text-slate-300">
                        شانس موفقیت: {conqEval.winPct}٪ | پیشروی: +{conqEval.expectedProgressPct}٪
                      </div>
                    </div>
                    <span className="text-[11px] font-mono text-rose-200">$28B + 12🛢️</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* STATE C & STATE D: Foreign-Occupied or Independent Actions */}
      {!isMyAnnexed && !isMyAlly && (
        <div className="space-y-2.5">
          {!foreignOwner && (
            <button
              type="button"
              disabled={me.treasuryB < pactCostB}
              onClick={() => handlePact(minor.id)}
              className="w-full flex items-center justify-between gap-2 p-3 rounded-xl bg-cyan-950/45 hover:bg-cyan-900/55 border border-cyan-500/40 disabled:opacity-45 text-right"
            >
              <div>
                <div className="text-xs font-extrabold text-cyan-200">
                  🤝 پیمان اتحاد راهبردی و پایگاه اقتصادی
                </div>
                <div className="text-[10px] text-slate-300 mt-0.5">
                  بدون تنش نظامی: جذب ۵۰٪ تولید منابع و درآمد ماهانه این کشور در کنار پایگاه مرزی
                </div>
              </div>
              <span className="px-2 py-1 rounded-lg bg-slate-950/80 text-[11px] font-mono text-cyan-300 shrink-0">
                ${pactCostB}B
              </span>
            </button>
          )}

          {/* Covert Coup / Anti-Occupation Insurgency */}
          <button
            type="button"
            disabled={!coupEval.canExecute || me.treasuryB < 18}
            onClick={() => handleQueueOp(minor.id, 'COVERT_COUP')}
            className="w-full flex items-center justify-between gap-2 p-3 rounded-xl bg-purple-950/45 hover:bg-purple-900/55 border border-purple-500/40 disabled:opacity-45 text-right"
          >
            <div>
              <div className="text-xs font-extrabold text-purple-200">
                {foreignOwner ? '🔥 حمایت از مقاومت مسلحانه ضداشغال' : '🕵️ کودتای اطلاعاتی و هم‌سوسازی'}
              </div>
              <div className="text-[10px] text-slate-300 mt-0.5">
                {foreignOwner
                  ? `شکستن اشغال ۱۰۰٪ ${foreignOwner.nameFa} (-۳۸٪ کنترل) · شانس: ${coupEval.winPct}٪`
                  : `تغییر رژیم به دولت متحد شما در پایان ماه · شانس موفقیت: ${coupEval.winPct}٪`}
              </div>
              {coupEval.errorFa && <div className="text-[10px] text-rose-300 mt-0.5">{coupEval.errorFa}</div>}
            </div>
            <span className="px-2 py-1 rounded-lg bg-slate-950/80 text-[11px] font-mono text-purple-300 shrink-0">
              $18B
            </span>
          </button>

          {/* Conquest / Liberation */}
          <button
            type="button"
            disabled={!conqEval.canExecute || me.treasuryB < 28 || me.oilReserve < 12}
            onClick={() => handleQueueOp(minor.id, 'CONQUER_ANNEX')}
            className="w-full flex items-center justify-between gap-2 p-3 rounded-xl bg-rose-950/45 hover:bg-rose-900/55 border border-rose-500/40 disabled:opacity-45 text-right"
          >
            <div>
              <div className="text-xs font-extrabold text-rose-200">
                {foreignOwner ? `⚔️ تهاجم و بازپس‌گیری از ${foreignOwner.nameFa}` : '⚔️ لشکرکشی و الحاق مرحله‌ای'}
              </div>
              <div className="text-[10px] text-slate-300 mt-0.5">
                شانس پیروزی: <strong className="text-amber-300">{conqEval.winPct}٪</strong> · پیشروی تخمینی:{' '}
                <strong className="text-emerald-300">+{conqEval.expectedProgressPct}٪</strong>
              </div>
              {conqEval.errorFa && <div className="text-[10px] text-rose-300 mt-0.5">{conqEval.errorFa}</div>}
            </div>
            <span className="px-2 py-1 rounded-lg bg-slate-950/80 text-[11px] font-mono text-rose-300 shrink-0">
              $28B · 12🛢️
            </span>
          </button>
        </div>
      )}
    </div>
  );
};
