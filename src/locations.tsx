import { useEffect, useState, useRef } from 'react'
import { MapPin, LocateFixed, Search, Star, Plus, X, ChevronRight } from 'lucide-react'
import snapshots from './snapshots.json'
import {
  sky,
  temp,
  label,
  known,
  validPlace,
  request,
  places,
  keyOf,
  getStored,
  save,
  valid,
  urlFor,
  time,
  day,
} from './weather'
import type { Place, Weather, Air, Prefs } from './weather'
import { WeatherIcon } from './conditions'

type Bundle = { weather: Weather; air: Air | null }
const seed = snapshots as unknown as Record<string, Bundle | undefined>
export const fallback = (place: Place) => seed[keyOf(place)]
export function cached(place: Place): Weather | null {
  const cached = getStored<Weather | null>('forecast:' + keyOf(place), null)
  return (cached && known(cached.fetched) && valid(cached) ? cached : fallback(place)?.weather) ?? null
}
export function useConditions(place: Place, refresh: number) {
  const key = keyOf(place)
  const [state, set] = useState(() => ({
    key,
    w: cached(place),
    air: getStored('air:' + key, fallback(place)?.air ?? null),
    busy: true,
    failed: false,
  }))
  useEffect(() => {
    let gone = false,
      controller = new AbortController()
    function load() {
      controller.abort()
      controller = new AbortController()
      const signal = controller.signal
      const w = cached(place)
      set({ key, w, air: getStored('air:' + key, fallback(place)?.air ?? null), busy: true, failed: false })
      request(urlFor(place), signal)
        .then((result) => {
          if (!valid(result)) throw Error()
          if (gone || signal.aborted) return
          const next = { ...result, fetched: Date.now() }
          save('forecast:' + key, next)
          set((a) => ({ ...a, w: next, busy: false, failed: false }))
        })
        .catch(() => {
          if (!gone && !signal.aborted) set((a) => ({ ...a, busy: false, failed: true }))
        })
      request(urlFor(place, true), signal)
        .then((result) => {
          if (
            gone ||
            signal.aborted ||
            !known(result?.current?.us_aqi) ||
            typeof result.current.time !== 'string'
          )
            return
          const air = { ...result.current, fetched: Date.now() }
          save('air:' + key, air)
          set((a) => ({ ...a, air }))
        })
        .catch(() => {})
    }
    load()
    const interval = setInterval(
      () => {
        if (!document.hidden) load()
      },
      15 * 60 * 1000,
    )
    function check() {
      const w = cached(place)
      if (document.visibilityState === 'visible' && (!w || Date.now() - w.fetched > 15 * 60 * 1000)) load()
    }
    window.addEventListener('online', load)
    document.addEventListener('visibilitychange', check)
    return () => {
      gone = true
      controller.abort()
      clearInterval(interval)
      window.removeEventListener('online', load)
      document.removeEventListener('visibilitychange', check)
    }
  }, [key, refresh])
  return state.key === key ? state : { key, w: cached(place), air: null, busy: true, failed: false }
}

type CityActions = { select: (place: Place) => void; saved: Place[]; toggle: (p: Place) => void }
export function SearchPanel({ select, saved, toggle }: CityActions) {
  const [query, setQuery] = useState(''),
    [results, setResults] = useState<Place[]>([]),
    [status, setStatus] = useState(''),
    [gps, setGPS] = useState('')
  const q = query.trim().toLowerCase()
  const recent = getStored<Place[]>('recent', [])
  const base = [...saved, ...recent, ...places].filter(
    (p, i, a) => a.findIndex((v) => keyOf(v) === keyOf(p)) === i,
  )
  const local = q
    ? base.filter((p) => [p.name, p.region, p.country, label(p)].some((v) => v.toLowerCase().includes(q)))
    : base.slice(0, 7)
  useEffect(() => {
    setResults([])
    setStatus('')
    if (q.length < 2) return
    const ac = new AbortController()
    setStatus('Searching…')
    const timer = setTimeout(async () => {
      try {
        const data = await request(
          'https://geocoding-api.open-meteo.com/v1/search?count=10&language=en&name=' +
            encodeURIComponent(q),
          ac.signal,
        )
        if (ac.signal.aborted) return
        const ps: Place[] = (data.results || [])
          .map(
            (r: {
              name: string
              latitude: number
              longitude: number
              admin1: string
              country: string
            }) => ({
              name: r.name,
              region: r.admin1 || '',
              country: r.country || '',
              lat: r.latitude,
              lon: r.longitude,
            }),
          )
          .filter(validPlace)
        setResults(ps)
        setStatus('')
      } catch {
        if (!ac.signal.aborted) setStatus('Online search unavailable. Showing matching local cities.')
      }
    }, 320)
    return () => {
      clearTimeout(timer)
      ac.abort()
    }
  }, [q])
  const list = [...local, ...results].filter(
    (r, i, all) =>
      all.findIndex(
        (v) =>
          keyOf(v) === keyOf(r) || (v.name === r.name && v.country === r.country && v.region === r.region),
      ) === i,
  )
  const [locating, setLocating] = useState(false)
  const active = useRef(true)
  useEffect(
    () => () => {
      active.current = false
    },
    [],
  )
  function gpsSearch() {
    if (!navigator.geolocation) {
      setGPS('Location is unavailable. Search by city instead.')
      return
    }
    setLocating(true)
    setGPS('')
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (!active.current) return
        setLocating(false)
        const lat = +pos.coords.latitude.toFixed(2),
          lon = +pos.coords.longitude.toFixed(2)
        select({ name: 'My location', region: lat + '°, ' + lon + '°', country: '', lat, lon })
      },
      () => {
        if (!active.current) return
        setLocating(false)
        setGPS('Could not get your location. Allow location access or search by city.')
      },
      { timeout: 9000, maximumAge: 300000 },
    )
  }
  return (
    <>
      <div className="searchbox row">
        <Search size={21} />
        <input
          autoFocus
          maxLength={120}
          placeholder="Search city or postcode"
          aria-label="Search city or postcode"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && list.length) select(list[0])
          }}
        />
        {query && (
          <button aria-label="Clear search" onClick={() => setQuery('')}>
            <X size={18} />
          </button>
        )}
      </div>
      <button className="gps" disabled={locating} onClick={gpsSearch}>
        <LocateFixed size={20} />
        {locating ? 'Locating…' : 'Use my location'}
      </button>
      {gps && (
        <p role="status" className="hint">
          {gps}
        </p>
      )}
      <h3>{q ? 'Search results' : 'Saved & suggested cities'}</h3>
      <div className="search-results">
        {list.map((place, i) => {
          const starred = saved.some((v) => keyOf(v) === keyOf(place))
          return (
            <div className="row" key={keyOf(place) + i}>
              <button className="result" onClick={() => select(place)}>
                <MapPin size={18} />
                <span>
                  {place.name}
                  <small>{[place.region, place.country].filter(Boolean).join(', ') || 'Location'}</small>
                </span>
              </button>
              <button
                className={'round ' + (starred ? 'saved' : '')}
                aria-pressed={starred}
                aria-label={(starred ? 'Unsave ' : 'Save ') + place.name}
                onClick={() => toggle(place)}
              >
                <Star size={19} fill={starred ? 'currentColor' : 'none'} />
              </button>
            </div>
          )
        })}
      </div>
      <p className="hint" role="status">
        {status ||
          (!list.length
            ? q.length < 2
              ? 'Type at least two letters.'
              : 'No cities found. Try a different spelling.'
            : '')}
      </p>
    </>
  )
}

