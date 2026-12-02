import { describe, expect, it } from 'vitest';
import { io as ClientSocket } from 'socket.io-client';
import { sound } from '../src/utils/sound';
import {
  applyDiplomaticOutcomeGuardrails,
  emitProactiveAIDiplomaticCables,
  generateHybridAIDiplomatReply,
  normalizeFaText,
} from '../server/aiDiplomatLLM';
import {
  castAIVotesOnResolution,
  evaluateAITradeOffer,
  isVetoableResolution,
  processInteractiveAIChat,
  runLivingWorldAITurn,
} from '../server/aiNations';
import {
  applyCreatorCheat,
  createCoalition,
  createNewRoomState,
  executeAcceptedTrade,
  executeDiplomaticAction,
  executeFalseFlagSabotage,
  executeMinorGovernanceAction,
  executeSmartEconomicAction,
  instantBuildInfra,
  instantEmergencyAction,
  instantLaunchSatellite,
  instantProduceWeapon,
  instantRespondFlashpoint,
  instantSellWeapon,
  instantSetChokepoint,
  instantSpotTrade,
  instantUpgradeConstellation,
  instantUpgradeTrack,
  joinCoalition,
  leaveCoalition,
  prepareEndOfPlanning,
  proposeStrategicRequest,
  queuePlayerOrder,
  rerollCountryMission,
  resolveCurrentRound,
  respondStrategicRequest,
  sanitizeRoomForPlayer,
  setCountryEconomicPolicy,
  updateRankingsAndDefcon,
  verifyCreatorKey,
} from '../server/gameEngine';
import { createAppServer } from '../server/index';
import {
  computeCountryMilitary,
  computeEconomyProjection,
  evaluateMilitaryOpDetails,
  evaluateMinorOpDetails,
  getConstellationUpgradeInfo,
  getMaxSpotSalesPerRound,
  getUpgradeNextCost,
  MINOR_GOVERNANCE_SPECS,
  recomputeGlobalOilEquilibrium,
} from '../shared/advisor';
import { INFRASTRUCTURE_CATALOG, UPGRADE_TRACKS } from '../shared/realWorldData';

const DEFAULT_SETTINGS = {
  gameMode: 'MULTI' as const,
  difficulty: 'HARD' as const,
  gmMode: 'AUTO' as const,
  maxRounds: 100,
  planningTimerSec: 0,
  enableAINations: true,
};

