// Zero-PII helper: never infer country from IANA timezone or UI locale.
// Country comes strictly from trusted proxy header or offline volatile-RAM GeoIP lookup.

const CONTINENT_BY_COUNTRY = {
  // South America (SA)
  AR: 'SA', BO: 'SA', BR: 'SA', CL: 'SA', CO: 'SA', EC: 'SA', GF: 'SA',
  GY: 'SA', PE: 'SA', PY: 'SA', SR: 'SA', UY: 'SA', VE: 'SA',
  // North & Central America / Caribbean (NA)
  BS: 'NA', BZ: 'NA', CA: 'NA', CR: 'NA', CU: 'NA', DO: 'NA', SV: 'NA',
  GT: 'NA', HN: 'NA', HT: 'NA', JM: 'NA', MX: 'NA', NI: 'NA', PA: 'NA',
  PR: 'NA', TT: 'NA', US: 'NA',
  // Europe (EU)
  AD: 'EU', AL: 'EU', AT: 'EU', BA: 'EU', BE: 'EU', BG: 'EU', BY: 'EU',
  CH: 'EU', CY: 'EU', CZ: 'EU', DE: 'EU', DK: 'EU', EE: 'EU', ES: 'EU',
  FI: 'EU', FR: 'EU', GB: 'EU', GR: 'EU', HR: 'EU', HU: 'EU', IE: 'EU',
  IS: 'EU', IT: 'EU', LT: 'EU', LU: 'EU', LV: 'EU', MD: 'EU', ME: 'EU',
  MK: 'EU', MT: 'EU', NL: 'EU', NO: 'EU', PL: 'EU', PT: 'EU', RO: 'EU',
  RS: 'EU', RU: 'EU', SE: 'EU', SI: 'EU', SK: 'EU', UA: 'EU', XK: 'EU',
  // Asia (AS)
  AE: 'AS', AF: 'AS', AM: 'AS', AZ: 'AS', BD: 'AS', BH: 'AS', BN: 'AS',
  CN: 'AS', GE: 'AS', HK: 'AS', ID: 'AS', IL: 'AS', IN: 'AS', IQ: 'AS',
  IR: 'AS', JO: 'AS', JP: 'AS', KG: 'AS', KH: 'AS', KP: 'AS', KR: 'AS',
  KW: 'AS', KZ: 'AS', LA: 'AS', LB: 'AS', LK: 'AS', MM: 'AS', MN: 'AS',
  MO: 'AS', MY: 'AS', NP: 'AS', OM: 'AS', PH: 'AS', PK: 'AS', PS: 'AS',
  QA: 'AS', SA: 'AS', SG: 'AS', SY: 'AS', TH: 'AS', TJ: 'AS', TM: 'AS',
  TR: 'AS', TW: 'AS', UZ: 'AS', VN: 'AS', YE: 'AS',
  // Africa (AF)
  AO: 'AF', BF: 'AF', BI: 'AF', BJ: 'AF', BW: 'AF', CD: 'AF', CF: 'AF',
  CG: 'AF', CI: 'AF', CM: 'AF', CV: 'AF', DZ: 'AF', EG: 'AF', ET: 'AF',
  GA: 'AF', GH: 'AF', GM: 'AF', GN: 'AF', GQ: 'AF', GW: 'AF', KE: 'AF',
  LR: 'AF', LS: 'AF', LY: 'AF', MA: 'AF', MG: 'AF', ML: 'AF', MR: 'AF',
  MU: 'AF', MW: 'AF', MZ: 'AF', NA: 'AF', NE: 'AF', NG: 'AF', RW: 'AF',
  SD: 'AF', SL: 'AF', SN: 'AF', SO: 'AF', SS: 'AF', SZ: 'AF', TD: 'AF',
  TG: 'AF', TN: 'AF', TZ: 'AF', UG: 'AF', ZA: 'AF', ZM: 'AF', ZW: 'AF',
  // Oceania (OC)
  AU: 'OC', FJ: 'OC', NZ: 'OC', PG: 'OC', WS: 'OC'
};

export function getContinentForCountry(countryCode) {
  if (typeof countryCode !== 'string') return 'unknown';
  const cc = countryCode.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(cc) || cc === 'UN' || cc === 'XX' || cc === 'ZZ') return 'unknown';
  return CONTINENT_BY_COUNTRY[cc] || 'unknown';
}

export function resolveGeoFromTimezone(_timeZone, _fallbackLocale = 'en', headerCountry = null, continentHint = null) {
  const cleanHeader =
    typeof headerCountry === 'string' && /^[A-Z]{2}$/.test(headerCountry.trim().toUpperCase())
      ? headerCountry.trim().toUpperCase()
      : null;

  if (cleanHeader && cleanHeader !== 'ZZ' && cleanHeader !== 'XX' && cleanHeader !== 'T1') {
    const cleanContinent =
      typeof continentHint === 'string' && /^(SA|NA|EU|AS|AF|OC|AN)$/.test(continentHint.trim().toUpperCase())
        ? continentHint.trim().toUpperCase()
        : getContinentForCountry(cleanHeader);
    return { country: cleanHeader, region: cleanContinent };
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
