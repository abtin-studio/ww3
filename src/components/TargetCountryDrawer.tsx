import React, { useMemo, useState } from 'react';
import {
  evaluateCovertOpDetails,
  evaluateFalseFlagSabotageChance,
  evaluateMilitaryOpDetails,
  evaluateStrategicRequestChance,
  getGlobalSpotPrices,
  getIndigenousOrAllyWeaponCost,
} from '../../shared/advisor';
import { WEAPONS_CATALOG } from '../../shared/realWorldData';
import {
  ChokepointId,
  CountryId,
  CountryState,
  CovertOpType,
  DiplomaticActionKind,
  FalseFlagScenario,
  GameRoomState,
  MilitaryOpType,
  RequestLeverageMode,
  ResolutionKind,
  StrategicRequestKind,
  StrikeTargetSector,
  TradeResourceKind,
  UltimatumDemand,
} from '../../shared/types';
import { CountryFlag } from './CountryFlag';

interface TargetCountryDrawerProps {
  target?: CountryState;
  targetId?: CountryId;
  me?: CountryState;
  myCountryId?: CountryId | null;
  room: GameRoomState;
  initialTab?: 'MILITARY' | 'COVERT' | 'REQUESTS' | 'DIPLOMACY' | 'TRADE';
  onClose: () => void;
  onQueueOrder: (draft: {
    kind: 'MILITARY_OPERATION' | 'COVERT_OPERATION';
    targetCountry: CountryId;
    militaryType?: MilitaryOpType;
    targetSector?: StrikeTargetSector;
    covertType?: CovertOpType;
  }) => void;
  onDiplomaticAction: (
    targetCountry: CountryId,
    kind: DiplomaticActionKind,
    extra?: { ultimatum?: UltimatumDemand; thirdCountry?: CountryId }
  ) => void;
  onFalseFlag?: (targetCountry: CountryId, thirdCountry: CountryId, scenario: FalseFlagScenario) => void;
  onFalseFlagSabotage?: (targetCountry: CountryId, thirdCountry: CountryId, scenario?: FalseFlagScenario) => void;
  onProposeRequest: (payload: {
    targetCountry: CountryId;
    kind: StrategicRequestKind;
    leverage: RequestLeverageMode;
    offeredCashB?: number;
    thirdCountry?: CountryId;
    chokepointId?: ChokepointId;
  }) => void;
  onProposeTrade: (payload: {
    to: CountryId;
    offerType: TradeResourceKind;
    amount: number;
    weaponId?: string;
    priceB: number;
    direction: 'SELL' | 'BUY' | 'PACT';
    noteFa?: string;
  }) => void;
  onToggleSanction?: (targetCountry: CountryId) => void;
  onProposeResolution?: (target: CountryId, kind: ResolutionKind) => void;
  onInviteCoalition?: (targetCountry: CountryId) => void;
  onOpenChatWith?: (targetCountry: CountryId) => void;
  onOpenDirectChat?: (targetCountry: CountryId) => void;
}

export type DrawerTab = 'MILITARY' | 'COVERT' | 'REQUESTS' | 'DIPLOMACY' | 'TRADE';
type InternalDrawerTab = 'MILITARY' | 'COVERT' | 'REQUESTS' | 'TRADE';

