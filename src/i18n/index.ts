import {
  BRAND_BY_LOCALE,
  LOCALE_LABELS,
  SUPPORTED_LOCALES,
  TRANSLATIONS,
  type Locale,
  type Translations as BaseTranslations
} from './translations';
import {
  BOT_OPPONENTS_EN,
  BOT_OPPONENTS_PT,
  EXTRA_TRANSLATIONS,
  type ExtraTranslations
} from './extra';

export type Translations = BaseTranslations & ExtraTranslations;

const LOCALE_STORAGE_KEY = 'trustfold_locale';

export function getLocaleFromPath(pathname?: string): Locale | null {
  const clean = (pathname ?? (typeof window !== 'undefined' ? window.location.pathname : '/'))
    .replace(/\/+$/, '')
    .toLowerCase();
  const code = clean.slice(1) as Locale;
  if (clean.startsWith('/') && SUPPORTED_LOCALES.includes(code) && code !== 'en') {
    return code;
  }
  return null;
}

export function detectInitialLocale(): Locale {
  const fromPath = getLocaleFromPath();
  if (fromPath) return fromPath;

  try {
    const saved = localStorage.getItem(LOCALE_STORAGE_KEY) as Locale | null;
    if (saved && SUPPORTED_LOCALES.includes(saved)) return saved;
  } catch {
    // ignore storage errors
  }

  const langs =
    Array.isArray(navigator.languages) && navigator.languages.length > 0
      ? navigator.languages
      : [navigator.language || 'en'];

  for (const lang of langs) {
    const lower = String(lang || '').toLowerCase();
    if (lower.startsWith('pt')) return 'pt';
    if (lower.startsWith('es')) return 'es';
    if (lower.startsWith('fr')) return 'fr';
    if (lower.startsWith('de')) return 'de';
    if (lower.startsWith('ja')) return 'ja';
    if (lower.startsWith('ko')) return 'ko';
    if (lower.startsWith('zh')) return 'zh';
    if (lower.startsWith('en')) return 'en';
  }
  return 'en';
}

export function applyDocumentLocale(locale: Locale) {
  const htmlLang = locale === 'pt' ? 'pt-BR' : locale === 'zh' ? 'zh-CN' : locale;
  document.documentElement.lang = htmlLang;
  document.title = EXTRA_TRANSLATIONS[locale].pageTitle;
  const descEl = document.querySelector('meta[name="description"]');
  if (descEl) {
    descEl.setAttribute('content', TRANSLATIONS[locale].tagline);
  }
}

export function saveUserLocale(locale: Locale) {
  try {
    localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    // ignore storage errors
  }
  applyDocumentLocale(locale);
}

export function getBrand(locale: Locale) {
  return BRAND_BY_LOCALE[locale];
}

export function getT(locale: Locale): Translations {
  const base = TRANSLATIONS[locale];
  const extra = EXTRA_TRANSLATIONS[locale];
  const botDict = locale === 'pt' ? BOT_OPPONENTS_PT : BOT_OPPONENTS_EN;
  return {
    ...base,
    ...extra,
    opponents: {
      ...botDict,
      ...base.opponents
    }
  };
}

export function formatStr(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''));
}

export { LOCALE_LABELS, SUPPORTED_LOCALES };
export type { Locale };
