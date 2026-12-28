import React, { useEffect, useRef, useState } from 'react';
import { Globe, ChevronDown, Check } from 'lucide-react';
import { LOCALE_LABELS, SUPPORTED_LOCALES, type Locale } from '../i18n';

interface LanguageMenuProps {
  locale: Locale;
  onChange: (locale: Locale) => void;
  languageLabel?: string;
  selectLabel?: string;
}

const LOCALE_CODES: Record<Locale, string> = {
  pt: 'PT',
  en: 'EN',
  es: 'ES',
  fr: 'FR',
  de: 'DE',
  ja: 'JA',
  ko: 'KO',
  zh: 'ZH'
};

export const LanguageMenu: React.FC<LanguageMenuProps> = ({
  locale,
  onChange,
  languageLabel = 'Language',
  selectLabel = 'Select language'
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const handleOutside = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('pointerdown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('pointerdown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        data-testid="lang-menu-btn"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`pill-btn h-10 lg:h-11 px-3 lg:px-4 flex items-center gap-1.5 text-xs lg:text-sm font-bold text-[#1B1916] ${
          open ? 'border-[#1B1916] bg-white' : ''
        }`}
      >
        <Globe className="w-4 h-4 text-[#544E46] shrink-0" strokeWidth={2.25} aria-hidden="true" />
        <span className="sr-only">{languageLabel}: </span>
        <span className="sm:hidden font-mono-num text-[11px] font-bold">{LOCALE_CODES[locale]}</span>
        <span className="hidden sm:inline max-w-[104px] truncate">{LOCALE_LABELS[locale]}</span>
        <ChevronDown
          strokeWidth={2.25}
          className={`w-4 h-4 text-[#544E46] shrink-0 transition-transform duration-150 ${
            open ? 'rotate-180 text-[#1B1916]' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={selectLabel}
          className="fixed top-[66px] left-1/2 -translate-x-1/2 sm:absolute sm:top-auto sm:left-auto sm:right-0 sm:translate-x-0 sm:mt-2 w-[272px] lg:w-[310px] max-w-[calc(100vw-24px)] rounded-2xl bg-[#FFFDF8] border-2 border-[#1B1916] p-2.5 z-50"
          style={{ boxShadow: '0 10px 28px rgba(27, 25, 22, 0.14), 0 3px 0 rgba(27, 25, 22, 0.1)' }}
        >
          <div className="grid grid-cols-2 gap-1.5">
            {SUPPORTED_LOCALES.map((loc) => {
              const selected = loc === locale;
              return (
                <button
                  key={loc}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => {
                    onChange(loc);
                    setOpen(false);
                  }}
                  className={`flex items-center justify-between gap-1.5 px-2.5 py-2.5 rounded-xl text-left text-xs lg:text-sm font-bold transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#E6F4EB] text-[#1D773F]'
                      : 'text-[#1B1916] hover:bg-[#F6F2E7]'
                  }`}
                >
                  <span className="flex items-center gap-1.5 min-w-0">
                    <span
                      className={`font-mono-num text-[9.5px] lg:text-[10.5px] font-bold px-1.5 py-0.5 rounded-md shrink-0 ${
                        selected
                          ? 'bg-[#1D773F] text-white'
                          : 'bg-[#EDE6D6] text-[#544E46]'
                      }`}
                    >
                      {LOCALE_CODES[loc]}
                    </span>
                    <span className="truncate">{LOCALE_LABELS[loc]}</span>
                  </span>
                  {selected && <Check className="w-3.5 h-3.5 text-[#1D773F] shrink-0" aria-hidden="true" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
