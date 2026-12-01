import React, { useMemo, useState } from 'react';
import {
  computeCountryMilitary,
  computeEconomyProjection,
  getConstellationUpgradeInfo,
  getEmergencyActionCost,
  getGlobalSpotPrices,
  getIndigenousOrAllyWeaponCost,
  getInfraNextCost,
  getMaxBuildsPerRound,
  getMaxSpotSalesPerRound,
  getMaxUpgradesPerRound,
  getSpaceBenefitsSummary,
  getUpgradeNextCost,
} from '../../shared/advisor';
import {
  INFRASTRUCTURE_CATALOG,
  SPACE_CONSTELLATIONS_CATALOG,
  UPGRADE_TRACKS,
  WEAPONS_CATALOG,
} from '../../shared/realWorldData';
import {
  ChokepointStatus,
  CountryId,
  CountryState,
  EconomicPolicy,
  EmergencyActionKind,
  GameRoomState,
  InfrastructureType,
  SmartEconomicActionKind,
  SpaceConstellationId,
  TradeResourceKind,
  UpgradeTrack,
} from '../../shared/types';
import { CountryFlag } from './CountryFlag';

interface MyCountryPanelProps {
  me?: CountryState;
  countryId?: CountryId | null;
  room: GameRoomState;
  onUpgradeTrack?: (track: UpgradeTrack) => void;
  onInstantUpgrade?: (track: UpgradeTrack) => void;
  onBuildInfra?: (infraType: InfrastructureType) => void;
  onInstantInfra?: (infraType: InfrastructureType) => void;
  onProduceWeapon?: (weaponId: string, qty?: number) => void;
  onInstantWeapon?: (weaponId: string, qty?: number) => void;
  onSellWeapon: (weaponId: string, qty?: number) => void;
  onSpotTrade: (resource: 'OIL' | 'GAS' | 'FOOD' | 'WATER' | 'URANIUM', mode: 'BUY' | 'SELL') => void;
  onEmergencyAction: (kind: EmergencyActionKind) => void;
  onSetChokepoint?: (status: ChokepointStatus) => void;
  onToggleAutoSell?: () => void;
  onUpgradeConstellation: (cid: SpaceConstellationId) => void;
  onSetEconomicPolicy?: (policy: EconomicPolicy) => void;
  onSmartEconAction?: (kind: SmartEconomicActionKind) => void;
  onRerollMission: (missionId: string) => void;
  onCancelOrder: (orderId: string) => void;
  onProposeTrade?: (payload: {
    to: CountryId;
    offerType: TradeResourceKind;
    amount: number;
    weaponId?: string;
    priceB: number;
    direction: 'SELL' | 'BUY' | 'PACT';
    noteFa?: string;
  }) => void;
  onOpenCountryDrawer?: (cid: CountryId, tab: 'MILITARY' | 'COVERT' | 'DIPLOMACY' | 'TRADE') => void;
}

type PanelTab = 'ECONOMY' | 'DOCTRINE' | 'ARSENAL' | 'SPACE' | 'MISSIONS';

