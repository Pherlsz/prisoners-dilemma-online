import React from 'react';
import { ArrowLeft, ArrowUpRight, BookOpen, Play, Sparkles, Compass } from 'lucide-react';
import { LanguageMenu } from './LanguageMenu';
import { ENGLISH_ESSENTIAL_RESOURCES, GUIDE_CONTENT, type GuideResource } from '../data/guideContent';
import type { Locale } from '../i18n';

interface GuideScreenProps {
  locale: Locale;
  onChangeLocale: (loc: Locale) => void;
  onBack: () => void;
  homeHref: string;
}

const ResourceCard: React.FC<{ item: GuideResource; kindLabel: string }> = ({ item, kindLabel }) => (
  <a
    href={item.url}
    target="_blank"
    rel="noopener noreferrer"
    className="surface-card p-4 bg-[#FFFDF8] hover:border-[#1B1916] transition-colors flex flex-col gap-1.5 no-underline group"
  >
    <div className="flex items-start justify-between gap-2">
      <div className="min-w-0">
        <span className="inline-block font-mono-num text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#EDE6D6] text-[#544E46] mb-1">
          {kindLabel}
        </span>
        <h3 className="text-sm sm:text-base font-extrabold text-[#1B1916] m-0 group-hover:text-[#1D773F] transition-colors">
          {item.title}
        </h3>
        <div className="text-[11px] font-semibold text-[#544E46] mt-0.5">{item.source}</div>
      </div>
      <ArrowUpRight className="w-4 h-4 text-[#544E46] group-hover:text-[#1D773F] shrink-0 mt-1" aria-hidden="true" />
    </div>
    <p className="text-xs sm:text-sm text-[#4C4740] leading-relaxed m-0">{item.desc}</p>
  </a>
);

