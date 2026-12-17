export type Place = { name: string; region: string; country: string; lat: number; lon: number }
export type Prefs = {
  unit: 'C' | 'F'
  wind: 'km/h' | 'mph' | 'm/s'
  clock: '12h' | '24h'
  theme: 'Light' | 'Dark' | 'System'
  motion: boolean
  layout: string[]
  hidden: string[]
}
export const places: Place[] = [
  ['Monterey', 'California', 'United States', 36.6002, -121.8947],
  ['Kolkata', 'West Bengal', 'India', 22.5726, 88.3639],
  ['Barasat', 'West Bengal', 'India', 22.7223, 88.481],
  ['London', 'England', 'United Kingdom', 51.5085, -0.1257],
  ['Tokyo', 'Tokyo', 'Japan', 35.6895, 139.6917],
  ['New York', 'New York', 'United States', 40.7143, -74.006],
  ['San Francisco', 'California', 'United States', 37.7749, -122.4194],
  ['Mumbai', 'Maharashtra', 'India', 19.0728, 72.8826],
  ['New Delhi', 'Delhi', 'India', 28.6139, 77.209],
  ['Paris', 'Île-de-France', 'France', 48.8534, 2.3488],
  ['Sydney', 'New South Wales', 'Australia', -33.8679, 151.2073],
  ['Bengaluru', 'Karnataka', 'India', 12.9716, 77.5946],
].map(([name, region, country, lat, lon]) => ({
  name: String(name),
  region: String(region),
  country: String(country),
  lat: +lat,
  lon: +lon,
}))
export const keyOf = (p: Place) => p.lat.toFixed(3) + ',' + p.lon.toFixed(3)
export const label = (p: Place) =>
  [p.name, p.country === 'United States' ? p.region : p.country].filter(Boolean).join(', ')
export function validPlace(p: Place): boolean {
  return (
    !!p &&
    typeof p.name === 'string' &&
    !!p.name.trim() &&
    typeof p.country === 'string' &&
    typeof p.region === 'string' &&
    Number.isFinite(p.lat) &&
    Math.abs(p.lat) <= 90 &&
    Number.isFinite(p.lon) &&
    Math.abs(p.lon) <= 180
  )
}
export function preferences(p: Prefs, defaults: Prefs): Prefs {
  const result = { ...defaults }
  if (!p || typeof p !== 'object') return result
  if (['C', 'F'].includes(p.unit)) result.unit = p.unit
  if (['km/h', 'mph', 'm/s'].includes(p.wind)) result.wind = p.wind
  if (['12h', '24h'].includes(p.clock)) result.clock = p.clock
  if (['Light', 'Dark', 'System'].includes(p.theme)) result.theme = p.theme
  if (typeof p.motion === 'boolean') result.motion = p.motion
  if (Array.isArray(p.layout))
    result.layout = Array.from(
      new Set([...p.layout.filter((id) => defaults.layout.includes(id)), ...defaults.layout]),
    )
  if (Array.isArray(p.hidden)) {
    const hidden = Array.from(new Set(p.hidden.filter((id) => result.layout.includes(id))))
    if (hidden.length < result.layout.length) result.hidden = hidden
  }
  return result
}
export function getStored<T>(key: string, otherwise: T): T {
  try {
    const raw = JSON.parse(localStorage.getItem('atmo:' + key) || 'null')
    if (key === 'place' && !validPlace(raw)) return otherwise
    if (key === 'recent' || key === 'saved')
      return Array.isArray(raw) ? (raw.filter(validPlace) as T) : otherwise
    if (
      key.startsWith('air:') &&
      (!known(raw?.us_aqi) || !known(raw?.fetched) || typeof raw.time !== 'string')
    )
      return otherwise
    return raw ?? otherwise
  } catch {
    return otherwise
  }
}
export function save(key: string, obj: unknown) {
  try {
    localStorage.setItem('atmo:' + key, JSON.stringify(obj))
  } catch {
    /* Private storage may be disabled. */
  }
}

type Reading = {
  time: string
  temperature_2m: number
  apparent_temperature: number
  weather_code: number
  is_day: number
  wind_speed_10m: number
  wind_direction_10m: number
  wind_gusts_10m: number
  relative_humidity_2m: number
  pressure_msl: number
  precipitation: number
  cloud_cover: number
  dew_point_2m: number
}
type ForecastHour = Reading & { precipitation_probability: number; uv_index: number; visibility: number }
type Day = {
  time: string
  temperature_2m_max: number
  temperature_2m_min: number
  weather_code: number
  precipitation_probability_max: number
  precipitation_sum: number
  uv_index_max: number
  wind_speed_10m_max: number
  sunrise: string
  sunset: string
}
type Columns<T> = { [K in keyof T]: T[K][] }
export type Weather = {
  timezone: string
  current: Reading
  hourly: Columns<ForecastHour>
  daily: Columns<Day>
  fetched: number
}
export type Air = {
  time: string
  us_aqi: number
  pm2_5: number
  pm10: number
  ozone: number
  nitrogen_dioxide: number
  sulphur_dioxide: number
  carbon_monoxide: number
  fetched: number
}
const current =
  'temperature_2m,apparent_temperature,weather_code,is_day,wind_speed_10m,wind_direction_10m,wind_gusts_10m,relative_humidity_2m,pressure_msl,precipitation,cloud_cover,dew_point_2m'
