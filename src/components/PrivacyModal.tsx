import React, { useEffect, useState } from 'react';
import { X, ShieldCheck, Scale, FileText } from 'lucide-react';
import { ModalDialog } from './ModalDialog';
import { hasAnalyticsConsent, setAnalyticsConsent } from '../utils/telemetry';
import type { Translations } from '../i18n';

interface PrivacyModalProps {
  open: boolean;
  t: Translations;
  onClose: () => void;
  onConsentChange: (granted: boolean) => void;
}

export const PrivacyModal: React.FC<PrivacyModalProps> = ({
  open,
  t,
  onClose,
  onConsentChange
}) => {
  const [optIn, setOptIn] = useState(false);
  const [activeTab, setActiveTab] = useState<'privacy' | 'terms'>('privacy');

  useEffect(() => {
    if (open) {
      setOptIn(hasAnalyticsConsent());
      setActiveTab('privacy');
    }
  }, [open]);

  const handleToggle = (next: boolean) => {
    setOptIn(next);
    setAnalyticsConsent(next);
    onConsentChange(next);
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      ariaLabel={t.privacyTitle}
      maxWidthClass="max-w-[540px] lg:max-w-[640px]"
    >
      <button
        type="button"
        onClick={onClose}
        aria-label={t.closeModal}
        className="pill-btn w-9 h-9 flex items-center justify-center absolute top-4 right-4 z-10"
      >
        <X className="w-4 h-4" strokeWidth={2.25} />
      </button>

      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-2.5 pr-10">
          <ShieldCheck className="w-6 h-6 text-[#1D773F] shrink-0" strokeWidth={2.25} />
          <h2 className="font-display text-xl sm:text-2xl font-bold text-[#1B1916] m-0">{t.privacyTitle}</h2>
        </div>

        {/* Accessible 2-Tab Switcher */}
        <div
          role="tablist"
          aria-label={t.privacyTitle}
          className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[#EDE6D6] border border-[#DDD4C2]"
        >
          <button
            type="button"
            role="tab"
            id="tab-privacy"
            aria-selected={activeTab === 'privacy'}
            aria-controls="panel-privacy"
            data-testid="tab-privacy"
            onClick={() => setActiveTab('privacy')}
            className={`py-2 px-3 rounded-xl text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
              activeTab === 'privacy'
                ? 'bg-[#FFFDF8] text-[#1B1916] shadow-[0_2px_0_rgba(27,25,22,0.12)] border border-[#1B1916]/15'
                : 'text-[#544E46] hover:text-[#1B1916]'
            }`}
          >
            <FileText className="w-3.5 h-3.5 shrink-0" strokeWidth={2.25} />
            <span>{t.privacyTabPrivacy}</span>
          </button>
          <button
            type="button"
            role="tab"
            id="tab-terms"
            aria-selected={activeTab === 'terms'}
            aria-controls="panel-terms"
            data-testid="tab-terms"
            onClick={() => setActiveTab('terms')}
            className={`py-2 px-3 rounded-xl text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
              activeTab === 'terms'
                ? 'bg-[#FFFDF8] text-[#1B1916] shadow-[0_2px_0_rgba(27,25,22,0.12)] border border-[#1B1916]/15'
                : 'text-[#544E46] hover:text-[#1B1916]'
            }`}
          >
            <Scale className="w-3.5 h-3.5 shrink-0" strokeWidth={2.25} />
            <span>{t.privacyTabTerms}</span>
          </button>
        </div>

        {/* Scrollable Legal Body */}
        <div className="flex flex-col gap-3 max-h-[55dvh] sm:max-h-[60dvh] overflow-y-auto pr-1">
          {activeTab === 'privacy' ? (
            <div id="panel-privacy" role="tabpanel" aria-labelledby="tab-privacy" className="flex flex-col gap-3">
              <p className="text-xs sm:text-sm font-medium text-[#4C4740] leading-relaxed m-0">{t.privacyIntro}</p>

              <div className="surface-card p-3.5 sm:p-4 bg-[#FFFDF8] border-2 border-[#1B1916]/15 flex flex-col gap-2">
                <div className="text-xs sm:text-sm font-extrabold text-[#1B1916]">{t.privacyOptionalTitle}</div>
                <p className="text-xs sm:text-[13px] font-medium text-[#4C4740] leading-relaxed m-0">
                  {t.privacyOptionalBody}
                </p>
                <label className="flex items-center gap-2.5 pt-1 cursor-pointer select-none text-xs sm:text-sm font-bold text-[#1B1916]">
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

              <div className="surface-card p-3.5 sm:p-4 bg-[#E6F4EB] border-[#1D773F]/35 flex flex-col gap-1">
                <div className="text-xs sm:text-sm font-extrabold text-[#1D773F]">{t.privacyMinorsTitle}</div>
                <p className="text-xs sm:text-[13px] font-medium text-[#1B1916] leading-relaxed m-0">
                  {t.privacyMinorsBody}
                </p>
              </div>

              <div className="surface-card p-3.5 sm:p-4 bg-[#FAF6EC] flex flex-col gap-1">
                <div className="text-xs sm:text-sm font-extrabold text-[#1B1916]">{t.privacyEssentialTitle}</div>
                <p className="text-xs sm:text-[13px] font-medium text-[#4C4740] leading-relaxed m-0">
                  {t.privacyEssentialBody}
                </p>
              </div>

              <div className="surface-card p-3.5 sm:p-4 bg-[#FAF6EC] flex flex-col gap-1">
                <div className="text-xs sm:text-sm font-extrabold text-[#1B1916]">{t.privacyLegalBasisTitle}</div>
                <p className="text-xs sm:text-[13px] font-medium text-[#4C4740] leading-relaxed m-0">
                  {t.privacyLegalBasisBody}
                </p>
              </div>

              <div className="surface-card p-3.5 sm:p-4 bg-[#E5EFF7] border-[#B6CBE0] flex flex-col gap-1">
                <div className="text-xs sm:text-sm font-extrabold text-[#1B1916]">{t.privacyRightsTitle}</div>
                <p className="text-xs sm:text-[13px] font-medium text-[#2F3B48] leading-relaxed m-0">
                  {t.privacyRightsBody}
                </p>
              </div>
            </div>
          ) : (
            <div id="panel-terms" role="tabpanel" aria-labelledby="tab-terms" className="flex flex-col gap-3">
              <div className="surface-card p-3.5 sm:p-4 bg-[#FAF6EC] flex flex-col gap-1">
                <div className="text-xs sm:text-sm font-extrabold text-[#1B1916]">{t.termsNatureTitle}</div>
                <p className="text-xs sm:text-[13px] font-medium text-[#4C4740] leading-relaxed m-0">
                  {t.termsNatureBody}
                </p>
              </div>

              <div className="surface-card p-3.5 sm:p-4 bg-[#FAF6EC] flex flex-col gap-1">
                <div className="text-xs sm:text-sm font-extrabold text-[#1B1916]">{t.termsOpponentsTitle}</div>
                <p className="text-xs sm:text-[13px] font-medium text-[#4C4740] leading-relaxed m-0">
                  {t.termsOpponentsBody}
                </p>
              </div>

              <div className="surface-card p-3.5 sm:p-4 bg-[#FAF6EC] flex flex-col gap-1">
                <div className="text-xs sm:text-sm font-extrabold text-[#1B1916]">{t.termsConductTitle}</div>
                <p className="text-xs sm:text-[13px] font-medium text-[#4C4740] leading-relaxed m-0">
                  {t.termsConductBody}
                </p>
              </div>

              <div className="surface-card p-3.5 sm:p-4 bg-[#FAF6EC] flex flex-col gap-1">
                <div className="text-xs sm:text-sm font-extrabold text-[#1B1916]">{t.termsLiabilityTitle}</div>
                <p className="text-xs sm:text-[13px] font-medium text-[#4C4740] leading-relaxed m-0">
                  {t.termsLiabilityBody}
                </p>
              </div>
            </div>
          )}

          <p className="text-[11px] sm:text-xs font-semibold text-[#544E46] leading-snug m-0 pt-2 border-t border-[#EDE6D6]">
            {t.termsUpdatedNote}
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="play-btn w-full bg-[#1B1916] text-white py-2.5 sm:py-3 text-sm sm:text-base font-extrabold"
        >
          {t.closeModal}
        </button>
      </div>
    </ModalDialog>
  );
};
