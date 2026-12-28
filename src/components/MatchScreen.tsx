import React, { useEffect, useState, useRef } from 'react';
import { ChevronLeft, Volume2, VolumeX, Handshake, HeartCrack, Check, Lock } from 'lucide-react';
import { PlayerAvatar, OpponentAvatar, CoinIcon, getReactionMoods, type ReactionState } from './Avatars';
import { formatStr, type Translations } from '../i18n';
import type { MatchActiveState, Move } from '../types';

interface MatchScreenProps {
  t: Translations;
  match: MatchActiveState;
  playerHandle: string;
  soundOn: boolean;
  onToggleSound: () => void;
  onLeave: () => void;
  onMove: (move: Move) => void;
}

const PAYOFFS: Record<'CC' | 'BC' | 'CB' | 'BB', [number, number]> = {
  CC: [3, 3],
  BC: [5, 0],
  CB: [0, 5],
  BB: [1, 1]
};

export const MatchScreen: React.FC<MatchScreenProps> = ({
  t,
  match,
  playerHandle,
  soundOn,
  onToggleSound,
  onLeave,
  onMove
}) => {
  const [remaining, setRemaining] = useState(match.roundSeconds);
  const [playerPop, setPlayerPop] = useState<{ pts: number; key: number } | null>(null);
  const [oppPop, setOppPop] = useState<{ pts: number; key: number } | null>(null);
  const stripRef = useRef<HTMLDivElement>(null);

  const fmt = (n: number) => (n > 0 ? `+${n}` : `${n}`);
  const isRevealing = match.lastFeedback !== null;
  const hasCurrentInHistory = match.history.some((h) => h.round === match.round);

  useEffect(() => {
    if (match.locked || isRevealing || match.reconnectRemaining !== null) return;
    setRemaining(
      typeof match.remainingSeconds === 'number' && match.remainingSeconds > 0
        ? match.remainingSeconds
        : match.roundSeconds
    );
    const id = window.setInterval(() => {
      setRemaining((prev) => Math.max(0, prev - 0.1));
    }, 100);
    return () => window.clearInterval(id);
  }, [match.round, match.locked, isRevealing, match.roundSeconds, match.remainingSeconds, match.reconnectRemaining]);

  useEffect(() => {
    if (!match.lastFeedback) return;
    const k = Date.now();
    setPlayerPop({ pts: match.lastFeedback.youPts, key: k });
    setOppPop({ pts: match.lastFeedback.themPts, key: k });
    const tm = window.setTimeout(() => {
      setPlayerPop(null);
      setOppPop(null);
    }, 1150);
    return () => window.clearTimeout(tm);
  }, [match.lastFeedback]);

  useEffect(() => {
    if (stripRef.current) {
      stripRef.current.scrollLeft = stripRef.current.scrollWidth;
    }
  }, [match.history.length, match.selectedMove]);

  // Strictly neutral before simultaneous reveal so opponent strategy/type is never leaked
  const reactionState: ReactionState = match.lastFeedback
    ? match.lastFeedback.outcomeKey
    : match.locked
      ? 'locked'
      : 'idle';
  const moods = getReactionMoods(reactionState);

  const timerPct = Math.max(0, Math.min(100, (remaining / match.roundSeconds) * 100));
  const timerColor = remaining <= 4 ? '#C92532' : remaining <= 7 ? '#F9D63B' : '#1D773F';

  const popBadgeClass = (pts: number) => {
    if (pts >= 5) return 'bg-[#F9D63B] text-[#1B1916]';
    if (pts >= 3) return 'bg-[#1D773F] text-white';
    if (pts === 1) return 'bg-[#EDE6D6] text-[#1B1916]';
    return 'bg-[#C92532] text-white';
  };

  const renderCell = (key: 'CC' | 'BC' | 'CB' | 'BB', labelColor: string) => {
    const [p, o] = PAYOFFS[key];
    const isRowC = key.startsWith('C');
    const isRowFocus = match.selectedMove === (isRowC ? 'C' : 'B');
    const isRowDim = match.selectedMove !== null && !isRowFocus;
    const isActive = match.lastFeedback?.outcomeKey === key;

    return (
      <div
        className={`bg-white px-2 py-2.5 lg:py-3 flex flex-col items-center justify-center gap-1 transition-all border-[#DDD4C2] ${
          key === 'CC' ? 'border-b border-r' : key === 'CB' ? 'border-b' : key === 'BC' ? 'border-r' : ''
        } ${isActive ? 'matrix-active' : ''} ${isRowDim ? 'matrix-row-dim' : ''} ${isRowFocus ? 'matrix-row-focus' : ''}`}
      >
        <div className="flex items-center gap-1.5 font-mono-num text-xs lg:text-sm font-bold leading-none">
          <span className={`bg-[#E5EFF7] border border-[#1B1916]/25 rounded-md px-1.5 py-0.5 ${p === 0 ? 'text-[#A51D28]' : 'text-[#1B1916]'}`}>
            {fmt(p)}
          </span>
          <span className={`bg-[#EFE7D8] border border-[#1B1916]/25 rounded-md px-1.5 py-0.5 ${o === 0 ? 'text-[#A51D28]' : 'text-[#1B1916]'}`}>
            {fmt(o)}
          </span>
        </div>
        <span className={`text-[10px] font-bold ${labelColor} leading-none text-center`}>
          {t.outcomes[key]}
        </span>
      </div>
    );
  };

  const controlsDisabled = match.locked || isRevealing || match.reconnectRemaining !== null;
  const coopSelected = match.selectedMove === 'C' && !isRevealing;
  const betraySelected = match.selectedMove === 'B' && !isRevealing;

  return (
    <div
      data-testid="match-screen"
      className="w-full max-w-[500px] md:max-w-[680px] lg:max-w-[1280px] xl:max-w-[1360px] mx-auto px-3 sm:px-6 lg:px-10 py-3 lg:py-7 min-h-[100dvh] flex flex-col gap-3 lg:gap-7"
    >
      {/* Top Bar */}
      <header className="flex items-center justify-between gap-2 pb-2.5 lg:pb-4 border-b-2 border-[#DDD4C2]">
        <button
          type="button"
          onClick={onLeave}
          className="pill-btn px-3 lg:px-5 h-10 lg:h-11 flex items-center gap-1 text-xs lg:text-base font-bold shrink-0"
        >
          <ChevronLeft className="w-4 h-4 lg:w-5 lg:h-5" strokeWidth={2.25} />
          <span>{t.leave}</span>
        </button>

        <div className="flex items-center gap-2">
          {match.mode === 'lab' && match.labProgress && (
            <span className="font-mono-num text-xs lg:text-sm font-extrabold px-3 py-1 rounded-full bg-[#E5EFF7] border-2 border-[#1B1916] text-[#2553C7]">
              LAB {match.labProgress.current}/{match.labProgress.total}
            </span>
          )}
          <div className="bg-[#FFFDF8] border-2 border-[#1B1916] rounded-full px-4 sm:px-6 py-1.5 lg:py-2 shadow-[0_2px_0_#1B1916] flex items-center gap-2">
            <span className="font-mono-num text-xs sm:text-sm lg:text-base font-bold tracking-tight text-[#1B1916] whitespace-nowrap">
              {t.round} {match.round}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onToggleSound}
          aria-label={soundOn ? t.muteSound : t.unmuteSound}
          className="pill-btn w-10 h-10 lg:w-11 lg:h-11 flex items-center justify-center shrink-0"
        >
          {soundOn ? (
            <Volume2 className="w-4 h-4 lg:w-5 lg:h-5" strokeWidth={2.25} />
          ) : (
            <VolumeX className="w-4 h-4 lg:w-5 lg:h-5 text-[#544E46]" strokeWidth={2.25} />
          )}
        </button>
      </header>

      {/* Banners */}
      {match.inactiveStreak > 0 && (
        <div className="rounded-xl px-4 py-2 bg-[#FDF5CC] border-2 border-[#1B1916] flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-[#1B1916]">
            {formatStr(t.inactivityBanner, { streak: match.inactiveStreak, max: match.maxInactive })}
          </span>
          <span className="font-mono-num text-[10px] font-bold bg-[#C92532] text-white px-2 py-0.5 rounded-md shrink-0">
            {match.inactiveStreak}/{match.maxInactive}
          </span>
        </div>
      )}

      {match.reconnectRemaining !== null && (
        <div className="rounded-xl p-3 bg-[#F9D63B] border-2 border-[#1B1916] flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold truncate text-[#1B1916]">
              {formatStr(t.disconnectBanner, { s: Math.ceil(match.reconnectRemaining) })}
            </span>
            <span className="font-mono-num text-[10px] font-bold uppercase bg-white border border-[#1B1916] px-2 py-0.5 rounded-md shrink-0">
              {match.history.length === 0 ? t.r1CancelTag : t.r2WinTag}
            </span>
          </div>
          <div className="w-full h-1.5 bg-white/90 border border-[#1B1916] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#C92532] transition-all duration-100"
              style={{ width: `${Math.max(0, (match.reconnectRemaining / 8) * 100)}%` }}
            />
          </div>
        </div>
      )}

      {/* Main Arena: Compact Mobile / 2-col Desktop Duel Stage */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-[minmax(0,1.12fr)_minmax(0,0.88fr)] gap-4 lg:gap-9 xl:gap-12 items-start">
        {/* LEFT: Neutral Duel Stage + Timer/Reveal Slot + Equal-Hierarchy Actions */}
        <div className="flex flex-col gap-3.5 lg:gap-6 min-w-0">
          <div className="grid grid-cols-2 gap-3.5 lg:gap-7 pt-1.5 min-w-0">
            {/* Player Card (soft neutral blue-paper) */}
            <div className="duel-card duel-card-player px-3 lg:px-6 pt-3 lg:pt-5 pb-3 lg:pb-5 flex flex-col items-center text-center min-w-0 overflow-hidden">
              <div className="sticky-tape" />
              {playerPop && (
                <div
                  key={playerPop.key}
                  className={`coin-pop !left-auto !right-2 !top-2 !translate-x-0 font-mono-num font-bold text-xs lg:text-base px-2.5 py-0.5 rounded-full border-2 border-[#1B1916] shadow-[0_2px_0_#1B1916] ${popBadgeClass(playerPop.pts)}`}
                >
                  {fmt(playerPop.pts)}
                </div>
              )}
              <div className="font-display text-sm sm:text-base lg:text-2xl font-bold leading-none text-[#1B1916]">{t.you}</div>
              <div className="font-mono-num text-[11px] lg:text-sm font-semibold text-[#4A443C] truncate max-w-full mt-1">
                {playerHandle}
              </div>
              <div
                key={`p-${match.round}-${moods.player}`}
                className={`w-[92px] h-[98px] sm:w-[116px] sm:h-[124px] lg:w-[184px] lg:h-[196px] xl:w-[200px] xl:h-[212px] my-2 lg:my-3 flex items-end justify-center ${
                  isRevealing ? 'mascot-react' : ''
                }`}
              >
                <PlayerAvatar mood={moods.player} alt={t.you} />
              </div>
              <div className="font-mono-num text-[11px] lg:text-sm font-bold px-3 py-0.5 lg:py-1 rounded-full bg-white border-2 border-[#1B1916] mb-2 text-[#1B1916]">
                {match.playerStatus === 'coop'
                  ? t.cooperated
                  : match.playerStatus === 'betray'
                    ? t.betrayed
                    : match.playerStatus === 'auto'
                      ? t.autoTimeout
                      : t.yourTurn}
              </div>
              <div className="flex items-center gap-1.5">
                <span className="font-mono-num text-2xl sm:text-3xl lg:text-5xl font-bold leading-none text-[#1B1916]">
                  {match.playerScore}
                </span>
                <CoinIcon className="w-5 h-5 lg:w-7 lg:h-7" />
              </div>
            </div>

            {/* Stranger Card (warm neutral paper — never pre-colored red) */}
            <div className="duel-card duel-card-stranger px-3 lg:px-6 pt-3 lg:pt-5 pb-3 lg:pb-5 flex flex-col items-center text-center min-w-0 overflow-hidden">
              <div className="sticky-tape" />
              {oppPop && (
                <div
                  key={oppPop.key}
                  className={`coin-pop !left-auto !right-2 !top-2 !translate-x-0 font-mono-num font-bold text-xs lg:text-base px-2.5 py-0.5 rounded-full border-2 border-[#1B1916] shadow-[0_2px_0_#1B1916] ${popBadgeClass(oppPop.pts)}`}
                >
                  {fmt(oppPop.pts)}
                </div>
              )}
              <div className="font-display text-sm sm:text-base lg:text-2xl font-bold leading-none text-[#1B1916]">{t.stranger}</div>
              <div className="font-mono-num text-[11px] lg:text-sm font-semibold text-[#4A443C] truncate max-w-full mt-1">
                {match.opponentAlias}
              </div>
              <div
                key={`o-${match.round}-${moods.stranger}`}
                className={`w-[92px] h-[98px] sm:w-[116px] sm:h-[124px] lg:w-[184px] lg:h-[196px] xl:w-[200px] xl:h-[212px] my-2 lg:my-3 flex items-end justify-center ${
                  isRevealing ? 'mascot-react' : ''
                }`}
              >
                <OpponentAvatar mood={moods.stranger} alt={t.stranger} />
              </div>
              <div className="font-mono-num text-[11px] lg:text-sm font-bold px-3 py-0.5 lg:py-1 rounded-full bg-white border-2 border-[#1B1916] text-[#1B1916] mb-2">
                {match.opponentStatus === 'coop' ? (
                  t.cooperated
                ) : match.opponentStatus === 'betray' ? (
                  t.betrayed
                ) : match.opponentStatus === 'ready' ? (
                  'OK!'
                ) : match.opponentStatus === 'disconnected' ? (
                  'Offline'
                ) : (
                  <span>
                    {t.thinking}
                    <span className="thinking-dot">.</span>
                    <span className="thinking-dot">.</span>
                    <span className="thinking-dot">.</span>
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                <span className="font-mono-num text-2xl sm:text-3xl lg:text-5xl font-bold leading-none text-[#1B1916]">
                  {match.opponentScore}
                </span>
                <CoinIcon className="w-5 h-5 lg:w-7 lg:h-7" />
              </div>
            </div>
          </div>

          {/* Stable-height Timer / Reveal Status Slot (Bug 2 fix: timer hidden during reveal) */}
          <div className="flex flex-col gap-3.5">
            <div className="h-8 lg:h-10 flex items-center justify-center px-0.5">
              {isRevealing && match.lastFeedback ? (
                <div
                  className="w-full h-8 lg:h-10 rounded-full bg-[#F9D63B] border-2 border-[#1B1916] px-4 flex items-center justify-between text-xs lg:text-sm font-extrabold text-[#1B1916]"
                  role="status"
                  aria-live="polite"
                >
                  <span>{t.outcomes[match.lastFeedback.outcomeKey]}</span>
                  <span className="font-mono-num">
                    {t.you} {fmt(match.lastFeedback.youPts)} · {t.them} {fmt(match.lastFeedback.themPts)}
                  </span>
                </div>
              ) : match.locked ? (
                <div
                  className="w-full h-8 lg:h-10 rounded-full bg-[#EDE6D6] border-2 border-[#1B1916] px-4 flex items-center justify-center gap-1.5 text-xs lg:text-sm font-bold text-[#1B1916]"
                  role="status"
                  aria-live="polite"
                >
                  <Lock className="w-3.5 h-3.5 lg:w-4 lg:h-4" strokeWidth={2.25} />
                  <span>{t.choiceLocked} — {t.waitingOpponent}</span>
                </div>
              ) : (
                <div className="w-full flex items-center gap-3">
                  <div className="flex-1 h-3 lg:h-3.5 bg-[#DDD4C2] rounded-full overflow-hidden border border-[#1B1916]/20">
                    <div
                      className="h-full rounded-full transition-all duration-100"
                      style={{ width: `${timerPct}%`, backgroundColor: timerColor }}
                    />
                  </div>
                  <span
                    className="font-mono-num text-xs lg:text-base font-bold w-10 text-right shrink-0"
                    style={{ color: remaining <= 4 ? '#A51D28' : remaining <= 7 ? '#7A5600' : '#1B1916' }}
                  >
                    {Math.ceil(remaining)}s
                  </span>
                </div>
              )}
            </div>

            {/* Equal-hierarchy semantic action buttons — NO fixed +3/+5 promises */}
            <div className="grid grid-cols-2 gap-3 sm:gap-4 min-w-0">
              <button
                type="button"
                data-testid="cooperate-btn"
                disabled={controlsDisabled}
                aria-pressed={coopSelected}
                onClick={() => onMove('C')}
                className={`play-btn bg-[#1D773F] text-white py-3.5 sm:py-4 lg:py-6 px-2.5 sm:px-3 lg:px-5 flex flex-col items-center justify-center gap-1.5 relative min-w-0 w-full overflow-hidden ${
                  coopSelected
                    ? 'opacity-100 ring-2 ring-[#1B1916] ring-offset-2 ring-offset-[#F6F2E7]'
                    : controlsDisabled
                      ? 'opacity-45'
                      : ''
                }`}
              >
                {coopSelected && (
                  <span className="absolute top-2.5 right-2.5 w-5 h-5 lg:w-6 lg:h-6 rounded-full bg-white text-[#1D773F] border border-[#1B1916] flex items-center justify-center">
                    <Check className="w-3 h-3 lg:w-3.5 lg:h-3.5 stroke-[3]" />
                  </span>
                )}
                <Handshake className="w-6 h-6 lg:w-8 lg:h-8 shrink-0" strokeWidth={2.25} aria-hidden="true" />
                <span className="font-display text-[15px] sm:text-lg lg:text-xl xl:text-2xl font-bold tracking-wide leading-tight max-w-full break-words text-center">
                  {t.cooperateBtn}
                </span>
                <span className="text-[11px] lg:text-sm font-semibold text-white/95 leading-tight text-center max-w-full break-words">
                  {coopSelected ? t.choiceLocked : t.coopHint}
                </span>
              </button>

              <button
                type="button"
                data-testid="betray-btn"
                disabled={controlsDisabled}
                aria-pressed={betraySelected}
                onClick={() => onMove('B')}
                className={`play-btn bg-[#C92532] text-white py-3.5 sm:py-4 lg:py-6 px-2.5 sm:px-3 lg:px-5 flex flex-col items-center justify-center gap-1.5 relative min-w-0 w-full overflow-hidden ${
                  betraySelected
                    ? 'opacity-100 ring-2 ring-[#1B1916] ring-offset-2 ring-offset-[#F6F2E7]'
                    : controlsDisabled
                      ? 'opacity-45'
                      : ''
                }`}
              >
                {betraySelected && (
                  <span className="absolute top-2.5 right-2.5 w-5 h-5 lg:w-6 lg:h-6 rounded-full bg-white text-[#C92532] border border-[#1B1916] flex items-center justify-center">
                    <Check className="w-3 h-3 lg:w-3.5 lg:h-3.5 stroke-[3]" />
                  </span>
                )}
                <HeartCrack className="w-6 h-6 lg:w-8 lg:h-8 shrink-0" strokeWidth={2.25} aria-hidden="true" />
                <span className="font-display text-[15px] sm:text-lg lg:text-xl xl:text-2xl font-bold tracking-wide leading-tight max-w-full break-words text-center">
                  {t.betrayBtn}
                </span>
                <span className="text-[11px] lg:text-sm font-semibold text-white/95 leading-tight text-center max-w-full break-words">
                  {betraySelected ? t.choiceLocked : t.betrayHint}
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* RIGHT: Payoff Matrix + History Strip */}
        <div className="flex flex-col gap-4 lg:gap-5 min-w-0">
          <div className="surface-card p-3.5 lg:p-6 bg-[#FFFDF8] min-w-0 w-full max-w-full">
            <div className="flex items-center justify-between gap-2 mb-3 px-0.5">
              <div className="flex items-center gap-1.5 lg:gap-2">
                <span className="text-[11px] lg:text-xs font-bold uppercase tracking-wider text-[#544E46]">{t.pointsLabel}</span>
                <span className="bg-[#E5EFF7] border border-[#1B1916]/25 rounded-md px-2 py-0.5 text-[10.5px] lg:text-xs font-bold leading-none">
                  {t.you}
                </span>
                <span className="bg-[#EFE7D8] border border-[#1B1916]/25 rounded-md px-2 py-0.5 text-[10.5px] lg:text-xs font-bold leading-none">
                  {t.them}
                </span>
              </div>
              <span className="text-[11px] lg:text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#F6F2E7] border border-[#DDD4C2] truncate max-w-[170px] sm:max-w-[220px]">
                {match.lastFeedback
                  ? t.roundRevealed
                  : match.locked
                    ? t.waitingOpponent
                    : t.chooseBelow}
              </span>
            </div>

            <div className="border-2 border-[#1B1916] rounded-xl overflow-hidden bg-[#F6F2E7]">
              <div className="grid grid-cols-[64px_1fr_1fr] sm:grid-cols-[84px_1fr_1fr]">
                <div className="bg-[#EDE6D6] border-b border-r border-[#DDD4C2] p-2 lg:p-2.5 flex items-center justify-center">
                  <span className="font-mono-num text-[10px] lg:text-[11px] font-bold uppercase text-[#544E46]">{t.moveHeader}</span>
                </div>
                <div className="bg-[#E6F4EB] border-b border-r border-[#DDD4C2] p-2 lg:p-2.5 text-xs lg:text-sm font-bold text-[#1D773F] text-center">
                  {t.themCoop}
                </div>
                <div className="bg-[#FCE8EA] border-b border-[#DDD4C2] p-2 lg:p-2.5 text-xs lg:text-sm font-bold text-[#A51D28] text-center">
                  {t.themBetray}
                </div>

                <div
                  className={`bg-[#E6F4EB] border-b border-r border-[#DDD4C2] p-2 lg:p-2.5 flex items-center justify-center text-[11px] lg:text-xs font-bold leading-tight text-[#1D773F] whitespace-pre-line text-center transition-all ${
                    match.selectedMove === 'B' ? 'matrix-row-dim' : ''
                  }`}
                >
                  {t.youCoop}
                </div>
                {renderCell('CC', 'text-[#1D773F]')}
                {renderCell('CB', 'text-[#544E46]')}

                <div
                  className={`bg-[#FCE8EA] border-r border-[#DDD4C2] p-2 lg:p-2.5 flex items-center justify-center text-[11px] lg:text-xs font-bold leading-tight text-[#A51D28] whitespace-pre-line text-center transition-all ${
                    match.selectedMove === 'C' ? 'matrix-row-dim' : ''
                  }`}
                >
                  {t.youBetray}
                </div>
                {renderCell('BC', 'text-[#1B1916]')}
                {renderCell('BB', 'text-[#A51D28]')}
              </div>
            </div>
          </div>

          {/* History Strip (Bug 1 fix: no duplicate current-round column during reveal) */}
          <div className="surface-card bg-[#FFFDF8] overflow-hidden min-w-0 w-full max-w-full">
            <div className="flex items-center justify-between px-4 py-2.5 border-b border-[#EDE6D6] bg-[#FAF6EC]">
              <span className="text-[11px] lg:text-xs font-bold uppercase tracking-wider text-[#544E46]">{t.matchHistory}</span>
              <div className="flex items-center gap-3 text-[11px] lg:text-xs font-bold text-[#544E46]">
                <span className="flex items-center gap-1.5">
                  <span className="w-4 h-4 lg:w-5 lg:h-5 rounded bg-[#1D773F] text-white font-mono-num text-[9px] lg:text-[10px] flex items-center justify-center">
                    {t.historyCoopShort}
                  </span>
                  {t.coopLabel}
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-4 h-4 lg:w-5 lg:h-5 rounded bg-[#C92532] text-white font-mono-num text-[9px] lg:text-[10px] flex items-center justify-center">
                    {t.historyBetrayShort}
                  </span>
                  {t.betrayLabel}
                </span>
              </div>
            </div>

            <div className="flex items-stretch min-w-0 w-full">
              <div className="shrink-0 w-[60px] lg:w-[76px] bg-[#FAF6EC] border-r border-[#DDD4C2] flex flex-col text-[10px] lg:text-[11px] font-mono-num font-bold uppercase select-none">
                <div className="h-7 lg:h-8 flex items-center justify-center border-b border-[#EDE6D6] text-[#544E46]">{t.rowRound}</div>
                <div className="h-8 lg:h-9 flex items-center justify-center border-b border-[#F0E9DA] bg-[#E5EFF7]/70">{t.you}</div>
                <div className="h-8 lg:h-9 flex items-center justify-center border-b border-[#F0E9DA] bg-[#EFE7D8]/70">{t.them}</div>
                <div className="h-7 lg:h-8 flex items-center justify-center text-[#7A5600] bg-[#FDF5CC]/70">{t.rowYours}</div>
              </div>
              <div ref={stripRef} className="flex items-stretch overflow-x-auto no-scrollbar flex-1 min-w-0 scroll-smooth">
                {match.history.map((h) => (
                  <div key={h.round} className="shrink-0 w-10 lg:w-12 border-r border-[#F0E9DA] flex flex-col font-mono-num text-xs lg:text-[13px] font-bold">
                    <div className="h-7 lg:h-8 flex items-center justify-center border-b border-[#EDE6D6] text-[#544E46]">{h.round}</div>
                    <div
                      title={h.youAutoTimeout ? t.autoTimeout : undefined}
                      aria-label={h.youAutoTimeout ? `${t.you}: ${t.autoTimeout}` : undefined}
                      className={`h-8 lg:h-9 flex items-center justify-center gap-0.5 border-b border-[#F0E9DA] ${
                        h.you === 'C' ? 'text-[#1D773F] bg-[#E6F4EB]/75' : 'text-[#A51D28] bg-[#FCE8EA]/75'
                      } ${h.youAutoTimeout ? 'outline-dashed outline-1 outline-offset-[-2px] outline-[#7A5600]' : ''}`}
                    >
                      <span>{h.you === 'C' ? t.historyCoopShort : t.historyBetrayShort}</span>
                      {h.youAutoTimeout && <span className="text-[8px] leading-none" aria-hidden="true">⏱</span>}
                    </div>
                    <div
                      title={h.themAutoTimeout ? t.autoTimeout : undefined}
                      aria-label={h.themAutoTimeout ? `${t.them}: ${t.autoTimeout}` : undefined}
                      className={`h-8 lg:h-9 flex items-center justify-center gap-0.5 border-b border-[#F0E9DA] ${
                        h.them === 'C' ? 'text-[#1D773F] bg-[#E6F4EB]/75' : 'text-[#A51D28] bg-[#FCE8EA]/75'
                      } ${h.themAutoTimeout ? 'outline-dashed outline-1 outline-offset-[-2px] outline-[#7A5600]' : ''}`}
                    >
                      <span>{h.them === 'C' ? t.historyCoopShort : t.historyBetrayShort}</span>
                      {h.themAutoTimeout && <span className="text-[8px] leading-none" aria-hidden="true">⏱</span>}
                    </div>
                    <div className="h-7 lg:h-8 flex items-center justify-center bg-[#FDF5CC]/35">{fmt(h.youPts)}</div>
                  </div>
                ))}
                {!isRevealing && !hasCurrentInHistory && (
                  <div className="shrink-0 w-11 lg:w-12 flex flex-col font-mono-num text-xs lg:text-[13px] font-bold bg-[#FDF5CC]/35">
                    <div className="h-7 lg:h-8 flex items-center justify-center border-b border-[#EDE6D6] text-[#7A5600]">{match.round}</div>
                    <div className="h-8 lg:h-9 flex items-center justify-center border-b border-[#F0E9DA]">
                      {match.selectedMove ? (match.selectedMove === 'C' ? t.historyCoopShort : t.historyBetrayShort) : '?'}
                    </div>
                    <div className="h-8 lg:h-9 flex items-center justify-center border-b border-[#F0E9DA] text-[#544E46]">?</div>
                    <div className="h-7 lg:h-8 flex items-center justify-center text-[#544E46]">—</div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