const hourly = current + ',precipitation_probability,uv_index,visibility'
const daily =
  'temperature_2m_max,temperature_2m_min,weather_code,precipitation_probability_max,precipitation_sum,uv_index_max,wind_speed_10m_max,sunrise,sunset'
export function urlFor(p: Place, air = false) {
  const args = 'latitude=' + p.lat + '&longitude=' + p.lon + '&timezone=auto'
  return air
    ? 'https://air-quality-api.open-meteo.com/v1/air-quality?' +
        args +
        '&current=us_aqi,pm2_5,pm10,ozone,nitrogen_dioxide,sulphur_dioxide,carbon_monoxide'
    : 'https://api.open-meteo.com/v1/forecast?' +
        args +
        '&forecast_days=7&current=' +
        current +
        '&hourly=' +
        hourly +
        '&daily=' +
        daily
}
export async function request(url: string, signal?: AbortSignal) {
  const controller = new AbortController()
  const abort = () => controller.abort()
  if (signal?.aborted) abort()
  signal?.addEventListener('abort', abort, { once: true })
  const timer = setTimeout(abort, 11000)
  try {
    const res = await fetch(url, { signal: controller.signal, credentials: 'omit' })
    if (!res.ok) throw Error('Weather request failed')
    return await res.json()
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', abort)
  }
}
export function valid(w: Weather): boolean {
  if (!known(w?.current?.temperature_2m) || typeof w?.current?.time !== 'string' || !w?.timezone)
    return false
  try {
    new Intl.DateTimeFormat('en', { timeZone: w.timezone })
  } catch {
    return false
  }
  if (
    !Array.isArray(w?.daily?.time) ||
    w.daily.time.length !== 7 ||
    !Array.isArray(w?.hourly?.time) ||
    w.hourly.time.length < 160
  )
    return false
  if (!w.hourly.time.every((t) => typeof t === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(t)))
    return false
  if (!w.daily.time.every((t) => typeof t === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(t))) return false
  if (!w.hourly.time.some((t) => t.slice(0, 13) === w.current.time.slice(0, 13))) return false
  const complete = (list: string, columns: object, size: number) =>
    list.split(',').every((key) => {
      const series = (columns as Record<string, unknown[]>)[key]
      return (
        Array.isArray(series) &&
        series.length === size &&
        series.every(
          (value) =>
            value === null ||
            (['sunrise', 'sunset'].includes(key) ? typeof value === 'string' : known(value)),
        )
      )
    })
  return complete(daily, w.daily, 7) && complete(hourly, w.hourly, w.hourly.time.length)
}
export const known = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n)
export function num(n: number, unit = '', dec = 0) {
  return known(n) ? Number(n.toFixed(dec)) + unit : '—'
}
export function temp(n: number, u: string, withUnit = false) {
  return known(n) ? Math.round(u === 'F' ? n * 1.8 + 32 : n) + '°' + (withUnit ? u : '') : '—'
}
export function speed(n: number, u: string) {
  return known(n)
    ? num(u === 'mph' ? n / 1.609344 : u === 'm/s' ? n / 3.6 : n, ' ' + u, u === 'm/s' ? 1 : 0)
    : '—'
}
export const compass = (n: number) =>
  known(n) ? ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(n / 45) % 8] : '—'
export function hourIndex(w: Weather) {
  const i = w.hourly.time.findIndex((t) => t.slice(0, 13) === w.current.time.slice(0, 13))
  return i === -1 ? 0 : i
}
export function time(s: string | undefined, clock: string, short = false) {
  if (!s) return '—'
  const [hr, m] = s.slice(11, 16).split(':')
  if (clock === '24h') return hr + ':' + m
  return (+hr % 12 || 12) + (short ? '' : ':' + m) + (+hr >= 12 ? ' PM' : ' AM')
}
export function day(s: string, format: 'short' | 'long' | 'full' | 'date' | 'mini' = 'long') {
  const f: Intl.DateTimeFormatOptions =
    format === 'full'
      ? { weekday: 'long', month: 'long', day: 'numeric' }
      : format === 'date'
        ? { month: 'short', day: 'numeric' }
        : format === 'mini'
          ? { weekday: 'short', month: 'short', day: 'numeric' }
          : { weekday: format }
  return new Date(s.slice(0, 10) + 'T12:00Z').toLocaleDateString('en-US', { ...f, timeZone: 'UTC' })
}
export function sky(code: number, light = 1): [number, string] {
  if (!known(code) || code < 0 || code > 99) return [-1, 'Unavailable']
  if (code === 0) return [light ? 1 : 6, light ? 'Sunny' : 'Clear']
  if (code <= 2) return [light ? 0 : 7, code === 1 ? 'Mostly clear' : 'Partly cloudy']
  if (code === 3) return [2, 'Overcast']
  if (code <= 48) return [8, 'Foggy']
  if (code <= 57) return [3, 'Drizzle']
  if (code <= 67) return [3, code === 61 ? 'Light rain' : code === 65 ? 'Heavy rain' : 'Rain']
  if (code <= 77 || code === 85 || code === 86) return [5, 'Snow']
  if (code <= 82) return [3, 'Rain showers']
  return [4, 'Thunderstorms']
}
export const westCoast = places[0]