describe('WW3 Global Command v6.0 — 10 Doctrines, 4 Space Constellations, Smart Requests, False-Flag, Tight Economy & Anti-Spam Leaderboard', () => {
  it('initializes v6.0 schema with 10 Doctrines, 4 Space Constellations, 3 Dynamic Missions & Tight Economy', () => {
    const room = createNewRoomState('V6A', 'World v6', 'p1', 'Abtin', DEFAULT_SETTINGS);
    expect(room.schemaVersion).toBe(6);
    expect(Object.keys(room.countries).length).toBe(20);
    expect(Object.keys(UPGRADE_TRACKS).length).toBe(10);
    expect(room.countries.IR.upgrades.SPACE_ORBITAL).toBeGreaterThanOrEqual(1);
    expect(room.countries.IR.upgrades.ECONOMIC_SOVEREIGNTY).toBeGreaterThanOrEqual(1);
    expect(room.countries.IR.secretMissions.length).toBe(3);
    expect(room.countries.US.orbitalSatellites).toBeGreaterThanOrEqual(2);

    // Verify tightened economy includes infraUpkeepB and militaryUpkeepB
    const econ = computeEconomyProjection(room.countries.US, room.market, room.chokepoints, room.minorNations);
    expect(econ.infraUpkeepB).toBeGreaterThan(0);
    expect(econ.militaryUpkeepB).toBeGreaterThan(15);

    // Spot sales capped dynamically per country sovereignty/infra level (during active PLANNING)
    room.phase = 'PLANNING';
    room.countries.SA.oilReserve = 500;
    const cap = getMaxSpotSalesPerRound(room.countries.SA);
    for (let i = 0; i < cap; i++) {
      expect(instantSpotTrade(room, 'SA', 'OIL', 'SELL').ok).toBe(true);
    }
    expect(instantSpotTrade(room, 'SA', 'OIL', 'SELL').ok).toBe(false);
  });

  it('prevents Leaderboard weapon-spam exploit via diminishing returns and keeps AI competitive', () => {
    const room = createNewRoomState('V6LB', 'Leaderboard', 'p1', 'Abtin', DEFAULT_SETTINGS);
    const ir = room.countries.IR;
    updateRankingsAndDefcon(room);
    const baseMilScore = room.rankings.find((r) => r.countryId === 'IR')!.militaryScore;

    // Spamming 50 heavy units hits diminishing returns & hard cap (<= 350)
    ir.weapons.khorramshahr4 = 30;
    ir.weapons.fattah2 = 25;
    ir.weapons.bavar373 = 20;
    updateRankingsAndDefcon(room);
    const spammedMilScore = room.rankings.find((r) => r.countryId === 'IR')!.militaryScore;

    expect(spammedMilScore).toBeGreaterThan(baseMilScore);
    expect(spammedMilScore).toBeLessThanOrEqual(350);

    // Living World AI advances doctrines, GDP & constellations across rounds
    const usBeforeDocSum = Object.values(room.countries.US.upgrades).reduce((a, b) => a + b, 0);
    room.countries.US.treasuryB = 500;
    prepareEndOfPlanning(room);
    const usAfterDocSum = Object.values(room.countries.US.upgrades).reduce((a, b) => a + b, 0);
    expect(usAfterDocSum).toBeGreaterThanOrEqual(usBeforeDocSum);
  });

  it('upgrades 4 Space Constellations (GNSS fuel discount, RECON passive intel, SBIRS blackout shield) & rotates Dynamic Missions', () => {
    const room = createNewRoomState('V6SP', 'Space & Missions', 'p1', 'Abtin', {
      ...DEFAULT_SETTINGS,
      enableAINations: false,
    });
    room.phase = 'PLANNING';
    room.players[0].countryId = 'IR';
    const ir = room.countries.IR;
    ir.playerId = 'p1';
    ir.treasuryB = 900;
    ir.oilReserve = 500;
    ir.upgrades.SPACE_ORBITAL = 6;

    const baseFuel = evaluateMilitaryOpDetails(ir, room.countries.IL, 'AIR_SORTIE', 1, room.minorNations).fuelCost;
    expect(instantUpgradeConstellation(room, 'IR', 'GNSS_NAVI').ok).toBe(true);
    expect(instantUpgradeConstellation(room, 'IR', 'GNSS_NAVI').ok).toBe(true);
    expect(instantUpgradeConstellation(room, 'IR', 'RECON_OPTICAL').ok).toBe(true);
    expect(instantUpgradeConstellation(room, 'IR', 'SBIRS_SHIELD').ok).toBe(true);

    const discountedFuel = evaluateMilitaryOpDetails(ir, room.countries.IL, 'AIR_SORTIE', 1, room.minorNations).fuelCost;
    expect(discountedFuel).toBeLessThan(baseFuel);

    // Completing missions automatically rotates in new missions so count stays at 3!
    expect(ir.completedMissionsCount).toBeGreaterThanOrEqual(1);
    expect(ir.secretMissions.length).toBe(3);

    // Free monthly mission reroll works once per round
    const firstMsnId = ir.secretMissions[0].id;
    expect(rerollCountryMission(room, 'IR', firstMsnId).ok).toBe(true);
    expect(ir.secretMissions[0].id).not.toBe(firstMsnId);
    expect(rerollCountryMission(room, 'IR', ir.secretMissions[0].id).ok).toBe(false);

    // Resolve round -> RECON_OPTICAL passively reveals top rival snapshot!
    resolveCurrentRound(room);
    expect(Object.keys(ir.knownIntel).length).toBeGreaterThanOrEqual(1);
    expect(room.lastRoundReplay.some((ev) => ev.kind === 'SPACE_LAUNCH')).toBe(true);
  });

  it('executes Comprehensive Smart Strategic Requests (AI auto-exec & Human-to-Human inbox) and False-Flag Sabotage with pair cooldown', () => {
    const room = createNewRoomState('V6REQ', 'Requests & FalseFlag', 'p1', 'Abtin', {
      ...DEFAULT_SETTINGS,
      enableAINations: false,
    });
    room.phase = 'PLANNING';
    room.players[0].countryId = 'IR';
    room.players.push({
      id: 'p2',
      name: 'Friend2',
      isHost: false,
      isGM: false,
      countryId: 'DE',
      connected: true,
    });
    const ir = room.countries.IR;
    const ru = room.countries.RU;
    const de = room.countries.DE;
    ir.playerId = 'p1';
    de.playerId = 'p2';
    ir.treasuryB = 600;
    ir.upgrades.INTELLIGENCE = 8;
    ir.intelLevel = 11;

    // 1. Strategic Request to AI ally RU to jointly strike rival UA with $50B incentive
    ru.relations.IR = 85;
    ru.relations.UA = -80;
    const reqRes = proposeStrategicRequest(room, 'IR', {
      targetCountry: 'RU',
      kind: 'JOINT_MILITARY_STRIKE',
      leverage: 'DIPLOMATIC_INCENTIVE',
      offeredCashB: 80,
      thirdCountry: 'UA',
    });
    expect(reqRes.ok).toBe(true);
    expect(ru.orders.some((o) => o.targetCountry === 'UA')).toBe(true);

    // Cannot spam a 2nd request to RU in the same round!
    expect(
      proposeStrategicRequest(room, 'IR', {
        targetCountry: 'RU',
        kind: 'ECONOMIC_AID',
        leverage: 'DIPLOMATIC_INCENTIVE',
        offeredCashB: 10,
      }).ok
    ).toBe(false);

    // 2. Strategic Request to Human Player (DE) -> PENDING -> Accepted!
    const humReq = proposeStrategicRequest(room, 'IR', {
      targetCountry: 'DE',
      kind: 'FORM_FRIENDSHIP',
      leverage: 'DIPLOMATIC_INCENTIVE',
      offeredCashB: 20,
    });
    expect(humReq.ok).toBe(true);
    expect(humReq.status).toBe('PENDING');
    const pendingReq = room.strategicRequests.find((r) => r.to === 'DE' && r.status === 'PENDING')!;
    expect(pendingReq).toBeTruthy();
    const relBefore = de.relations.IR;
    expect(respondStrategicRequest(room, 'DE', pendingReq.id, true).ok).toBe(true);
    expect(de.relations.IR).toBeGreaterThan(relBefore);

    // 3. False-Flag Sabotage enforces pair cooldown on repeat attempt
    const ff1 = executeFalseFlagSabotage(room, 'IR', 'SA', 'EG');
    expect(typeof ff1.ok).toBe('boolean');
    const ffRepeat = executeFalseFlagSabotage(room, 'IR', 'SA', 'EG');
    expect(ffRepeat.ok).toBe(false);
    expect(ffRepeat.errorFa).toContain('ماه');
  });

  it('executes Smart UN Security Council AI Veto with vetoReasonFa & records UN_DECISION in Pre-Month Cinema', () => {
    const room = createNewRoomState('V6UN', 'UN Veto', 'p1', 'Abtin', {
      ...DEFAULT_SETTINGS,
      enableAINations: false,
    });
    room.phase = 'PLANNING';
    // US proposes GLOBAL_SANCTION on IR -> RU or CN (allies of IR with P5 Veto) must veto it!
    room.resolutions.push({
      id: 'un-test-1',
      round: 1,
      proposer: 'US',
      target: 'IR',
      kind: 'GLOBAL_SANCTION',
      committeeFa: 'شورای امنیت سازمان ملل',
      titleFa: 'قطعنامه تحریم فراگیر علیه ایران',
      effectSummaryFa: 'تحریم بانکی',
      votesYes: ['US'],
      votesNo: [],
      vetoedBy: null,
      vetoReasonFa: null,
      status: 'ACTIVE',
    });

    castAIVotesOnResolution(room, room.resolutions[0]);
    expect(room.resolutions[0].status).toBe('VETOED');
    expect(['RU', 'CN']).toContain(room.resolutions[0].vetoedBy);
    expect(room.resolutions[0].vetoReasonFa).toBeTruthy();
  });

  it('preserves Secret Defense Pact Ambush, Proxy Warfare, Peace Treaties, Anti-Wipeout & Creator Console', () => {
    const room = createNewRoomState('V6REG', 'Regressions', 'p1', 'Abtin', {
      ...DEFAULT_SETTINGS,
      enableAINations: false,
    });
    room.phase = 'PLANNING';
    room.players[0].countryId = 'IR';
    room.players.push({
      id: 'p2',
      name: 'Friend2',
      isHost: false,
      isGM: false,
      countryId: 'DE',
      connected: true,
    });
    const ir = room.countries.IR;
    ir.playerId = 'p1';
    ir.treasuryB = 800;
    ir.oilReserve = 400;

    expect(instantLaunchSatellite(room, 'IR').ok).toBe(true);

    // Secret Pact between IR & RU
    const secretPact = {
      id: 'sec-1',
      round: 1,
      from: 'IR' as const,
      to: 'RU' as const,
      offerType: 'SECRET_DEFENSE_PACT' as const,
      amount: 1,
      priceB: 25,
      direction: 'PACT' as const,
      noteFa: '',
      status: 'PENDING' as const,
    };
    expect(evaluateAITradeOffer(room, secretPact).accepted).toBe(true);
    expect(executeAcceptedTrade(room, secretPact).ok).toBe(true);
    const sanitizedForDE = sanitizeRoomForPlayer(room, 'p2');
    expect(sanitizedForDE.countries.IR.secretAllies.length).toBe(0);

    // US attacks IR -> RU Secret Ambush springs!
    expect(
      queuePlayerOrder(room, 'US', {
        kind: 'MILITARY_OPERATION',
        targetCountry: 'IR',
        militaryType: 'MISSILE_DRONE_STRIKE',
      }).ok
    ).toBe(true);
    resolveCurrentRound(room);
    expect(ir.allies).toContain('RU');
    expect(room.lastRoundReplay.some((ev) => ev.kind === 'SECRET_AMBUSH')).toBe(true);
    expect(room.activeFlashpoint).not.toBeNull();
    expect(instantRespondFlashpoint(room, 'IR', 'A').ok).toBe(true);

    // Creator console sets all 10 doctrines to 10 (uses env CREATOR_SECRET_KEY)
    const prevKey = process.env.CREATOR_SECRET_KEY;
    process.env.CREATOR_SECRET_KEY = 'abtin';
    try {
      expect(
        applyCreatorCheat(room, {
          secretKey: 'abtin',
          targetCountry: 'IR',
          action: 'SET_DOCTRINES_MAX',
        }).ok
      ).toBe(true);
      expect(ir.upgrades.SPACE_ORBITAL).toBe(10);
      expect(ir.upgrades.ECONOMIC_SOVEREIGNTY).toBe(10);
    } finally {
      if (prevKey === undefined) delete process.env.CREATOR_SECRET_KEY;
      else process.env.CREATOR_SECRET_KEY = prevKey;
    }

    // Science Academy + weapon build/sell + emergency repair + coalition + AI chat
    const cn = room.countries.CN;
    cn.treasuryB = 900;
    cn.infrastructure.SCIENCE_ACADEMY = 5;
    expect(instantUpgradeTrack(room, 'CN', 'AEROSPACE').ok).toBe(true);
    expect(instantUpgradeTrack(room, 'CN', 'CYBER_AI').ok).toBe(true);
    expect(instantProduceWeapon(room, 'CN', 'j20', 1).ok).toBe(true);
    expect(instantSellWeapon(room, 'CN', 'j20', 1).ok).toBe(true);
    cn.infrastructure.POWER_PLANT = INFRASTRUCTURE_CATALOG.POWER_PLANT.maxLevel;
    expect(instantEmergencyAction(room, 'CN', 'REPAIR_GRID').ok).toBe(true);
    expect(executeDiplomaticAction(room, 'CN', 'BR', 'IMPROVE_RELATIONS').ok).toBe(true);
    expect(
      processInteractiveAIChat(room, room.countries.FR, cn, 'سلام پیشنهاد صلح و دوستی داریم').replyText
    ).toContain('وزارت خارجه');

    expect(createCoalition(room, 'IR', 'اتحاد نوین').ok).toBe(true);
    const cid = ir.coalitionId!;
    expect(joinCoalition(room, 'RU', cid).ok).toBe(true);
    expect(leaveCoalition(room, 'IR').ok).toBe(true);
  });

  it('handles F5 browser refresh race, Host Pause/Resume, Save/Load Snapshot & v6.0 Socket Events', async () => {
    const { httpServer, stopTicker } = createAppServer();
    await new Promise<void>((resolve) => httpServer.listen(0, '127.0.0.1', () => resolve()));
    const addr = httpServer.address();
    const port = typeof addr === 'object' && addr ? addr.port : 3999;
    const url = `http://127.0.0.1:${port}`;

    const oldTab = ClientSocket(url, { transports: ['websocket'] });
    let refreshedTab: ReturnType<typeof ClientSocket> | null = null;

    try {
      const createRes = await new Promise<{ ok: boolean; roomCode?: string; sessionSecret?: string }>((resolve) =>
        oldTab.emit(
          'lobby:create',
          {
            playerId: 'host-u1',
            playerName: 'Abtin',
            settings: { gameMode: 'MULTI', difficulty: 'HARD', maxRounds: 24 },
          },
          resolve
        )
      );
      const code = createRes.roomCode!;
      await new Promise<{ ok: boolean }>((r) => oldTab.emit('lobby:select_role', { countryId: 'IR' }, r));
      await new Promise<{ ok: boolean }>((r) => oldTab.emit('lobby:start', r));

      refreshedTab = ClientSocket(url, { transports: ['websocket'] });
      await new Promise<{ ok: boolean }>((r) =>
        refreshedTab!.emit(
          'lobby:join',
          { roomCode: code, playerId: 'host-u1', playerName: 'Abtin', sessionSecret: createRes.sessionSecret },
          r
        )
      );
      oldTab.disconnect();
      await new Promise((r) => setTimeout(r, 120));

      const pauseRes = await new Promise<{ ok: boolean; isPaused?: boolean }>((r) =>
        refreshedTab!.emit('game:toggle_pause', r)
      );
      expect(pauseRes.ok).toBe(true);
      expect(pauseRes.isPaused).toBe(true);

      await new Promise<{ ok: boolean; isPaused?: boolean }>((r) =>
        refreshedTab!.emit('game:toggle_pause', r)
      );

      // Test new v6.0 socket event: upgrade_constellation
      const satRes = await new Promise<{ ok: boolean }>((r) =>
        refreshedTab!.emit('game:upgrade_constellation', 'SATCOM_EW', r)
      );
      expect(satRes.ok).toBe(true);

      const round2Promise = new Promise<number>((resolve) => {
        refreshedTab!.on('room:state', (st) => {
          if (st.round === 2 && st.phase === 'PLANNING') resolve(st.round);
        });
      });
      refreshedTab.emit('game:toggle_ready', true);
      const r2 = await round2Promise;
      expect(r2).toBe(2);

      const saveRes = await new Promise<{ ok: boolean; saveCode?: string; roomJson?: string }>((r) =>
        refreshedTab!.emit('game:save_snapshot', r)
      );
      expect(saveRes.ok).toBe(true);

      const loadRes = await new Promise<{ ok: boolean; roomCode?: string }>((r) =>
        refreshedTab!.emit(
          'lobby:load_save',
          { playerId: 'host-u1', playerName: 'Abtin', rawRoomJson: saveRes.roomJson },
          r
        )
      );
      expect(loadRes.ok).toBe(true);
      expect(loadRes.roomCode).not.toBe(code);
    } finally {
      oldTab.disconnect();
      refreshedTab?.disconnect();
      stopTicker();
      httpServer.close();
    }
  });
});

