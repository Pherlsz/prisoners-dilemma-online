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
    className="bg-[#FAF7F0] border-[1.5px] border-[#D8CEBC] hover:border-[#1B1916] hover:bg-white rounded-2xl p-4 sm:p-5 transition-colors flex flex-col gap-2 no-underline group focus-visible:outline-[3px] focus-visible:outline-[#2553C7] focus-visible:outline-offset-2"
  >
    <div className="flex items-start justify-between gap-2.5">
      <div className="min-w-0">
        <span className="inline-block font-mono-num text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#EAE2D2] text-[#2E2924] mb-1.5">
          {kindLabel}
        </span>
        <h3 className="text-[16px] sm:text-[17px] font-extrabold text-[#141210] leading-[1.35] m-0 group-hover:text-[#115E2E] transition-colors">
          {item.title}
        </h3>
        <div className="text-xs font-semibold text-[#3E3933] mt-0.5">{item.source}</div>
      </div>
      <ArrowUpRight className="w-4 h-4 text-[#3E3933] group-hover:text-[#115E2E] shrink-0 mt-1" aria-hidden="true" />
    </div>
    <p className="text-[14.5px] sm:text-[15px] font-[450] text-[#24201C] leading-[1.6] m-0">{item.desc}</p>
  </a>
);