export const GuideScreen: React.FC<GuideScreenProps> = ({
  locale,
  onChangeLocale,
  onBack,
  homeHref
}) => {
  const c = GUIDE_CONTENT[locale] || GUIDE_CONTENT.en;

  return (
    <div
      data-testid="guide-screen"
      className="w-full max-w-[860px] mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-8 min-h-[100dvh] flex flex-col gap-6"
    >
      <header className="flex items-center justify-between gap-3 pb-3.5 border-b-2 border-[#DDD4C2]">
        <a
          href={homeHref}
          data-testid="guide-back-btn"
          onClick={(e) => {
            e.preventDefault();
            onBack();
          }}
          className="pill-btn px-3.5 h-10 inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold shrink-0 no-underline"
        >
          <ArrowLeft className="w-4 h-4" strokeWidth={2.25} aria-hidden="true" />
          <span>{c.backBtn}</span>
        </a>

        <LanguageMenu locale={locale} onChange={onChangeLocale} />
      </header>

      <nav aria-label="Breadcrumb" className="text-xs font-semibold text-[#544E46] flex items-center gap-2">
        <a
          href={homeHref}
          onClick={(e) => {
            e.preventDefault();
            onBack();
          }}
          className="hover:text-[#1B1916] underline underline-offset-4 decoration-[#C9C0B0]"
        >
          {c.breadcrumbHome}
        </a>
        <span aria-hidden="true">/</span>
        <span className="text-[#1B1916]">{c.breadcrumbCurrent}</span>
      </nav>

      <article className="flex flex-col gap-8 text-[#2B2723]">
        {/* Hero */}
        <section className="flex flex-col gap-3">
          <div className="inline-flex items-center gap-1.5 self-start font-mono-num text-[11px] font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-[#FDF5CC] border border-[#1B1916]/25 text-[#5A4000]">
            <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{c.badge}</span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-bold text-[#1B1916] leading-[1.1] tracking-tight m-0">
            {c.h1}
          </h1>
          <p className="text-base sm:text-lg font-medium text-[#4C4740] leading-relaxed m-0 max-w-[68ch]">
            {c.lead}
          </p>
        </section>

        {/* Section 1: Payoff Matrix */}
        <section className="flex flex-col gap-3.5">
          <h2 className="font-display text-xl sm:text-2xl font-bold text-[#1B1916] m-0">{c.matrixHeading}</h2>
          <p className="text-sm sm:text-base leading-relaxed m-0">{c.matrixIntro}</p>

          <div className="border-2 border-[#1B1916] rounded-2xl overflow-hidden bg-[#FFFDF8]">
            <div className="grid grid-cols-3 text-center text-xs sm:text-sm">
              <div className="bg-[#EDE6D6] border-b border-r border-[#DDD4C2] p-3 font-bold text-[#544E46]">
                {c.matrixHeaders[0]}
              </div>
              <div className="bg-[#E6F4EB] border-b border-r border-[#DDD4C2] p-3 font-bold text-[#1D773F]">
                {c.matrixHeaders[1]}
              </div>
              <div className="bg-[#FCE8EA] border-b border-[#DDD4C2] p-3 font-bold text-[#A51D28]">
                {c.matrixHeaders[2]}
              </div>

              <div className="bg-[#E6F4EB] border-b border-r border-[#DDD4C2] p-3 font-bold text-[#1D773F] flex items-center justify-center">
                {c.matrixRows[0][0]}
              </div>
              <div className="border-b border-r border-[#EDE6D6] p-3.5 font-mono-num text-sm sm:text-base font-bold text-[#1D773F]">
                {c.matrixRows[0][1]}
              </div>
              <div className="border-b border-[#EDE6D6] p-3.5 font-mono-num text-sm sm:text-base font-bold text-[#1B1916]">
                {c.matrixRows[0][2]}
              </div>

              <div className="bg-[#FCE8EA] border-r border-[#DDD4C2] p-3 font-bold text-[#A51D28] flex items-center justify-center">
                {c.matrixRows[1][0]}
              </div>
              <div className="border-r border-[#EDE6D6] p-3.5 font-mono-num text-sm sm:text-base font-bold text-[#1B1916]">
                {c.matrixRows[1][1]}
              </div>
              <div className="p-3.5 font-mono-num text-sm sm:text-base font-bold text-[#C92532]">
                {c.matrixRows[1][2]}
              </div>
            </div>
          </div>

          <p className="text-sm sm:text-base leading-relaxed text-[#4C4740] m-0">{c.matrixNote}</p>
        </section>

        {/* Section 2: Nash vs Pareto */}
        <section className="flex flex-col gap-3">
          <h2 className="font-display text-xl sm:text-2xl font-bold text-[#1B1916] m-0">{c.nashHeading}</h2>
          <p className="text-sm sm:text-base leading-relaxed m-0">{c.nashBody}</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {c.nashPoints.map((pt) => (
              <div
                key={pt.label}
                className={`surface-card p-4 ${pt.tone === 'coop' ? 'bg-[#E6F4EB]' : 'bg-[#FCE8EA]'}`}
              >
                <div className={`text-xs font-extrabold uppercase tracking-wider ${pt.tone === 'coop' ? 'text-[#1D773F]' : 'text-[#A51D28]'}`}>
                  {pt.label}
                </div>
                <div className="font-mono-num text-sm sm:text-base font-bold text-[#1B1916] mt-1">
                  {pt.value}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Section 3: Hidden Ending */}
        <section className="flex flex-col gap-2.5">
          <h2 className="font-display text-xl sm:text-2xl font-bold text-[#1B1916] m-0">{c.hiddenHeading}</h2>
          <p className="text-sm sm:text-base leading-relaxed text-[#35312C] m-0">{c.hiddenBody}</p>
        </section>

        {/* Section 4: Axelrod */}
        <section className="flex flex-col gap-3.5">
          <h2 className="font-display text-xl sm:text-2xl font-bold text-[#1B1916] m-0">{c.axelrodHeading}</h2>
          <p className="text-sm sm:text-base leading-relaxed text-[#35312C] m-0">{c.axelrodBody}</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {c.axelrodTraits.map((tr) => (
              <div key={tr.title} className="surface-card p-4 bg-[#FFFDF8]">
                <div className="text-sm font-extrabold text-[#1B1916] flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-[#7A5600] shrink-0" aria-hidden="true" />
                  <span>{tr.title}</span>
                </div>
                <p className="text-xs sm:text-sm text-[#4C4740] mt-1 m-0 leading-relaxed">{tr.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Section 5: Classic Strategies */}
        <section className="flex flex-col gap-3.5">
          <h2 className="font-display text-xl sm:text-2xl font-bold text-[#1B1916] m-0">{c.strategiesHeading}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {c.strategies.map((st) => (
              <div key={st.name} className="surface-card p-4 bg-[#FFFDF8] flex flex-col gap-1">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm sm:text-base font-extrabold text-[#1B1916] m-0">{st.name}</h3>
                  <span className="font-mono-num text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-[#EDE6D6] text-[#544E46] shrink-0">
                    {st.tag}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-[#4C4740] leading-relaxed m-0">{st.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Section 6: Curated External Resources (Localized + English) */}
        <section className="flex flex-col gap-4 pt-2 border-t border-[#DDD4C2]">
          <div className="flex items-center gap-2">
            <Compass className="w-5 h-5 text-[#2553C7] shrink-0" aria-hidden="true" />
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#1B1916] m-0">{c.resourcesHeading}</h2>
          </div>

          {c.localResources.length > 0 && (
            <div className="flex flex-col gap-2.5">
              <div className="text-xs font-extrabold uppercase tracking-wider text-[#1D773F]">
                {c.localResourcesLabel}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {c.localResources.map((item) => (
                  <ResourceCard key={item.url} item={item} kindLabel={c.kindLabels[item.kind]} />
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-col gap-2.5">
            <div className="text-xs font-extrabold uppercase tracking-wider text-[#544E46]">
              {c.englishResourcesLabel}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {ENGLISH_ESSENTIAL_RESOURCES.map((item) => (
                <ResourceCard key={item.url} item={item} kindLabel={c.kindLabels[item.kind]} />
              ))}
            </div>
          </div>
        </section>
      </article>

      {/* Bottom CTA back to game */}
      <footer className="ink-card p-5 sm:p-6 bg-[#E6F4EB] flex flex-col sm:flex-row items-center justify-between gap-4 mt-2">
        <div className="text-center sm:text-left">
          <div className="font-display text-lg sm:text-xl font-bold text-[#1B1916]">{c.playCtaTitle}</div>
          <p className="text-xs sm:text-sm font-medium text-[#2F3E34] mt-0.5 m-0">{c.playCtaSub}</p>
        </div>
        <a
          href={homeHref}
          onClick={(e) => {
            e.preventDefault();
            onBack();
          }}
          className="play-btn bg-[#1D773F] text-white px-6 py-3 text-sm sm:text-base font-extrabold inline-flex items-center gap-2 shrink-0 no-underline"
        >
          <Play className="w-4 h-4 fill-white" aria-hidden="true" />
          <span>{c.playCtaBtn}</span>
        </a>
      </footer>
    </div>
  );
};
