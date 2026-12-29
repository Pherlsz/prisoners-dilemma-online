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

export function getGuidePathForLocale(locale: Locale): string {
  if (locale === 'en') return '/guide';
  if (locale === 'pt') return '/pt/guia';
  if (locale === 'es') return '/es/guia';
  return `/${locale}/guide`;
}

export function getLocaleFromPath(pathname?: string): Locale | null {
  const clean = (pathname ?? (typeof window !== 'undefined' ? window.location.pathname : '/'))
    .replace(/\/+$/, '')
    .toLowerCase();
  const guideMatch = clean.match(/^\/(pt|es|fr|de|ja|ko|zh)\/(guia|guide)$/);
  if (guideMatch) return guideMatch[1] as Locale;
  if (clean === '/guide') return 'en';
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

const GUIDE_PAGE_TITLES: Record<Locale, string> = {
  en: "Prisoner's Dilemma & Game Theory Guide — Strategies, Payoffs & Axelrod",
  pt: 'Guia do Dilema do Prisioneiro e Teoria dos Jogos — Estratégias e Exemplos',
  es: 'Guía del Dilema del Prisionero y Teoría de Juegos — Estrategias y Recursos',
  fr: 'Guide du Dilemme du Prisonnier et Théorie des Jeux — Stratégies',
  de: 'Gefangenendilemma & Spieltheorie Leitfaden — Strategien & Axelrod',
  ja: '囚人のジレンマとゲーム理論ガイド — 利得表・戦略・おすすめ教材',
  ko: '죄수의 딜레마와 게임 이론 가이드 — 보수 행렬·전략·추천 자료',
  zh: '囚徒困境与博弈论指南 — 收益矩阵、经典策略与精选资料'
};

export function applyDocumentLocale(locale: Locale, pageType: 'game' | 'guide' | 'terms' = 'game') {
  const htmlLang = locale === 'pt' ? 'pt-BR' : locale === 'zh' ? 'zh-CN' : locale;
  document.documentElement.lang = htmlLang;
  if (pageType === 'game') {
    document.title = EXTRA_TRANSLATIONS[locale].pageTitle;
  } else if (pageType === 'guide') {
    document.title = GUIDE_PAGE_TITLES[locale];
  } else {
    document.title = `${EXTRA_TRANSLATIONS[locale].privacyTitle} — Prisoner's Dilemma Online`;
  }
}

export function saveUserLocale(locale: Locale, pageType: 'game' | 'guide' | 'terms' = 'game') {
  try {
    localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    // ignore storage errors
  }
  applyDocumentLocale(locale, pageType);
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
