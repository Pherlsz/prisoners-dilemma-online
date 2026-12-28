// Privacy-by-design telemetry: optional analytics are strictly OFF by default.
// Zero IP, zero cookies, zero fingerprint, zero persistent guest tracking.

const CONSENT_KEY = 'pdo_analytics_consent';
const PROMPT_DISMISSED_KEY = 'pdo_analytics_prompt_dismissed';
const SESSION_MATCHES_KEY = 'pdo_tab_matches';
const SESSION_PREV_BETRAYED_KEY = 'pdo_tab_prev_betrayed';

export type TelemetryEventName =
  | 'share_open'
  | 'share_native'
  | 'share_download_png'
  | 'share_copy_link'
  | 'share_include_bot'
  | 'guest_to_ranked'
  | 'lab_started'
  | 'lab_completed'
  | 'result_rendered'
  | 'result_render_failed'
  | 'result_retry';

const DIAGNOSTIC_EVENTS = new Set<TelemetryEventName>([
  'result_rendered',
  'result_render_failed',
  'result_retry'
]);

export interface ClientContext {
  localHour: number;
  dayOfWeek: number;
  deviceType: 'mobile' | 'tablet' | 'desktop';
  referrerDomain: string;
  utmSource: string;
  matchesInSession: number;
  prevMatchBetrayed: boolean;
}

export function hasAnalyticsConsent(): boolean {
  try {
    return localStorage.getItem(CONSENT_KEY) === 'granted';
  } catch {
    return false;
  }
}

export function shouldShowConsentPrompt(): boolean {
  try {
    return (
      localStorage.getItem(CONSENT_KEY) !== 'granted' &&
      localStorage.getItem(PROMPT_DISMISSED_KEY) !== '1'
    );
  } catch {
    return false;
  }
}

export function dismissConsentPrompt(): void {
  try {
    localStorage.setItem(PROMPT_DISMISSED_KEY, '1');
  } catch {
    // ignore storage restrictions
  }
}

export function setAnalyticsConsent(granted: boolean): void {
  try {
    if (granted) {
      localStorage.setItem(CONSENT_KEY, 'granted');
      localStorage.setItem(PROMPT_DISMISSED_KEY, '1');
    } else {
      localStorage.removeItem(CONSENT_KEY);
      sessionStorage.removeItem(SESSION_MATCHES_KEY);
      sessionStorage.removeItem(SESSION_PREV_BETRAYED_KEY);
    }
  } catch {
    // ignore storage restrictions
  }
}

function getDeviceType(): 'mobile' | 'tablet' | 'desktop' {
  const w = typeof window !== 'undefined' ? window.innerWidth : 1024;
  if (w <= 640) return 'mobile';
  if (w <= 1024) return 'tablet';
  return 'desktop';
}

function getReferrerDomain(): string {
  try {
    const ref = document.referrer;
    if (!ref) return 'direct';
    const host = new URL(ref).hostname.toLowerCase().replace(/^www\./, '');
    if (!host || host === window.location.hostname.toLowerCase()) return 'direct';
    return host.slice(0, 64);
  } catch {
    return 'direct';
  }
}

function getUtmSource(): string {
  try {
    const raw = new URLSearchParams(window.location.search).get('utm_source') || '';
    return raw.toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 32);
  } catch {
    return '';
  }
}

/**
 * Returns optional coarse context ONLY when the user explicitly opted into analytics.
 * Returns null by default (zero sessionStorage, zero referrer/UTM, zero OS info).
 */
export function getClientContext(): ClientContext | null {
  if (!hasAnalyticsConsent()) return null;

  const now = new Date();
  let matchesInSession = 0;
  let prevMatchBetrayed = false;
  try {
    matchesInSession = Math.max(0, Number(sessionStorage.getItem(SESSION_MATCHES_KEY) || 0));
    prevMatchBetrayed = sessionStorage.getItem(SESSION_PREV_BETRAYED_KEY) === '1';
  } catch {
    // ignore storage restrictions
  }

  return {
    localHour: now.getHours(),
    dayOfWeek: now.getDay(),
    deviceType: getDeviceType(),
    referrerDomain: getReferrerDomain(),
    utmSource: getUtmSource(),
    matchesInSession,
    prevMatchBetrayed
  };
}

export function recordMatchForSessionCarryover(history?: Array<{ them: 'C' | 'B' }>) {
  if (!hasAnalyticsConsent()) return;
  try {
    const cur = Math.max(0, Number(sessionStorage.getItem(SESSION_MATCHES_KEY) || 0));
    sessionStorage.setItem(SESSION_MATCHES_KEY, String(cur + 1));

    if (Array.isArray(history) && history.length > 0) {
      const oppBetrays = history.filter((h) => h.them === 'B').length;
      const endedBetrayed = history[history.length - 1].them === 'B';
      const highBetrayal = oppBetrays / history.length >= 0.4;
      sessionStorage.setItem(SESSION_PREV_BETRAYED_KEY, endedBetrayed || highBetrayal ? '1' : '0');
    }
  } catch {
    // ignore storage restrictions
  }
}

export function trackTelemetryEvent(event: TelemetryEventName, extra?: { utmSource?: string }) {
  const isDiagnostic = DIAGNOSTIC_EVENTS.has(event);
  if (!isDiagnostic && !hasAnalyticsConsent()) return;

  try {
    const payload: Record<string, string> = { event };
    if (!isDiagnostic) {
      const utm = extra?.utmSource ?? getUtmSource();
      if (utm) payload.utmSource = utm;
    }
    fetch('/api/telemetry/event', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      keepalive: true
    }).catch(() => {});
  } catch {
    // ignore telemetry failures
  }
}