describe('Madar-e-Qodrat v7.0 — Oil Equilibrium, Chokepoint Locks, Skill Economy, Minor Governance, Contested War, UN Calibration & Telemetry', () => {
  it('computes equilibrium oil price without upward drift and enforces 3-round chokepoint locks', () => {
    const room = createNewRoomState('V7OIL', 'Oil Test', 'p1', 'Abtin', DEFAULT_SETTINGS);
    room.phase = 'PLANNING';
    room.players[0].countryId = 'IR';
    room.countries.IR.playerId = 'p1';

    const tensionBefore = room.market.globalTension;
    for (let i = 0; i < 6; i++) recomputeGlobalOilEquilibrium(room);
    const eqPrice = room.market.oilPriceUsd;
    expect(room.market.oilTrendReasonFa).toBeTruthy();

    expect(instantSetChokepoint(room, 'IR', 'BLOCKADED').ok).toBe(true);
    const blockadedPrice = room.market.oilPriceUsd;
    expect(blockadedPrice).toBeGreaterThan(eqPrice);

    expect(instantSetChokepoint(room, 'IR', 'OPEN').ok).toBe(true);
    expect(room.market.oilPriceUsd).toBeLessThan(blockadedPrice);
    // Resetting tension back to initial and recomputing converges back without permanent upward drift
    room.market.globalTension = tensionBefore;
    for (let i = 0; i < 6; i++) recomputeGlobalOilEquilibrium(room);
    expect(room.market.oilPriceUsd).toBe(eqPrice);

    // Diplomatic chokepoint commitment locks AI from flipping back next round
    room.countries.IR.playerId = null;
    room.countries.US.playerId = 'p1';
    room.chokepoints.HORMUZ.status = 'OPEN';
    room.chokepoints.HORMUZ.lockedUntilRound = room.round + 3;
    room.chokepoints.HORMUZ.agreedWith = 'US';
    room.countries.IR.lastAttackedBy = 'US';
    runLivingWorldAITurn(room);
    expect(room.chokepoints.HORMUZ.status).toBe('OPEN');
  });

  it('rewards smart player economy choices, scarcity trading & real-time mission payouts', () => {
    const room = createNewRoomState('V7ECON', 'Skill Econ', 'p1', 'Abtin', DEFAULT_SETTINGS);
    room.phase = 'PLANNING';
    const sa = room.countries.SA;
    sa.playerId = 'p1';
    sa.treasuryB = 300;
    sa.oilReserve = 200;
    sa.gasReserve = 120;
    sa.economicTreaties = ['CN'];

    expect(setCountryEconomicPolicy(room, 'SA', 'EXPORT_BLITZ').ok).toBe(true);
    expect(setCountryEconomicPolicy(room, 'SA', 'BALANCED').ok).toBe(false); // 1 switch per round

    const cashBefore = sa.treasuryB;
    expect(executeSmartEconomicAction(room, 'SA', 'TRADE_CORRIDOR').ok).toBe(true);
    expect(executeSmartEconomicAction(room, 'SA', 'SPECIAL_ENERGY_CARGO').ok).toBe(false); // 1/1 monthly cap
    expect(sa.treasuryB).toBeGreaterThan(cashBefore);

    sa.smartEconUsedThisRound = 0;
    room.market.oilPriceUsd = 95;
    const cashBeforeCargo = sa.treasuryB;
    expect(executeSmartEconomicAction(room, 'SA', 'SPECIAL_ENERGY_CARGO').ok).toBe(true);
    expect(sa.treasuryB).toBeGreaterThan(cashBeforeCargo);

    // Scarcity AI trade valuation: scarce AI pays scarcity premium while saturated AI rejects same premium price
    room.countries.JP.oilReserve = 25;
    room.countries.JP.treasuryB = 300;
    room.countries.JP.relations.SA = 25;
    room.countries.RU.oilReserve = 350;
    room.countries.RU.treasuryB = 300;
    room.countries.RU.relations.SA = 25;
    const scarceDecision = evaluateAITradeOffer(room, {
      id: 'trd-sc',
      round: room.round,
      from: 'SA',
      to: 'JP',
      offerType: 'OIL',
      amount: 50,
      priceB: 27,
      direction: 'SELL',
      noteFa: 'نفت فوری',
      status: 'PENDING',
    });
    const saturatedDecision = evaluateAITradeOffer(room, {
      id: 'trd-sat',
      round: room.round,
      from: 'SA',
      to: 'RU',
      offerType: 'OIL',
      amount: 50,
      priceB: 27,
      direction: 'SELL',
      noteFa: 'نفت مازاد',
      status: 'PENDING',
    });
    expect(scarceDecision.accepted).toBe(true);
    expect(saturatedDecision.accepted).toBe(false);

    // Real-time mission payout mid-round without resolveCurrentRound
    sa.secretMissions[0] = {
      id: 'm-rt',
      kind: 'WELLFARE_PROSPERITY' as never,
      categoryFa: 'اقتصاد',
      icon: '🎯',
      titleFa: 'آزمایش آنی',
      descFa: 'فوری',
      targetValue: 100,
      currentValue: 80,
      rewardCashB: 45,
      rewardScore: 40,
      rewardBuffFa: 'تست',
      completed: false,
      completedRound: null,
      createdRound: room.round,
    };
    sa.secretMissions[0].kind = 'NATIONAL_RECONSTRUCTION';
    sa.devastation = 2;
    sa.powerGrid = 90; // 98 + 90 = 188 >= 100
    const beforeCompleted = sa.completedMissionsCount;
    const beforeTreasury = sa.treasuryB;
    expect(instantBuildInfra(room, 'SA', 'POWER_PLANT').ok).toBe(true);
    expect(sa.completedMissionsCount).toBeGreaterThanOrEqual(beforeCompleted + 1);
    expect(sa.treasuryB).toBeGreaterThan(beforeTreasury);
  });

  it('unlocks Space constellations cleanly, grants live RECON intel & excludes AI satellite launches from replay', () => {
    const room = createNewRoomState('V7SPC', 'Space Test', 'p1', 'Abtin', DEFAULT_SETTINGS);
    room.phase = 'PLANNING';
    const ir = room.countries.IR;
    ir.playerId = 'p1';
    ir.treasuryB = 600;
    ir.upgrades.SPACE_ORBITAL = 2; // Lowered gate unlocks constellations at Lv.2!
    ir.constellations.RECON_OPTICAL = 0;
    ir.knownIntel = {};

    const res = instantUpgradeConstellation(room, 'IR', 'RECON_OPTICAL');
    expect(res.ok).toBe(true);
    expect(Object.keys(ir.knownIntel).length).toBeGreaterThanOrEqual(2);

    // Give AI cash so AI launches a constellation during prepareEndOfPlanning
    room.countries.CN.treasuryB = 900;
    room.countries.CN.upgrades.SPACE_ORBITAL = 5;
    prepareEndOfPlanning(room);
    resolveCurrentRound(room);

    // Replay MUST include player IR space launch and MUST NOT include any AI SPACE_LAUNCH!
    const aiSatReplays = room.lastRoundReplay.filter(
      (ev) => ev.kind === 'SPACE_LAUNCH' && ev.attackerId && room.countries[ev.attackerId]?.playerId === null
    );
    expect(aiSatReplays.length).toBe(0);
    expect(room.lastRoundReplay.some((ev) => ev.kind === 'SPACE_LAUNCH' && ev.attackerId === 'IR')).toBe(true);
  });

  it('enforces post-capture minor sovereignty guards, governance actions & contested multi-attacker clashes', () => {
    const room = createNewRoomState('V7MIN', 'Minor War', 'p1', 'Abtin', {
      ...DEFAULT_SETTINGS,
      enableAINations: false,
    });
    room.phase = 'PLANNING';
    const minorKey = Object.keys(room.minorNations)[0];
    const minor = room.minorNations[minorKey];
    const ir = room.countries.IR;
    const us = room.countries.US;
    ir.playerId = 'p1';
    ir.treasuryB = 400;
    ir.oilReserve = 200;
    us.treasuryB = 400;
    us.oilReserve = 200;

    // 1. Owned minor blocks coup/conquest & supports governance actions
    minor.conqueredBy = 'IR';
    minor.occupationPct = 100;
    minor.alignedWith = 'IR';
    expect(evaluateMinorOpDetails(ir, minor, 'COVERT_COUP', room.countries, room.minorNations).canExecute).toBe(false);
    expect(evaluateMinorOpDetails(ir, minor, 'CONQUER_ANNEX', room.countries, room.minorNations).canExecute).toBe(false);

    const prevGdp = minor.gdpB;
    const prevGarr = minor.garrisonPower;
    expect(executeMinorGovernanceAction(room, 'IR', minorKey, 'DEVELOP_TERRITORY').ok).toBe(true);
    expect(minor.gdpB).toBeGreaterThan(prevGdp);
    expect(executeMinorGovernanceAction(room, 'IR', minorKey, 'FORTIFY_GARRISON').ok).toBe(true);
    expect(minor.garrisonPower).toBeGreaterThan(prevGarr);
    expect(executeMinorGovernanceAction(room, 'IR', minorKey, 'GRANT_AUTONOMY').ok).toBe(true);
    expect(minor.conqueredBy).toBeNull();
    expect(minor.alignedWith).toBe('IR');

    // 2. Contested simultaneous rival conquest produces direct clash without corrupted double-owner
    minor.alignedWith = null;
    minor.occupierId = null;
    minor.occupationPct = 0;
    minor.garrisonPower = 35;
    ir.allies = [];
    us.allies = [];
    expect(
      queuePlayerOrder(room, 'IR', { kind: 'MINOR_NATION_OPERATION', targetMinorId: minorKey, minorOpType: 'CONQUER_ANNEX' }).ok
    ).toBe(true);
    expect(
      queuePlayerOrder(room, 'US', { kind: 'MINOR_NATION_OPERATION', targetMinorId: minorKey, minorOpType: 'CONQUER_ANNEX' }).ok
    ).toBe(true);
    resolveCurrentRound(room);
    expect(room.battles.some((b) => b.opTitleFa.includes('رقابت نظامی همزمان'))).toBe(true);
  });

  it('proposes AI UN resolutions for next PLANNING round, scopes vetoes, calibrates P5 veto rate & honors UN_VETO_PLEDGE', () => {
    const room = createNewRoomState('V7UN', 'UN Calib', 'p1', 'Abtin', DEFAULT_SETTINGS);
    room.phase = 'PLANNING';
    room.countries.RU.relations.IR = 60;
    room.countries.CN.relations.IR = 55;
    room.countries.US.relations.KP = -85;
    room.countries.KP.devastation = 45;
    room.countries.IR.gdpB = 2600;
    room.countries.IR.devastation = 5;

    // After resolveCurrentRound advances round 1 -> 2, AI proposes an ACTIVE resolution visible in PLANNING!
    resolveCurrentRound(room);
    expect(room.round).toBe(2);
    expect(room.resolutions.some((r) => r.status === 'ACTIVE')).toBe(true);

    // Non-vetoable General Assembly vs Vetoable Security Council
    expect(isVetoableResolution('CONDEMN_AGGRESSION')).toBe(false);
    expect(isVetoableResolution('OPEC_OIL_CUT')).toBe(false);
    expect(isVetoableResolution('ARMS_EMBARGO')).toBe(true);
    expect(isVetoableResolution('GLOBAL_SANCTION')).toBe(true);

    // UN_VETO_PLEDGE blocks US from vetoing BR's resolution
    room.countries.US.unVetoPledgesTo = { BR: room.round + 3 };
    room.countries.IL.relations.US = 80;
    const pledgedRes = {
      id: 'un-pledge-test',
      round: room.round,
      proposer: 'BR' as const,
      target: 'IL' as const,
      kind: 'GLOBAL_SANCTION' as const,
      committeeFa: 'شورای امنیت',
      titleFa: 'تحریم آزمایشی',
      effectSummaryFa: 'تست',
      votesYes: ['BR' as const],
      votesNo: [],
      votesAbstain: [],
      isSecurityCouncilVetoable: true,
      vetoedBy: null,
      vetoReasonFa: null,
      status: 'ACTIVE' as const,
    };
    castAIVotesOnResolution(room, pledgedRes);
    expect(pledgedRes.vetoedBy).not.toBe('US');

    // Statistical calibration: neutral resolution veto rate is far below old 90% bug
    let vetoCount = 0;
    const trials = 30;
    for (let i = 0; i < trials; i++) {
      for (const p5 of ['US', 'RU', 'CN', 'GB', 'FR'] as const) {
        room.countries[p5].lastVetoRound = 0;
        room.countries[p5].relations.KR = 0;
      }
      const res = {
        id: `un-cal-${i}`,
        round: 5,
        proposer: 'DE' as const,
        target: 'KR' as const,
        kind: 'ARMS_EMBARGO' as const,
        committeeFa: 'شورای امنیت',
        titleFa: 'تست کالیبراسیون',
        effectSummaryFa: 'تست',
        votesYes: ['DE' as const],
        votesNo: [],
        votesAbstain: [],
        isSecurityCouncilVetoable: true,
        vetoedBy: null,
        vetoReasonFa: null,
        status: 'ACTIVE' as const,
      };
      castAIVotesOnResolution(room, res);
      if ((res.status as string) === 'VETOED') vetoCount++;
    }
    expect(vetoCount).toBeLessThanOrEqual(Math.round(trials * 0.55));
  });

  it('emits live room:notify events & responds to sys:ping telemetry', async () => {
    const { httpServer, stopTicker } = createAppServer();
    await new Promise<void>((resolve) => httpServer.listen(0, '127.0.0.1', () => resolve()));
    const addr = httpServer.address();
    const port = typeof addr === 'object' && addr ? addr.port : 3998;
    const url = `http://127.0.0.1:${port}`;

    const c1 = ClientSocket(url, { transports: ['websocket'] });
    const c2 = ClientSocket(url, { transports: ['websocket'] });

    try {
      const createRes = await new Promise<{ ok: boolean; roomCode?: string }>((resolve) =>
        c1.emit(
          'lobby:create',
          { playerId: 'p1', playerName: 'Commander1', settings: { gameMode: 'MULTI', maxRounds: 20 } },
          resolve
        )
      );
      const code = createRes.roomCode!;
      await new Promise((r) => c2.emit('lobby:join', { roomCode: code, playerId: 'p2', playerName: 'Commander2' }, r));
      await new Promise((r) => c1.emit('lobby:select_role', { countryId: 'IR' }, r));
      await new Promise((r) => c2.emit('lobby:select_role', { countryId: 'TR' }, r));
      await new Promise((r) => c1.emit('lobby:start', r));

      const pingAck = await new Promise<{ serverTs: number; uptimeSec: number; activeRooms: number }>((resolve) =>
        c1.emit('sys:ping', Date.now(), resolve)
      );
      expect(pingAck.serverTs).toBeGreaterThan(0);
      expect(pingAck.activeRooms).toBeGreaterThanOrEqual(1);

      const notifyPromise = new Promise<{ kind: string; titleFa: string }>((resolve) => {
        c2.on('room:notify', (ev) => {
          if (ev.kind === 'CHAT_DIRECT') resolve(ev);
        });
      });
      c1.emit('game:send_chat', { channel: 'DIRECT', toCountry: 'TR', text: 'سلام همسایه!' });
      const ntf = await notifyPromise;
      expect(ntf.kind).toBe('CHAT_DIRECT');
    } finally {
      c1.disconnect();
      c2.disconnect();
      stopTicker();
      httpServer.close();
    }
  });

  it('synthesizes 23 clean click-free PCM sound buffers without NaN or clipping', () => {
    const report = sound.selfTestPcm();
    expect(report.count).toBe(23);
    expect(report.invalidIds).toEqual([]);
    expect(report.allValid).toBe(true);
  });
});

