import React from 'react';
import { ArrowLeft, ShieldCheck, Gamepad2, Lock, UserCheck } from 'lucide-react';
import type { Translations } from '../i18n';

interface TermsScreenProps {
  t: Translations;
  onBack: () => void;
}

export const TermsScreen: React.FC<TermsScreenProps> = ({ t, onBack }) => {
  return (
    <div
      data-testid="terms-screen"
      className="w-full max-w-[600px] mx-auto px-4 sm:px-6 py-6 sm:py-10 min-h-[100dvh] flex flex-col justify-center"
    >
      <div className="flex flex-col gap-4">
        <header className="flex items-center justify-between gap-3">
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
            <h1 className="font-display text-lg sm:text-xl font-bold text-[#1B1916] m-0 truncate">
              {t.privacyTitle}
            </h1>
          </div>
        </header>

        <section className="surface-card p-5 sm:p-6 bg-[#FFFDF8]">
          <ul className="list-none p-0 m-0 flex flex-col gap-4">
            <li className="flex items-start gap-3">
              <Gamepad2 className="w-5 h-5 text-[#1D773F] shrink-0 mt-0.5" strokeWidth={2.25} />
              <span className="text-sm sm:text-[15px] font-medium text-[#1B1916] leading-relaxed">
                {t.termsBasicGame}
              </span>
            </li>
            <li className="flex items-start gap-3">
              <Lock className="w-5 h-5 text-[#2553C7] shrink-0 mt-0.5" strokeWidth={2.25} />
              <span className="text-sm sm:text-[15px] font-medium text-[#1B1916] leading-relaxed">
                {t.termsBasicPrivacy}
              </span>
            </li>
            <li className="flex items-start gap-3">
              <UserCheck className="w-5 h-5 text-[#7A5600] shrink-0 mt-0.5" strokeWidth={2.25} />
              <span className="text-sm sm:text-[15px] font-medium text-[#1B1916] leading-relaxed">
                {t.termsBasicAccount}
              </span>
            </li>
          </ul>
        </section>

        <footer className="pt-1 flex items-center justify-between gap-3">
          <span className="text-xs font-semibold text-[#544E46]">{t.termsUpdatedNote}</span>
          <button
            type="button"
            onClick={onBack}
            className="play-btn bg-[#1B1916] text-white px-5 py-2 text-sm font-extrabold shrink-0"
          >
            {t.backToGame}
          </button>
        </footer>
      </div>
    </div>
  );
};
