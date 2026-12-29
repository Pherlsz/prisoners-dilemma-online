import React, { useEffect, useMemo, useState } from 'react';
import { Share2, Download, Link2, Check, X, Loader2, FlaskConical, BookOpen, ArrowRight } from 'lucide-react';
import { PlayerAvatar, OpponentAvatar, CoinIcon, getReactionMoods } from './Avatars';
import { ModalDialog } from './ModalDialog';
import { LabSummaryScreen } from './LabSummaryScreen';
import { LabStrategyGuessCard } from './LabStrategyGuessCard';
import { buildShareCardSpec, renderShareCardBlob } from '../utils/shareCard';
import { trackTelemetryEvent } from '../utils/telemetry';
import { formatStr, type Locale, type Translations } from '../i18n';
import type { MatchEndData } from '../types';

interface GameOverScreenProps {
  locale: Locale;
  t: Translations;
  data: MatchEndData;
  playerHandle: string;
  isLoggedIn: boolean;
  userRank: number | null;
  onTuringGuess: (guessHuman: boolean) => Promise<void>;
  onOpenAuth: () => void;
  onPlayAgain: () => void;
  onBackToLobby: () => void;
  onOpenGuide?: () => void;
  guideHref?: string;
  onLabNext?: () => void;
  onLabExit?: () => void;
  onLabGuess?: (botId: string) => Promise<void>;
}

