import React from 'react';
import { BarChart3, X } from 'lucide-react';
import type { Translations } from '../i18n';

interface AnalyticsConsentPromptProps {
  t: Translations;
  onAccept: () => void;
  onDismiss: () => void;
  onCloseSession: () => void;
  onViewTerms: () => void;
}

export const AnalyticsConsentPrompt: React.FC<AnalyticsConsentPromptProps> = ({
  t,
  onAccept,
  onDismiss,
  onCloseSession,
  onViewTerms
}) => {
  return (
    <aside
      role="region"
      aria-label={t.consentPromptTitle}
      data-testid="consent-prompt"
      className="fixed bottom-3 inset-x-3 sm:left-auto sm:right-4 sm:bottom-4 sm:w-[390px] z-30"
    >
      <div className="ink-card bg-[#FFFDF8] p-4 flex flex-col gap-3 relative shadow-[0_6px_0_rgba(27,25,22,0.16),0_16px_36px_rgba(27,25,22,0.14)]">
        <button
          type="button"
          onClick={onCloseSession}
          aria-label={t.closeModal}
          className="pill-btn w-7 h-7 flex items-center justify-center absolute top-3 right-3"
        >
          <X className="w-3.5 h-3.5" strokeWidth={2.25} />
        </button>

        <div className="flex items-start gap-2.5 pr-8">
          <span className="w-8 h-8 rounded-xl bg-[#E6F4EB] border border-[#1D773F]/30 flex items-center justify-center shrink-0 mt-0.5">
            <BarChart3 className="w-4 h-4 text-[#1D773F]" strokeWidth={2.25} />
          </span>
          <div className="flex flex-col gap-1 min-w-0">
            <h2 className="text-sm font-extrabold text-[#1B1916] leading-snug m-0">
              {t.consentPromptTitle}
            </h2>
            <p className="text-xs font-medium text-[#4C4740] leading-relaxed m-0">
              {t.consentPromptBody}{' '}
              <button
                type="button"
                onClick={onViewTerms}
                className="underline underline-offset-2 font-bold text-[#1B1916] hover:text-[#1D773F] cursor-pointer"
              >
                {t.consentViewTerms}
              </button>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            data-testid="consent-accept-btn"
            onClick={onAccept}
            className="play-btn flex-1 bg-[#1D773F] text-white py-2 px-3 text-xs sm:text-sm font-extrabold"
          >
            {t.consentAcceptBtn}
          </button>
          <button
            type="button"
            data-testid="consent-dismiss-btn"
            onClick={onDismiss}
            className="pill-btn flex-1 py-2 px-3 text-xs font-bold text-[#1B1916]"
          >
            {t.consentDismissBtn}
          </button>
        </div>
      </div>
    </aside>
  );
};