function PlaceCard({
  place,
  p,
  select,
  toggle,
  active,
  starred,
}: { place: Place; p: Prefs; active: boolean; starred: boolean } & Omit<CityActions, 'saved'>) {
  const [w, set] = useState(() => cached(place)),
    [error, fail] = useState(false)
  useEffect(() => {
    if (w && Date.now() - w.fetched < 600000) return
    const ac = new AbortController()
    request(urlFor(place), ac.signal)
      .then((data) => {
        if (!valid(data)) throw Error()
        if (ac.signal.aborted) return
        const next = { ...data, fetched: Date.now() }
        save('forecast:' + keyOf(place), next)
        set(next)
      })
      .catch(() => {
        if (!ac.signal.aborted) fail(true)
      })
    return () => ac.abort()
  }, [keyOf(place)])
  return (
    <div className="glass city-card">
      <button className="city-select" onClick={() => select(place)}>
        <span className="row">
          {active && <MapPin size={18} />}
          {place.name}
        </span>
        <small>{place.country || place.region}</small>
        {w ? (
          <>
            <div className="row">
              <b>{temp(w.current.temperature_2m, p.unit)}</b>
              <WeatherIcon code={w.current.weather_code} light={w.current.is_day} />
            </div>
            <small>
              {sky(w.current.weather_code, w.current.is_day)[1]} ·{' '}
              {error || Date.now() - w.fetched > 3600000
                ? 'Saved ' + day(w.current.time, 'date') + ' '
                : ''}
              {time(w.current.time, p.clock)}
            </small>
          </>
        ) : (
          <p>{error ? 'Open to retry' : 'Updating…'}</p>
        )}
      </button>
      <button
        className={'round frost star ' + (starred ? 'saved' : '')}
        aria-label={(starred ? 'Remove ' : 'Save ') + place.name}
        aria-pressed={starred}
        onClick={() => toggle(place)}
      >
        <Star size={18} fill={starred ? 'currentColor' : 'none'} />
      </button>
    </div>
  )
}
export function Cities({
  current,
  p,
  search,
  saved,
  select,
  toggle,
}: { current: Place; p: Prefs; search: () => void } & CityActions) {
  const show = [current, ...saved.filter((v) => keyOf(v) !== keyOf(current))]
  return (
    <>
      <div className="page-title row between">
        <h1>My cities</h1>
        <button className="primary pill" onClick={search}>
          <Plus size={18} />
          Add city
        </button>
      </div>
      <div className="cities">
        {show.map((v) => (
          <PlaceCard
            key={keyOf(v)}
            place={v}
            p={p}
            active={keyOf(current) === keyOf(v)}
            starred={saved.some((r) => keyOf(r) === keyOf(v))}
            select={select}
            toggle={toggle}
          />
        ))}
      </div>
      <section className="more-cities glass">
        <h2>Explore cities</h2>
        {places
          .filter((v) => show.every((r) => keyOf(v) !== keyOf(r)))
          .slice(0, 6)
          .map((v) => (
            <button key={keyOf(v)} onClick={() => select(v)}>
              <MapPin size={18} />
              {label(v)}
              <ChevronRight size={19} />
            </button>
          ))}
      </section>
    </>
  )
}
