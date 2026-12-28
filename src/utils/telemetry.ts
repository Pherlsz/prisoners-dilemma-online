// Cloudflare-style cookie-less, stateless telemetry.
// Zero cookies, zero localStorage/sessionStorage tracking, zero IP, zero fingerprinting.
// Session carryover stays strictly in volatile tab memory and resets on refresh/close.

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

export interface ClientContext {
  localHour: number;
  dayOfWeek: number;
  deviceType: 'mobile' | 'tablet' | 'desktop';
  inputType: 'touch' | 'mouse' | 'unknown';
  referrerDomain: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  matchesInSession: number;
  prevMatchBetrayed: boolean;
}

// Volatile in-memory state only — never touches localStorage, sessionStorage, or cookies.
let inMemorySessionMatches = 0;
let inMemoryPrevBetrayed = false;

function getDeviceType(): 'mobile' | 'tablet' | 'desktop' {
  const w = typeof window !== 'undefined' ? window.innerWidth : 1024;
  if (w <= 640) return 'mobile';
  if (w <= 1024) return 'tablet';
  return 'desktop';
}

function getInputType(): 'touch' | 'mouse' | 'unknown' {
  try {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return 'unknown';
    return window.matchMedia('(pointer: coarse)').matches ? 'touch' : 'mouse';
  } catch {
    return 'unknown';
  }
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

function getUtmParam(name: string): string {
  try {
    const raw = new URLSearchParams(window.location.search).get(name) || '';
    return raw.toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 32);
  } catch {
    return '';
  }
}

/**
 * Returns stateless, cookie-less aggregate context (zero storage, zero IP, zero fingerprint).
 * Country, continent, OS family, and browser family are derived transiently server-side.
 */
export function getClientContext(): ClientContext {
  const now = new Date();
  return {
    localHour: now.getHours(),
    dayOfWeek: now.getDay(),
    deviceType: getDeviceType(),
    inputType: getInputType(),
    referrerDomain: getReferrerDomain(),
    utmSource: getUtmParam('utm_source'),
    utmMedium: getUtmParam('utm_medium'),
    utmCampaign: getUtmParam('utm_campaign'),
    matchesInSession: inMemorySessionMatches,
    prevMatchBetrayed: inMemoryPrevBetrayed
  };
}

export function recordMatchForSessionCarryover(history?: Array<{ them: 'C' | 'B' }>) {
  inMemorySessionMatches += 1;
  if (Array.isArray(history) && history.length > 0) {
    const oppBetrays = history.filter((h) => h.them === 'B').length;
    const endedBetrayed = history[history.length - 1].them === 'B';
    const highBetrayal = oppBetrays / history.length >= 0.4;
    inMemoryPrevBetrayed = endedBetrayed || highBetrayal;
  }
}

export function trackTelemetryEvent(event: TelemetryEventName, extra?: { utmSource?: string }) {
  try {
    const payload: Record<string, string> = { event };
    const utm = extra?.utmSource ?? getUtmParam('utm_source');
    if (utm) payload.utmSource = utm;
    const body = JSON.stringify(payload);
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      const blob = new Blob([body], { type: 'application/json' });
      navigator.sendBeacon('/api/telemetry/event', blob);
    } else {
      fetch('/api/telemetry/event', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
        keepalive: true
      }).catch(() => {});
    }
  } catch {
    // ignore telemetry failures
  }
}
