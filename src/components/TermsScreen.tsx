import React, { useEffect, useState } from 'react';
import { ArrowLeft, ShieldCheck, Gamepad2, Lock, Scale, BarChart3 } from 'lucide-react';
import { hasAnalyticsConsent, setAnalyticsConsent } from '../utils/telemetry';
import type { Translations } from '../i18n';

interface TermsScreenProps {
  t: Translations;
  onBack: () => void;
  onConsentChange: (granted: boolean) => void;
}

export const TermsScreen: React.FC<TermsScreenProps> = ({
  t,
  onBack,
  onConsentChange
}) => {
  const [optIn, setOptIn] = useState(false);

  useEffect(() => {
    setOptIn(hasAnalyticsConsent());
  }, []);

  const handleToggle = (next: boolean) => {
    setOptIn(next);
    setAnalyticsConsent(next);
    onConsentChange(next);
  };

  return (
    <div
      data-testid="terms-screen"
      className="w-full max-w-[760px] mx-auto px-4 sm:px-6 py-5 lg:py-10 min-h-[100dvh] flex flex-col gap-5"
    >
      {/* Header */}
      <header className="flex items-center justify-between gap-3 pb-3 border-b-2 border-[#DDD4C2]">
        <button
          type="button"
          data-testid="terms-back-btn"
          onClick={onBack}
          className="pill-btn px-3.5 h-10 inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold shrink-0"
        >
          <ArrowLeft className="w-4 h-4" strokeWidth={2.25} />
          <span>{t.backToGame}</span>
        </button>

        <div className="flex items-center gap-2 min-w-0">
          <ShieldCheck className="w-5 h-5 text-[#1D773F] shrink-0" strokeWidth={2.25} />
          <h1 className="font-display text-lg sm:text-2xl font-bold text-[#1B1916] m-0 truncate">
            {t.privacyTitle}
          </h1>
        </div>
      </header>

      {/* Intro */}
      <p className="text-sm sm:text-base font-medium text-[#4C4740] leading-relaxed m-0">
        {t.privacyIntro}
      </p>

      {/* 4 concise, scannable cards */}
      <div className="flex flex-col gap-3.5">
        <section className="surface-card p-4 sm:p-5 bg-[#FFFDF8] flex gap-3.5 items-start">
          <Gamepad2 className="w-5 h-5 text-[#1D773F] shrink-0 mt-0.5" strokeWidth={2.25} />
          <div className="flex flex-col gap-1 min-w-0">
            <h2 className="text-sm sm:text-base font-extrabold text-[#1B1916] m-0">
              {t.termsNatureTitle}
            </h2>
            <p className="text-xs sm:text-sm font-medium text-[#4C4740] leading-relaxed m-0">
              {t.termsNatureBody} {t.termsOpponentsBody}
            </p>
          </div>
        </section>

        <section className="surface-card p-4 sm:p-5 bg-[#FFFDF8] flex gap-3.5 items-start">
          <Lock className="w-5 h-5 text-[#2553C7] shrink-0 mt-0.5" strokeWidth={2.25} />
          <div className="flex flex-col gap-1 min-w-0">
            <h2 className="text-sm sm:text-base font-extrabold text-[#1B1916] m-0">
              {t.privacyEssentialTitle}
            </h2>
            <p className="text-xs sm:text-sm font-medium text-[#4C4740] leading-relaxed m-0">
              {t.privacyEssentialBody} {t.privacyRightsBody}
            </p>
          </div>
        </section>

        <section className="surface-card p-4 sm:p-5 bg-[#FFFDF8] flex gap-3.5 items-start">
          <Scale className="w-5 h-5 text-[#7A5600] shrink-0 mt-0.5" strokeWidth={2.25} />
          <div className="flex flex-col gap-1 min-w-0">
            <h2 className="text-sm sm:text-base font-extrabold text-[#1B1916] m-0">
              {t.termsConductTitle}
            </h2>
            <p className="text-xs sm:text-sm font-medium text-[#4C4740] leading-relaxed m-0">
              {t.termsConductBody} {t.termsLiabilityBody}
            </p>
          </div>
        </section>

        <section className="ink-card p-4 sm:p-5 bg-[#E6F4EB] border-[#1B1916] flex gap-3.5 items-start">
          <BarChart3 className="w-5 h-5 text-[#1D773F] shrink-0 mt-0.5" strokeWidth={2.25} />
          <div className="flex flex-col gap-2 min-w-0 flex-1">
            <h2 className="text-sm sm:text-base font-extrabold text-[#1B1916] m-0">
              {t.privacyOptionalTitle}
            </h2>
            <p className="text-xs sm:text-sm font-medium text-[#1B1916]/85 leading-relaxed m-0">
              {t.privacyOptionalBody}
            </p>
            <label className="flex items-center gap-2.5 pt-1 cursor-pointer select-none text-xs sm:text-sm font-extrabold text-[#1B1916]">
              <input
                type="checkbox"
                data-testid="analytics-optin-checkbox"
                checked={optIn}
                onChange={(e) => handleToggle(e.target.checked)}
                className="w-4 h-4 sm:w-5 sm:h-5 accent-[#1D773F] shrink-0"
              />
              <span>{t.privacyToggleLabel}</span>
            </label>
          </div>
        </section>
      </div>

      {/* Subtle footer */}
      <footer className="mt-auto pt-4 border-t border-[#DDD4C2] flex flex-col sm:flex-row items-center justify-between gap-3">
        <span className="text-xs font-semibold text-[#544E46]">{t.termsUpdatedNote}</span>
        <button
          type="button"
          onClick={onBack}
          className="play-btn bg-[#1B1916] text-white px-6 py-2.5 text-sm font-extrabold shrink-0"
        >
          {t.backToGame}
        </button>
      </footer>
    </div>
  );
};
