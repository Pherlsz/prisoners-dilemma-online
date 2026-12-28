// Zero-PII helper: never infer Brazilian macro-regions or country from IANA timezone or UI locale.
// Country comes strictly from trusted proxy header (when present); region stays 'unknown'.

export function resolveGeoFromTimezone(_timeZone, _fallbackLocale = 'en', headerCountry = null) {
  const cleanHeader =
    typeof headerCountry === 'string' && /^[A-Z]{2}$/.test(headerCountry.trim().toUpperCase())
      ? headerCountry.trim().toUpperCase()
      : null;

  if (cleanHeader && cleanHeader !== 'ZZ' && cleanHeader !== 'XX') {
    return { country: cleanHeader, region: 'unknown' };
  }

  return { country: 'UN', region: 'unknown' };
}

export function getTimeBucket(hour) {
  if (hour === null || hour === undefined || hour === '') return 'unknown';
  const h = Number(hour);
  if (!Number.isFinite(h) || h < 0 || h > 23) return 'unknown';
  if (h < 6) return 'night';
  if (h < 12) return 'morning';
  if (h < 18) return 'afternoon';
  return 'evening';
}