export const TargetCountryDrawer: React.FC<TargetCountryDrawerProps> = ({
  target: targetProp,
  targetId,
  me: meProp,
  myCountryId,
  room,
  initialTab = 'MILITARY',
  onClose,
  onQueueOrder,
  onDiplomaticAction,
  onFalseFlag,
  onFalseFlagSabotage,
  onProposeRequest,
  onProposeTrade,
  onToggleSanction,
  onInviteCoalition,
  onOpenChatWith,
  onOpenDirectChat,
}) => {
  const target = targetProp || (targetId ? room.countries[targetId] : undefined) || Object.values(room.countries)[0];
  const me = meProp || (myCountryId ? room.countries[myCountryId] : undefined) || Object.values(room.countries)[0];
  const handleFalseFlag = onFalseFlag || onFalseFlagSabotage || (() => {});
  const handleChat = onOpenChatWith || onOpenDirectChat;

  const [tab, setTab] = useState<InternalDrawerTab>(
    initialTab === 'DIPLOMACY' ? 'REQUESTS' : (initialTab as InternalDrawerTab)
  );
  const [sector, setSector] = useState<StrikeTargetSector>('MILITARY_BASES');

  const otherCountries = useMemo(
    () =>
      Object.values(room.countries).filter(
        (c) => c.id !== me.id && c.id !== target.id && !c.isEliminated
      ),
    [room.countries, me.id, target.id]
  );

  // False-flag state
  const [ffThirdId, setFfThirdId] = useState<CountryId>(() => otherCountries[0]?.id || 'US');
  const [ffScenario, setFfScenario] = useState<FalseFlagScenario>('BORDER_INCIDENT');

  // Strategic Request state
  const [reqKind, setReqKind] = useState<StrategicRequestKind>('FORM_FRIENDSHIP');
  const [reqLeverage, setReqLeverage] = useState<RequestLeverageMode>('DIPLOMATIC_INCENTIVE');
  const [reqCash, setReqCash] = useState<number>(22);
  const [reqThirdId, setReqThirdId] = useState<CountryId>(() => otherCountries[0]?.id || 'US');
  const [reqChokepointId, setReqChokepointId] = useState<ChokepointId>('HORMUZ');

  // Trade & Weapons state
  const [tradeResource, setTradeResource] = useState<'OIL' | 'GAS' | 'FOOD' | 'WATER' | 'URANIUM'>('OIL');
  const [tradeDir, setTradeDir] = useState<'BUY' | 'SELL'>('BUY');
  const [tradeAmount, setTradeAmount] = useState<number>(50);
  const [tradePrice, setTradePrice] = useState<number>(42);

  // Diplomacy extra state
  const [ultimatumDemand, setUltimatumDemand] = useState<UltimatumDemand>('STOP_ATTACKS');
  const [discordThirdId, setDiscordThirdId] = useState<CountryId>(() => otherCountries[0]?.id || 'US');

  const rel = target.relations[me.id] ?? 0;
  const isAlly = me.allies.includes(target.id);
  const isSecretAlly = (me.secretAllies || []).includes(target.id);
  const hasFreeTrade = (me.economicTreaties || []).includes(target.id);
  const hasResearch = (me.researchAllies || []).includes(target.id);
  const hasTransit = (target.airspaceOpenTo || []).includes(me.id);
  const hasVetoPledge = (target.unVetoPledgesTo?.[me.id] || 0) >= room.round;
  const peaceUntil = me.nonAggressionPacts[target.id] || 0;
  const spot = getGlobalSpotPrices(room.market);
  const intel = me.knownIntel[target.id];

  const thirdCountryObj = room.countries[ffThirdId];
  const ffEval = useMemo(() => {
    if (!thirdCountryObj) return null;
    return evaluateFalseFlagSabotageChance(me, target, thirdCountryObj, room.round, ffScenario);
  }, [me, target, thirdCountryObj, room.round, ffScenario]);

  const reqThirdObj = room.countries[reqThirdId] || null;
  const reqEval = useMemo(
    () =>
      evaluateStrategicRequestChance(
        me,
        target,
        reqKind,
        reqLeverage,
        reqLeverage === 'DIPLOMATIC_INCENTIVE' ? reqCash : 0,
        room.chokepoints,
        reqThirdObj,
        reqChokepointId
      ),
    [me, target, reqKind, reqLeverage, reqCash, room.chokepoints, reqThirdObj, reqChokepointId]
  );

  const foreignWeapons = useMemo(
    () => Object.values(WEAPONS_CATALOG).filter((w) => w.originCountry === target.id),
    [target.id]
  );

  const milOps: { type: MilitaryOpType; title: string; costB: number; desc: string }[] = [
    { type: 'AIR_SORTIE', title: '✈️ حمله هوایی و سرکوب پدافند', costB: 18, desc: 'سرکوب ۳۲٪ رادار و بمباران زیرساخت هدف' },
    { type: 'MISSILE_DRONE_STRIKE', title: '🚀 ضربه موشکی و پهپادی ترکیبی', costB: 20, desc: 'نفوذ به پدافند و انهدام دقیق بخش انتخابی' },
    { type: 'NAVAL_BLOCKADE_STRIKE', title: '⚓ نبرد دریایی و محاصره بنادر', costB: 22, desc: 'انهدام ناوگان و کاهش ۴۰٪ صادرات دریایی' },
    { type: 'GROUND_CONQUEST', title: '🚜 تهاجم زمینی و پیشروی مرزی', costB: 34, desc: 'تصرف تا ۲۴٪ خاک + غنیمت خزانه و نفت' },
    { type: 'ASAT_STRIKE', title: '☄️ موشک ضدماهواره (ASAT)', costB: 24, desc: 'انهدام ۱ ماهواره مدار زمین و کوری رادار هدف' },
    { type: 'NUCLEAR_STRIKE', title: '☢️ ضربه استراتژیک هسته‌ای', costB: 45, desc: 'تخریب شدید + جهش DEFCON 1 و تحریم جهانی' },
  ];

  const covertOps: { type: CovertOpType; title: string; costB: number; desc: string }[] = [
    { type: 'SAT_RECON', title: '📡 شناسایی اطلاعاتی و رصد زرادخانه', costB: 9, desc: 'افشای کامل خزانه، کلاهک‌ها و تسلیحات هدف' },
    { type: 'BLACKOUT_VIRUS', title: '⚡ ویروس خاموشی شبکه برق و رادار', costB: 22, desc: 'سقوط رادار (-۶۵٪) و ازکارافتادن هشدار ماهواره‌ای' },
    { type: 'TREASURY_HEIST', title: '💳 عملیات سایبری و سرقت مالی', costB: 20, desc: 'انتقال میلیون‌ها دلار از سیستم بانکی هدف' },
    { type: 'STUXNET_SABOTAGE', title: '☢️ خرابکاری سایبری هسته‌ای (استاکس‌نت)', costB: 24, desc: 'عقب‌انداختن پروژه غنی‌سازی اورانیوم هدف' },
    { type: 'PROXY_INSURGENCY', title: '🔥 شورش نیابتی و ناآرامی مرزی', costB: 20, desc: 'فرسایش قدرت داخلی، کاهش رضایت و درآمد هدف' },
    { type: 'INSURGENCY_PSYOPS', title: '📢 عملیات روانی و کاهش مشروعیت', costB: 16, desc: 'کاهش ۱۰٪ رضایت عمومی و تضعیف ثبات' },
    { type: 'ASSASSINATE_COMMANDER', title: '🎯 ترور فرمانده عالی نظامی', costB: 25, desc: 'تضعیف موقت توان تهاجمی و روحیه ارتش هدف' },
    { type: 'ASSASSINATE_SCIENTIST', title: '🧬 ترور دانشمند ارشد هسته‌ای', costB: 26, desc: 'توقف موقت پیشرفت فناوری و غنی‌سازی اتمی' },
  ];

  return (
    <div
      className="glass-panel rounded-2xl p-4 sm:p-5 text-slate-100 space-y-3.5 animate-panel-in max-h-[84vh] overflow-y-auto"
      dir="rtl"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2 border-b border-slate-800/80 pb-3">
        <div className="flex items-center gap-2.5">
          <CountryFlag countryId={target.id} size="md" />
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-base sm:text-lg font-black text-white">{target.nameFa}</h3>
              {target.isUNVetoMember && (
                <span className="px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-400/40 text-[10px] font-bold text-amber-200">
                  حق وتوی شورای امنیت
                </span>
              )}
              {target.isEliminated && (
                <span className="px-2 py-0.5 rounded-md bg-rose-500/20 text-rose-300 text-[10px] font-bold">
                  سقوط‌کرده
                </span>
              )}
            </div>
            <div className="text-[11px] text-slate-400 flex flex-wrap gap-x-3 gap-y-0.5 mt-0.5">
              <span>
                رابطه:{' '}
                <strong className={rel >= 15 ? 'text-emerald-300' : rel <= -20 ? 'text-rose-300' : 'text-slate-200'}>
                  {rel > 0 ? `+${rel}` : rel}
                </strong>
              </span>
              <span>تمامیت ارضی: {target.integrityPct}٪</span>
              <span>GDP: ${target.gdpB}B</span>
              {peaceUntil >= room.round && <span className="text-emerald-300">🕊️ صلح تا ماه {peaceUntil}</span>}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          {handleChat && !target.isEliminated && (
            <button
              type="button"
              onClick={() => handleChat(target.id)}
              className="px-2.5 py-1 rounded-lg bg-cyan-950/70 hover:bg-cyan-900/80 border border-cyan-500/40 text-[11px] font-bold text-cyan-200"
            >
              💬 گفتگو
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs text-slate-300"
          >
            ✕
          </button>
        </div>
      </div>

      {/* Active Bilateral Pacts Strip */}
      <div className="flex flex-wrap gap-1.5 text-[10px]">
        {isAlly && <span className="px-2 py-0.5 rounded-md bg-emerald-950/80 border border-emerald-500/40 text-emerald-200">🤝 متحد نظامی</span>}
        {isSecretAlly && <span className="px-2 py-0.5 rounded-md bg-purple-950/80 border border-purple-500/40 text-purple-200">🕵️ پیمان دفاعی محرمانه</span>}
        {hasFreeTrade && <span className="px-2 py-0.5 rounded-md bg-cyan-950/80 border border-cyan-500/40 text-cyan-200">💼 تجارت آزاد گمرکی</span>}
        {hasResearch && <span className="px-2 py-0.5 rounded-md bg-sky-950/80 border border-sky-500/40 text-sky-200">🔬 پیمان پژوهشی (-۱۰٪)</span>}
        {hasTransit && <span className="px-2 py-0.5 rounded-md bg-amber-950/80 border border-amber-500/40 text-amber-200">🛫 مجوز کریدور عبور نظامی</span>}
        {hasVetoPledge && <span className="px-2 py-0.5 rounded-md bg-indigo-950/80 border border-indigo-400/40 text-indigo-200">🏛️ تعهد عدم وتو در شورا</span>}
        {intel && (
          <span className="px-2 py-0.5 rounded-md bg-slate-900 border border-emerald-500/30 text-emerald-300">
            📡 رصد ماه {intel.round}: خزانه ${intel.treasuryB}B · کلاهک: {intel.warheads} · توان: {intel.militaryPowerScore}
          </span>
        )}
      </div>

      {/* Sub-Tabs */}
      <div className="grid grid-cols-4 gap-1 bg-slate-950/80 p-1 rounded-xl border border-slate-800">
        {(
          [
            { id: 'MILITARY', label: '⚔️ نظامی' },
            { id: 'COVERT', label: '🕵️ مخفی' },
            { id: 'REQUESTS', label: '📜 درخواست' },
            { id: 'TRADE', label: '💼 تجارت' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`py-1.5 rounded-lg text-[11px] font-extrabold transition ${
              tab === t.id
                ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/50'
                : 'text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: MILITARY OPERATIONS */}
      {tab === 'MILITARY' && (
        <div className="space-y-2.5">
          <div>
            <label className="text-[11px] font-bold text-slate-300 block mb-1">🎯 بخش هدف حمله هوایی/موشکی:</label>
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-1">
              {(
                [
                  { id: 'MILITARY_BASES', label: 'پایگاه‌ها' },
                  { id: 'AIR_DEFENSE_NET', label: 'رادار/پدافند' },
                  { id: 'REFINERY', label: 'پالایشگاه' },
                  { id: 'POWER_PLANT', label: 'شبکه برق' },
                  { id: 'ARMS_FACTORY', label: 'صنایع دفاع' },
                ] as const
              ).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSector(s.id)}
                  className={`py-1 px-1.5 rounded-lg text-[10px] font-bold border ${
                    sector === s.id
                      ? 'bg-rose-500/20 border-rose-400/60 text-rose-200'
                      : 'bg-slate-900 border-slate-800 text-slate-400'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          {me.occupierId === target.id && me.integrityPct < 100 && (
            <button
              type="button"
              onClick={() =>
                onQueueOrder({
                  kind: 'MILITARY_OPERATION',
                  targetCountry: target.id,
                  militaryType: 'LIBERATION_COUNTEROFFENSIVE',
                })
              }
              className="w-full p-3 rounded-xl bg-emerald-950/60 hover:bg-emerald-900/70 border border-emerald-400/60 text-right flex items-center justify-between"
            >
              <div>
                <div className="text-xs font-extrabold text-emerald-200">🛡️ پاتک بزرگ آزادسازی میهن</div>
                <div className="text-[10px] text-emerald-100/80">آزادسازی تا ۲۶٪ خاک اشغالی و بازگشت تمامیت ارضی</div>
              </div>
              <span className="text-xs font-mono text-emerald-300">$24B</span>
            </button>
          )}

          <div className="space-y-1.5">
            {milOps.map((op) => {
              const ev = evaluateMilitaryOpDetails(
                me,
                target,
                op.type,
                room.round,
                room.minorNations,
                room.countries
              );
              return (
                <button
                  key={op.type}
                  type="button"
                  disabled={!ev.canExecute || me.treasuryB < op.costB || target.isEliminated}
                  onClick={() =>
                    onQueueOrder({
                      kind: 'MILITARY_OPERATION',
                      targetCountry: target.id,
                      militaryType: op.type,
                      targetSector: sector,
                    })
                  }
                  className="w-full p-2.5 rounded-xl bg-slate-900/85 hover:bg-slate-800/90 border border-slate-700/80 hover:border-rose-500/50 disabled:opacity-45 text-right flex items-center justify-between gap-2"
                >
                  <div>
                    <div className="text-xs font-extrabold text-white">{op.title}</div>
                    <div className="text-[10px] text-slate-400 mt-0.5">
                      {op.desc} · شانس نفوذ: <strong className="text-amber-300">{ev.winPct}٪</strong>
                    </div>
                    {ev.requirementErrorFa && (
                      <div className="text-[10px] text-rose-300 mt-0.5">{ev.requirementErrorFa}</div>
                    )}
                  </div>
                  <div className="text-left shrink-0">
                    <div className="text-[11px] font-mono font-bold text-rose-200">${op.costB}B</div>
                    {ev.fuelCost > 0 && (
                      <div className="text-[10px] font-mono text-amber-300">{ev.fuelCost}🛢️</div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: COVERT OPS & 3-SCENARIO FALSE FLAG */}
      {tab === 'COVERT' && (
        <div className="space-y-3">
          <div className="space-y-1.5">
            {covertOps.map((op) => {
              const ev = evaluateCovertOpDetails(me, target, op.type);
              return (
                <button
                  key={op.type}
                  type="button"
                  disabled={me.treasuryB < op.costB || target.isEliminated}
                  onClick={() =>
                    onQueueOrder({
                      kind: 'COVERT_OPERATION',
                      targetCountry: target.id,
                      covertType: op.type,
                    })
                  }
                  className="w-full p-2.5 rounded-xl bg-slate-900/85 hover:bg-slate-800 border border-slate-700/80 hover:border-purple-500/50 disabled:opacity-45 text-right flex items-center justify-between gap-2"
                >
                  <div>
                    <div className="text-xs font-extrabold text-purple-200">{op.title}</div>
                    <div className="text-[10px] text-slate-400">
                      {op.desc} · موفقیت: <strong className="text-emerald-300">{ev.winPct}٪</strong> · ریسک افشا:{' '}
                      <strong className="text-amber-300">{ev.tracePct}٪</strong>
                    </div>
                  </div>
                  <span className="text-[11px] font-mono font-bold text-purple-200 shrink-0">${op.costB}B</span>
                </button>
              );
            })}
          </div>

          {/* Enhanced 3-Scenario False-Flag Section */}
          <div className="rounded-xl bg-amber-950/25 border border-amber-500/40 p-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-amber-200">🎭 عملیات پرچم دروغین (اختلاف‌افکنی)</span>
              <span className="text-[10px] text-amber-300/80">دکترین اطلاعات سطح ۲+</span>
            </div>

            <div className="grid grid-cols-1 gap-1.5">
              <label className="text-[10px] text-slate-300">کشور سوم (متهم ساختگی در سناریو):</label>
              <select
                value={ffThirdId}
                onChange={(e) => setFfThirdId(e.target.value as CountryId)}
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
              >
                {otherCountries.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nameFa} (رابطه با {target.nameFa}: {target.relations[c.id] ?? 0})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-3 gap-1">
              {(
                [
                  { id: 'BORDER_INCIDENT', label: '🚀 درگیری مرزی', desc: 'تنش نظامی شدید' },
                  { id: 'CYBER_ATTRIBUTION', label: '💻 جعل سایبری', desc: 'برتری سایبری بالا' },
                  { id: 'EMBASSY_ESPIONAGE', label: '⛴️ خرابکاری و نفت', desc: 'بحران سفارت و تنگه' },
                ] as const
              ).map((sc) => (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => setFfScenario(sc.id)}
                  className={`p-2 rounded-lg border text-right ${
                    ffScenario === sc.id
                      ? 'bg-amber-500/20 border-amber-400 text-amber-100'
                      : 'bg-slate-950/70 border-slate-800 text-slate-400'
                  }`}
                >
                  <div className="text-[10px] font-extrabold">{sc.label}</div>
                  <div className="text-[9px] opacity-80">{sc.desc}</div>
                </button>
              ))}
            </div>

            {ffEval && (
              <div className="text-[10px] bg-slate-950/80 rounded-lg p-2 space-y-1 border border-slate-800">
                <div className="flex items-center justify-between text-slate-300">
                  <span>شانس فریب موفق: <strong className="text-emerald-300">{ffEval.winPct}٪</strong></span>
                  <span>ریسک افشا: <strong className="text-rose-300">{ffEval.exposureRiskPct}٪</strong></span>
                  <span>سقوط رابطه: <strong className="text-amber-300">-{ffEval.expectedRelDrop}</strong></span>
                </div>
                {ffEval.errorFa && <div className="text-rose-300 font-bold">{ffEval.errorFa}</div>}
              </div>
            )}

            <button
              type="button"
              disabled={!ffEval?.canExecute || target.isEliminated}
              onClick={() => handleFalseFlag(target.id, ffThirdId, ffScenario)}
              className="w-full py-2 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-45 text-xs font-extrabold text-slate-950"
            >
              اجرای عملیات پرچم دروغین (${ffEval?.costB || 30}B)
            </button>
          </div>
        </div>
      )}

      {/* TAB 3: DIPLOMATIC ACTIONS & STRATEGIC REQUESTS */}
      {tab === 'REQUESTS' && (
        <div className="space-y-3">
          {/* Quick Bilateral Diplomacy */}
          <div className="rounded-xl bg-slate-900/75 border border-slate-800 p-3 space-y-2">
            <div className="text-xs font-extrabold text-cyan-200">🤝 دیپلماسی مستقیم و ائتلاف</div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                disabled={me.treasuryB < 14 || target.isEliminated}
                onClick={() => onDiplomaticAction(target.id, 'IMPROVE_RELATIONS')}
                className="p-2 rounded-lg bg-emerald-950/60 hover:bg-emerald-900/70 border border-emerald-500/40 text-[11px] font-bold text-emerald-200 disabled:opacity-45"
              >
                🕊️ هیات حسن نیت ($14B)
              </button>
              {onInviteCoalition && me.coalitionId && (
                <button
                  type="button"
                  disabled={target.coalitionId === me.coalitionId || target.isEliminated}
                  onClick={() => onInviteCoalition(target.id)}
                  className="p-2 rounded-lg bg-cyan-950/60 hover:bg-cyan-900/70 border border-cyan-500/40 text-[11px] font-bold text-cyan-200 disabled:opacity-45"
                >
                  🏛️ دعوت به ائتلاف من
                </button>
              )}
              {onToggleSanction && (
                <button
                  type="button"
                  disabled={target.isEliminated}
                  onClick={() => onToggleSanction(target.id)}
                  className="p-2 rounded-lg bg-rose-950/60 hover:bg-rose-900/70 border border-rose-500/40 text-[11px] font-bold text-rose-200 col-span-2"
                >
                  {target.sanctionedBy.includes(me.id) ? '🔓 لغو تحریم علیه این کشور' : '🚫 اعمال تحریم اقتصادی دوجانبه'}
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
              <div className="flex gap-1">
                <select
                  value={ultimatumDemand}
                  onChange={(e) => setUltimatumDemand(e.target.value as UltimatumDemand)}
                  className="flex-1 bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-[10px]"
                >
                  <option value="STOP_ATTACKS">توقف تعرض</option>
                  <option value="LIFT_SANCTION">لغو تحریم</option>
                  <option value="OPEN_CHOKEPOINT">بازگشایی تنگه</option>
                </select>
                <button
                  type="button"
                  disabled={target.isEliminated}
                  onClick={() => onDiplomaticAction(target.id, 'THREATEN_ULTIMATUM', { ultimatum: ultimatumDemand })}
                  className="px-2.5 py-1 rounded-lg bg-rose-950/70 hover:bg-rose-900/80 border border-rose-500/40 text-[10px] font-bold text-rose-200"
                >
                  ⚠️ اولتیماتوم
                </button>
              </div>
              <div className="flex gap-1">
                <select
                  value={discordThirdId}
                  onChange={(e) => setDiscordThirdId(e.target.value as CountryId)}
                  className="flex-1 bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-[10px]"
                >
                  {otherCountries.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nameFa}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={me.treasuryB < 18 || target.isEliminated}
                  onClick={() => onDiplomaticAction(target.id, 'SOW_DISCORD', { thirdCountry: discordThirdId })}
                  className="px-2.5 py-1 rounded-lg bg-amber-950/70 hover:bg-amber-900/80 border border-amber-500/40 text-[10px] font-bold text-amber-200"
                >
                  🔥 تفرقه ($18B)
                </button>
              </div>
            </div>
          </div>

          {/* Comprehensive Strategic Requests (13 kinds incl. new V7 options) */}
          <div className="rounded-xl bg-slate-900/75 border border-cyan-500/30 p-3 space-y-2.5">
            <div className="text-xs font-extrabold text-cyan-200">📜 ارسال درخواست راهبردی رسمی</div>

            <select
              value={reqKind}
              onChange={(e) => setReqKind(e.target.value as StrategicRequestKind)}
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-2 text-xs text-white"
            >
              <option value="FORM_FRIENDSHIP">🤝 درخواست اتحاد دفاعی و دوستی رسمی</option>
              <option value="INTELLIGENCE_SHARING">📡 تبادل اسناد و اطلاعات محرمانه (پویا)</option>
              <option value="MILITARY_TRANSIT_RIGHTS">🛫 مجوز کریدور عبور نظامی/هوایی</option>
              <option value="UN_VETO_PLEDGE">⚖️ تعهد عدم وتو در شورای امنیت (۴ ماه)</option>
              <option value="OPEN_CHOKEPOINT">⚓ بازگشایی آبراه و قفل ۳ ماهه تنگه</option>
              <option value="BLOCKADE_CHOKEPOINT">🚫 بستن تنگه و قفل ۳ ماهه به نفع شما</option>
              <option value="OIL_PRODUCTION_PACT">🛢️ هماهنگی اوپک‌پلاس (افزایش قیمت نفت)</option>
              <option value="CEASEFIRE_WITH_ME">🕊️ درخواست آتش‌بس و پایان مخاصمه</option>
              <option value="LIFT_SANCTION_ON_ME">🔓 درخواست لغو تحریم علیه کشور من</option>
              <option value="ECONOMIC_AID">💰 درخواست بسته کمک/وام مالی ($35B)</option>
              <option value="IMPOSE_SANCTION">🏛️ اعمال تحریم علیه کشور ثالث</option>
              <option value="JOINT_CYBER_SABOTAGE">💻 عملیات سایبری مشترک علیه کشور ثالث</option>
              <option value="JOINT_MILITARY_STRIKE">🚀 حمله هماهنگ نظامی به کشور ثالث</option>
            </select>

            {(reqKind === 'OPEN_CHOKEPOINT' || reqKind === 'BLOCKADE_CHOKEPOINT') && (
              <select
                value={reqChokepointId}
                onChange={(e) => setReqChokepointId(e.target.value as ChokepointId)}
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs"
              >
                {Object.values(room.chokepoints).map((cp) => (
                  <option key={cp.id} value={cp.id}>
                    {cp.nameFa} (کنترل: {room.countries[cp.controller]?.nameFa} · وضع: {cp.status})
                  </option>
                ))}
              </select>
            )}

            {(reqKind === 'IMPOSE_SANCTION' ||
              reqKind === 'JOINT_CYBER_SABOTAGE' ||
              reqKind === 'JOINT_MILITARY_STRIKE') && (
              <select
                value={reqThirdId}
                onChange={(e) => setReqThirdId(e.target.value as CountryId)}
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs"
              >
                {otherCountries.map((c) => (
                  <option key={c.id} value={c.id}>
                    هدف ثالث: {c.nameFa}
                  </option>
                ))}
              </select>
            )}

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setReqLeverage('DIPLOMATIC_INCENTIVE')}
                className={`p-2 rounded-lg border text-[11px] font-bold ${
                  reqLeverage === 'DIPLOMATIC_INCENTIVE'
                    ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                    : 'bg-slate-950 border-slate-800 text-slate-400'
                }`}
              >
                💎 مشوق دیپلماتیک / مالی
              </button>
              <button
                type="button"
                onClick={() => setReqLeverage('COERCIVE_PRESSURE')}
                className={`p-2 rounded-lg border text-[11px] font-bold ${
                  reqLeverage === 'COERCIVE_PRESSURE'
                    ? 'bg-rose-500/20 border-rose-400 text-rose-200'
                    : 'bg-slate-950 border-slate-800 text-slate-400'
                }`}
              >
                ⚡ فشار قدرت و اهرم بازدارندگی
              </button>
            </div>

            {reqLeverage === 'DIPLOMATIC_INCENTIVE' && (
              <div className="flex items-center justify-between gap-2 bg-slate-950/70 rounded-lg px-3 py-1.5">
                <span className="text-[11px] text-slate-300">بسته مشوق نقدی: ${reqCash}B</span>
                <input
                  type="range"
                  min={0}
                  max={80}
                  step={5}
                  value={reqCash}
                  onChange={(e) => setReqCash(Number(e.target.value))}
                  className="w-36 accent-emerald-400"
                />
              </div>
            )}

            <div className="rounded-lg bg-slate-950/85 border border-slate-800 p-2 text-[10px] space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-400">احتمال پذیرش هوش مصنوعی:</span>
                <strong className={reqEval.acceptPct >= 55 ? 'text-emerald-300' : 'text-amber-300'}>
                  {reqEval.acceptPct}٪
                </strong>
              </div>
              {reqEval.factorsFa.slice(0, 3).map((f, i) => (
                <div key={i} className="text-slate-400">
                  • {f}
                </div>
              ))}
              {reqEval.errorFa && <div className="text-rose-300 font-bold">{reqEval.errorFa}</div>}
            </div>

            <button
              type="button"
              disabled={!reqEval.canSend || target.isEliminated}
              onClick={() =>
                onProposeRequest({
                  targetCountry: target.id,
                  kind: reqKind,
                  leverage: reqLeverage,
                  offeredCashB: reqLeverage === 'DIPLOMATIC_INCENTIVE' ? reqCash : 0,
                  thirdCountry: reqThirdId,
                  chokepointId: reqChokepointId,
                })
              }
              className="w-full py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 disabled:opacity-45 text-xs font-extrabold text-slate-950"
            >
              ارسال درخواست رسمی
            </button>
          </div>
        </div>
      )}

      {/* TAB 4: TREATIES, SMART SCARCITY TRADE & WEAPONS */}
      {tab === 'TRADE' && (
        <div className="space-y-3">
          {/* Bilateral Economic & Strategic Pacts */}
          <div className="rounded-xl bg-slate-900/75 border border-slate-800 p-3 space-y-2">
            <div className="text-xs font-extrabold text-emerald-200">📜 معاهدات کلان دوجانبه</div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                disabled={hasFreeTrade || me.treasuryB < 18}
                onClick={() =>
                  onProposeTrade({
                    to: target.id,
                    offerType: 'ECONOMIC_FREE_TRADE',
                    amount: 1,
                    priceB: 18,
                    direction: 'PACT',
                    noteFa: 'پیشنهاد توافق‌نامه تجارت آزاد گمرکی (+$۱۲B به بالا درآمد ماهانه)',
                  })
                }
                className="p-2 rounded-lg bg-cyan-950/55 hover:bg-cyan-900/65 border border-cyan-500/40 text-[10px] font-bold text-cyan-200 disabled:opacity-45"
              >
                💼 پیمان تجارت آزاد ($18B)
              </button>
              <button
                type="button"
                disabled={hasResearch || me.treasuryB < 16}
                onClick={() =>
                  onProposeTrade({
                    to: target.id,
                    offerType: 'RESEARCH_PACT',
                    amount: 1,
                    priceB: 16,
                    direction: 'PACT',
                    noteFa: 'پیمان تحقیق و توسعه مشترک (-۱۰٪ هزینه فناوری و فضا)',
                  })
                }
                className="p-2 rounded-lg bg-sky-950/55 hover:bg-sky-900/65 border border-sky-500/40 text-[10px] font-bold text-sky-200 disabled:opacity-45"
              >
                🔬 پیمان پژوهشی مشترک ($16B)
              </button>
              <button
                type="button"
                disabled={me.treasuryB < 15}
                onClick={() =>
                  onProposeTrade({
                    to: target.id,
                    offerType: 'PEACE_TREATY',
                    amount: 1,
                    priceB: 15,
                    direction: 'PACT',
                    noteFa: 'توافق آتش‌بس و عدم تعرض رسمی ۳ ماهه',
                  })
                }
                className="p-2 rounded-lg bg-emerald-950/55 hover:bg-emerald-900/65 border border-emerald-500/40 text-[10px] font-bold text-emerald-200 disabled:opacity-45"
              >
                🕊️ معاهده صلح ۳ ماهه ($15B)
              </button>
              <button
                type="button"
                disabled={isSecretAlly || me.treasuryB < 20}
                onClick={() =>
                  onProposeTrade({
                    to: target.id,
                    offerType: 'SECRET_DEFENSE_PACT',
                    amount: 1,
                    priceB: 20,
                    direction: 'PACT',
                    noteFa: 'پیمان دفاعی محرمانه (کمین غافلگیرکننده در جنگ)',
                  })
                }
                className="p-2 rounded-lg bg-purple-950/55 hover:bg-purple-900/65 border border-purple-500/40 text-[10px] font-bold text-purple-200 disabled:opacity-45"
              >
                🕵️ پیمان دفاعی محرمانه ($20B)
              </button>
            </div>
          </div>

          {/* Resource Trade with Scarcity Insight */}
          <div className="rounded-xl bg-slate-900/75 border border-slate-800 p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-amber-200">📦 معامله دوجانبه منابع (قیمت پویا)</span>
              <span className="text-[10px] text-slate-400">نفت بورس: ${spot.oilBuy50B}B</span>
            </div>
            <p className="text-[10px] text-cyan-200/80">
              💡 فروش منابع به کشورهایی که کمبود ذخیره دارند (زیر ۵۰ واحد) با حاشیه سود بالاتر پذیرفته می‌شود!
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              <select
                value={tradeResource}
                onChange={(e) => setTradeResource(e.target.value as 'OIL' | 'GAS' | 'FOOD' | 'WATER' | 'URANIUM')}
                className="bg-slate-950 border border-slate-700 rounded-lg px-2 py-1.5 text-xs"
              >
                <option value="OIL">نفت (ذخیره هدف: {target.oilReserve})</option>
                <option value="GAS">گاز (ذخیره هدف: {target.gasReserve})</option>
                <option value="FOOD">غذا (ذخیره هدف: {target.foodReserve})</option>
                <option value="WATER">آب (ذخیره هدف: {target.waterReserve})</option>
                <option value="URANIUM">اورانیوم (ذخیره هدف: {target.uraniumReserve})</option>
              </select>
              <select
                value={tradeDir}
                onChange={(e) => setTradeDir(e.target.value as 'BUY' | 'SELL')}
                className="bg-slate-950 border border-slate-700 rounded-lg px-2 py-1.5 text-xs"
              >
                <option value="BUY">خرید از {target.nameFa}</option>
                <option value="SELL">فروش به {target.nameFa}</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-1.5 text-[11px]">
              <label className="bg-slate-950 rounded-lg p-1.5 border border-slate-800 flex items-center justify-between">
                <span>حجم:</span>
                <input
                  type="number"
                  min={10}
                  max={150}
                  step={10}
                  value={tradeAmount}
                  onChange={(e) => setTradeAmount(Number(e.target.value))}
                  className="w-16 bg-transparent text-left font-mono text-white outline-none"
                />
              </label>
              <label className="bg-slate-950 rounded-lg p-1.5 border border-slate-800 flex items-center justify-between">
                <span>قیمت ($B):</span>
                <input
                  type="number"
                  min={5}
                  max={250}
                  step={2}
                  value={tradePrice}
                  onChange={(e) => setTradePrice(Number(e.target.value))}
                  className="w-16 bg-transparent text-left font-mono text-emerald-300 outline-none"
                />
              </label>
            </div>
            <button
              type="button"
              onClick={() =>
                onProposeTrade({
                  to: target.id,
                  offerType: tradeResource,
                  amount: tradeAmount,
                  priceB: tradePrice,
                  direction: tradeDir,
                  noteFa: `${tradeDir === 'BUY' ? 'خرید' : 'فروش'} ${tradeAmount} واحد ${tradeResource} به ارزش $${tradePrice}B`,
                })
              }
              className="w-full py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-xs font-extrabold text-slate-950"
            >
              ارسال پیشنهاد بازرگانی
            </button>
          </div>

          {/* Foreign Arms Catalog */}
          {foreignWeapons.length > 0 && (
            <div className="rounded-xl bg-slate-900/75 border border-slate-800 p-3 space-y-2">
              <div className="text-xs font-extrabold text-slate-200">🎖️ خرید تسلیحات بومی از {target.nameFa}</div>
              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {foreignWeapons.map((w) => {
                  const access = getIndigenousOrAllyWeaponCost(me, w.id, room.settings.difficulty);
                  const orderPrice = Math.round(w.unitCostB * 1.18);
                  return (
                    <div
                      key={w.id}
                      className="flex items-center justify-between gap-2 p-2 rounded-lg bg-slate-950/80 border border-slate-800"
                    >
                      <div>
                        <div className="text-[11px] font-bold text-white">{w.nameFa}</div>
                        <div className="text-[9px] text-slate-400">{w.roleTagFa} · حمله {w.attackPower} / دفاع {w.defensePower}</div>
                      </div>
                      <button
                        type="button"
                        disabled={me.treasuryB < orderPrice || Boolean(access.lockedReasonFa)}
                        onClick={() =>
                          onProposeTrade({
                            to: target.id,
                            offerType: 'WEAPON',
                            amount: 1,
                            weaponId: w.id,
                            priceB: orderPrice,
                            direction: 'BUY',
                            noteFa: `سفارش خرید ۱× ${w.nameFa}`,
                          })
                        }
                        className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-[10px] font-extrabold text-white shrink-0"
                      >
                        سفارش (${orderPrice}B)
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