describe('WW3 v7.2.0 Full Audit, Security & Hybrid AI Diplomat Suite', () => {
  it('fixes OIL_PRODUCTION_PACT BOOST vs CUT, COERCIVE_PRESSURE $6B quota check, PEACE_TREATY refund & ADD_ELITE_ARMY f35a', () => {
    const room = createNewRoomState('v72-a', 'Room A', 'h1', 'Host', DEFAULT_SETTINGS);
    room.phase = 'PLANNING';
    const sa = room.countries.SA;
    const ru = room.countries.RU;
    sa.playerId = 'h1';
    ru.playerId = 'p2';
    sa.relations.RU = 40;
    ru.relations.SA = 40;
    sa.treasuryB = 200;
    const baseOil = room.market.oilPriceUsd;

    const boostReq = proposeStrategicRequest(room, 'SA', {
      targetCountry: 'RU',
      kind: 'OIL_PRODUCTION_PACT',
      leverage: 'DIPLOMATIC_INCENTIVE',
      oilDirection: 'BOOST',
    });
    expect(boostReq.ok).toBe(true);
    expect(boostReq.messageFa).toBeTruthy();
    const pendingBoost = room.strategicRequests.find((r) => r.from === 'SA' && r.to === 'RU' && r.kind === 'OIL_PRODUCTION_PACT');
    if (pendingBoost && pendingBoost.status === 'PENDING') {
      respondStrategicRequest(room, 'RU', pendingBoost.id, true);
    }
    expect(room.market.oilPriceUsd).toBeLessThan(baseOil);

    const cutOilBase = room.market.oilPriceUsd;
    const us = room.countries.US;
    us.relations.SA = 40;
    sa.relations.US = 40;
    const cutReq = proposeStrategicRequest(room, 'US', {
      targetCountry: 'SA',
      kind: 'OIL_PRODUCTION_PACT',
      leverage: 'DIPLOMATIC_INCENTIVE',
      oilDirection: 'CUT',
    });
    expect(cutReq.ok).toBe(true);
    const pendingCut = room.strategicRequests.find((r) => r.from === 'US' && r.to === 'SA' && r.kind === 'OIL_PRODUCTION_PACT');
    if (pendingCut && pendingCut.status === 'PENDING') {
      respondStrategicRequest(room, 'SA', pendingCut.id, true);
    }
    expect(room.market.oilPriceUsd).toBeGreaterThan(cutOilBase);

    // COERCIVE_PRESSURE with < $6B must NOT burn requestsSentToThisRound
    us.treasuryB = 4;
    const poorCoerce = proposeStrategicRequest(room, 'US', {
      targetCountry: 'EG',
      kind: 'IMPOSE_SANCTION',
      leverage: 'COERCIVE_PRESSURE',
      thirdCountry: 'IR',
    });
    expect(poorCoerce.ok).toBe(false);
    expect(us.requestsSentToThisRound || []).not.toContain('EG');

    // PEACE_TREATY refunds militaryOrdersUsedThisRound when cancelling queued strikes
    us.treasuryB = 500;
    us.oilReserve = 200;
    expect(
      queuePlayerOrder(room, 'US', {
        kind: 'MILITARY_OPERATION',
        targetCountry: 'IR',
        militaryType: 'AIR_SORTIE',
      }).ok
    ).toBe(true);
    expect(us.militaryOrdersUsedThisRound).toBe(1);
    const peaceOffer = {
      id: 'peace-test-1',
      round: room.round,
      from: 'US' as const,
      to: 'IR' as const,
      offerType: 'PEACE_TREATY' as const,
      amount: 1,
      priceB: 0,
      direction: 'PACT' as const,
      noteFa: 'پیمان صلح تست',
      status: 'PENDING' as const,
    };
    room.trades.push(peaceOffer);
    expect(executeAcceptedTrade(room, peaceOffer).ok).toBe(true);
    expect(us.militaryOrdersUsedThisRound).toBe(0);

    // ADD_ELITE_ARMY uses f35a cleanly (both US ownWeapons and non-origin fallback)
    const prevKey = process.env.CREATOR_SECRET_KEY;
    process.env.CREATOR_SECRET_KEY = 'secret-v72';
    try {
      const f35Before = us.weapons.f35a || 0;
      expect(
        applyCreatorCheat(room, {
          secretKey: 'secret-v72',
          targetCountry: 'US',
          action: 'ADD_ELITE_ARMY',
        }).ok
      ).toBe(true);
      expect(us.weapons.f35a).toBe(f35Before + 4);

      const brF35Before = room.countries.BR.weapons.f35a || 0;
      expect(
        applyCreatorCheat(room, {
          secretKey: 'secret-v72',
          targetCountry: 'BR',
          action: 'ADD_ELITE_ARMY',
        }).ok
      ).toBe(true);
      expect(room.countries.BR.weapons.f35a).toBe(brF35Before + 4);
      expect((room.countries.BR.weapons as Record<string, unknown>).f35).toBeUndefined();
    } finally {
      if (prevKey === undefined) delete process.env.CREATOR_SECRET_KEY;
      else process.env.CREATOR_SECRET_KEY = prevKey;
    }
  });

  it('enforces PLANNING && !isPaused guards, DEFENSE_NATO / TECH_SECURITY coalitions, MINOR_GOVERNANCE_SPECS & liberation/counter-salvo logs', () => {
    const room = createNewRoomState('v72-b', 'Room B', 'h1', 'Host', DEFAULT_SETTINGS);
    room.phase = 'PLANNING';
    room.isPaused = true;
    const cn = room.countries.CN;
    cn.treasuryB = 500;

    expect(instantProduceWeapon(room, 'CN', 'j20', 1).ok).toBe(false);
    expect(createCoalition(room, 'CN', 'تست توقف').ok).toBe(false);
    expect(executeSmartEconomicAction(room, 'CN', 'TRADE_CORRIDOR').ok).toBe(false);

    room.isPaused = false;
    const br = room.countries.BR;
    br.treasuryB = 500;
    expect(createCoalition(room, 'BR', 'سپر جنوب', 'DEFENSE_NATO').ok).toBe(true);
    const baseMil = computeCountryMilitary(br);
    const coalitionMil = computeCountryMilitary(br, room.coalitions);
    expect(coalitionMil.defenseScore).toBeGreaterThan(baseMil.defenseScore);
    expect(coalitionMil.interceptRate).toBeGreaterThan(baseMil.interceptRate);

    expect(leaveCoalition(room, 'BR').ok).toBe(true);
    expect(createCoalition(room, 'CN', 'پیمان فناوری', 'TECH_SECURITY').ok).toBe(true);
    const costBase = getUpgradeNextCost(cn, 'AEROSPACE', 'HARD');
    const costDiscount = getUpgradeNextCost(cn, 'AEROSPACE', 'HARD', room.coalitions);
    expect(costDiscount).toBeLessThan(costBase);

    // MINOR_GOVERNANCE_SPECS maxLevel=2
    const mnId = Object.keys(room.minorNations)[0];
    room.minorNations[mnId].conqueredBy = 'CN';
    room.minorNations[mnId].developmentLevel = 0;
    expect(executeMinorGovernanceAction(room, 'CN', mnId, 'DEVELOP_TERRITORY').ok).toBe(true);
    expect(executeMinorGovernanceAction(room, 'CN', mnId, 'DEVELOP_TERRITORY').ok).toBe(true);
    expect(room.minorNations[mnId].developmentLevel).toBe(MINOR_GOVERNANCE_SPECS.DEVELOP_TERRITORY.maxLevel);
    expect(executeMinorGovernanceAction(room, 'CN', mnId, 'DEVELOP_TERRITORY').ok).toBe(false);

    // LIBERATION_COUNTEROFFENSIVE updates replay/battles & COUNTER_SALVO skips unarmed defenders
    const ir = room.countries.IR;
    const il = room.countries.IL;
    ir.treasuryB = 300;
    ir.oilReserve = 200;
    ir.occupierId = 'IL';
    ir.integrityPct = 55;
    expect(
      queuePlayerOrder(room, 'IR', {
        kind: 'MILITARY_OPERATION',
        targetCountry: 'IL',
        militaryType: 'LIBERATION_COUNTEROFFENSIVE',
      }).ok
    ).toBe(true);
    il.treasuryB = 0;
    for (const k of Object.keys(il.weapons)) il.weapons[k] = 0;
    resolveCurrentRound(room);
    expect(room.lastRoundReplay.some((r) => r.kind === 'GROUND' && r.attackerId === 'IR' && r.defenderId === 'IL')).toBe(true);
    expect(room.battles.some((b) => b.attacker === 'IR' && b.defender === 'IL')).toBe(true);
  });

  it('hardens sessionSecret authentication, FOW enemy weapon/upgrade masking, and CREATOR_SECRET_KEY env requirement', async () => {
    const prevKey = process.env.CREATOR_SECRET_KEY;
    delete process.env.CREATOR_SECRET_KEY;
    try {
      expect(verifyCreatorKey('abtin')).toBe(false);
    } finally {
      if (prevKey !== undefined) process.env.CREATOR_SECRET_KEY = prevKey;
    }

    const room = createNewRoomState('v72-sec', 'Sec Room', 'p-a', 'PlayerA', DEFAULT_SETTINGS);
    room.players.push({
      id: 'p-b',
      name: 'PlayerB',
      countryId: 'US',
      isHost: false,
      isGM: false,
      connected: true,
      sessionSecret: 'secret-bbb',
    });
    room.players[0].countryId = 'IR';
    room.players[0].sessionSecret = 'secret-aaa';
    room.phase = 'PLANNING';
    const masked = sanitizeRoomForPlayer(room, 'p-a');
    expect(masked.players.every((p) => p.sessionSecret === undefined)).toBe(true);
    expect(masked.players.find((p) => p.countryId === 'IR')?.id).toBe('p-a');
    expect(masked.players.find((p) => p.countryId === 'US')?.id).not.toBe('p-b');
    expect(Object.keys(masked.countries.US.weapons).length).toBe(0);

    const { httpServer, stopTicker } = createAppServer();
    await new Promise<void>((resolve) => httpServer.listen(0, '127.0.0.1', () => resolve()));
    const addr = httpServer.address();
    const port = typeof addr === 'object' && addr ? addr.port : 3997;
    const url = `http://127.0.0.1:${port}`;
    const c1 = ClientSocket(url, { transports: ['websocket'] });
    const c2 = ClientSocket(url, { transports: ['websocket'] });

    try {
      const cRes = await new Promise<{ ok: boolean; roomCode?: string; sessionSecret?: string }>((resolve) =>
        c1.emit('lobby:create', { playerId: 'real-host', playerName: 'Host', settings: DEFAULT_SETTINGS }, resolve)
      );
      expect(cRes.ok).toBe(true);
      expect(cRes.sessionSecret).toBeTruthy();

      const spoofRes = await new Promise<{ ok: boolean; errorFa?: string }>((resolve) =>
        c2.emit(
          'lobby:join',
          { roomCode: cRes.roomCode!, playerId: 'real-host', playerName: 'Spoofer', sessionSecret: 'wrong-secret' },
          resolve
        )
      );
      expect(spoofRes.ok).toBe(false);
    } finally {
      c1.disconnect();
      c2.disconnect();
      stopTicker();
      httpServer.close();
    }
  });

  it('normalizes Persian text, enforces +/-8 AI chat cap without leaking dynamic keys, blocks bad AI pacts & emits proactive cables', async () => {
    expect(normalizeFaText('سلام، پیشنهاد\u200cهایی برای كاهش يورو داریم')).toBe(
      'سلام پیشنهاد هایی برای کاهش یورو داریم'
    );

    const room = createNewRoomState('v72-ai', 'AI Room', 'h1', 'Host', DEFAULT_SETTINGS);
    room.phase = 'PLANNING';
    const ir = room.countries.IR;
    const cn = room.countries.CN;
    ir.relations.CN = 20;
    cn.relations.IR = 20;

    // 10 positive messages must cap at +8 total monthly relation delta and store in chatRelDeltaByRound
    for (let i = 0; i < 10; i++) {
      processInteractiveAIChat(room, cn, ir, 'سلام پیشنهاد صلح و دوستی داریم');
    }
    expect(cn.relations.IR).toBeLessThanOrEqual(28);
    expect(cn.chatRelDeltaByRound?.IR).toBe(8);
    expect(Object.keys(cn).some((k) => k.startsWith('_chatRelRound_'))).toBe(false);

    // Invalid UN_VETO_PLEDGE from non-P5 or low-relation sender must NOT grant unVetoPledgesTo
    const de = room.countries.DE;
    de.relations.IR = 10;
    ir.relations.DE = 10;
    applyDiplomaticOutcomeGuardrails(room, de, ir, {
      replyText: 'پشتیبانی می‌کنیم',
      relationDelta: 2,
      intent: 'UN_VETO_PLEDGE',
    });
    expect(de.unVetoPledgesTo?.IR).toBeUndefined();

    // Invalid TRADE_OFFER when AI has insufficient oil reserve must NOT generate trade
    cn.oilReserve = 10;
    const guardTrade = applyDiplomaticOutcomeGuardrails(room, cn, ir, {
      replyText: 'پیشنهاد تجارت',
      relationDelta: 1,
      intent: 'TRADE_OFFER',
      tradeProposal: {
        offerType: 'OIL',
        direction: 'SELL',
        amount: 50,
        priceB: 25,
      },
    });
    expect(guardTrade.generatedTrade).toBeUndefined();

    // Offline LLM fallback responds cleanly even without API key
    const oldApiKey = process.env.AI_LLM_API_KEY;
    delete process.env.AI_LLM_API_KEY;
    try {
      const hybridRes = await generateHybridAIDiplomatReply(room, cn, ir, 'h1', 'سلام درباره نفت و اتحاد صحبت کنیم');
      expect(hybridRes.replyText).toContain('چین');
    } finally {
      if (oldApiKey !== undefined) process.env.AI_LLM_API_KEY = oldApiKey;
    }

    // Proactive AI cable triggers when human blockades Hormuz
    ir.playerId = 'h1';
    room.chokepoints.HORMUZ.status = 'BLOCKADED';
    const msgBefore = room.messages.length;
    emitProactiveAIDiplomaticCables(room);
    expect(room.messages.length).toBeGreaterThan(msgBefore);
  });

  it('preserves LOBBY combat stats safely, applies TECH_SECURITY constellation discount, matches DEVELOP_TERRITORY bonuses & restores offline strait/arms chat + BUY trades', () => {
    const room = createNewRoomState('v72-post', 'Audit Room', 'p-a', 'Host', DEFAULT_SETTINGS);
    room.phase = 'LOBBY';
    room.players.push({
      id: 'p-b',
      name: 'Guest',
      countryId: 'US',
      isHost: false,
      isGM: false,
      connected: true,
      sessionSecret: 'sec-b',
    });
    room.countries.US.playerId = 'p-b';
    room.players[0].countryId = 'IR';
    room.countries.IR.playerId = 'p-a';

    // LOBBY masking hides sessionSecret & other playerId while keeping real starting military stats
    const lobbyView = sanitizeRoomForPlayer(room, 'p-a');
    expect(lobbyView.players.every((p) => p.sessionSecret === undefined)).toBe(true);
    expect(lobbyView.players.find((p) => p.countryId === 'US')?.id).not.toBe('p-b');
    expect(lobbyView.countries.US.playerId).toBe('human');
    expect(Object.keys(lobbyView.countries.US.weapons).length).toBeGreaterThan(0);

    // PLANNING devastation rounding (step 10) on unscouted rival US keeps >= 35 peace cost threshold accurate
    room.phase = 'PLANNING';
    room.countries.US.devastation = 34;
    expect(sanitizeRoomForPlayer(room, 'p-a').countries.US.devastation).toBe(30);
    room.countries.US.devastation = 35;
    expect(sanitizeRoomForPlayer(room, 'p-a').countries.US.devastation).toBe(40);

    // TECH_SECURITY gives 10% discount on constellations too
    const ir = room.countries.IR;
    ir.upgrades.SPACE_ORBITAL = 5;
    const baseSatCost = getConstellationUpgradeInfo(ir, 'RECON_OPTICAL', room.settings.difficulty).costB;
    ir.treasuryB = 300;
    expect(createCoalition(room, 'IR', 'اتحاد فناوری تست', 'TECH_SECURITY').ok).toBe(true);
    const discountedSatCost = getConstellationUpgradeInfo(
      ir,
      'RECON_OPTICAL',
      room.settings.difficulty,
      room.coalitions
    ).costB;
    expect(discountedSatCost).toBeLessThan(baseSatCost);

    // DEVELOP_TERRITORY increases stability (+15) and approval (+3) matching MINOR_GOVERNANCE_SPECS
    const minorKey = Object.keys(room.minorNations)[0];
    const minor = room.minorNations[minorKey];
    minor.conqueredBy = 'IR';
    minor.stability = 50;
    ir.approval = 60;
    expect(executeMinorGovernanceAction(room, 'IR', minorKey, 'DEVELOP_TERRITORY').ok).toBe(true);
    expect(minor.stability).toBe(50 + MINOR_GOVERNANCE_SPECS.DEVELOP_TERRITORY.stabilityBonus);
    expect(ir.approval).toBe(60 + MINOR_GOVERNANCE_SPECS.DEVELOP_TERRITORY.approvalBonus);

    // Offline strait & weapons chat + BUY direction guardrail
    const straitReply = processInteractiveAIChat(room, room.countries.EG, ir, 'وضعیت تنگه سوئز چطوره؟');
    expect(straitReply.replyText).toContain('سوئز');
    const weaponsReply = processInteractiveAIChat(room, room.countries.RU, ir, 'میخوام جنگنده و موشک بخرم');
    expect(weaponsReply.replyText).toContain('تسلیحات');

    ir.oilReserve = 120;
    room.countries.DE.treasuryB = 120;
    const buyGuard = applyDiplomaticOutcomeGuardrails(room, room.countries.DE, ir, {
      replyText: 'پیشنهاد خرید نفت از شما ارسال شد.',
      relationDelta: 1,
      intent: 'TRADE_OFFER',
      tradeProposal: {
        offerType: 'OIL',
        direction: 'BUY',
        amount: 40,
        priceB: 20,
      },
    });
    expect(buyGuard.generatedTrade?.direction).toBe('BUY');
  });
});
