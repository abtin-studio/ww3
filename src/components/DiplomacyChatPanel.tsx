import React, { useEffect, useMemo, useState } from 'react';
import { ALL_COUNTRY_IDS } from '../../shared/realWorldData';
import {
  CoalitionDoctrine,
  CountryId,
  CountryState,
  GameRoomState,
  ResolutionKind,
} from '../../shared/types';
import { CountryFlag } from './CountryFlag';

export type ChatTargetSelection = CountryId | 'GLOBAL' | 'COALITION';

interface DiplomacyChatPanelProps {
  me?: CountryState | null;
  myCountryId?: CountryId | null;
  room: GameRoomState;
  isGM?: boolean;
  activeChatTarget?: ChatTargetSelection;
  onChangeChatTarget?: (target: ChatTargetSelection) => void;
  onSendChat: (
    channel: 'GLOBAL' | 'COALITION' | 'DIRECT' | 'GM_WHISPER',
    text: string,
    toCountry?: CountryId
  ) => void;
  onProposeResolution: (target: CountryId, kind: ResolutionKind) => void;
  onVoteResolution: (resolutionId: string, vote: 'YES' | 'NO' | 'ABSTAIN' | 'VETO') => void;
  onRespondTrade: (offerId: string, accept: boolean) => void;
  onRespondRequest: (requestId: string, accept: boolean) => void;
  onCreateCoalition: (nameFa: string, doctrine?: CoalitionDoctrine) => void;
  onJoinCoalition: (coalitionId: string) => void;
  onLeaveCoalition: () => void;
  onInviteCoalition?: (targetCountry: CountryId) => void;
  initialSubTab?: 'CHAT' | 'UN' | 'PACTS';
  unreadChatCount?: number;
  unreadUnCount?: number;
  unreadPactsCount?: number;
}

const DOCTRINE_LABELS: Record<CoalitionDoctrine, { title: string; bonus: string }> = {
  DEFENSE_NATO: { title: '🛡️ پیمان دفاع جمعی', bonus: '+۱۲٪ توان پدافند و رهگیری اعضا' },
  ECONOMIC_BLOC: { title: '💼 اتحادیه بازار مشترک', bonus: '+$۱۴B به ازای هر عضو برای ائتلاف' },
  ENERGY_CARTEL: { title: '🛢️ کارتل هماهنگ انرژی', bonus: '+۲۰٪ درآمد صادرات نفت و گاز اعضا' },
  TECH_SECURITY: { title: '🛰️ کنسرسیوم فناوری و فضا', bonus: '-۱۲٪ هزینه ارتقای فناوری و ماهواره' },
};

