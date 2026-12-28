export function resolveGeoFromTimezone(
  timeZone?: string,
  fallbackLocale?: string,
  headerCountry?: string | null
): { country: string; region: string }
export function getTimeBucket(hour: number): 'night' | 'morning' | 'afternoon' | 'evening' | 'unknown'
