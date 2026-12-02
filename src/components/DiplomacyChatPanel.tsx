import React, { useEffect, useState } from 'react';
import {
  Send,
  Globe,
  Lock,
  Check,
  X,
  Scale,
  Shield,
  Plus,
  LogOut,
  FileText,
  MessageSquare,
  Handshake,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { WEAPONS_CATALOG } from '../../shared/realWorldData';
import { CoalitionDoctrine, CountryId, GameRoomState, ResolutionKind } from '../../shared/types';
import { sound } from '../utils/sound';
import { CountryFlag } from './CountryFlag';

export type ChatTargetSelection = CountryId | 'GLOBAL' | 'COALITION';

const COALITION_DOCTRINE_LABELS: Record<CoalitionDoctrine, { titleFa: string; descFa: string }> = {
  DEFENSE_NATO: {
    titleFa: '🛡️ پیمان دفاع جمعی (سپر نظامی)',
    descFa: '+۱۵٪ قدرت دفاعی مشترک و +۱۰٪ رهگیری پدافندی اعضا',
  },
  ECONOMIC_BLOC: {
    titleFa: '💹 بلوک بازار مشترک (رشد اقتصادی)',
    descFa: '+$۱۲B درآمد تجاری ماهانه و ۲۰٪ سپر مقاومت تحریمی',
  },
  ENERGY_CARTEL: {
    titleFa: '🛢️ کارتل انرژی و اوپک‌پلاس',
    descFa: '+۲۰٪ درآمد صادرات نفت/گاز برای اعضای صادرکننده',
  },
  TECH_SECURITY: {
    titleFa: '🛰️ اتحاد فناوری، فضا و اطلاعات',
    descFa: '۱۰٪ تخفیف هزینه ارتقای تمام دکترین‌های ملی و فضایی',
  },
};

interface DiplomacyChatPanelProps {
  room: GameRoomState;
  myCountryId: CountryId | null;
  isGM: boolean;
  initialSubTab?: 'CHAT' | 'UN' | 'PACTS';
  activeChatTarget: ChatTargetSelection;
  onChangeChatTarget: (target: ChatTargetSelection) => void;
  unreadChatCount?: number;
  unreadUnCount?: number;
  unreadPactsCount?: number;
  aiTypingCountries?: CountryId[];
  onSendChat: (
    channel: 'GLOBAL' | 'COALITION' | 'DIRECT' | 'GM_WHISPER',
    text: string,
    toCountry?: CountryId
  ) => void;
  onRespondTrade: (offerId: string, accept: boolean) => void;
  onRespondRequest: (requestId: string, accept: boolean) => void;
  onVoteResolution: (resolutionId: string, vote: 'YES' | 'NO' | 'ABSTAIN' | 'VETO') => void;
  onProposeResolution: (target: CountryId, kind: ResolutionKind) => void;
  onCreateCoalition: (nameFa: string, doctrine?: CoalitionDoctrine) => void;
  onInviteCoalition?: (targetCountry: CountryId) => void;
  onJoinCoalition: (coalitionId: string) => void;
  onLeaveCoalition: () => void;
}

const QUICK_CABLES = [
  '🤝 سلام؛ پیشنهاد صلح، دوستی و بهبود روابط دوجانبه داریم.',
  '⚠️ هشدار راهبردی: فوراً تحرکات و تحریم‌ها علیه ما را متوقف کنید!',
  '🛢️ آماده قرارداد دوجانبه نفت، غذا و تسلیحات هستیم.',
  '🛡️ اعضای ائتلاف! برای رای‌گیری شورای امنیت هماهنگ شوید.',
];

export const DiplomacyChatPanel: React.FC<DiplomacyChatPanelProps> = ({
  room,
  myCountryId,
  isGM,
  initialSubTab,
  activeChatTarget,
  onChangeChatTarget,
  unreadChatCount = 0,
  unreadUnCount = 0,
  unreadPactsCount = 0,
  aiTypingCountries = [],
  onSendChat,
  onRespondTrade,
  onRespondRequest,
  onVoteResolution,
  onProposeResolution,
  onCreateCoalition,
  onInviteCoalition,
  onJoinCoalition,
  onLeaveCoalition,
}) => {
  const [subView, setSubView] = useState<'CHAT' | 'PACTS' | 'UN'>(initialSubTab || 'CHAT');
  const [text, setText] = useState('');
  const [newCoalitionName, setNewCoalitionName] = useState('');
  const [newCoalitionDoctrine, setNewCoalitionDoctrine] = useState<CoalitionDoctrine>('DEFENSE_NATO');
  const [inviteTargetId, setInviteTargetId] = useState<CountryId>('DE');
  const [unProposeTarget, setUnProposeTarget] = useState<CountryId>('RU');
  const [unProposeKind, setUnProposeKind] = useState<ResolutionKind>('GLOBAL_SANCTION');
  const [showArchive, setShowArchive] = useState(false);

  useEffect(() => {
    if (initialSubTab) {
      setSubView(initialSubTab);
    }
  }, [initialSubTab]);

  const me = myCountryId ? room.countries[myCountryId] : null;
  const myCoalition = me?.coalitionId ? room.coalitions[me.coalitionId] : null;

  useEffect(() => {
    if (activeChatTarget === 'COALITION' && !myCoalition) {
      onChangeChatTarget('GLOBAL');
    }
  }, [activeChatTarget, myCoalition, onChangeChatTarget]);

  const coalitionInvites = me
    ? Object.values(room.coalitions).filter(
        (c) => c.invited?.includes(me.id) && !c.members.includes(me.id)
      )
    : [];

  const incomingRequests = (room.strategicRequests || []).filter(
    (r) => r.status === 'PENDING' && r.to === myCountryId
  );
  const incomingTrades = room.trades.filter(
    (t) => t.status === 'PENDING' && t.to === myCountryId
  );
  const recentTrades = room.trades.slice(0, 5);
  const activeResolutions = room.resolutions.filter((r) => r.status === 'ACTIVE');
  const archivedResolutions = room.resolutions.filter((r) => r.status !== 'ACTIVE');
  const p5Members = Object.values(room.countries).filter((c) => c.isUNVetoMember && !c.isEliminated);
  const pendingPactsTotal = incomingRequests.length + incomingTrades.length + coalitionInvites.length;
  const invitableCountries = Object.values(room.countries).filter(
    (c) => c.id !== myCountryId && !c.isEliminated && !myCoalition?.members.includes(c.id)
  );

  useEffect(() => {
    if (invitableCountries.length > 0 && !invitableCountries.some((c) => c.id === inviteTargetId)) {
      setInviteTargetId(invitableCountries[0].id);
    }
  }, [invitableCountries, inviteTargetId]);

  const filteredMessages = room.messages.filter((m) => {
    if (activeChatTarget === 'GLOBAL') {
      return (
        m.channel === 'GLOBAL' ||
        (m.channel === 'GM_WHISPER' && (isGM || m.toCountry === myCountryId))
      );
    }
    if (activeChatTarget === 'COALITION') {
      return m.channel === 'COALITION' && m.coalitionId === myCoalition?.id;
    }
    if (isGM) {
      return m.fromCountry === activeChatTarget || m.toCountry === activeChatTarget;
    }
    return (
      m.channel !== 'GLOBAL' &&
      m.channel !== 'COALITION' &&
      m.channel !== 'GM_WHISPER' &&
      ((m.fromCountry === myCountryId && m.toCountry === activeChatTarget) ||
        (m.fromCountry === activeChatTarget && m.toCountry === myCountryId))
    );
  });

  const dispatchMessage = (msgText: string) => {
    if (!msgText.trim()) return;
    sound.playClick();
    if (activeChatTarget === 'GLOBAL') {
      onSendChat('GLOBAL', msgText);
    } else if (activeChatTarget === 'COALITION') {
      onSendChat('COALITION', msgText);
    } else if (isGM) {
      onSendChat('GM_WHISPER', msgText, activeChatTarget);
    } else {
      onSendChat('DIRECT', msgText, activeChatTarget);
    }
  };

  const submitMsg = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    dispatchMessage(text);
    setText('');
  };

  return (
    <div className="space-y-3.5 animate-panel-in">
      {/* 3 Sub-Tabs: Messenger / Pacts & Coalitions / UN Chamber */}
      <div className="grid grid-cols-3 gap-1.5 glass-panel p-1.5 rounded-2xl text-xs sm:text-sm font-black">
        <button
          type="button"
          onClick={() => {
            sound.playTabSwitch();
            setSubView('CHAT');
          }}
          className={`py-2.5 px-2 rounded-xl flex items-center justify-center gap-1.5 relative transition ${
            subView === 'CHAT'
              ? 'bg-cyan-500 text-slate-950 shadow'
              : 'text-slate-300 hover:bg-slate-800/70'
          }`}
        >
          <MessageSquare className="w-4 h-4 shrink-0" />
          <span>پیام‌رسان</span>
          {unreadChatCount > 0 && subView !== 'CHAT' && (
            <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-mono">
              {unreadChatCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            sound.playTabSwitch();
            setSubView('PACTS');
          }}
          className={`py-2.5 px-2 rounded-xl flex items-center justify-center gap-1.5 relative transition ${
            subView === 'PACTS'
              ? 'bg-emerald-500 text-slate-950 shadow'
              : 'text-slate-300 hover:bg-slate-800/70'
          }`}
        >
          <Handshake className="w-4 h-4 shrink-0" />
          <span>پیمان‌ها ({pendingPactsTotal})</span>
          {(unreadPactsCount > 0 || pendingPactsTotal > 0) && subView !== 'PACTS' && (
            <span className="px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-mono">
              {pendingPactsTotal || unreadPactsCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            sound.playTabSwitch();
            setSubView('UN');
          }}
          className={`py-2.5 px-2 rounded-xl flex items-center justify-center gap-1.5 relative transition ${
            subView === 'UN'
              ? 'bg-amber-400 text-slate-950 shadow'
              : 'text-slate-300 hover:bg-slate-800/70'
          }`}
        >
          <Scale className="w-4 h-4 shrink-0" />
          <span>شورای امنیت ({activeResolutions.length})</span>
          {(unreadUnCount > 0 || activeResolutions.length > 0) && subView !== 'UN' && (
            <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-mono">
              {unreadUnCount || activeResolutions.length}
            </span>
          )}
        </button>
      </div>

      {/* Quick Action Alert strip if viewing CHAT while trades/requests/UN need attention */}
      {subView === 'CHAT' && pendingPactsTotal > 0 && (
        <button
          type="button"
          onClick={() => {
            sound.playTabSwitch();
            setSubView('PACTS');
          }}
          className="w-full p-2.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/45 text-amber-200 text-xs sm:text-sm font-bold flex items-center justify-between"
        >
          <span>📨 {pendingPactsTotal} درخواست راهبردی، دعوت ائتلاف یا معاهده منتظر پاسخ شماست</span>
          <span className="underline">مشاهده ←</span>
        </button>
      )}

      {/* =====================================================================
          SUB-VIEW: PACTS, REQUESTS, TRADES & COALITIONS
      ===================================================================== */}
      {subView === 'PACTS' && (
        <div className="space-y-3.5 animate-card-pop">
          {/* Coalition Invites Banner */}
          {coalitionInvites.map((inv) => (
            <div
              key={inv.id}
              className="p-3.5 rounded-2xl bg-indigo-500/20 border border-indigo-400/50 flex items-center justify-between gap-2 text-xs sm:text-sm"
            >
              <div className="space-y-0.5">
                <div className="font-bold text-indigo-100">
                  🛡️ دعوت‌نامه رسمی برای پیوستن به «{inv.nameFa}» دریافت شده است!
                </div>
                {inv.doctrine && COALITION_DOCTRINE_LABELS[inv.doctrine] && (
                  <div className="text-xs text-indigo-200/90">
                    {COALITION_DOCTRINE_LABELS[inv.doctrine].titleFa}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  sound.playDiplomacy();
                  onJoinCoalition(inv.id);
                }}
                className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs sm:text-sm shrink-0"
              >
                پذیرش عضویت
              </button>
            </div>
          ))}

          {/* Incoming Smart Strategic Requests from Players */}
          {incomingRequests.length > 0 && (
            <div className="bg-amber-950/35 border border-amber-400/45 rounded-2xl p-3.5 space-y-2.5">
              <h3 className="text-xs sm:text-sm font-black text-amber-300 flex items-center gap-1.5">
                <FileText className="w-4 h-4" />
                درخواست‌های راهبردی روی میز فرماندهی شما ({incomingRequests.length})
              </h3>
              {incomingRequests.map((req) => {
                const sender = room.countries[req.from];
                return (
                  <div
                    key={req.id}
                    className="p-3 rounded-xl bg-[#07101e] border border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs sm:text-sm"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <CountryFlag countryId={sender.id} size="sm" />
                        <span className="font-black text-white">از سوی {sender.nameFa}:</span>
                        <span
                          className={`px-2 py-0.5 rounded text-xs font-bold ${
                            req.leverage === 'COERCIVE_PRESSURE'
                              ? 'bg-rose-500/20 text-rose-300'
                              : 'bg-emerald-500/20 text-emerald-300'
                          }`}
                        >
                          {req.leverage === 'COERCIVE_PRESSURE'
                            ? '⚠️ همراه با فشار نظامی'
                            : req.offeredCashB > 0
                            ? `🤝 مشوق مالی: +$${req.offeredCashB}B`
                            : '🤝 پیشنهاد دیپلماتیک'}
                        </span>
                      </div>
                      <div className="text-slate-200 font-bold mt-1">{req.summaryFa}</div>
                    </div>
                    <div className="flex gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          sound.playDiplomacy();
                          onRespondRequest(req.id, true);
                        }}
                        className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs sm:text-sm flex items-center gap-1"
                      >
                        <Check className="w-4 h-4" /> موافقت و اجرا
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          sound.playClick();
                          onRespondRequest(req.id, false);
                        }}
                        className="px-3.5 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 font-bold text-xs sm:text-sm flex items-center gap-1"
                      >
                        <X className="w-4 h-4" /> رد درخواست
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Coalitions Hub & Doctrine Creation */}
          {me && !me.isEliminated && (
            <div className="glass-card rounded-2xl p-3.5 space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="text-xs sm:text-sm font-black text-cyan-300 flex items-center gap-1.5">
                  <Shield className="w-4 h-4" />
                  {myCoalition
                    ? `ائتلاف شما: «${myCoalition.nameFa}»`
                    : 'ائتلاف‌های منطقه‌ای و جهانی'}
                </div>
                {myCoalition && (
                  <button
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      onLeaveCoalition();
                    }}
                    className="px-3 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 text-rose-300 text-xs font-bold flex items-center gap-1"
                  >
                    <LogOut className="w-3.5 h-3.5" /> خروج از ائتلاف
                  </button>
                )}
              </div>

              {/* Invite Member Control if in a coalition */}
              {myCoalition && onInviteCoalition && invitableCountries.length > 0 && (
                <div className="p-2.5 rounded-xl bg-[#060c18] border border-cyan-500/30 flex flex-wrap items-center gap-2 text-xs sm:text-sm">
                  <span className="font-bold text-cyan-200">دعوت عضو جدید:</span>
                  <select
                    value={inviteTargetId}
                    onChange={(e) => setInviteTargetId(e.target.value as CountryId)}
                    className="flex-1 min-w-[140px] px-2.5 py-1.5 rounded-lg bg-[#050a14] border border-slate-700 text-white text-xs sm:text-sm"
                  >
                    {invitableCountries.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nameFa}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      sound.playTreatySigned();
                      onInviteCoalition(inviteTargetId);
                    }}
                    className="px-3.5 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-xs sm:text-sm"
                  >
                    ارسال دعوت‌نامه
                  </button>
                </div>
              )}

              <div className="space-y-2">
                {Object.values(room.coalitions).length === 0 ? (
                  <div className="text-xs text-slate-400 text-center py-2">
                    هنوز ائتلافی تأسیس نشده است. می‌توانید اولین ائتلاف استراتژیک را پایه‌گذاری کنید.
                  </div>
                ) : (
                  Object.values(room.coalitions).map((coal) => {
                    const isMember = coal.members.includes(me.id);
                    const docInfo = coal.doctrine ? COALITION_DOCTRINE_LABELS[coal.doctrine] : null;
                    return (
                      <div
                        key={coal.id}
                        className="p-3 rounded-xl bg-[#060c18] border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs sm:text-sm"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-black text-white">{coal.nameFa}</span>
                            {docInfo && (
                              <span className="px-2 py-0.5 rounded-md bg-indigo-500/20 border border-indigo-500/35 text-indigo-200 text-xs font-bold">
                                {docInfo.titleFa}
                              </span>
                            )}
                          </div>
                          {docInfo && (
                            <div className="text-xs text-slate-400">{docInfo.descFa}</div>
                          )}
                          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                            {coal.members.map((mId) => (
                              <span
                                key={mId}
                                className="px-2 py-0.5 rounded bg-slate-800 text-xs text-slate-200 flex items-center gap-1"
                              >
                                <CountryFlag countryId={mId} size="xs" />
                                {room.countries[mId]?.nameFa}
                              </span>
                            ))}
                          </div>
                        </div>
                        {!isMember ? (
                          <button
                            type="button"
                            onClick={() => {
                              sound.playDiplomacy();
                              onJoinCoalition(coal.id);
                            }}
                            className="px-3.5 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-xs sm:text-sm shrink-0"
                          >
                            پیوستن
                          </button>
                        ) : (
                          <span className="text-emerald-300 font-bold text-xs shrink-0">عضو رسمی ✓</span>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              {/* Create Coalition with Doctrine Selector */}
              {!myCoalition && (
                <div className="space-y-2.5 pt-2.5 border-t border-slate-800">
                  <div className="text-xs sm:text-sm font-black text-emerald-300">
                    ➕ تأسیس ائتلاف جدید با دکترین تخصصی ($25B):
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {(Object.keys(COALITION_DOCTRINE_LABELS) as CoalitionDoctrine[]).map((doc) => {
                      const info = COALITION_DOCTRINE_LABELS[doc];
                      return (
                        <button
                          key={doc}
                          type="button"
                          onClick={() => {
                            sound.playTabSwitch();
                            setNewCoalitionDoctrine(doc);
                          }}
                          className={`p-2.5 rounded-xl border text-right transition ${
                            newCoalitionDoctrine === doc
                              ? 'bg-emerald-500/20 border-emerald-400 text-emerald-100'
                              : 'bg-[#050a14] border-slate-800 text-slate-300 hover:border-slate-600'
                          }`}
                        >
                          <div className="text-xs sm:text-sm font-black">{info.titleFa}</div>
                          <div className="text-[11px] opacity-80 mt-0.5">{info.descFa}</div>
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      maxLength={32}
                      value={newCoalitionName}
                      onChange={(e) => setNewCoalitionName(e.target.value)}
                      placeholder="نام ائتلاف جدید..."
                      className="flex-1 px-3 py-2.5 rounded-xl bg-[#050a14] border border-slate-700 text-xs sm:text-sm text-white"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newCoalitionName.trim()) return;
                        sound.playTreatySigned();
                        onCreateCoalition(newCoalitionName, newCoalitionDoctrine);
                        setNewCoalitionName('');
                      }}
                      className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs sm:text-sm flex items-center gap-1 shrink-0"
                    >
                      <Plus className="w-4 h-4" /> تاسیس ($25B)
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Incoming Trade & Peace Contracts */}
          {incomingTrades.length > 0 && (
            <div className="bg-emerald-950/30 border border-emerald-500/40 rounded-2xl p-3.5 space-y-2.5">
              <h3 className="text-xs sm:text-sm font-black text-emerald-300">
                📨 قراردادها و معاهدات منتظر امضای شما ({incomingTrades.length})
              </h3>
              {incomingTrades.map((tr) => {
                const sender = room.countries[tr.from];
                const wName = tr.weaponId ? WEAPONS_CATALOG[tr.weaponId]?.nameFa : '';
                return (
                  <div
                    key={tr.id}
                    className="p-3 rounded-xl bg-[#07101e] border border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs sm:text-sm"
                  >
                    <div className="flex items-center gap-2 flex-wrap">
                      <CountryFlag countryId={sender.id} size="sm" />
                      <span className="font-bold text-white">از طرف {sender.nameFa}:</span>
                      <span className="text-slate-200">
                        {tr.offerType === 'PEACE_TREATY'
                          ? `🕊️ پیشنهاد پیمان صلح و آتش‌بس ۳ ماهه (+$${tr.priceB}B)`
                          : tr.offerType === 'SECRET_DEFENSE_PACT'
                          ? `🕵️ پیمان دفاعی محرمانه پشت‌پرده (+$${tr.priceB}B)`
                          : tr.offerType === 'ALLIANCE'
                          ? `🤝 پیشنهاد پیمان دفاعی مشترک (+$${tr.priceB}B)`
                          : tr.offerType === 'ECONOMIC_FREE_TRADE'
                          ? `💹 موافقت‌نامه تجارت آزاد ($${tr.priceB}B)`
                          : tr.offerType === 'RESEARCH_PACT'
                          ? `🔬 پیمان تحقیق و توسعه مشترک ($${tr.priceB}B)`
                          : tr.offerType === 'WEAPON'
                          ? `${tr.direction === 'SELL' ? 'فروش' : 'خرید'} ${tr.amount}× «${wName}» ($${tr.priceB}B)`
                          : `${tr.direction === 'SELL' ? 'فروش' : 'خرید'} ${tr.amount} واحد ${tr.offerType} ($${tr.priceB}B)`}
                      </span>
                    </div>
                    <div className="flex gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          sound.playTreatySigned();
                          onRespondTrade(tr.id, true);
                        }}
                        className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs sm:text-sm flex items-center gap-1"
                      >
                        <Check className="w-4 h-4" /> امضا
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          sound.playClick();
                          onRespondTrade(tr.id, false);
                        }}
                        className="px-3.5 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 font-bold text-xs sm:text-sm flex items-center gap-1"
                      >
                        <X className="w-4 h-4" /> رد
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {recentTrades.length > 0 && (
            <div className="glass-card rounded-2xl p-3.5 space-y-2">
              <h4 className="text-xs sm:text-sm font-bold text-slate-300">📜 آخرین سوابق معاهدات و درخواست‌ها</h4>
              {recentTrades.map((t) => (
                <div
                  key={t.id}
                  className="px-3 py-2 rounded-xl bg-[#060c18] border border-slate-800/80 flex items-center justify-between gap-2 text-xs sm:text-sm"
                >
                  <span className="text-slate-300 flex items-center gap-1.5 flex-wrap">
                    <CountryFlag countryId={t.from} size="xs" /> ← <CountryFlag countryId={t.to} size="xs" />:{' '}
                    {t.responseReasonFa || `پیشنهاد ${t.offerType} ($${t.priceB}B)`}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded font-bold text-xs shrink-0 ${
                      t.status === 'ACCEPTED'
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : t.status === 'REJECTED'
                        ? 'bg-rose-500/20 text-rose-300'
                        : 'bg-amber-500/20 text-amber-300'
                    }`}
                  >
                    {t.status === 'ACCEPTED' ? 'امضا شد' : t.status === 'REJECTED' ? 'رد شد' : 'در انتظار'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          SUB-VIEW: PRESTIGIOUS UN SECURITY COUNCIL & GENERAL ASSEMBLY CHAMBER
      ===================================================================== */}
      {subView === 'UN' && (
        <div className="space-y-3.5 animate-card-pop">
          {/* P5 Security Council Permanent Members Header */}
          <div className="glass-card border-amber-500/35 rounded-2xl p-3.5 space-y-2.5">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h3 className="text-sm sm:text-base font-black text-amber-300 flex items-center gap-2">
                <Scale className="w-5 h-5" />
                تالار رسمی سازمان ملل و شورای امنیت
              </h3>
              <span className="px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-400/35 text-xs font-bold text-amber-200">
                نفت جهانی: ${room.market.oilPriceUsd}
              </span>
            </div>
            <div className="flex items-center gap-2 flex-wrap text-xs text-slate-300">
              <span className="font-bold text-amber-200">اعضای دائم دارای حق وتو (P5):</span>
              {p5Members.map((p5) => (
                <span
                  key={p5.id}
                  className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-[#060c18] border border-amber-500/25 font-bold"
                >
                  <CountryFlag countryId={p5.id} size="xs" />
                  {p5.nameFa}
                </span>
              ))}
            </div>

            {/* Quick Propose Resolution Bar + OPEC+ */}
            {me && !me.isEliminated && (
              <div className="pt-2.5 border-t border-slate-800 space-y-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <select
                    value={unProposeKind}
                    onChange={(e) => setUnProposeKind(e.target.value as ResolutionKind)}
                    className="sm:col-span-2 px-3 py-2 rounded-xl bg-[#050a14] border border-slate-700 text-white text-xs sm:text-sm font-bold"
                  >
                    <option value="GLOBAL_SANCTION">⚖️ تحریم اقتصادی شورای امنیت (قابل وتو)</option>
                    <option value="ARMS_EMBARGO">🔫 تحریم بین‌المللی تسلیحات (شورای امنیت — قابل وتو)</option>
                    <option value="CEASEFIRE_DEMAND">🕊️ قطعنامه آتش‌بس و کاهش تنش (بدون وتو)</option>
                    <option value="IAEA_INSPECTION">☢️ بازرسی هسته‌ای آژانس IAEA (قابل وتو)</option>
                    <option value="CONDEMN_AGGRESSION">🚨 محکومیت تجاوز نظامی (مجمع عمومی — بدون وتو)</option>
                    <option value="EMERGENCY_AID_PACKAGE">🏥 بسته بازسازی $45B سازمان ملل (بدون وتو)</option>
                    <option value="OPEC_OIL_CUT">🛢️ اجلاس اوپک+: افزایش قیمت نفت (+$22) (بدون وتو)</option>
                    <option value="OPEC_OIL_BOOST">📉 آژانس انرژی: کاهش قیمت نفت (-$18) (بدون وتو)</option>
                  </select>
                  <select
                    value={unProposeTarget}
                    onChange={(e) => setUnProposeTarget(e.target.value as CountryId)}
                    className="px-3 py-2 rounded-xl bg-[#050a14] border border-slate-700 text-white text-xs sm:text-sm font-bold"
                  >
                    {Object.values(room.countries)
                      .filter((c) => !c.isEliminated)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          هدف: {c.nameFa}
                        </option>
                      ))}
                  </select>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    sound.playUNGavel();
                    onProposeResolution(unProposeTarget, unProposeKind);
                  }}
                  className="w-full py-2.5 rounded-xl bg-gradient-to-l from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-slate-950 font-black text-xs sm:text-sm shadow"
                >
                  🏛️ ثبت و طرح رسمی قطعنامه در صحن سازمان ملل
                </button>
              </div>
            )}
          </div>

          {/* Active Resolutions Voting List */}
          <div className="glass-card border-amber-500/30 rounded-2xl p-3.5 space-y-2.5">
            <h4 className="text-xs sm:text-sm font-black text-amber-300">
              🗳️ قطعنامه‌های در حال رأی‌گیری ({activeResolutions.length})
            </h4>
            {activeResolutions.length === 0 ? (
              <div className="p-4 rounded-xl bg-[#060c18] border border-slate-800 text-xs sm:text-sm text-slate-400 text-center">
                در حال حاضر قطعنامه فعالی در صحن علنی وجود ندارد. از بالا قطعنامه جدید ثبت کنید.
              </div>
            ) : (
              activeResolutions.map((res) => {
                const vetoEligible =
                  res.isSecurityCouncilVetoable ??
                  (res.kind === 'GLOBAL_SANCTION' ||
                    res.kind === 'ARMS_EMBARGO' ||
                    res.kind === 'IAEA_INSPECTION');
                const canVeto = Boolean(me?.isUNVetoMember) && vetoEligible;
                const p5Protectors = vetoEligible
                  ? Object.values(room.countries).filter(
                      (c) =>
                        c.isUNVetoMember &&
                        !c.isEliminated &&
                        c.id !== res.proposer &&
                        (c.id === res.target || c.allies.includes(res.target))
                    )
                  : [];

                return (
                  <div
                    key={res.id}
                    className="p-3.5 rounded-2xl bg-[#060c18] border border-slate-800 space-y-2.5 text-xs sm:text-sm"
                  >
                    <div className="flex items-start justify-between flex-wrap gap-2">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-bold text-amber-300">{res.committeeFa}</span>
                          <span
                            className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                              vetoEligible
                                ? 'bg-rose-500/15 border border-rose-500/35 text-rose-200'
                                : 'bg-emerald-500/15 border border-emerald-500/35 text-emerald-200'
                            }`}
                          >
                            {vetoEligible ? 'شورای امنیت • قابل وتو P5' : 'مجمع عمومی • بدون حق وتو'}
                          </span>
                        </div>
                        <div className="font-black text-white text-sm">{res.titleFa}</div>
                        <div className="text-xs text-slate-300">{res.effectSummaryFa}</div>
                      </div>
                      <CountryFlag countryId={res.target} size="md" />
                    </div>

                    {/* Voter Breakdown with Flags */}
                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300">
                      <span className="text-emerald-300 font-bold flex items-center gap-1 flex-wrap">
                        👍 موافق ({res.votesYes.length}):
                        {res.votesYes.map((vid) => (
                          <CountryFlag key={vid} countryId={vid} size="xs" />
                        ))}
                      </span>
                      <span className="text-rose-300 font-bold flex items-center gap-1 flex-wrap">
                        👎 مخالف ({res.votesNo.length}):
                        {res.votesNo.map((vid) => (
                          <CountryFlag key={vid} countryId={vid} size="xs" />
                        ))}
                      </span>
                      {res.votesAbstain && res.votesAbstain.length > 0 && (
                        <span className="text-slate-400 font-bold flex items-center gap-1 flex-wrap">
                          ⚪ ممتنع ({res.votesAbstain.length}):
                          {res.votesAbstain.map((vid) => (
                            <CountryFlag key={vid} countryId={vid} size="xs" />
                          ))}
                        </span>
                      )}
                    </div>

                    {p5Protectors.length > 0 && (
                      <div className="text-xs text-rose-300 bg-rose-950/30 border border-rose-500/30 px-2.5 py-1 rounded-lg">
                        ⚠️ احتمال وتو توسط: {p5Protectors.map((p) => p.nameFa).join('، ')}
                      </div>
                    )}

                    {me && !me.isEliminated && (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            sound.playClick();
                            onVoteResolution(res.id, 'YES');
                          }}
                          className={`px-3 py-1.5 rounded-xl border font-bold text-xs sm:text-sm ${
                            res.votesYes.includes(me.id)
                              ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                              : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                          }`}
                        >
                          👍 موافق
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            sound.playClick();
                            onVoteResolution(res.id, 'NO');
                          }}
                          className={`px-3 py-1.5 rounded-xl border font-bold text-xs sm:text-sm ${
                            res.votesNo.includes(me.id)
                              ? 'bg-rose-500 text-white border-rose-400'
                              : 'bg-slate-800 text-slate-300 border-slate-700'
                          }`}
                        >
                          👎 مخالف
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            sound.playClick();
                            onVoteResolution(res.id, 'ABSTAIN');
                          }}
                          className={`px-3 py-1.5 rounded-xl border font-bold text-xs sm:text-sm ${
                            res.votesAbstain?.includes(me.id)
                              ? 'bg-amber-400 text-slate-950 border-amber-300'
                              : 'bg-slate-800 text-slate-300 border-slate-700'
                          }`}
                        >
                          ⚪ ممتنع
                        </button>
                        {canVeto && (
                          <button
                            type="button"
                            onClick={() => {
                              sound.playVetoStamp();
                              onVoteResolution(res.id, 'VETO');
                            }}
                            className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-black text-xs sm:text-sm"
                          >
                            🛑 وتوی فوری (P5)
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Collapsible UN Resolution Archive (Passed / Failed / Vetoed with reasons) */}
          {archivedResolutions.length > 0 && (
            <div className="glass-card rounded-2xl p-3 space-y-2">
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  setShowArchive((v) => !v);
                }}
                className="w-full flex items-center justify-between text-xs sm:text-sm font-black text-slate-200"
              >
                <span>📚 آرشیو قطعنامه‌ها و سوابق وتو ({archivedResolutions.length})</span>
                {showArchive ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
              {showArchive && (
                <div className="space-y-2 pt-2 border-t border-slate-800">
                  {archivedResolutions.slice(0, 12).map((res) => (
                    <div
                      key={res.id}
                      className="p-2.5 rounded-xl bg-[#060c18] border border-slate-800 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="font-bold text-white flex items-center gap-1.5">
                          <CountryFlag countryId={res.target} size="xs" />
                          {res.titleFa}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded font-black text-[11px] ${
                            res.status === 'PASSED'
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : res.status === 'VETOED'
                              ? 'bg-rose-500/20 text-rose-300'
                              : 'bg-slate-700 text-slate-300'
                          }`}
                        >
                          {res.status === 'PASSED'
                            ? '✓ تصویب و اجرا شد'
                            : res.status === 'VETOED'
                            ? `🛑 وتو توسط ${res.vetoedBy ? room.countries[res.vetoedBy]?.nameFa : 'P5'}`
                            : 'رد شد (عدم حدنصاب)'}
                        </span>
                      </div>
                      {res.vetoReasonFa && (
                        <div className="text-rose-200/90 text-[11px]">دلیل: {res.vetoReasonFa}</div>
                      )}
                      <div className="text-[11px] text-slate-400">
                        ماه {res.round} • موافق: {res.votesYes.length} • مخالف: {res.votesNo.length}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          SUB-VIEW: DIPLOMATIC MESSENGER (LIVE MULTI-CHANNEL CHAT)
      ===================================================================== */}
      {subView === 'CHAT' && (
        <div className="glass-panel rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-3 min-h-[380px] animate-card-pop">
        <div className="border-b md:border-b-0 md:border-l border-slate-800 p-2.5 space-y-1.5 max-h-[160px] md:max-h-[420px] overflow-y-auto bg-[#060c18]">
          <button
            type="button"
            onClick={() => {
              sound.playClick();
              onChangeChatTarget('GLOBAL');
            }}
            className={`w-full px-3 py-2 rounded-xl text-right text-xs font-bold flex items-center gap-2 ${
              activeChatTarget === 'GLOBAL'
                ? 'bg-emerald-500/20 border border-emerald-500/40 text-emerald-200'
                : 'text-slate-300 hover:bg-slate-800/60'
            }`}
          >
            <Globe className="w-4 h-4 text-emerald-400 shrink-0" />
            مجمع عمومی سازمان ملل
          </button>

          {myCoalition && (
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                onChangeChatTarget('COALITION');
              }}
              className={`w-full px-3 py-2 rounded-xl text-right text-xs font-bold flex items-center gap-2 ${
                activeChatTarget === 'COALITION'
                  ? 'bg-purple-500/20 border border-purple-500/40 text-purple-200'
                  : 'text-slate-300 hover:bg-slate-800/60'
              }`}
            >
              <Shield className="w-4 h-4 text-purple-400 shrink-0" />
              اتاق ائتلاف ({myCoalition.members.length})
            </button>
          )}

          <div className="text-[10px] font-bold text-slate-500 px-2 pt-1.5">
            🔒 خط مستقیم با کشورها:
          </div>

          {Object.values(room.countries)
            .filter((c) => c.id !== myCountryId && !c.isEliminated)
            .map((c) => {
              const relScore = me ? me.relations[c.id] ?? 0 : 0;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    onChangeChatTarget(c.id);
                  }}
                  className={`w-full px-2.5 py-2 rounded-xl text-right text-xs flex items-center justify-between gap-1 ${
                    activeChatTarget === c.id
                      ? 'bg-cyan-500/20 border border-cyan-500/40 text-white font-bold'
                      : 'text-slate-300 hover:bg-slate-800/60'
                  }`}
                >
                  <span className="truncate flex items-center gap-1.5">
                    <CountryFlag countryId={c.id} size="sm" /> {c.nameFa}
                  </span>
                  <span
                    className={`font-mono text-[10px] shrink-0 ${
                      relScore >= 25
                        ? 'text-emerald-400'
                        : relScore <= -25
                        ? 'text-rose-400'
                        : 'text-slate-400'
                    }`}
                  >
                    {relScore > 0 ? `+${relScore}` : relScore}
                  </span>
                </button>
              );
            })}
        </div>

        <div className="md:col-span-2 flex flex-col justify-between h-[350px] md:h-[420px]">
          <div className="px-4 py-2.5 border-b border-slate-800 bg-[#07101f] flex items-center justify-between text-xs">
            {activeChatTarget === 'GLOBAL' ? (
              <span className="font-bold text-emerald-300 flex items-center gap-1.5">
                <Globe className="w-4 h-4" /> تالار رسمی سازمان ملل (عمومی)
              </span>
            ) : activeChatTarget === 'COALITION' ? (
              <span className="font-bold text-purple-300 flex items-center gap-1.5">
                <Shield className="w-4 h-4" /> اتاق اعضای «{myCoalition?.nameFa}»
              </span>
            ) : (
              <span className="font-bold text-cyan-300 flex items-center gap-1.5">
                <Lock className="w-4 h-4" /> خط مستقیم با{' '}
                <CountryFlag countryId={activeChatTarget} size="sm" /> {room.countries[activeChatTarget]?.nameFa}
              </span>
            )}
          </div>

          <div className="flex-1 p-3 overflow-y-auto space-y-2">
            {filteredMessages.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400 text-center px-4 leading-relaxed">
                💡 با ارسال پیام دوستانه رابطه را تقویت کنید، یا از روی نقشه «درخواست راهبردی» رسمی ارسال نمایید.
              </div>
            ) : (
              filteredMessages.map((m) => {
                const mine =
                  (isGM && m.fromCountry === 'GM') ||
                  (!isGM && m.fromCountry === myCountryId);
                return (
                  <div
                    key={m.id}
                    className={`flex flex-col ${mine ? 'items-start' : 'items-end'}`}
                  >
                    <div
                      className={`max-w-[86%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed ${
                        m.channel === 'GM_WHISPER'
                          ? 'bg-amber-500/20 border border-amber-400/50 text-amber-100'
                          : mine
                          ? 'bg-emerald-500/20 border border-emerald-500/35 text-slate-100'
                          : 'bg-[#101c34] border border-slate-700 text-slate-200'
                      }`}
                    >
                      <div className="text-[10px] font-bold text-cyan-300 mb-0.5 flex items-center gap-1.5">
                        {m.fromCountry !== 'GM' && <CountryFlag countryId={m.fromCountry} size="sm" />}
                        <span>{m.fromName}</span>
                      </div>
                      <p>{m.text}</p>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {activeChatTarget !== 'GLOBAL' &&
            activeChatTarget !== 'COALITION' &&
            aiTypingCountries.includes(activeChatTarget) && (
              <div className="px-3 py-1.5 border-t border-cyan-500/20 bg-cyan-950/25 flex items-center gap-2 text-[11px] text-cyan-300">
                <span className="inline-flex gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-bounce" />
                  <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-bounce [animation-delay:150ms]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-bounce [animation-delay:300ms]" />
                </span>
                <span>
                  در حال تنظیم پاسخ دیپلماتیک از وزارت خارجه {room.countries[activeChatTarget]?.nameFa || ''}...
                </span>
              </div>
            )}

          <div className="px-2.5 py-1.5 border-t border-slate-800/80 bg-[#060c18] flex gap-1.5 overflow-x-auto text-[10px]">
            {QUICK_CABLES.map((cbl, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => dispatchMessage(cbl)}
                className="px-2.5 py-1 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-slate-200 whitespace-nowrap shrink-0"
              >
                {cbl.slice(0, 28)}...
              </button>
            ))}
          </div>

          <form onSubmit={submitMsg} className="p-2.5 border-t border-slate-800 flex gap-2">
            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={
                activeChatTarget === 'GLOBAL'
                  ? 'صدور بیانیه رسمی در مجمع عمومی...'
                  : activeChatTarget === 'COALITION'
                  ? 'پیام محرمانه به اعضای ائتلاف...'
                  : 'ارسال پیام دیپلماتیک...'
              }
              className="flex-1 px-3 py-2.5 rounded-xl bg-[#050a14] border border-slate-700 focus:border-emerald-400 focus:outline-none text-xs sm:text-sm text-white"
            />
            <button
              type="submit"
              className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs sm:text-sm flex items-center gap-1"
            >
              <Send className="w-4 h-4" />
              ارسال
            </button>
          </form>
        </div>
      </div>
      )}
    </div>
  );
};
