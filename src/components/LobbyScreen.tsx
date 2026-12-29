import React, { useState } from 'react';
import { Volume2, VolumeX, User, Play, ArrowUpRight, HelpCircle, FlaskConical, ShieldCheck, X } from 'lucide-react';
import { PlayerAvatar, OpponentAvatar } from './Avatars';
import { LanguageMenu } from './LanguageMenu';
import { ModalDialog } from './ModalDialog';
import { formatStr, getBrand, type Locale, type Translations } from '../i18n';
import type { LeaderboardEntry } from '../types';

interface LobbyScreenProps {
  locale: Locale;
  t: Translations;
  onChangeLocale: (loc: Locale) => void;
  soundOn: boolean;
  onToggleSound: () => void;
  onPlay: () => void;
  onStartLab: (length: 4 | 6 | 10) => void;
  onOpenPrivacy: () => void;
  onOpenGuide?: () => void;
  guideHref?: string;
  isLoggedIn: boolean;
  userHandle: string | null;
  userRank: number | null;
  userAvg: number;
  onAccountClick: () => void;
  onOpenAuth: () => void;
  leaderboard: LeaderboardEntry[];
  leaderboardLoading?: boolean;
  wsConnecting?: boolean;
}

export const LobbyScreen: React.FC<LobbyScreenProps> = ({
  locale,
  t,
  onChangeLocale,
  soundOn,
  onToggleSound,
  onPlay,
  onStartLab,
  onOpenPrivacy,
  onOpenGuide,
  guideHref = '/guide',
  isLoggedIn,
  userHandle,
  userRank,
  userAvg,
  onAccountClick,
  onOpenAuth,
  leaderboard,
  leaderboardLoading = false,
  wsConnecting = false
}) => {
  const [activeTab, setActiveTab] = useState<'ranking' | 'rules' | 'theory'>('ranking');
  const [labModalOpen, setLabModalOpen] = useState(false);
  const brand = getBrand(locale);

  return (
    <div
      data-testid="lobby-screen"
      className="w-full max-w-[500px] md:max-w-[680px] lg:max-w-[1280px] xl:max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-10 py-4 lg:py-8 min-h-[100dvh] flex flex-col"
    >
      {/* Header */}
      <header className="flex items-center justify-between gap-2 pb-3.5 lg:pb-5 border-b-2 border-[#DDD4C2]">
        <div className="flex items-center gap-2.5 select-none shrink-0">
          <img
            src="/icon-72.webp"
            alt={brand.full}
            width={48}
            height={48}
            className="w-10 h-10 lg:w-12 lg:h-12 rounded-[11px] block shrink-0 shadow-[0_2px_0_rgba(27,25,22,0.16)]"
          />
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
          <LanguageMenu
            locale={locale}
            onChange={onChangeLocale}
            languageLabel={t.languageLabel}
            selectLabel={t.selectLanguage}
          />

          <button
            type="button"
            onClick={onToggleSound}
            aria-label={soundOn ? t.muteSound : t.unmuteSound}
            className="pill-btn w-10 h-10 lg:w-11 lg:h-11 flex items-center justify-center shrink-0"
          >
            {soundOn ? (
              <Volume2 className="w-4 h-4 lg:w-5 lg:h-5 text-[#1B1916]" strokeWidth={2.25} />
            ) : (
              <VolumeX className="w-4 h-4 lg:w-5 lg:h-5 text-[#544E46]" strokeWidth={2.25} />
            )}
          </button>

          <button
            type="button"
            onClick={onAccountClick}
            className="pill-btn px-3 sm:px-4 h-10 lg:h-11 flex items-center gap-1.5 text-xs lg:text-sm font-bold max-w-[136px] sm:max-w-[210px] min-w-0"
          >
            <User className="w-4 h-4 shrink-0 text-[#1B1916]" strokeWidth={2.25} />
            <span className="truncate">{isLoggedIn && userHandle ? `@${userHandle}` : t.signIn}</span>
          </button>
        </div>
      </header>

      {/* Main Split Editorial Layout */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-[minmax(0,1.12fr)_minmax(0,0.88fr)] gap-6 lg:gap-12 xl:gap-16 items-start pt-4 lg:pt-10 pb-6">
        {/* LEFT: Hook + Mascot Duel Stage + Instant Play CTA */}
        <div className="flex flex-col gap-4 lg:gap-6 min-w-0">
          <div className="text-center lg:text-left">
            <h1 className="font-display text-[30px] sm:text-[42px] lg:text-[54px] xl:text-[60px] font-bold text-[#1B1916] leading-[1.03] tracking-tight m-0 break-words">
              {brand.prefix}
              <span className="text-[#1D773F]">{brand.suffix}</span>
            </h1>

            <p className="inline-flex items-center justify-center lg:justify-start gap-2 mt-3 lg:mt-4 px-4 lg:px-5 py-2 lg:py-2.5 rounded-2xl bg-[#F9D63B] border-2 border-[#1B1916] shadow-[0_3px_0_#1B1916] text-[13px] sm:text-[15px] lg:text-lg font-extrabold text-[#1B1916] leading-snug max-w-[580px]">
              <HelpCircle className="w-4 h-4 lg:w-5 lg:h-5 shrink-0 text-[#1B1916]" strokeWidth={2.25} />
              <span>{t.lobbyHook}</span>
            </p>
          </div>

          <div className="ink-card p-4 sm:p-6 lg:p-9 flex flex-col gap-5 text-center">
            {/* Neutral Face-off Stage */}
            <div className="flex items-center justify-center gap-3 sm:gap-7 lg:gap-9 py-1">
              <div className="flex flex-col items-center gap-2">
                <div className="duel-card duel-card-player w-[110px] h-[118px] sm:w-[140px] sm:h-[148px] lg:w-[196px] lg:h-[208px] xl:w-[210px] xl:h-[222px] p-1.5 sm:p-2 lg:p-3 flex items-end justify-center">
                  <div className="sticky-tape" />
                  <PlayerAvatar mood="neutral" alt={t.you} priority />
                </div>
                <span className="font-display text-xs sm:text-sm lg:text-base font-bold uppercase tracking-wide text-[#1B1916]">
                  {t.you}
                </span>
              </div>

              <span className="font-display text-xs sm:text-sm lg:text-lg font-bold uppercase px-3.5 py-1.5 rounded-full bg-[#F6F2E7] border-2 border-[#1B1916] text-[#1B1916] shadow-[0_2px_0_#1B1916] mb-6">
                VS
              </span>

              <div className="flex flex-col items-center gap-2">
                <div className="duel-card duel-card-stranger w-[110px] h-[118px] sm:w-[140px] sm:h-[148px] lg:w-[196px] lg:h-[208px] xl:w-[210px] xl:h-[222px] p-1.5 sm:p-2 lg:p-3 flex items-end justify-center">
                  <div className="sticky-tape" />
                  <OpponentAvatar mood="neutral" alt={t.stranger} priority />
                </div>
                <span className="font-display text-xs sm:text-sm lg:text-base font-bold uppercase tracking-wide text-[#1B1916]">
                  {t.stranger}
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-3">
              <button
                type="button"
                data-testid="play-btn"
                onClick={onPlay}
                className="play-btn w-full bg-[#1D773F] text-white py-4 lg:py-5 px-6 flex items-center justify-center gap-2.5 text-lg lg:text-2xl font-extrabold tracking-wide"
              >
                <Play className="w-5 h-5 lg:w-6 lg:h-6 fill-white" strokeWidth={2.25} />
                <span>{wsConnecting ? t.connectingLabel : t.playCta}</span>
              </button>

              <button
                type="button"
                data-testid="lab-btn"
                onClick={() => setLabModalOpen(true)}
                className="pill-btn w-full py-3 lg:py-3.5 px-4 flex items-center justify-center gap-2 text-sm lg:text-base font-extrabold text-[#1B1916]"
              >
                <FlaskConical className="w-4 h-4 lg:w-5 lg:h-5 text-[#2553C7]" strokeWidth={2.25} />
                <span>{t.labBtn}</span>
              </button>
            </div>

            {/* Concise Payoff Strip */}
            <div className="grid grid-cols-3 divide-x divide-[#DDD4C2] border-t border-[#DDD4C2] pt-4">
              <div className="px-2">
                <div className="font-mono-num text-base sm:text-lg lg:text-xl font-bold text-[#1D773F]">+3 / +3</div>
                <div className="text-xs lg:text-sm font-semibold text-[#544E46] mt-0.5">{t.coopLabel}</div>
              </div>
              <div className="px-2">
                <div className="font-mono-num text-base sm:text-lg lg:text-xl font-bold text-[#1B1916]">+5 / 0</div>
                <div className="text-xs lg:text-sm font-semibold text-[#544E46] mt-0.5">{t.oneBetrays}</div>
              </div>
              <div className="px-2">
                <div className="font-mono-num text-base sm:text-lg lg:text-xl font-bold text-[#C92532]">+1 / +1</div>
                <div className="text-xs lg:text-sm font-semibold text-[#544E46] mt-0.5">{t.betrayLabel}</div>
              </div>
            </div>
          </div>

          {/* Guest / Rank Footer (secondary) */}
          {!isLoggedIn || !userHandle ? (
            <div className="flex items-center justify-between gap-3 px-1">
              <p className="text-xs sm:text-sm lg:text-[15px] font-medium text-[#544E46] leading-snug m-0">{t.guestNote}</p>
              <button
                type="button"
                onClick={onOpenAuth}
                className="shrink-0 text-xs sm:text-sm lg:text-[15px] font-bold text-[#2553C7] hover:underline underline-offset-4 cursor-pointer"
              >
                {t.guestRankBtn} →
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2 px-1 text-xs sm:text-sm lg:text-[15px]">
              <button
                type="button"
                onClick={onAccountClick}
                className="font-mono-num font-bold text-[#1B1916] hover:underline cursor-pointer"
              >
                @{userHandle}
              </button>
              <div className="flex items-center gap-4 font-mono-num text-[#544E46]">
                <span>
                  {t.rankLabel} <strong className="text-[#1B1916]">{userRank ? `#${userRank}` : '—'}</strong>
                </span>
                <span>
                  <strong className="text-[#1B1916]">{userAvg.toFixed(2)}</strong> {t.ptsPerRd}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* RIGHT: Secondary Panel (Ranking / Rules / Theory) */}
        <section className="surface-card p-5 sm:p-6 lg:p-8 flex flex-col min-w-0 lg:min-h-[580px]">
          <div
            role="tablist"
            aria-label="Sections"
            className="flex items-center gap-6 lg:gap-8 border-b border-[#DDD4C2] mb-5"
          >
            {([
              { id: 'ranking', label: t.tabRank },
              { id: 'rules', label: t.tabRules },
              { id: 'theory', label: t.tabTheory }
            ] as const).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  id={`lobby-tab-${tab.id}`}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  aria-controls={`lobby-panel-${tab.id}`}
                  onClick={() => setActiveTab(tab.id)}
                  className={`pb-3.5 -mb-[1.5px] text-sm lg:text-base font-bold transition-colors border-b-2 cursor-pointer ${
                    active
                      ? 'text-[#1B1916] border-[#1B1916]'
                      : 'text-[#544E46] border-transparent hover:text-[#1B1916]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* TAB 1: Ranking */}
          <div
            id="lobby-panel-ranking"
            role="tabpanel"
            aria-labelledby="lobby-tab-ranking"
            hidden={activeTab !== 'ranking'}
            className={activeTab === 'ranking' ? 'flex flex-col flex-1' : 'hidden'}
          >
            <div className="flex items-center justify-between text-xs lg:text-[13px] font-bold uppercase tracking-wider text-[#544E46] pb-3 border-b border-[#EDE6D6]">
              <span>{t.bestPlayers}</span>
              <span>{t.coinsPerRound}</span>
            </div>

            {leaderboardLoading ? (
              <div className="flex flex-col gap-3 py-4" aria-label={t.loadingLabel}>
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="h-10 rounded-xl bg-[#EDE6D6]/70 animate-pulse" />
                ))}
              </div>
            ) : leaderboard.length === 0 ? (
              <div className="flex-1 flex items-center justify-center py-14 text-center text-sm font-medium text-[#544E46]">
                {t.emptyLeaderboard}
              </div>
            ) : (
              <ul className="divide-y divide-[#EDE6D6] m-0 p-0 list-none">
                {leaderboard.map((entry, idx) => {
                  const pos = idx + 1;
                  const isMe = userHandle && entry.handle === userHandle;
                  return (
                    <li
                      key={entry.handle}
                      className={`flex items-center justify-between py-3 lg:py-3.5 px-2.5 -mx-2.5 rounded-xl transition-colors ${
                        isMe ? 'bg-[#FDF5CC]' : 'hover:bg-[#F6F2E7]/80'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`font-mono-num text-xs lg:text-sm font-bold w-6 text-right shrink-0 ${
                            pos === 1 ? 'text-[#7A5600]' : 'text-[#544E46]'
                          }`}
                        >
                          {pos}
                        </span>
                        <span className="font-mono-num text-sm lg:text-base font-bold truncate text-[#1B1916]">
                          @{entry.handle}
                        </span>
                      </div>
                      <div className="flex items-baseline gap-4 shrink-0 font-mono-num">
                        <span className="text-xs text-[#544E46]">
                          {entry.matches} {t.matchesShort}
                        </span>
                        <span className="text-base lg:text-lg font-bold text-[#1B1916] w-14 text-right">
                          {entry.avg.toFixed(2)}
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* TAB 2: Rules (kept mounted for SEO/GEO crawling) */}
          <div
            id="lobby-panel-rules"
            role="tabpanel"
            aria-labelledby="lobby-tab-rules"
            hidden={activeTab !== 'rules'}
            className={activeTab === 'rules' ? 'flex flex-col gap-5' : 'hidden'}
          >
            <div>
              <h2 className="font-display text-xl lg:text-2xl font-bold text-[#1B1916] mb-3 mt-0">
                {t.rulesCopy.payoffHeading}
              </h2>
              <div className="border-2 border-[#1B1916] rounded-xl overflow-hidden">
                <div className="grid grid-cols-[84px_1fr_1fr] sm:grid-cols-[96px_1fr_1fr] text-center text-xs sm:text-sm lg:text-base">
                  <div className="bg-[#EDE6D6] border-b border-r border-[#DDD4C2] p-2.5 font-semibold text-[#544E46]">
                    {t.moveHeader}
                  </div>
                  <div className="bg-[#E6F4EB] border-b border-r border-[#DDD4C2] p-2.5 font-bold text-[#1D773F]">
                    {t.themCoop}
                  </div>
                  <div className="bg-[#FCE8EA] border-b border-[#DDD4C2] p-2.5 font-bold text-[#A51D28]">
                    {t.themBetray}
                  </div>

                  <div className="bg-[#E6F4EB] border-b border-r border-[#DDD4C2] p-2.5 font-bold text-[#1D773F] whitespace-pre-line flex items-center justify-center">
                    {t.youCoop}
                  </div>
                  <div className="bg-white border-b border-r border-[#EDE6D6] p-3 lg:p-3.5">
                    <div className="font-mono-num text-sm lg:text-lg font-bold text-[#1D773F]">+3 / +3</div>
                    <div className="text-[11px] lg:text-xs text-[#544E46] mt-0.5">{t.outcomes.CC}</div>
                  </div>
                  <div className="bg-white border-b border-[#EDE6D6] p-3 lg:p-3.5">
                    <div className="font-mono-num text-sm lg:text-lg font-bold">
                      <span className="text-[#C92532]">0</span> / <span className="text-[#1B1916]">+5</span>
                    </div>
                    <div className="text-[11px] lg:text-xs text-[#544E46] mt-0.5">{t.outcomes.CB}</div>
                  </div>

                  <div className="bg-[#FCE8EA] border-r border-[#DDD4C2] p-2.5 font-bold text-[#A51D28] whitespace-pre-line flex items-center justify-center">
                    {t.youBetray}
                  </div>
                  <div className="bg-white border-r border-[#EDE6D6] p-3 lg:p-3.5">
                    <div className="font-mono-num text-sm lg:text-lg font-bold">
                      <span className="text-[#1B1916]">+5</span> / <span className="text-[#C92532]">0</span>
                    </div>
                    <div className="text-[11px] lg:text-xs text-[#544E46] mt-0.5">{t.outcomes.BC}</div>
                  </div>
                  <div className="bg-white p-3 lg:p-3.5">
                    <div className="font-mono-num text-sm lg:text-lg font-bold text-[#C92532]">+1 / +1</div>
                    <div className="text-[11px] lg:text-xs text-[#544E46] mt-0.5">{t.outcomes.BB}</div>
                  </div>
                </div>
              </div>
            </div>

            <dl className="divide-y divide-[#EDE6D6] border-t border-[#DDD4C2] m-0">
              {t.rulesCopy.items.map((item) => (
                <div key={item.title} className="py-3.5 grid grid-cols-1 sm:grid-cols-[175px_1fr] gap-1 sm:gap-4">
                  <dt className="text-sm lg:text-[15px] font-bold text-[#1B1916]">{item.title}</dt>
                  <dd className="text-sm lg:text-[15px] font-[450] text-[#26231F] leading-relaxed m-0">{item.body}</dd>
                </div>
              ))}
            </dl>
          </div>

          {/* TAB 3: Theory (kept mounted for SEO/GEO crawling) */}
          <article
            id="lobby-panel-theory"
            role="tabpanel"
            aria-labelledby="lobby-tab-theory"
            hidden={activeTab !== 'theory'}
            className={activeTab === 'theory' ? 'flex flex-col gap-5 text-sm lg:text-base font-[450] leading-[1.75] text-[#1F1C19]' : 'hidden'}
          >
            <section>
              <h2 className="font-display text-xl lg:text-2xl font-bold text-[#1B1916] mb-1.5 mt-0">
                {t.theoryCopy.trapHeading}
              </h2>
              <p className="m-0">{t.theoryCopy.trapBody}</p>
              <div className="mt-3 flex flex-wrap items-center gap-6 py-2.5 border-y border-[#EDE6D6] font-mono-num text-sm lg:text-base">
                <span className="flex items-center gap-2">
                  <strong className="text-[#1D773F]">+3 / +3</strong>
                  <span className="font-sans text-xs lg:text-sm font-medium text-[#544E46]">{t.theoryCopy.compareMutual}</span>
                </span>
                <span className="flex items-center gap-2">
                  <strong className="text-[#C92532]">+1 / +1</strong>
                  <span className="font-sans text-xs lg:text-sm font-medium text-[#544E46]">{t.theoryCopy.compareDefect}</span>
                </span>
              </div>
            </section>

            <section>
              <h2 className="font-display text-xl lg:text-2xl font-bold text-[#1B1916] mb-1.5 mt-0">
                {t.theoryCopy.hiddenHeading}
              </h2>
              <p className="m-0">{t.theoryCopy.hiddenBody}</p>
            </section>

            <section>
              <h2 className="font-display text-xl lg:text-2xl font-bold text-[#1B1916] mb-1.5 mt-0">
                {t.theoryCopy.axelrodHeading}
              </h2>
              <p className="m-0">{t.theoryCopy.axelrodBody}</p>
            </section>

            <footer className="pt-4 border-t border-[#DDD4C2] flex flex-wrap items-center gap-x-5 gap-y-2 text-xs lg:text-sm">
              <span className="font-bold uppercase tracking-wider text-[11px] text-[#544E46]">
                {t.theoryCopy.linksLabel}
              </span>
              {onOpenGuide && (
                <a
                  href={guideHref}
                  onClick={(e) => {
                    e.preventDefault();
                    onOpenGuide();
                  }}
                  className="inline-flex items-center gap-1 font-bold text-[#1D773F] hover:text-[#15592F] underline underline-offset-4 decoration-[#1D773F]/40 hover:decoration-[#1D773F]"
                >
                  {t.guideFooterLink}
                </a>
              )}
              <a
                href="https://ncase.me/trust/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-[#1B1916] hover:text-[#1D773F] underline underline-offset-4 decoration-[#C9C0B0] hover:decoration-[#1D773F]"
              >
                The Evolution of Trust (Nicky Case)
                <ArrowUpRight className="w-3.5 h-3.5" />
              </a>
              <a
                href="https://www.youtube.com/watch?v=mScpHTIi-kM"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-[#1B1916] hover:text-[#1D773F] underline underline-offset-4 decoration-[#C9C0B0] hover:decoration-[#1D773F]"
              >
                Veritasium: Game Theory
                <ArrowUpRight className="w-3.5 h-3.5" />
              </a>
            </footer>
          </article>
        </section>
      </div>

      {/* Subtle Guide, Privacy/Terms & Localized SEO Links Footer */}
      <footer className="mt-auto pt-5 pb-2 flex flex-col sm:flex-row flex-wrap items-center justify-center gap-2 sm:gap-5">
        <a
          href={guideHref}
          data-testid="lobby-guide-link"
          onClick={(e) => {
            if (!onOpenGuide) return;
            e.preventDefault();
            onOpenGuide();
          }}
          className="inline-flex items-center gap-1.5 text-xs lg:text-sm font-semibold text-[#1D773F] hover:text-[#15592F] underline underline-offset-4 decoration-[#1D773F]/40 hover:decoration-[#1D773F] py-2 px-3 rounded-lg transition-colors"
        >
          <span>{t.guideFooterLink}</span>
        </a>

        <a
          href="/terms"
          data-testid="privacy-btn"
          onClick={(e) => {
            e.preventDefault();
            onOpenPrivacy();
          }}
          className="inline-flex items-center gap-1.5 text-xs lg:text-sm font-semibold text-[#544E46] hover:text-[#1B1916] underline underline-offset-4 decoration-[#C9C0B0] hover:decoration-[#1B1916] py-2 px-3 rounded-lg transition-colors"
        >
          <ShieldCheck className="w-4 h-4 text-[#1D773F]" strokeWidth={2.25} aria-hidden="true" />
          <span>{t.privacyBtn}</span>
        </a>

        <nav aria-label="Languages" className="flex flex-wrap items-center justify-center gap-x-1 gap-y-1 text-[11px] lg:text-xs font-semibold text-[#544E46]">
          {(['en', 'pt', 'es', 'fr', 'de', 'ja', 'ko', 'zh'] as const).map((loc) => {
            const href = loc === 'en' ? '/' : `/${loc}`;
            const isActive = locale === loc;
            return (
              <a
                key={loc}
                href={href}
                hrefLang={loc === 'pt' ? 'pt-BR' : loc === 'zh' ? 'zh-Hans' : loc}
                onClick={(e) => {
                  e.preventDefault();
                  onChangeLocale(loc);
                }}
                className={`px-2 py-1.5 rounded-md transition-colors ${
                  isActive ? 'text-[#1B1916] font-extrabold underline underline-offset-4' : 'text-[#544E46] hover:text-[#1B1916]'
                }`}
              >
                {loc.toUpperCase()}
              </a>
            );
          })}
        </nav>
      </footer>

      {/* Strategy Lab Campaign Length Picker Modal */}
      <ModalDialog
        open={labModalOpen}
        onClose={() => setLabModalOpen(false)}
        ariaLabel={t.labTitle}
        maxWidthClass="max-w-[400px]"
      >
        <button
          type="button"
          onClick={() => setLabModalOpen(false)}
          aria-label={t.closeModal}
          className="pill-btn w-8 h-8 flex items-center justify-center absolute top-4 right-4"
        >
          <X className="w-4 h-4" strokeWidth={2.25} />
        </button>

        <div className="flex flex-col gap-3.5">
          <div className="flex items-center gap-2 pr-8">
            <FlaskConical className="w-5 h-5 text-[#2553C7] shrink-0" strokeWidth={2.25} />
            <h2 className="font-display text-xl font-bold text-[#1B1916] m-0">{t.labTitle}</h2>
          </div>

          <p className="text-xs font-medium text-[#544E46] leading-relaxed m-0">{t.labSub}</p>

          <div className="grid grid-cols-3 gap-2.5 pt-1">
            {([4, 6, 10] as const).map((len) => (
              <button
                key={len}
                type="button"
                data-testid={`lab-len-${len}`}
                onClick={() => {
                  setLabModalOpen(false);
                  onStartLab(len);
                }}
                className="play-btn bg-[#E5EFF7] hover:bg-[#D4E6F5] text-[#1B1916] py-3 px-2 flex flex-col items-center justify-center gap-0.5"
              >
                <span className="font-mono-num text-xl font-extrabold leading-none">{len}</span>
                <span className="text-[10.5px] font-bold text-[#2553C7]">
                  {formatStr(t.labMatchesOption, { n: len }).replace(String(len), '').trim() || 'matches'}
                </span>
              </button>
            ))}
          </div>
        </div>
      </ModalDialog>
    </div>
  );
};