function splitNashValue(raw: string): { score: string; detail: string } | null {
  const parts = raw.split(/\s+[—–]\s+/);
  if (parts.length >= 2) {
    return { score: parts[0].trim(), detail: parts.slice(1).join(' — ').trim() };
  }
  return null;
}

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
      className="w-full max-w-[820px] mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-8 min-h-[100dvh] flex flex-col gap-5 sm:gap-6"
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

      <nav aria-label="Breadcrumb" className="text-xs sm:text-[13px] font-semibold text-[#3E3933] flex items-center gap-2">
        <a
          href={homeHref}
          onClick={(e) => {
            e.preventDefault();
            onBack();
          }}
          className="text-[#3E3933] hover:text-[#141210] underline underline-offset-4 decoration-[#A89E8E] hover:decoration-[#141210] rounded-sm focus-visible:outline-[3px] focus-visible:outline-[#2553C7] focus-visible:outline-offset-2"
        >
          {c.breadcrumbHome}
        </a>
        <span aria-hidden="true">/</span>
        <span className="text-[#141210] font-bold">{c.breadcrumbCurrent}</span>
      </nav>

      <article className="guide-article bg-white border-2 border-[#D8CEBC] rounded-3xl px-5 py-6 sm:px-10 sm:py-10 lg:px-12 lg:py-11 shadow-[0_6px_28px_rgba(27,25,22,0.06)] flex flex-col gap-8">
        {/* Hero */}
        <section className="flex flex-col gap-3.5">
          <div className="inline-flex items-center gap-1.5 self-start font-mono-num text-[11px] font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-[#FFF4BF] border border-[#C9A227] text-[#3F2B00]">
            <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{c.badge}</span>
          </div>
          <h1 className="font-sans text-[28px] sm:text-[36px] lg:text-[40px] font-extrabold text-[#141210] leading-[1.15] tracking-[-0.02em] m-0">
            {c.h1}
          </h1>
          <p className="text-[17px] sm:text-[19px] font-medium text-[#2A2622] leading-[1.65] m-0 max-w-[65ch]">
            {c.lead}
          </p>
        </section>

        {/* Section 1: Payoff Matrix */}
        <section className="flex flex-col gap-4 pt-7 border-t border-[#EAE2D3]">
          <h2 className="font-sans text-[20px] sm:text-[23px] font-extrabold text-[#141210] leading-[1.25] tracking-[-0.01em] m-0">
            {c.matrixHeading}
          </h2>
          <p className="guide-body text-[16px] sm:text-[17px] m-0 max-w-[65ch]">{c.matrixIntro}</p>

          <div className="overflow-x-auto border-2 border-[#1B1916] rounded-2xl bg-white">
            <table className="w-full border-collapse text-center text-sm sm:text-[15px]">
              <caption className="sr-only">{c.matrixHeading}</caption>
              <thead>
                <tr>
                  <th
                    scope="col"
                    className="bg-[#F2ECE0] border-b border-r border-[#D8CEBC] px-3 py-3.5 font-extrabold text-[#141210] w-[30%]"
                  >
                    {c.matrixHeaders[0]}
                  </th>
                  <th
                    scope="col"
                    className="bg-[#E8F5EC] border-b border-r border-[#D8CEBC] px-3 py-3.5 font-extrabold text-[#115E2E] w-[35%]"
                  >
                    {c.matrixHeaders[1]}
                  </th>
                  <th
                    scope="col"
                    className="bg-[#FDECEF] border-b border-[#D8CEBC] px-3 py-3.5 font-extrabold text-[#9B1823] w-[35%]"
                  >
                    {c.matrixHeaders[2]}
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th
                    scope="row"
                    className="bg-[#E8F5EC] border-b border-r border-[#D8CEBC] px-3 py-4 font-extrabold text-[#115E2E]"
                  >
                    {c.matrixRows[0][0]}
                  </th>
                  <td className="border-b border-r border-[#EAE2D3] px-3 py-4 font-mono-num text-base sm:text-lg font-bold text-[#115E2E] bg-[#F8FCF9]">
                    {c.matrixRows[0][1]}
                  </td>
                  <td className="border-b border-[#EAE2D3] px-3 py-4 font-mono-num text-base sm:text-lg font-bold text-[#141210]">
                    {c.matrixRows[0][2]}
                  </td>
                </tr>
                <tr>
                  <th
                    scope="row"
                    className="bg-[#FDECEF] border-r border-[#D8CEBC] px-3 py-4 font-extrabold text-[#9B1823]"
                  >
                    {c.matrixRows[1][0]}
                  </th>
                  <td className="border-r border-[#EAE2D3] px-3 py-4 font-mono-num text-base sm:text-lg font-bold text-[#141210]">
                    {c.matrixRows[1][1]}
                  </td>
                  <td className="px-3 py-4 font-mono-num text-base sm:text-lg font-bold text-[#9B1823] bg-[#FFF8F9]">
                    {c.matrixRows[1][2]}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <p className="guide-body text-[15.5px] sm:text-[16.5px] m-0 max-w-[65ch]">{c.matrixNote}</p>
        </section>

        {/* Section 2: Nash vs Pareto */}
        <section className="flex flex-col gap-3.5 pt-7 border-t border-[#EAE2D3]">
          <h2 className="font-sans text-[20px] sm:text-[23px] font-extrabold text-[#141210] leading-[1.25] tracking-[-0.01em] m-0">
            {c.nashHeading}
          </h2>
          <p className="guide-body text-[16px] sm:text-[17px] m-0 max-w-[65ch]">{c.nashBody}</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
            {c.nashPoints.map((pt) => {
              const split = splitNashValue(pt.value);
              const isCoop = pt.tone === 'coop';
              return (
                <div
                  key={pt.label}
                  className={`rounded-2xl p-4 sm:p-5 border-2 ${
                    isCoop
                      ? 'bg-[#EBF7EF] border-[#115E2E]/30'
                      : 'bg-[#FEF0F2] border-[#9B1823]/25'
                  }`}
                >
                  <div
                    className={`text-xs font-extrabold uppercase tracking-wider leading-snug ${
                      isCoop ? 'text-[#115E2E]' : 'text-[#9B1823]'
                    }`}
                  >
                    {pt.label}
                  </div>
                  {split ? (
                    <div className="mt-2 flex flex-wrap items-baseline gap-2">
                      <span
                        className={`font-mono-num text-base sm:text-lg font-extrabold px-2 py-0.5 rounded-lg ${
                          isCoop
                            ? 'bg-white text-[#115E2E] border border-[#115E2E]/25'
                            : 'bg-white text-[#9B1823] border border-[#9B1823]/25'
                        }`}
                      >
                        {split.score}
                      </span>
                      <span className="font-sans text-[15px] sm:text-base font-semibold text-[#1A1816]">
                        {split.detail}
                      </span>
                    </div>
                  ) : (
                    <div className="font-sans text-[15px] sm:text-base font-semibold text-[#1A1816] mt-2">
                      {pt.value}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Section 3: Hidden Ending */}
        <section className="flex flex-col gap-3 pt-7 border-t border-[#EAE2D3]">
          <h2 className="font-sans text-[20px] sm:text-[23px] font-extrabold text-[#141210] leading-[1.25] tracking-[-0.01em] m-0">
            {c.hiddenHeading}
          </h2>
          <p className="guide-body text-[16px] sm:text-[17px] m-0 max-w-[65ch]">{c.hiddenBody}</p>
        </section>

        {/* Section 4: Axelrod */}
        <section className="flex flex-col gap-4 pt-7 border-t border-[#EAE2D3]">
          <h2 className="font-sans text-[20px] sm:text-[23px] font-extrabold text-[#141210] leading-[1.25] tracking-[-0.01em] m-0">
            {c.axelrodHeading}
          </h2>
          <p className="guide-body text-[16px] sm:text-[17px] m-0 max-w-[65ch]">{c.axelrodBody}</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {c.axelrodTraits.map((tr) => (
              <div
                key={tr.title}
                className="bg-[#FAF7F0] border border-[#DCD3C1] rounded-2xl p-4 sm:p-5"
              >
                <div className="text-[15px] sm:text-base font-extrabold text-[#141210] flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-[#6B4B00] shrink-0" aria-hidden="true" />
                  <span>{tr.title}</span>
                </div>
                <p className="text-[14.5px] sm:text-[15px] font-[450] text-[#24201C] mt-1.5 m-0 leading-[1.6]">
                  {tr.desc}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Section 5: Classic Strategies */}
        <section className="flex flex-col gap-4 pt-7 border-t border-[#EAE2D3]">
          <h2 className="font-sans text-[20px] sm:text-[23px] font-extrabold text-[#141210] leading-[1.25] tracking-[-0.01em] m-0">
            {c.strategiesHeading}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {c.strategies.map((st) => (
              <div
                key={st.name}
                className="bg-[#FAF7F0] border border-[#DCD3C1] rounded-2xl p-4 sm:p-5 flex flex-col gap-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-[16px] sm:text-[17px] font-extrabold text-[#141210] leading-[1.35] m-0">
                    {st.name}
                  </h3>
                  <span className="font-mono-num text-[11px] font-bold uppercase px-2.5 py-0.5 rounded-full bg-[#EAE2D2] text-[#2E2924] shrink-0">
                    {st.tag}
                  </span>
                </div>
                <p className="text-[14.5px] sm:text-[15px] font-[450] text-[#24201C] leading-[1.6] m-0">
                  {st.desc}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Section 6: Curated External Resources (Localized + English) */}
        <section className="flex flex-col gap-5 pt-7 border-t border-[#EAE2D3]">
          <div className="flex items-center gap-2.5">
            <Compass className="w-5 h-5 text-[#1D4ED8] shrink-0" aria-hidden="true" />
            <h2 className="font-sans text-[20px] sm:text-[23px] font-extrabold text-[#141210] leading-[1.25] tracking-[-0.01em] m-0">
              {c.resourcesHeading}
            </h2>
          </div>

          {c.localResources.length > 0 && (
            <div className="flex flex-col gap-3">
              <div className="text-xs font-extrabold uppercase tracking-wider text-[#115E2E]">
                {c.localResourcesLabel}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {c.localResources.map((item) => (
                  <ResourceCard key={item.url} item={item} kindLabel={c.kindLabels[item.kind]} />
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-col gap-3">
            <div className="text-xs font-extrabold uppercase tracking-wider text-[#3E3933]">
              {c.englishResourcesLabel}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {ENGLISH_ESSENTIAL_RESOURCES.map((item) => (
                <ResourceCard key={item.url} item={item} kindLabel={c.kindLabels[item.kind]} />
              ))}
            </div>
          </div>
        </section>
      </article>

      {/* Bottom CTA back to game */}
      <footer className="ink-card p-5 sm:p-6 bg-[#E8F5EC] flex flex-col sm:flex-row items-center justify-between gap-4 mt-1">
        <div className="text-center sm:text-left">
          <div className="font-sans text-lg sm:text-xl font-extrabold text-[#141210]">{c.playCtaTitle}</div>
          <p className="text-sm font-medium text-[#1B3022] mt-1 m-0">{c.playCtaSub}</p>
        </div>
        <a
          href={homeHref}
          onClick={(e) => {
            e.preventDefault();
            onBack();
          }}
          className="play-btn bg-[#115E2E] text-white px-6 py-3 text-sm sm:text-base font-extrabold inline-flex items-center gap-2 shrink-0 no-underline"
        >
          <Play className="w-4 h-4 fill-white" aria-hidden="true" />
          <span>{c.playCtaBtn}</span>
        </a>
      </footer>
    </div>
  );
};