export const DiplomacyChatPanel: React.FC<DiplomacyChatPanelProps> = ({
  me: meProp,
  myCountryId,
  room,
  isGM = false,
  activeChatTarget,
  onChangeChatTarget,
  onSendChat,
  onProposeResolution,
  onVoteResolution,
  onRespondTrade,
  onRespondRequest,
  onCreateCoalition,
  onJoinCoalition,
  onLeaveCoalition,
  onInviteCoalition,
  initialSubTab = 'CHAT',
  unreadChatCount = 0,
  unreadUnCount = 0,
  unreadPactsCount = 0,
}) => {
  const me = meProp || (myCountryId ? room.countries[myCountryId] : null) || null;
  const [subTab, setSubTab] = useState<'CHAT' | 'UN' | 'PACTS'>(initialSubTab);
  const [localTarget, setLocalTarget] = useState<ChatTargetSelection>('GLOBAL');
  const currentTarget = activeChatTarget ?? localTarget;
  const setTarget = (t: ChatTargetSelection) => {
    setLocalTarget(t);
    onChangeChatTarget?.(t);
  };

  const [chatText, setChatText] = useState('');
  const [unKind, setUnKind] = useState<ResolutionKind>('GLOBAL_SANCTION');
  const [unTarget, setUnTarget] = useState<CountryId>(
    () => ALL_COUNTRY_IDS.find((id) => id !== me?.id && !room.countries[id]?.isEliminated) || 'US'
  );
  const [showUnArchive, setShowUnArchive] = useState(false);

  const [newCoalitionName, setNewCoalitionName] = useState('');
  const [newCoalitionDoctrine, setNewCoalitionDoctrine] = useState<CoalitionDoctrine>('DEFENSE_NATO');
  const [inviteTarget, setInviteTarget] = useState<CountryId>(
    () => ALL_COUNTRY_IDS.find((id) => id !== me?.id && !room.countries[id]?.coalitionId) || 'DE'
  );

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  useEffect(() => {
    if (activeChatTarget && activeChatTarget !== 'GLOBAL' && activeChatTarget !== 'COALITION') {
      setSubTab('CHAT');
    }
  }, [activeChatTarget]);

  const channel: 'GLOBAL' | 'COALITION' | 'DIRECT' | 'GM_WHISPER' =
    currentTarget === 'GLOBAL'
      ? 'GLOBAL'
      : currentTarget === 'COALITION'
      ? 'COALITION'
      : isGM
      ? 'GM_WHISPER'
      : 'DIRECT';
  const toCountry: CountryId | undefined =
    currentTarget !== 'GLOBAL' && currentTarget !== 'COALITION' ? currentTarget : undefined;

  const visibleMessages = useMemo(() => {
    return (room.messages || []).filter((m) => {
      if (m.channel === 'GLOBAL') return channel === 'GLOBAL';
      if (m.channel === 'COALITION') return channel === 'COALITION' && m.coalitionId === me?.coalitionId;
      if (m.channel === 'GM_WHISPER') {
        return channel === 'GM_WHISPER' || (channel === 'DIRECT' && (m.toCountry === me?.id || isGM));
      }
      if (channel === 'DIRECT' && me && toCountry) {
        return (
          (m.fromCountry === me.id && m.toCountry === toCountry) ||
          (m.fromCountry === toCountry && m.toCountry === me.id)
        );
      }
      return false;
    });
  }, [room.messages, channel, toCountry, me, isGM]);

  const activeResolutions = useMemo(
    () => (room.resolutions || []).filter((r) => r.status === 'ACTIVE'),
    [room.resolutions]
  );
  const archiveResolutions = useMemo(
    () => (room.resolutions || []).filter((r) => r.status !== 'ACTIVE'),
    [room.resolutions]
  );

  const p5Members = useMemo(
    () => Object.values(room.countries).filter((c) => c.isUNVetoMember),
    [room.countries]
  );

  const pendingTradesForMe = useMemo(
    () => (room.trades || []).filter((t) => me && t.to === me.id && t.status === 'PENDING'),
    [room.trades, me]
  );
  const pendingRequestsForMe = useMemo(
    () => (room.strategicRequests || []).filter((r) => me && r.to === me.id && r.status === 'PENDING'),
    [room.strategicRequests, me]
  );

  const quickCables = [
    'سلام، پیشنهاد پیمان تجارت آزاد گمرکی دارم',
    'در شورای امنیت قطعنامه علیه دشمن را وتو نکنید',
    'وضعیت فعلی تنگه و قیمت نفت را هماهنگ کنیم',
    'دعوت به پیوستن به ائتلاف استراتژیک',
    'پیشنهاد آتش‌بس و معاهده صلح دارم',
  ];

  const handleSend = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!chatText.trim()) return;
    onSendChat(channel, chatText.trim(), toCountry);
    setChatText('');
  };

  return (
    <div className="glass-panel rounded-2xl p-3.5 sm:p-4 text-slate-100 flex flex-col h-full space-y-3" dir="rtl">
      {/* Main Sub-Tabs with Live Unread Badges */}
      <div className="grid grid-cols-3 gap-1 bg-slate-950/80 p-1 rounded-xl border border-slate-800">
        <button
          type="button"
          onClick={() => setSubTab('CHAT')}
          className={`relative py-1.5 rounded-lg text-[11px] font-extrabold transition ${
            subTab === 'CHAT' ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/50' : 'text-slate-400'
          }`}
        >
          💬 گفتگو و مذاکره
          {unreadChatCount > 0 && (
            <span className="mr-1 px-1.5 py-0.2 rounded-full bg-rose-500 text-white text-[9px]">{unreadChatCount}</span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setSubTab('UN')}
          className={`relative py-1.5 rounded-lg text-[11px] font-extrabold transition ${
            subTab === 'UN' ? 'bg-amber-500/20 text-amber-200 border border-amber-400/50' : 'text-slate-400'
          }`}
        >
          🏛️ سازمان ملل ({activeResolutions.length})
          {unreadUnCount > 0 && (
            <span className="mr-1 px-1.5 py-0.2 rounded-full bg-amber-500 text-slate-950 text-[9px]">{unreadUnCount}</span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setSubTab('PACTS')}
          className={`relative py-1.5 rounded-lg text-[11px] font-extrabold transition ${
            subTab === 'PACTS' ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/50' : 'text-slate-400'
          }`}
        >
          🤝 پیمان‌ها و ائتلاف
          {(pendingTradesForMe.length + pendingRequestsForMe.length + unreadPactsCount) > 0 && (
            <span className="mr-1 px-1.5 py-0.2 rounded-full bg-emerald-500 text-slate-950 text-[9px]">
              {pendingTradesForMe.length + pendingRequestsForMe.length + unreadPactsCount}
            </span>
          )}
        </button>
      </div>

      {/* SUBTAB 1: DIPLOMATIC & AI INTERACTIVE CHAT */}
      {subTab === 'CHAT' && (
        <div className="flex-1 flex flex-col min-h-0 space-y-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTarget('GLOBAL')}
              className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border ${
                currentTarget === 'GLOBAL'
                  ? 'bg-cyan-950 border-cyan-400 text-cyan-200'
                  : 'bg-slate-900 border-slate-800 text-slate-400'
              }`}
            >
              🌍 مجمع عمومی
            </button>
            <button
              type="button"
              disabled={!me?.coalitionId}
              onClick={() => setTarget('COALITION')}
              className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border disabled:opacity-40 ${
                currentTarget === 'COALITION'
                  ? 'bg-cyan-950 border-cyan-400 text-cyan-200'
                  : 'bg-slate-900 border-slate-800 text-slate-400'
              }`}
            >
              🛡️ ائتلاف من
            </button>
            <select
              value={toCountry || ''}
              onChange={(e) => setTarget((e.target.value as CountryId) || 'GLOBAL')}
              className={`flex-1 min-w-[140px] bg-slate-950 border rounded-lg px-2 py-1 text-[11px] text-white ${
                toCountry ? 'border-cyan-400' : 'border-slate-700'
              }`}
            >
              <option value="">🔒 انتخاب سفیر برای خط مستقیم...</option>
              {Object.values(room.countries)
                .filter((c) => c.id !== me?.id && !c.isEliminated)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nameFa} {c.playerId === null ? '(هوش مصنوعی)' : `(${c.playerName})`}
                  </option>
                ))}
            </select>
          </div>

          {toCountry && room.countries[toCountry]?.playerId === null && (
            <div className="flex flex-wrap gap-1">
              {quickCables.map((cable, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setChatText(cable)}
                  className="px-2 py-0.5 rounded-md bg-slate-900 hover:bg-slate-800 border border-slate-700/80 text-[9px] text-cyan-200"
                >
                  ⚡ {cable}
                </button>
              ))}
            </div>
          )}

          {/* Chat Feed */}
          <div className="flex-1 min-h-[220px] max-h-[340px] overflow-y-auto space-y-2 p-2.5 rounded-xl bg-slate-950/75 border border-slate-800/80">
            {visibleMessages.length === 0 ? (
              <div className="text-center text-[11px] text-slate-500 py-10">
                هنوز پیامی در این کانال ردوبدل نشده است. با سفرای کشورها یا هوش مصنوعی مستقیماً مذاکره کنید!
              </div>
            ) : (
              visibleMessages.map((m) => {
                const isMine = me && m.fromCountry === me.id;
                return (
                  <div key={m.id} className={`flex flex-col ${isMine ? 'items-start' : 'items-end'}`}>
                    <div
                      className={`max-w-[88%] rounded-xl px-3 py-2 text-[11px] border ${
                        isMine
                          ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-50'
                          : m.channel === 'GM_WHISPER'
                          ? 'bg-amber-950/60 border-amber-400/50 text-amber-100'
                          : 'bg-slate-900 border-slate-700/80 text-slate-100'
                      }`}
                    >
                      <div className="text-[9px] font-bold text-cyan-300 mb-0.5">{m.fromName}</div>
                      <div className="leading-relaxed">{m.text}</div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <form onSubmit={handleSend} className="flex gap-1.5">
            <input
              type="text"
              value={chatText}
              onChange={(e) => setChatText(e.target.value)}
              placeholder={
                toCountry
                  ? 'یادداشت رسمی دیپلماتیک یا درخواست معامله بنویسید...'
                  : 'پیام خود را بنویسید...'
              }
              className="flex-1 bg-slate-950 border border-slate-700 focus:border-cyan-400 rounded-xl px-3 py-2 text-xs text-white outline-none"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-xs font-extrabold text-slate-950"
            >
              ارسال
            </button>
          </form>
        </div>
      )}

      {/* SUBTAB 2: PRESTIGIOUS UNITED NATIONS CHAMBER & ARCHIVE */}
      {subTab === 'UN' && (
        <div className="flex-1 overflow-y-auto space-y-3 pr-0.5">
          <div className="rounded-xl bg-gradient-to-l from-slate-900 via-[#0a1930] to-slate-900 border border-amber-500/35 p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-amber-200">🏛️ تالار شورای امنیت و مجمع عمومی سازمان ملل</span>
              <span className="text-[10px] text-slate-400">۵ عضو دائم با حق وتو</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {p5Members.map((p5) => {
                const cooledDown = (p5.lastVetoRound || 0) >= room.round - 1 && (p5.lastVetoRound || 0) > 0;
                return (
                  <div
                    key={p5.id}
                    className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border text-[10px] ${
                      cooledDown
                        ? 'bg-amber-950/40 border-amber-500/40 text-amber-200'
                        : 'bg-slate-950/80 border-slate-700 text-slate-200'
                    }`}
                  >
                    <CountryFlag countryId={p5.id} size="xs" />
                    <span className="font-bold">{p5.nameFa}</span>
                    {cooledDown && <span className="text-[9px] text-amber-300">(تازه وتو کرده)</span>}
                  </div>
                );
              })}
            </div>
          </div>

          {me && !me.isEliminated && (
            <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3 space-y-2">
              <div className="text-xs font-extrabold text-cyan-200">📜 ثبت پیش‌نویس قطعنامه جدید</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                <select
                  value={unKind}
                  onChange={(e) => setUnKind(e.target.value as ResolutionKind)}
                  className="bg-slate-950 border border-slate-700 rounded-lg px-2 py-1.5 text-[11px] text-white"
                >
                  <option value="GLOBAL_SANCTION">🚫 تحریم اقتصادی (شورای امنیت — قابل وتو)</option>
                  <option value="ARMS_EMBARGO">🎖️ تحریم تسلیحاتی +۳۵٪ هزینه (قابل وتو)</option>
                  <option value="IAEA_INSPECTION">☢️ بازرسی اتمی IAEA (شورای امنیت — قابل وتو)</option>
                  <option value="CONDEMN_AGGRESSION">📢 محکومیت تجاوز (مجمع عمومی — بدون وتو)</option>
                  <option value="CEASEFIRE_DEMAND">🕊️ طرح آتش‌بس -۱۸ تنش (بدون وتو)</option>
                  <option value="OPEC_OIL_CUT">🛢️ کاهش سهمیه نفت +$22 (بدون وتو)</option>
                  <option value="OPEC_OIL_BOOST">📉 افزایش عرضه نفت -$18 (بدون وتو)</option>
                  <option value="EMERGENCY_AID_PACKAGE">🏥 بسته امداد $45B برای هدف (بدون وتو)</option>
                </select>
                <select
                  value={unTarget}
                  onChange={(e) => setUnTarget(e.target.value as CountryId)}
                  className="bg-slate-950 border border-slate-700 rounded-lg px-2 py-1.5 text-[11px] text-white"
                >
                  {Object.values(room.countries)
                    .filter((c) => !c.isEliminated)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        هدف/محور: {c.nameFa}
                      </option>
                    ))}
                </select>
              </div>
              <button
                type="button"
                onClick={() => onProposeResolution(unTarget, unKind)}
                className="w-full py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-xs font-extrabold text-slate-950"
              >
                طرح در صحن علنی سازمان ملل
              </button>
            </div>
          )}

          <div className="space-y-2">
            <div className="text-xs font-extrabold text-white">🗳️ دستور کار فعال ماه جاری ({activeResolutions.length})</div>
            {activeResolutions.length === 0 ? (
              <div className="rounded-xl bg-slate-900/50 border border-slate-800 p-4 text-center text-[11px] text-slate-400">
                در حال حاضر قطعنامه فعالی در صحن علنی وجود ندارد.
              </div>
            ) : (
              activeResolutions.map((res) => {
                const vetoable =
                  res.isSecurityCouncilVetoable ??
                  (res.kind === 'GLOBAL_SANCTION' || res.kind === 'IAEA_INSPECTION' || res.kind === 'ARMS_EMBARGO');
                const myVoteYes = me && res.votesYes.includes(me.id);
                const myVoteNo = me && res.votesNo.includes(me.id);
                const myVoteAbs = me && (res.votesAbstain || []).includes(me.id);
                const totalVotes = Math.max(1, res.votesYes.length + res.votesNo.length + (res.votesAbstain?.length || 0));
                const yesPct = Math.round((res.votesYes.length / totalVotes) * 100);
                const noPct = Math.round((res.votesNo.length / totalVotes) * 100);

                return (
                  <div key={res.id} className="rounded-xl bg-slate-900/90 border border-cyan-500/35 p-3 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="px-2 py-0.5 rounded bg-slate-800 text-[9px] font-bold text-cyan-300">
                            {res.committeeFa}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded text-[9px] font-bold ${
                              vetoable
                                ? 'bg-rose-950/70 border border-rose-500/40 text-rose-200'
                                : 'bg-emerald-950/70 border border-emerald-500/40 text-emerald-200'
                            }`}
                          >
                            {vetoable ? '🔒 قابل وتو در شورا' : '🌐 اکثریت مجمع (بدون وتو)'}
                          </span>
                        </div>
                        <div className="text-xs font-extrabold text-white mt-1">{res.titleFa}</div>
                        <div className="text-[10px] text-slate-300 mt-0.5">{res.effectSummaryFa}</div>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-[10px] font-mono">
                        <span className="text-emerald-300">موافق: {res.votesYes.length}</span>
                        <span className="text-slate-400">ممتنع: {res.votesAbstain?.length || 0}</span>
                        <span className="text-rose-300">مخالف: {res.votesNo.length}</span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden flex">
                        <div className="bg-emerald-500 h-full" style={{ width: `${yesPct}%` }} />
                        <div className="bg-rose-500 h-full" style={{ width: `${noPct}%` }} />
                      </div>
                    </div>

                    {me && !me.isEliminated && (
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => onVoteResolution(res.id, 'YES')}
                          className={`flex-1 py-1.5 rounded-lg text-[10px] font-extrabold border ${
                            myVoteYes
                              ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                              : 'bg-emerald-950/60 border-emerald-500/40 text-emerald-200 hover:bg-emerald-900'
                          }`}
                        >
                          ✅ رای موافق
                        </button>
                        <button
                          type="button"
                          onClick={() => onVoteResolution(res.id, 'ABSTAIN')}
                          className={`px-3 py-1.5 rounded-lg text-[10px] font-bold border ${
                            myVoteAbs
                              ? 'bg-slate-600 text-white border-slate-400'
                              : 'bg-slate-950 border-slate-700 text-slate-300'
                          }`}
                        >
                          ⚪ ممتنع
                        </button>
                        <button
                          type="button"
                          onClick={() => onVoteResolution(res.id, 'NO')}
                          className={`flex-1 py-1.5 rounded-lg text-[10px] font-extrabold border ${
                            myVoteNo
                              ? 'bg-rose-500 text-white border-rose-400'
                              : 'bg-rose-950/60 border-rose-500/40 text-rose-200 hover:bg-rose-900'
                          }`}
                        >
                          ❌ رای مخالف
                        </button>
                        {me.isUNVetoMember && vetoable && (
                          <button
                            type="button"
                            onClick={() => onVoteResolution(res.id, 'VETO')}
                            className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-slate-950 text-[10px] font-black"
                          >
                            🛑 وتو!
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {archiveResolutions.length > 0 && (
            <div className="pt-1">
              <button
                type="button"
                onClick={() => setShowUnArchive((s) => !s)}
                className="text-[11px] font-bold text-cyan-300 hover:text-cyan-200 underline"
              >
                {showUnArchive ? 'بستن آرشیو مصوبات پیشین ▲' : `مشاهده آرشیو مصوبات و وتوهای پیشین (${archiveResolutions.length}) ▼`}
              </button>
              {showUnArchive && (
                <div className="mt-2 space-y-1.5 max-h-56 overflow-y-auto">
                  {archiveResolutions.slice(0, 15).map((r) => (
                    <div
                      key={r.id}
                      className="p-2.5 rounded-xl bg-slate-950/85 border border-slate-800 text-[10px] space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-white">{r.titleFa}</span>
                        <span
                          className={`px-2 py-0.5 rounded font-extrabold shrink-0 ${
                            r.status === 'PASSED'
                              ? 'bg-emerald-950 text-emerald-300'
                              : r.status === 'VETOED'
                              ? 'bg-rose-950 text-rose-300'
                              : 'bg-slate-800 text-slate-300'
                          }`}
                        >
                          {r.status === 'PASSED' ? '✅ تصویب شد' : r.status === 'VETOED' ? '🛑 وتو شد' : '❌ رد شد'}
                        </span>
                      </div>
                      <div className="text-slate-400">
                        ماه {r.round} · موافق {r.votesYes.length} / مخالف {r.votesNo.length}
                        {r.vetoReasonFa ? ` · ${r.vetoReasonFa}` : ''}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* SUBTAB 3: INCOMING REQUESTS, TRADES & COALITIONS */}
      {subTab === 'PACTS' && (
        <div className="flex-1 overflow-y-auto space-y-3 pr-0.5">
          {pendingRequestsForMe.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-xs font-extrabold text-amber-200">📜 درخواست‌های رسمی منتظر پاسخ ({pendingRequestsForMe.length})</div>
              {pendingRequestsForMe.map((r) => (
                <div key={r.id} className="p-2.5 rounded-xl bg-amber-950/35 border border-amber-500/40 space-y-2 text-[11px]">
                  <div className="font-bold text-white">{r.summaryFa}</div>
                  {r.offeredCashB > 0 && <div className="text-[10px] text-emerald-300">مشوق مالی: +${r.offeredCashB}B</div>}
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => onRespondRequest(r.id, true)}
                      className="flex-1 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold"
                    >
                      پذیرش ✓
                    </button>
                    <button
                      type="button"
                      onClick={() => onRespondRequest(r.id, false)}
                      className="flex-1 py-1 rounded-lg bg-rose-700 hover:bg-rose-600 text-white font-bold"
                    >
                      رد ✕
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {pendingTradesForMe.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-xs font-extrabold text-cyan-200">💼 قراردادهای تجاری و معاهدات پیشنهادی ({pendingTradesForMe.length})</div>
              {pendingTradesForMe.map((t) => (
                <div key={t.id} className="p-2.5 rounded-xl bg-cyan-950/35 border border-cyan-500/40 space-y-2 text-[11px]">
                  <div className="font-bold text-white">
                    از {room.countries[t.from]?.nameFa}: {t.noteFa}
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => onRespondTrade(t.id, true)}
                      className="flex-1 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold"
                    >
                      امضا و پذیرش ✓
                    </button>
                    <button
                      type="button"
                      onClick={() => onRespondTrade(t.id, false)}
                      className="flex-1 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold"
                    >
                      رد ✕
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3 space-y-2.5">
            <div className="text-xs font-extrabold text-emerald-200">🛡️ پیمان‌ها و ائتلاف‌های جهانی</div>

            {me && !me.coalitionId && (
              <div className="space-y-2 p-2.5 rounded-xl bg-slate-950/80 border border-slate-800">
                <div className="text-[11px] font-bold text-white">تاسیس ائتلاف جدید ($20B)</div>
                <input
                  type="text"
                  value={newCoalitionName}
                  onChange={(e) => setNewCoalitionName(e.target.value)}
                  placeholder="نام ائتلاف (مثلاً پیمان سپهر اوراسیا)..."
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                />
                <div className="grid grid-cols-2 gap-1">
                  {(Object.keys(DOCTRINE_LABELS) as CoalitionDoctrine[]).map((doc) => (
                    <button
                      key={doc}
                      type="button"
                      onClick={() => setNewCoalitionDoctrine(doc)}
                      className={`p-1.5 rounded-lg border text-right ${
                        newCoalitionDoctrine === doc
                          ? 'bg-emerald-500/20 border-emerald-400 text-emerald-100'
                          : 'bg-slate-900 border-slate-800 text-slate-400'
                      }`}
                    >
                      <div className="text-[10px] font-bold">{DOCTRINE_LABELS[doc].title}</div>
                      <div className="text-[9px] opacity-80">{DOCTRINE_LABELS[doc].bonus}</div>
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  disabled={!newCoalitionName.trim() || me.treasuryB < 20}
                  onClick={() => {
                    onCreateCoalition(newCoalitionName.trim(), newCoalitionDoctrine);
                    setNewCoalitionName('');
                  }}
                  className="w-full py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-xs font-extrabold text-white"
                >
                  تاسیس ائتلاف
                </button>
              </div>
            )}

            {me?.coalitionId && room.coalitions[me.coalitionId] && (
              <div className="p-2.5 rounded-xl bg-emerald-950/35 border border-emerald-500/40 space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs font-extrabold text-emerald-200">
                      {room.coalitions[me.coalitionId].nameFa}
                    </div>
                    <div className="text-[10px] text-emerald-100/80">
                      {DOCTRINE_LABELS[room.coalitions[me.coalitionId].doctrine || 'DEFENSE_NATO'].title} —{' '}
                      {DOCTRINE_LABELS[room.coalitions[me.coalitionId].doctrine || 'DEFENSE_NATO'].bonus}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onLeaveCoalition}
                    className="px-2 py-1 rounded-lg bg-rose-950 hover:bg-rose-900 border border-rose-500/40 text-[10px] text-rose-200"
                  >
                    خروج
                  </button>
                </div>
                {onInviteCoalition && (
                  <div className="flex gap-1.5">
                    <select
                      value={inviteTarget}
                      onChange={(e) => setInviteTarget(e.target.value as CountryId)}
                      className="flex-1 bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-[11px]"
                    >
                      {Object.values(room.countries)
                        .filter((c) => !c.isEliminated && c.coalitionId !== me.coalitionId)
                        .map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.nameFa} (رابطه: {c.relations[me.id] ?? 0})
                          </option>
                        ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => onInviteCoalition(inviteTarget)}
                      className="px-3 py-1 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-[11px] font-bold text-slate-950"
                    >
                      دعوت رسمی
                    </button>
                  </div>
                )}
              </div>
            )}

            <div className="space-y-1.5">
              {Object.values(room.coalitions).map((coal) => {
                const isMember = me && coal.members.includes(me.id);
                const docInfo = DOCTRINE_LABELS[coal.doctrine || 'DEFENSE_NATO'];
                return (
                  <div
                    key={coal.id}
                    className="p-2.5 rounded-xl bg-slate-950/75 border border-slate-800 flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="text-xs font-extrabold text-white">{coal.nameFa}</div>
                      <div className="text-[10px] text-cyan-300">{docInfo.title}</div>
                      <div className="text-[10px] text-slate-400 mt-0.5">
                        اعضا ({coal.members.length}): {coal.members.map((id) => room.countries[id]?.nameFa).join('، ')}
                      </div>
                    </div>
                    {me && !isMember && !me.coalitionId && (
                      <button
                        type="button"
                        onClick={() => onJoinCoalition(coal.id)}
                        className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-[10px] font-bold text-white shrink-0"
                      >
                        پیوستن
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
