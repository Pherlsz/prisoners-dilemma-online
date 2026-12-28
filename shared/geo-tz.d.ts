export function getContinentForCountry(countryCode?: string | null): string
export function resolveGeoFromTimezone(
  timeZone?: string | null,
  fallbackLocale?: string,
  headerCountry?: string | null,
  continentHint?: string | null
): { country: string; region: string }
export function getTimeBucket(hour: number | null | undefined): 'night' | 'morning' | 'afternoon' | 'evening' | 'unknown'