export const MyCountryPanel: React.FC<MyCountryPanelProps> = ({
  me: meProp,
  countryId,
  room,
  onUpgradeTrack,
  onInstantUpgrade,
  onBuildInfra,
  onInstantInfra,
  onProduceWeapon,
  onInstantWeapon,
  onSellWeapon,
  onSpotTrade,
  onEmergencyAction,
  onSetChokepoint,
  onToggleAutoSell,
  onUpgradeConstellation,
  onSetEconomicPolicy,
  onSmartEconAction,
  onRerollMission,
  onCancelOrder,
}) => {
  const me = meProp || (countryId ? room.countries[countryId] : undefined) || Object.values(room.countries)[0];
  const handleUpgrade = onUpgradeTrack || onInstantUpgrade || (() => {});
  const handleBuildInfra = onBuildInfra || onInstantInfra || (() => {});
  const handleProduceWeapon = onProduceWeapon || onInstantWeapon || (() => {});
  const [tab, setTab] = useState<PanelTab>('ECONOMY');

  const econ = useMemo(
    () => computeEconomyProjection(me, room.market, room.chokepoints, room.minorNations, room.coalitions),
    [me, room.market, room.chokepoints, room.minorNations, room.coalitions]
  );
  const mil = useMemo(() => computeCountryMilitary(me), [me]);
  const spaceSummary = useMemo(() => getSpaceBenefitsSummary(me), [me]);
  const spot = getGlobalSpotPrices(room.market);
  const maxUps = getMaxUpgradesPerRound(me);
  const maxBuilds = getMaxBuildsPerRound(me);
  const maxSpotSales = getMaxSpotSalesPerRound(me);

  const controlledChokepoint = useMemo(
    () => Object.values(room.chokepoints).find((cp) => cp.controller === me.id) || null,
    [room.chokepoints, me.id]
  );

  const policies: { id: EconomicPolicy; icon: string; title: string; desc: string }[] = [
    { id: 'BALANCED', icon: '⚖️', title: 'اقتصاد متوازن و پایدار', desc: 'تعادل مالیات، نگهداری ارتش و +۱٪ ثبات داخلی' },
    { id: 'EXPORT_BLITZ', icon: '🛢️', title: 'جهش صادراتی و ترانزیت', desc: '+۳۰٪ عواید صادرات انرژی و قراردادهای تجاری' },
    { id: 'INDUSTRIAL_SURGE', icon: '🏭', title: 'بسیج صنعتی و زیرساخت', desc: '+۳۵٪ درآمد GDP صنعتی و -۱۵٪ هزینه ساخت زیرساخت' },
    { id: 'AUSTERITY_SAVINGS', icon: '🛡️', title: 'انضباط مالی و صرفه‌جویی', desc: '-۳۰٪ هزینه نگهداری ارتش و بازسازی سریع بحران' },
  ];

  const smartActions: { id: SmartEconomicActionKind; icon: string; title: string; reward: string; req: string }[] = [
    {
      id: 'TRADE_CORRIDOR',
      icon: '🚢',
      title: 'گشایش کریدور ترانزیت تجاری ($12B)',
      reward: 'تا +$52B سود خالص',
      req: 'نیازمند حداقل ۲ متحد/معاهده تجاری و برق بالای ۷۵٪',
    },
    {
      id: 'SPECIAL_ENERGY_CARGO',
      icon: '⛽',
      title: 'حراج سوپرنفتکش ویژه (۶۵🛢️)',
      reward: `سود بالا در اوج قیمت ($${room.market.oilPriceUsd})`,
      req: 'نیازمند ۶۵ واحد نفت و قیمت جهانی نفت بالای $88',
    },
    {
      id: 'TECH_LICENSING',
      icon: '🔬',
      title: 'صادرات لیسانس فناوری و داده مداری',
      reward: '+$24B+ فوری و +$5B GDP',
      req: 'نیازمند فناوری سطح ۷+ یا حداقل ۲ ماهواره فعال',
    },
  ];

  const buildableWeapons = useMemo(
    () =>
      Object.values(WEAPONS_CATALOG).filter((w) => {
        const access = getIndigenousOrAllyWeaponCost(me, w.id, room.settings.difficulty);
        return access.canBuildDirectly;
      }),
    [me, room.settings.difficulty]
  );

  const myReconTargets = useMemo(() => Object.keys(me.knownIntel || {}) as CountryId[], [me.knownIntel]);

  return (
    <div className="glass-panel rounded-2xl p-3.5 sm:p-4 text-slate-100 space-y-3 flex flex-col h-full" dir="rtl">
      {/* Identity & Quick Combat Summary */}
      <div className="flex items-center justify-between gap-2 border-b border-slate-800/80 pb-2.5">
        <div className="flex items-center gap-2.5">
          <CountryFlag countryId={me.id} size="md" />
          <div>
            <div className="text-sm font-black text-white">{me.nameFa}</div>
            <div className="text-[10px] text-slate-400">
              تهاجم: <strong className="text-rose-300">{mil.attackScore}</strong> · دفاع:{' '}
              <strong className="text-cyan-300">{mil.defenseScore}</strong> · رهگیری:{' '}
              <strong className="text-emerald-300">{mil.interceptRate}٪</strong>
            </div>
          </div>
        </div>
        <div className="text-left text-[10px]">
          <div className="text-emerald-300 font-extrabold tabular-nums">
            {econ.netIncomeB >= 0 ? `+$${econ.netIncomeB}B/ماه` : `-$${Math.abs(econ.netIncomeB)}B/ماه`}
          </div>
          <div className="text-slate-400">نفت جهان: ${room.market.oilPriceUsd}</div>
        </div>
      </div>

      {/* Sub-Navigation */}
      <div className="grid grid-cols-5 gap-1 bg-slate-950/80 p-1 rounded-xl border border-slate-800">
        {(
          [
            { id: 'ECONOMY', label: '💰 اقتصاد' },
            { id: 'DOCTRINE', label: '🏗️ دکترین' },
            { id: 'ARSENAL', label: '⚔️ زرادخانه' },
            { id: 'SPACE', label: '🛰️ فضا' },
            { id: 'MISSIONS', label: '🎯 ماموریت' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`py-1.5 rounded-lg text-[10px] font-extrabold transition ${
              tab === t.id
                ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/50'
                : 'text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto space-y-3 pr-0.5">
        {/* TAB 1: PLAYER-SKILL ECONOMY, OIL EQUILIBRIUM & CHOKEPOINT */}
        {tab === 'ECONOMY' && (
          <div className="space-y-3">
            {/* Oil Price Telemetry */}
            <div className="rounded-xl bg-amber-950/30 border border-amber-500/35 p-2.5 flex items-center justify-between gap-2">
              <div>
                <div className="text-[11px] font-extrabold text-amber-200">
                  🛢️ بازار متعادل نفت خام: ${room.market.oilPriceUsd}/بشکه
                </div>
                <div className="text-[10px] text-amber-100/75 mt-0.5">
                  {room.market.oilTrendReasonFa || 'تعادل عرضه، تنش ژئوپولیتیک و تنگه‌های دریایی'}
                </div>
              </div>
              {room.market.prevOilPriceUsd && (
                <span
                  className={`px-2 py-0.5 rounded-lg text-[10px] font-mono font-bold ${
                    room.market.oilPriceUsd >= room.market.prevOilPriceUsd
                      ? 'bg-emerald-950 text-emerald-300'
                      : 'bg-rose-950 text-rose-300'
                  }`}
                >
                  {room.market.oilPriceUsd >= room.market.prevOilPriceUsd ? '▲' : '▼'}{' '}
                  {Math.abs(room.market.oilPriceUsd - room.market.prevOilPriceUsd)}$
                </span>
              )}
            </div>

            {/* Monthly Income Projection Breakdown */}
            <div className="rounded-xl bg-slate-900/75 border border-slate-800 p-3 space-y-1.5 text-[11px]">
              <div className="flex items-center justify-between font-extrabold text-slate-200 border-b border-slate-800 pb-1">
                <span>📊 ترازنامه اقتصادی پایان ماه</span>
                <span className={econ.netIncomeB >= 0 ? 'text-emerald-300' : 'text-rose-300'}>
                  {econ.netIncomeB >= 0 ? `+$${econ.netIncomeB}B` : `-$${Math.abs(econ.netIncomeB)}B`}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[10px] text-slate-300">
                <div className="flex justify-between">
                  <span>عواید تولید و GDP:</span>
                  <strong className="text-emerald-300">+${econ.grossGdpIncomeB}B</strong>
                </div>
                <div className="flex justify-between">
                  <span>صادرات انرژی:</span>
                  <strong className="text-amber-300">+${econ.energyExportRevenueB}B</strong>
                </div>
                <div className="flex justify-between">
                  <span>مدار و تجارت آزاد:</span>
                  <strong className="text-cyan-300">
                    +${(econ.spaceRevenueB || 0) + (econ.tradeTreatyIncomeB || 0)}B
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span>سیاست و ائتلاف:</span>
                  <strong className="text-sky-300">
                    +${(econ.policyBonusB || 0) + (econ.coalitionBonusB || 0)}B
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span>نگهداری ارتش و رفاه:</span>
                  <strong className="text-rose-300">-${econ.militaryUpkeepB}B</strong>
                </div>
                <div className="flex justify-between">
                  <span>تولید خالص (نفت/گاز/غذا/آب):</span>
                  <strong className="font-mono text-slate-200">
                    {econ.netOil}/{econ.netGas}/{econ.netFood}/{econ.netWater}
                  </strong>
                </div>
              </div>
              {onToggleAutoSell && (
                <button
                  type="button"
                  onClick={onToggleAutoSell}
                  className={`w-full mt-1 py-1.5 px-2.5 rounded-lg border text-[10px] font-bold transition ${
                    me.autoSellSurplus
                      ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-200'
                      : 'bg-slate-950 border-slate-700 text-slate-300'
                  }`}
                >
                  {me.autoSellSurplus
                    ? '⚡ فروش خودکار مازاد انرژی پایان ماه: فعال ✓'
                    : '⚡ فروش خودکار مازاد انرژی پایان ماه: غیرفعال (ذخیره در انبار)'}
                </button>
              )}
            </div>

            {/* Economic Policy Switcher */}
            <div className="rounded-xl bg-slate-900/75 border border-slate-800 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-cyan-200">📈 دکترین مالی و سیاست اقتصادی ماه</span>
                {me.policySwitchedThisRound && (
                  <span className="text-[10px] text-amber-300">تغییر این ماه انجام شد ✓</span>
                )}
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {policies.map((p) => {
                  const active = (me.economicPolicy || 'BALANCED') === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      disabled={active || me.policySwitchedThisRound}
                      onClick={() => onSetEconomicPolicy?.(p.id)}
                      className={`p-2 rounded-xl border text-right transition ${
                        active
                          ? 'bg-emerald-500/20 border-emerald-400 text-emerald-100'
                          : 'bg-slate-950/75 hover:bg-slate-800 border-slate-800 text-slate-300 disabled:opacity-50'
                      }`}
                    >
                      <div className="text-[11px] font-extrabold">
                        {p.icon} {p.title}
                      </div>
                      <div className="text-[9px] text-slate-400 mt-0.5 leading-snug">{p.desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Smart Player-Driven Monetization */}
            <div className="rounded-xl bg-slate-900/75 border border-emerald-500/30 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-emerald-200">💼 عملیات هوشمند درآمدزایی</span>
                <span className="text-[10px] font-mono text-emerald-300">
                  {me.smartEconUsedThisRound || 0}/1 این ماه
                </span>
              </div>
              <div className="space-y-1.5">
                {smartActions.map((act) => (
                  <button
                    key={act.id}
                    type="button"
                    disabled={(me.smartEconUsedThisRound || 0) >= 1}
                    onClick={() => onSmartEconAction?.(act.id)}
                    className="w-full p-2.5 rounded-xl bg-slate-950/80 hover:bg-slate-800 border border-slate-800 hover:border-emerald-500/50 disabled:opacity-45 text-right flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="text-[11px] font-extrabold text-white">
                        {act.icon} {act.title}
                      </div>
                      <div className="text-[9px] text-slate-400 mt-0.5">{act.req}</div>
                    </div>
                    <span className="px-2 py-1 rounded-lg bg-emerald-950/80 text-[10px] font-bold text-emerald-300 shrink-0">
                      {act.reward}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Spot Commodity Market */}
            <div className="rounded-xl bg-slate-900/75 border border-slate-800 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-slate-200">📦 بورس فوری کالاها</span>
                <span className="text-[10px] text-slate-400">
                  سهمیه فروش: {me.spotSalesUsedThisRound || 0}/{maxSpotSales}
                </span>
              </div>
              <div className="space-y-1.5">
                {(
                  [
                    { id: 'OIL', label: 'نفت', val: me.oilReserve, buy: spot.oilBuy50B, sell: spot.oilSell50B },
                    { id: 'GAS', label: 'گاز', val: me.gasReserve, buy: spot.gasBuy50B, sell: spot.gasSell50B },
                    { id: 'FOOD', label: 'غذا', val: me.foodReserve, buy: spot.foodBuy50B, sell: spot.foodSell50B },
                    { id: 'WATER', label: 'آب', val: me.waterReserve, buy: spot.waterBuy50B, sell: spot.waterSell50B },
                  ] as const
                ).map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between gap-2 p-2 rounded-lg bg-slate-950/80 border border-slate-800 text-[11px]"
                  >
                    <div>
                      <span className="font-bold text-white">{r.label}:</span>{' '}
                      <span className="font-mono text-cyan-300">{r.val}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={me.treasuryB < r.buy}
                        onClick={() => onSpotTrade(r.id, 'BUY')}
                        className="px-2 py-1 rounded-md bg-sky-950 hover:bg-sky-900 border border-sky-500/40 text-[10px] text-sky-200 disabled:opacity-40"
                      >
                        +۵۰ (${r.buy}B)
                      </button>
                      <button
                        type="button"
                        disabled={r.val < 60 || (me.spotSalesUsedThisRound || 0) >= maxSpotSales}
                        onClick={() => onSpotTrade(r.id, 'SELL')}
                        className="px-2 py-1 rounded-md bg-emerald-950 hover:bg-emerald-900 border border-emerald-500/40 text-[10px] text-emerald-200 disabled:opacity-40"
                      >
                        فروش ۵۰ (+${r.sell}B)
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Chokepoint Control & Lock Badge */}
            {controlledChokepoint && (
              <div className="rounded-xl bg-slate-900/75 border border-cyan-500/35 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-cyan-200">
                    ⚓ کنترل {controlledChokepoint.nameFa}
                  </span>
                  <span className="text-[10px] text-amber-300 font-bold">
                    وضع فعلی: {controlledChokepoint.status}
                  </span>
                </div>
                {(controlledChokepoint.lockedUntilRound || 0) >= room.round && (
                  <div className="text-[10px] text-amber-200 bg-amber-950/40 border border-amber-500/30 rounded-lg px-2.5 py-1">
                    🔒 تعهد دیپلماتیک این آبراه تا پایان ماه {controlledChokepoint.lockedUntilRound} معتبر است.
                  </div>
                )}
                <div className="grid grid-cols-3 gap-1.5">
                  {(['OPEN', 'RESTRICTED', 'BLOCKADED'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      disabled={controlledChokepoint.status === st}
                      onClick={() => onSetChokepoint?.(st)}
                      className={`py-1.5 rounded-lg text-[10px] font-bold border ${
                        controlledChokepoint.status === st
                          ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                          : 'bg-slate-950 border-slate-700 text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      {st === 'OPEN' ? '✅ باز' : st === 'RESTRICTED' ? '⚠️ بازرسی' : '🚫 انسداد'}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Emergency Recovery */}
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'REPAIR_GRID', label: '⚡ برق', desc: '+۲۴٪ شبکه' },
                  { id: 'REPAIR_RADAR_CYBER', label: '📡 رادار', desc: '+۴۵٪ رادار' },
                  { id: 'NATIONAL_RELIEF', label: '🏥 امداد', desc: '+۱۴٪ رضایت' },
                ] as const
              ).map((em) => {
                const cost = getEmergencyActionCost(me, em.id);
                return (
                  <button
                    key={em.id}
                    type="button"
                    disabled={me.treasuryB < cost}
                    onClick={() => onEmergencyAction(em.id)}
                    className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 disabled:opacity-45 text-center"
                  >
                    <div className="text-[11px] font-extrabold">{em.label}</div>
                    <div className="text-[9px] text-slate-400">{em.desc}</div>
                    <div className="text-[10px] font-mono text-amber-300 mt-0.5">${cost}B</div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 2: DOCTRINES & INFRASTRUCTURE */}
        {tab === 'DOCTRINE' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-[11px] text-slate-300 px-1">
              <span>🎓 ارتقای دکترین این ماه: {me.upgradesUsedThisRound}/{maxUps}</span>
              <span>🏗️ ساخت زیرساخت: {me.buildsUsedThisRound}/{maxBuilds}</span>
            </div>

            <div className="space-y-1.5">
              {Object.values(UPGRADE_TRACKS).map((tr) => {
                const lv = me.upgrades[tr.id] || 0;
                const cost = getUpgradeNextCost(me, tr.id, room.settings.difficulty);
                return (
                  <div
                    key={tr.id}
                    className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800 flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="text-xs font-extrabold text-white">
                        {tr.icon} {tr.nameFa}{' '}
                        <span className="text-cyan-300 font-mono text-[10px]">
                          Lv.{lv}/{tr.maxLevel}
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-400 mt-0.5">{tr.perLevelBonusFa}</div>
                    </div>
                    <button
                      type="button"
                      disabled={lv >= tr.maxLevel || me.upgradesUsedThisRound >= maxUps || me.treasuryB < cost}
                      onClick={() => handleUpgrade(tr.id)}
                      className="px-2.5 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 disabled:opacity-40 text-[10px] font-extrabold text-slate-950 shrink-0"
                    >
                      {lv >= tr.maxLevel ? 'تکمیل' : `$${cost}B`}
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="pt-2 border-t border-slate-800 space-y-1.5">
              <div className="text-xs font-extrabold text-slate-200">🏭 زیرساخت‌های ملی</div>
              {Object.values(INFRASTRUCTURE_CATALOG).map((inf) => {
                const lv = me.infrastructure[inf.type] || 0;
                const ruined = me.damagedInfra?.[inf.type] || 0;
                const info = getInfraNextCost(me, inf.type, room.settings.difficulty);
                return (
                  <div
                    key={inf.type}
                    className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800 flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="text-xs font-bold text-white">
                        {inf.icon} {inf.nameFa} <span className="text-emerald-300 text-[10px]">({lv}/{inf.maxLevel})</span>
                        {ruined > 0 && <span className="text-rose-400 text-[10px] mr-1">[{ruined} تخریب]</span>}
                      </div>
                      <div className="text-[10px] text-slate-400">{inf.effectSummaryFa}</div>
                    </div>
                    <button
                      type="button"
                      disabled={(!info.isRebuild && lv >= inf.maxLevel) || me.buildsUsedThisRound >= maxBuilds || me.treasuryB < info.costB}
                      onClick={() => handleBuildInfra(inf.type)}
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-[10px] font-extrabold text-white shrink-0"
                    >
                      {info.isRebuild ? `بازسازی $${info.costB}B` : lv >= inf.maxLevel ? 'حداکثر' : `$${info.costB}B`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 3: ARSENAL & QUEUED ORDERS */}
        {tab === 'ARSENAL' && (
          <div className="space-y-3">
            {me.orders.length > 0 && (
              <div className="rounded-xl bg-amber-950/30 border border-amber-500/40 p-2.5 space-y-1.5">
                <div className="text-xs font-extrabold text-amber-200">⏳ صف عملیات ماه جاری ({me.orders.length})</div>
                {me.orders.map((o) => (
                  <div
                    key={o.id}
                    className="flex items-center justify-between gap-2 text-[10px] bg-slate-950/75 rounded-lg p-2 border border-slate-800"
                  >
                    <span className="text-slate-200">{o.summaryFa}</span>
                    <button
                      type="button"
                      onClick={() => onCancelOrder(o.id)}
                      className="text-rose-300 hover:text-rose-200 font-bold shrink-0"
                    >
                      لغو ✕
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-1.5">
              {buildableWeapons.map((w) => {
                const count = me.weapons[w.id] || 0;
                const access = getIndigenousOrAllyWeaponCost(me, w.id, room.settings.difficulty);
                return (
                  <div
                    key={w.id}
                    className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800 flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="text-xs font-extrabold text-white">
                        {w.nameFa} <span className="text-cyan-300 font-mono text-[10px]">×{count}</span>
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {w.roleTagFa} · حمله {w.attackPower} / دفاع {w.defensePower}
                      </div>
                      {access.lockedReasonFa && (
                        <div className="text-[9px] text-amber-300">{access.lockedReasonFa}</div>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={Boolean(access.lockedReasonFa) || me.treasuryB < access.finalCostB}
                        onClick={() => handleProduceWeapon(w.id, 1)}
                        className="px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-[10px] font-bold text-white"
                      >
                        ساخت (${access.finalCostB}B)
                      </button>
                      {count > 0 && (
                        <button
                          type="button"
                          onClick={() => onSellWeapon(w.id, 1)}
                          className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-[10px] text-amber-200"
                        >
                          +${access.sellRefundB}B
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 4: SPACE COMMAND & REAL BENEFITS */}
        {tab === 'SPACE' && (
          <div className="space-y-3">
            {/* Tangibly Visible Orbital Benefits Summary */}
            <div className="rounded-xl bg-cyan-950/35 border border-cyan-500/40 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-cyan-200">
                  🛰️ مزایای فعال شبکه فضایی ({spaceSummary.totalSats}/۱۲ ماهواره)
                </span>
                <span className="text-[10px] font-mono text-amber-300">
                  دکترین فضا: Lv.{me.upgrades.SPACE_ORBITAL}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                <div className="bg-slate-950/75 rounded-lg p-2 border border-slate-800">
                  <span className="text-slate-400">درآمد شبکه مخابرات:</span>{' '}
                  <strong className="text-emerald-300">+${spaceSummary.spaceRevenueB}B/ماه</strong>
                </div>
                <div className="bg-slate-950/75 rounded-lg p-2 border border-slate-800">
                  <span className="text-slate-400">صرفه‌جویی سوخت عملیات:</span>{' '}
                  <strong className="text-amber-300">-{spaceSummary.fuelSavingsPct}٪</strong>
                </div>
                <div className="bg-slate-950/75 rounded-lg p-2 border border-slate-800">
                  <span className="text-slate-400">دقت ضربه و رصد:</span>{' '}
                  <strong className="text-cyan-300">+{spaceSummary.attackAccuracyBonusPct}٪</strong>
                </div>
                <div className="bg-slate-950/75 rounded-lg p-2 border border-slate-800">
                  <span className="text-slate-400">سپر رهگیری ضدبالستیک:</span>{' '}
                  <strong className="text-sky-300">+{spaceSummary.interceptBonusPct}٪</strong>
                </div>
              </div>
              {myReconTargets.length > 0 && (
                <div className="text-[10px] text-emerald-300 bg-emerald-950/40 rounded-lg px-2.5 py-1.5 border border-emerald-500/30">
                  🔭 رصد زنده ماهواره‌ای فعال روی: {myReconTargets.map((id) => room.countries[id]?.nameFa).join('، ')}
                </div>
              )}
            </div>

            <div className="space-y-2">
              {Object.values(SPACE_CONSTELLATIONS_CATALOG).map((spec) => {
                const lv = me.constellations?.[spec.id] || 0;
                const info = getConstellationUpgradeInfo(me, spec.id, room.settings.difficulty);
                return (
                  <div
                    key={spec.id}
                    className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-extrabold text-white">
                          {spec.icon} {spec.nameFa}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-slate-950 border border-cyan-500/30 text-[10px] font-mono text-cyan-300">
                          {lv}/{spec.maxLevel}
                        </span>
                      </div>
                      <div className="text-[10px] text-cyan-200/80 mt-0.5">{spec.roleTagFa}</div>
                      <div className="text-[10px] text-slate-400 mt-0.5">{spec.perLevelBonusFa}</div>
                      {info.lockedReasonFa && <div className="text-[10px] text-amber-300 mt-0.5">{info.lockedReasonFa}</div>}
                    </div>
                    <button
                      type="button"
                      disabled={!info.canUpgrade || me.treasuryB < info.costB}
                      onClick={() => onUpgradeConstellation(spec.id)}
                      className="px-3 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 disabled:opacity-40 text-[11px] font-extrabold text-slate-950 shrink-0"
                    >
                      {lv >= spec.maxLevel ? 'تکمیل' : `پرتاب $${info.costB}B`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 5: REAL-TIME SECRET MISSIONS */}
        {tab === 'MISSIONS' && (
          <div className="space-y-2.5">
            <div className="rounded-xl bg-emerald-950/30 border border-emerald-500/30 px-3 py-2 text-[10px] text-emerald-200 flex items-center justify-between">
              <span>⚡ پیشرفت ماموریت‌ها و واریز جایزه در لحظه انجام می‌شود</span>
              <strong className="font-mono">تکمیل‌شده: {me.completedMissionsCount || 0}</strong>
            </div>

            {me.secretMissions.map((m) => {
              const pct = Math.min(100, Math.round((m.currentValue / Math.max(1, m.targetValue)) * 100));
              return (
                <div key={m.id} className="p-3 rounded-xl bg-slate-900/85 border border-slate-800 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs font-extrabold text-white">
                        {m.icon} {m.titleFa}
                      </div>
                      <div className="text-[10px] text-slate-400 mt-0.5">{m.descFa}</div>
                    </div>
                    <button
                      type="button"
                      disabled={(me.missionRerollsUsedThisRound || 0) >= 1}
                      onClick={() => onRerollMission(m.id)}
                      className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-[10px] text-slate-300 shrink-0"
                      title="تعویض ماموریت (۱ بار در ماه)"
                    >
                      🔄 تعویض
                    </button>
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-[10px]">
                      <span className="text-cyan-300 font-mono">
                        پیشرفت: {m.currentValue} / {m.targetValue} ({pct}٪)
                      </span>
                      <span className="text-emerald-300 font-bold">
                        جایزه: +${m.rewardCashB}B · +{m.rewardScore} امتیاز
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-slate-950 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-l from-emerald-400 to-cyan-400 transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