export const GameOverScreen: React.FC<GameOverScreenProps> = ({
  locale,
  t,
  data,
  playerHandle,
  isLoggedIn,
  userRank,
  onTuringGuess,
  onOpenAuth,
  onPlayAgain,
  onBackToLobby,
  onOpenGuide,
  guideHref = '/guide',
  onLabNext,
  onLabExit,
  onLabGuess
}) => {
  const [shareOpen, setShareOpen] = useState(false);
  const [includeBot, setIncludeBot] = useState(false);
  const [cardBlob, setCardBlob] = useState<Blob | null>(null);
  const [cardPreviewUrl, setCardPreviewUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [rendering, setRendering] = useState(false);
  const [turingLoading, setTuringLoading] = useState(false);
  const [labGuessLoading, setLabGuessLoading] = useState(false);
  const [showLabSummary, setShowLabSummary] = useState(false);

  useEffect(() => {
    trackTelemetryEvent('result_rendered');
    setShowLabSummary(false);
    setLabGuessLoading(false);
  }, [data.matchId]);

  const isLab = data.mode === 'lab';
  const isWin = data.playerScore > data.opponentScore || data.endReason === 'wo_disconnect_win';
  const isCancelled = data.endReason === 'cancelled_disconnect';
  const isWoLoss = data.endReason === 'wo_inactivity';
  const isTie = !isCancelled && !isWin && !isWoLoss && data.playerScore === data.opponentScore;
  const canShareBotToggle =
    !isLab && (data.reveal?.kind === 'internal_bot' || data.reveal?.kind === 'bot');

  const reactionState = isCancelled ? 'idle' : isWin ? 'win' : isTie ? 'tie' : 'loss';
  const moods = getReactionMoods(reactionState);

  let bannerBg = 'bg-[#F9D63B] text-[#1B1916]';
  let title = t.gameOverTitle;
  let subtitle = formatStr(t.gameOverSurprise, { r: data.roundsCount });
  let badge: string | null = null;

  if (data.endReason === 'wo_disconnect_win') {
    bannerBg = 'bg-[#1D773F] text-white';
    title = t.woWinTitle;
    subtitle = formatStr(t.woWinSub, { r: data.roundsCount });
    badge = t.badgeWO;
  } else if (isWoLoss) {
    bannerBg = 'bg-[#C92532] text-white';
    title = t.woLossTitle;
    subtitle = t.woLossSub;
    badge = t.badgeWO;
  } else if (isCancelled) {
    bannerBg = 'bg-[#EDE6D6] text-[#1B1916]';
    title = t.cancelledTitle;
    subtitle = t.cancelledSub;
    badge = t.badgeCancelled;
  }

  const kindLabel = (kind: string) => {
    if (kind === 'external_unverified') return t.kindExternalUnverified;
    if (kind === 'real_human' || kind === 'controlled_qa') return t.kindRealHuman;
    if (kind === 'ranked_pattern') return t.kindRankedPattern;
    return t.kindBot;
  };

  const shareSpec = useMemo(
    () => buildShareCardSpec(data, locale, t, includeBot && canShareBotToggle),
    [data, locale, t, includeBot, canShareBotToggle]
  );

  // Stories (1080x1920) is the single default share card format
  useEffect(() => {
    if (!shareOpen) return;
    let active = true;
    setRendering(true);
    renderShareCardBlob(shareSpec, 'vertical')
      .then((blob) => {
        if (!active) return;
        const url = URL.createObjectURL(blob);
        setCardBlob(blob);
        setCardPreviewUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return url;
        });
      })
      .catch(() => {
        if (active) setCardBlob(null);
      })
      .finally(() => {
        if (active) setRendering(false);
      });
    return () => {
      active = false;
    };
  }, [shareOpen, shareSpec]);

  useEffect(() => {
    return () => {
      if (cardPreviewUrl) URL.revokeObjectURL(cardPreviewUrl);
    };
  }, [cardPreviewUrl]);

  const handleGuess = async (guessHuman: boolean) => {
    if (turingLoading) return;
    setTuringLoading(true);
    try {
      await onTuringGuess(guessHuman);
    } finally {
      setTuringLoading(false);
    }
  };

  const triggerDownload = (blob: Blob) => {
    trackTelemetryEvent('share_download_png');
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `prisoners-dilemma-${data.roundsCount}r-stories.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(`${shareSpec.shareText} ${shareSpec.shareUrl}`);
      trackTelemetryEvent('share_copy_link');
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleNativeShare = async () => {
    const blob = cardBlob;
    if (!blob) return;
    const file = new File([blob], `prisoners-dilemma-${data.roundsCount}r-stories.png`, { type: 'image/png' });
    const shareNav = navigator as Navigator & {
      canShare?: (d: ShareData) => boolean;
      share?: (d: ShareData) => Promise<void>;
    };
    if (typeof shareNav.share === 'function') {
      try {
        if (typeof shareNav.canShare === 'function' && shareNav.canShare({ files: [file] })) {
          await shareNav.share({
            files: [file],
            title: shareSpec.brandFull,
            text: shareSpec.shareText,
            url: shareSpec.shareUrl
          });
          trackTelemetryEvent('share_native');
          return;
        }
        await shareNav.share({
          title: shareSpec.brandFull,
          text: shareSpec.shareText,
          url: shareSpec.shareUrl
        });
        trackTelemetryEvent('share_native');
        return;
      } catch (err) {
        if ((err as DOMException)?.name === 'AbortError') return;
      }
    }
    triggerDownload(blob);
    await handleCopyLink();
  };

  const isUnverifiedReveal =
    data.reveal && (data.reveal.verifiable === false || data.reveal.correct === null);

  return (
    <div
      data-testid="gameover-screen"
      className="w-full max-w-[500px] md:max-w-[960px] lg:max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-10 py-6 md:py-12 min-h-[100dvh] flex flex-col justify-center gap-5 lg:gap-8"
    >
      <div className={`ink-card p-5 lg:p-8 text-center ${bannerBg}`}>
        <div className="flex flex-wrap items-center justify-center gap-2 mb-1.5 empty:hidden">
          {isLab && data.labProgress && (
            <span className="inline-flex items-center gap-1 font-mono-num text-[11px] lg:text-xs font-extrabold uppercase px-2.5 py-0.5 rounded-full border-2 border-[#1B1916] bg-[#E5EFF7] text-[#2553C7]">
              <FlaskConical className="w-3.5 h-3.5" strokeWidth={2.25} />
              LAB {data.labProgress.current}/{data.labProgress.total}
            </span>
          )}
          {badge && (
            <span className="inline-block font-mono-num text-[11px] lg:text-xs font-bold uppercase px-2.5 py-0.5 rounded-full border-2 border-[#1B1916] bg-white text-[#1B1916]">
              {badge}
            </span>
          )}
        </div>
        <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight leading-none m-0">{title}</h1>
        <p className="text-xs sm:text-sm lg:text-lg font-semibold mt-2.5 mb-0 opacity-95">{subtitle}</p>
      </div>

      {/* Responsive 1-col Mobile / 2-col Desktop */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 lg:gap-10 items-start">
        {/* Left: Neutral Mascot Cards + Share CTA */}
        <div className="flex flex-col gap-4 lg:gap-5">
          <div className="grid grid-cols-2 gap-3.5 lg:gap-6 pt-1">
            <div className="duel-card duel-card-player p-4 lg:p-7 pt-5 lg:pt-7 flex flex-col items-center text-center">
              <div className="sticky-tape" />
              <div className="font-display text-base lg:text-2xl font-bold leading-none text-[#1B1916]">{t.you}</div>
              <div className="font-mono-num text-[11px] lg:text-sm font-semibold text-[#4A443C] truncate max-w-full mt-1">
                {playerHandle}
              </div>
              <div className="w-[104px] h-[110px] lg:w-[172px] lg:h-[182px] my-2.5 flex items-end justify-center mascot-react">
                <PlayerAvatar mood={moods.player} alt={t.you} />
              </div>
              <div className="flex items-center justify-center gap-1.5">
                <span className="font-mono-num text-3xl lg:text-5xl font-bold leading-none text-[#1B1916]">{data.playerScore}</span>
                <CoinIcon className="w-5 h-5 lg:w-7 lg:h-7" />
              </div>
              <div className="font-mono-num text-xs lg:text-base font-semibold text-[#3D3832] mt-1.5">
                {data.playerAvg.toFixed(2)} {t.ptsPerRd}
              </div>
              {data.avgDecisionMs > 0 && (
                <div className="font-mono-num text-[11px] lg:text-xs text-[#4A443C] mt-0.5">
                  {(data.avgDecisionMs / 1000).toFixed(2)}s {t.avgDecision}
                </div>
              )}
            </div>

            <div className="duel-card duel-card-stranger p-4 lg:p-7 pt-5 lg:pt-7 flex flex-col items-center text-center">
              <div className="sticky-tape" />
              <div className="font-display text-base lg:text-2xl font-bold leading-none text-[#1B1916]">{t.stranger}</div>
              <div className="font-mono-num text-[11px] lg:text-sm font-semibold text-[#4A443C] truncate max-w-full mt-1">
                {isLab && data.labGuessReveal
                  ? t.opponents[data.labGuessReveal.actualBotId]?.name || data.opponentAlias
                  : data.opponentAlias}
              </div>
              <div className="w-[104px] h-[110px] lg:w-[172px] lg:h-[182px] my-2.5 flex items-end justify-center mascot-react">
                <OpponentAvatar mood={moods.stranger} alt={t.stranger} />
              </div>
              <div className="flex items-center justify-center gap-1.5">
                <span className="font-mono-num text-3xl lg:text-5xl font-bold leading-none text-[#1B1916]">{data.opponentScore}</span>
                <CoinIcon className="w-5 h-5 lg:w-7 lg:h-7" />
              </div>
              <div className="font-mono-num text-xs lg:text-base font-semibold text-[#3D3832] mt-1.5">
                {data.opponentAvg.toFixed(2)} {t.ptsPerRd}
              </div>
            </div>
          </div>

          {!isCancelled && !isLab && (
            <button
              type="button"
              data-testid="share-btn"
              onClick={() => {
                trackTelemetryEvent('share_open');
                setShareOpen(true);
              }}
              className="play-btn w-full bg-[#F9D63B] text-[#1B1916] py-3.5 lg:py-4.5 px-5 flex items-center justify-center gap-2 text-base lg:text-xl font-extrabold"
            >
              <Share2 className="w-5 h-5 lg:w-6 lg:h-6" strokeWidth={2.25} />
              <span>{t.shareBtn}</span>
            </button>
          )}
        </div>

        {/* Right: Strategy Lab OR Turing Test + Rank + Actions */}
        <div className="flex flex-col gap-4 lg:gap-5">
          {isLab ? (
            data.labAssessment && (showLabSummary || isCancelled || !data.labGuessOptions?.length) ? (
              <>
                <LabSummaryScreen t={t} assessment={data.labAssessment} />
                <div className="flex flex-col gap-3 pt-1">
                  <button
                    type="button"
                    data-testid="back-lobby-btn"
                    onClick={onLabExit || onBackToLobby}
                    className="pill-btn w-full py-3 lg:py-3.5 text-sm lg:text-base font-bold"
                  >
                    {t.backToLobby}
                  </button>
                </div>
              </>
            ) : (
              <>
                {!isCancelled && data.labGuessOptions?.length && onLabGuess ? (
                  <LabStrategyGuessCard
                    t={t}
                    progress={{
                      current: data.labProgress?.current ?? 1,
                      total: data.labProgress?.total ?? 4
                    }}
                    options={data.labGuessOptions}
                    reveal={data.labGuessReveal || null}
                    loading={labGuessLoading}
                    onGuess={async (botId) => {
                      if (labGuessLoading) return;
                      setLabGuessLoading(true);
                      try {
                        await onLabGuess(botId);
                      } finally {
                        setLabGuessLoading(false);
                      }
                    }}
                  />
                ) : (
                  <div className="surface-card p-5 lg:p-7 bg-[#E5EFF7] border-[#2553C7]/40 flex flex-col gap-2.5">
                    <div className="flex items-center gap-2 text-xs lg:text-sm font-extrabold uppercase tracking-wider text-[#2553C7]">
                      <FlaskConical className="w-4 h-4 lg:w-5 lg:h-5" strokeWidth={2.25} />
                      <span>
                        {t.labProgressLabel} {data.labProgress?.current ?? 1}/{data.labProgress?.total ?? 4}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm lg:text-base font-medium text-[#1B1916] leading-relaxed m-0">
                      {t.labSub}
                    </p>
                  </div>
                )}

                <div className="flex flex-col gap-3 pt-1">
                  {data.labProgress?.completed && data.labAssessment ? (
                    <button
                      type="button"
                      data-testid="lab-summary-btn"
                      onClick={() => setShowLabSummary(true)}
                      className="play-btn w-full bg-[#2553C7] text-white py-3.5 lg:py-5 text-base lg:text-xl font-extrabold tracking-wide"
                    >
                      {t.labViewSummaryBtn}
                    </button>
                  ) : !data.labProgress?.completed && onLabNext ? (
                    <button
                      type="button"
                      data-testid="lab-next-btn"
                      onClick={onLabNext}
                      className="play-btn w-full bg-[#2553C7] text-white py-3.5 lg:py-5 text-base lg:text-xl font-extrabold tracking-wide"
                    >
                      {formatStr(t.labNextMatch, {
                        c: (data.labProgress?.current ?? 1) + 1,
                        t: data.labProgress?.total ?? 4
                      })}
                    </button>
                  ) : null}
                  <button
                    type="button"
                    data-testid="back-lobby-btn"
                    onClick={onLabExit || onBackToLobby}
                    className="pill-btn w-full py-3 lg:py-3.5 text-sm lg:text-base font-bold"
                  >
                    {data.labProgress?.completed ? t.backToLobby : t.labExitBtn}
                  </button>
                </div>
              </>
            )
          ) : (
            <>
              {!isCancelled && !data.reveal && (
                <div className="surface-card p-5 lg:p-7 bg-[#FFFDF8] flex flex-col gap-4">
                  <div className="text-xs font-bold uppercase tracking-wider text-[#544E46]">
                    {t.turingTest}
                  </div>
                  <div className="text-sm sm:text-base lg:text-lg font-bold text-[#1B1916]">{t.turingQuestion}</div>
                  <div className="grid grid-cols-2 gap-3.5">
                    <button
                      type="button"
                      data-testid="turing-human-btn"
                      disabled={turingLoading}
                      onClick={() => handleGuess(true)}
                      className="play-btn bg-[#E5EFF7] text-[#1B1916] py-3.5 lg:py-4 px-3 text-sm lg:text-base font-bold disabled:opacity-60"
                    >
                      {turingLoading ? t.loadingLabel : t.turingHumanBtn}
                    </button>
                    <button
                      type="button"
                      data-testid="turing-bot-btn"
                      disabled={turingLoading}
                      onClick={() => handleGuess(false)}
                      className="play-btn bg-[#EFE7D8] text-[#1B1916] py-3.5 lg:py-4 px-3 text-sm lg:text-base font-bold disabled:opacity-60"
                    >
                      {turingLoading ? t.loadingLabel : t.turingBotBtn}
                    </button>
                  </div>
                </div>
              )}

              {data.reveal && (
                <div
                  data-testid="turing-reveal-card"
                  className="surface-card p-5 lg:p-7 bg-[#FFFDF8] flex flex-col gap-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    {isUnverifiedReveal ? (
                      <span className="font-mono-num text-[11px] lg:text-xs font-bold uppercase px-2.5 py-0.5 rounded-full bg-[#EDE6D6] text-[#544E46]">
                        {t.turingUnverifiedBadge}
                      </span>
                    ) : (
                      <span
                        className={`font-mono-num text-[11px] lg:text-xs font-bold uppercase px-2.5 py-0.5 rounded-full ${
                          data.reveal.correct
                            ? 'bg-[#E6F4EB] text-[#1D773F]'
                            : 'bg-[#FCE8EA] text-[#A51D28]'
                        }`}
                      >
                        {data.reveal.correct ? t.turingCorrectBadge : t.turingWrongBadge}
                      </span>
                    )}
                    <span className="font-mono-num text-[11px] lg:text-xs font-bold uppercase px-2.5 py-0.5 rounded-full bg-[#EDE6D6] text-[#544E46]">
                      {kindLabel(data.reveal.kind)}
                    </span>
                  </div>
                  <h3 className="font-display text-lg lg:text-2xl font-bold text-[#1B1916] mt-0.5 mb-0">
                    {isUnverifiedReveal
                      ? t.turingUnverifiedTitle
                      : (data.reveal.opponentId && t.opponents[data.reveal.opponentId]?.name) ||
                        (data.reveal.kind === 'internal_bot' || data.reveal.kind === 'bot'
                          ? t.opponents.bot?.name
                          : t.opponents[data.reveal.kind]?.name || data.reveal.opponentId || t.kindBot)}
                  </h3>
                  <p className="text-xs sm:text-sm lg:text-base font-medium text-[#544E46] leading-relaxed m-0">
                    {isUnverifiedReveal
                      ? t.turingUnverifiedDesc
                      : (data.reveal.opponentId && t.opponents[data.reveal.opponentId]?.desc) ||
                        (data.reveal.kind === 'internal_bot' || data.reveal.kind === 'bot'
                          ? t.opponents.bot?.desc
                          : t.opponents[data.reveal.kind]?.desc || '')}
                  </p>
                </div>
              )}

              {!isLoggedIn ? (
                <div className="surface-card p-4 lg:p-6 bg-[#E5EFF7] border-[#B6CBE0] flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm lg:text-base font-bold text-[#1B1916]">{t.saveRankTitle}</div>
                    <p className="text-[11px] sm:text-xs lg:text-sm font-medium text-[#3B4A5A] mt-0.5 m-0">{t.saveRankSub}</p>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenAuth}
                    className="play-btn shrink-0 bg-[#2553C7] text-white px-4 lg:px-5 py-2.5 lg:py-3 text-xs sm:text-sm lg:text-base font-bold"
                  >
                    {t.saveRankBtn}
                  </button>
                </div>
              ) : (
                <div className="surface-card p-4 lg:p-6 bg-[#FFFDF8] flex items-center justify-between">
                  <div>
                    <div className="text-[11px] lg:text-xs font-bold uppercase tracking-wider text-[#544E46]">
                      {t.yourGlobalRank}
                    </div>
                    <div className="font-mono-num text-base lg:text-xl font-bold mt-0.5">
                      {t.positionLabel} {userRank ? `#${userRank}` : '—'}
                    </div>
                  </div>
                  <span className="font-mono-num text-xs sm:text-sm lg:text-base font-bold px-3.5 py-1.5 rounded-full bg-[#E6F4EB] text-[#1D773F]">
                    {data.playerAvg.toFixed(2)} {t.ptsPerRd}
                  </span>
                </div>
              )}

              <div className="flex flex-col gap-3 pt-1">
                <button
                  type="button"
                  data-testid="play-again-btn"
                  onClick={onPlayAgain}
                  className="play-btn w-full bg-[#1D773F] text-white py-3.5 lg:py-5 text-base lg:text-xl font-extrabold tracking-wide"
                >
                  {t.playAgain}
                </button>
                <button
                  type="button"
                  data-testid="back-lobby-btn"
                  onClick={onBackToLobby}
                  className="pill-btn w-full py-3 lg:py-3.5 text-sm lg:text-base font-bold"
                >
                  {t.backToLobby}
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Subtle post-match learning CTA */}
      {onOpenGuide && (
        <div className="flex justify-center pt-1">
          <a
            href={guideHref}
            data-testid="gameover-guide-cta"
            onClick={(e) => {
              e.preventDefault();
              trackTelemetryEvent('guide_open');
              onOpenGuide();
            }}
            className="inline-flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 px-4 py-2 rounded-full bg-[#FFFDF8] border border-[#DDD4C2] hover:border-[#1B1916] text-xs sm:text-sm font-medium text-[#4C4740] hover:text-[#1B1916] transition-colors no-underline"
          >
            <BookOpen className="w-3.5 h-3.5 text-[#1D773F] shrink-0" strokeWidth={2.25} aria-hidden="true" />
            <span>{t.guideCtaText}</span>
            <span className="inline-flex items-center gap-1 font-bold text-[#1D773F]">
              {t.guideCtaAction}
              <ArrowRight className="w-3.5 h-3.5 shrink-0" strokeWidth={2.5} aria-hidden="true" />
            </span>
          </a>
        </div>
      )}

      {/* Stories-Only Share Card Modal (2-column on Desktop, no spoiler by default) */}
      <ModalDialog
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        ariaLabel={t.shareModalTitle}
        maxWidthClass="max-w-[440px] md:max-w-[700px]"
      >
        <button
          type="button"
          onClick={() => setShareOpen(false)}
          aria-label={t.closeModal}
          className="pill-btn w-8 h-8 flex items-center justify-center absolute top-4 right-4 z-10"
        >
          <X className="w-4 h-4" strokeWidth={2.25} />
        </button>

        <div className="grid grid-cols-1 md:grid-cols-[auto_1fr] gap-5 items-center">
          {/* Stories 9:16 Preview */}
          <div className="flex items-center justify-center bg-[#EDE6D6] rounded-2xl p-3 border-2 border-[#DDD4C2] min-h-[340px] md:min-w-[270px]">
            {rendering || !cardPreviewUrl ? (
              <div className="flex items-center gap-2 text-xs font-bold text-[#544E46]">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{t.loadingLabel}</span>
              </div>
            ) : (
              <img
                src={cardPreviewUrl}
                alt={t.shareModalTitle}
                className="rounded-xl shadow-md border border-[#1B1916]/20 block max-h-[360px] md:max-h-[480px] w-auto"
              />
            )}
          </div>

          {/* Controls */}
          <div className="flex flex-col gap-4">
            <div className="pr-8">
              <h2 className="font-display text-xl lg:text-2xl font-bold text-[#1B1916] m-0">{t.shareModalTitle}</h2>
              <p className="text-xs font-semibold text-[#544E46] mt-1 mb-0">{t.shareNoSpoilerHint}</p>
            </div>

            {canShareBotToggle && (
              <label className="flex items-center gap-2.5 text-sm font-bold text-[#1B1916] cursor-pointer select-none px-3 py-2.5 rounded-xl bg-[#FAF6EC] border border-[#DDD4C2]">
                <input
                  type="checkbox"
                  checked={includeBot}
                  onChange={(e) => {
                    if (e.target.checked) trackTelemetryEvent('share_include_bot');
                    setIncludeBot(e.target.checked);
                  }}
                  className="w-4 h-4 accent-[#1D773F]"
                />
                <span>{t.shareIncludeBot}</span>
              </label>
            )}

            <button
              type="button"
              disabled={!cardBlob || rendering}
              onClick={handleNativeShare}
              className="play-btn w-full bg-[#1D773F] text-white py-3.5 flex items-center justify-center gap-2 text-base font-extrabold"
            >
              <Share2 className="w-4 h-4" strokeWidth={2.25} />
              <span>{t.shareBtn}</span>
            </button>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={!cardBlob || rendering}
                onClick={() => cardBlob && triggerDownload(cardBlob)}
                className="pill-btn py-2.5 flex items-center justify-center gap-1.5 text-xs lg:text-sm font-bold"
              >
                <Download className="w-4 h-4" strokeWidth={2.25} />
                <span>{t.shareDownloadPng}</span>
              </button>
              <button
                type="button"
                onClick={handleCopyLink}
                className="pill-btn py-2.5 flex items-center justify-center gap-1.5 text-xs lg:text-sm font-bold"
              >
                {copied ? (
                  <Check className="w-4 h-4 text-[#1D773F]" strokeWidth={2.5} />
                ) : (
                  <Link2 className="w-4 h-4" strokeWidth={2.25} />
                )}
                <span>{copied ? t.shareCopied : t.shareCopyLink}</span>
              </button>
            </div>
          </div>
        </div>
      </ModalDialog>
    </div>
  );
};
