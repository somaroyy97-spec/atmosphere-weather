import { Atmospherics } from './Atmospherics'
import { useEffect, useState, useRef } from 'react'
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  MapPin,
  CalendarDays,
  Clock3,
  ArrowDown,
  ArrowUp,
  Expand,
  Star,
  Droplet,
  Wind,
  Sunrise,
  Sunset,
  Sun,
  CloudRain,
  Thermometer,
  Cloud,
  Cloudy,
} from 'lucide-react'
import { sky, temp, day, num, time, hourIndex, speed, label, known } from './weather'
import type { Prefs, Weather, Place } from './weather'
export type ConditionsProps = { w: Weather; p: Prefs; stale: boolean }
export function WeatherIcon({
  code,
  light = 1,
  hero = false,
}: {
  code: number
  light?: number
  hero?: boolean
}) {
  const [id, name] = sky(code, light)
  return id < 0 ? (
    <Cloudy />
  ) : (
    <img
      className="weather-icon"
      src={'/icons/' + (hero ? (id === 1 ? 'hero' : id) : 'small/' + id) + '.webp'}
      fetchPriority={hero ? 'high' : 'auto'}
      decoding="async"
      alt={name}
      draggable={false}
    />
  )
}
function LocalTime({ w, p, stale }: ConditionsProps) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const i = setInterval(() => setNow(Date.now()), 15000)
    return () => clearInterval(i)
  }, [])
  const local = new Date(now).toLocaleTimeString('en-US', {
    timeZone: w.timezone,
    hour: p.clock === '24h' ? '2-digit' : 'numeric',
    minute: '2-digit',
    hourCycle: p.clock === '24h' ? 'h23' : 'h12',
  })
  return (
    <span className="date">
      {day(w.current.time, 'full')} <i>·</i> {stale ? time(w.current.time, p.clock) : local}
    </span>
  )
}
export function Hero({
  place,
  w,
  p,
  stale,
  search,
  saved,
  toggle,
}: { place: Place; search: () => void; saved: boolean; toggle: () => void } & ConditionsProps) {
  const c = w.current,
    d = w.daily,
    deg = temp(c.temperature_2m, p.unit).slice(0, -1)
  return (
    <section className="glass hero">
      <Atmospherics
        code={c.weather_code}
        daylight={c.is_day}
        enabled={p.motion}
        wind={c.wind_speed_10m}
        direction={c.wind_direction_10m}
      />
      <div className="art" key={c.weather_code + '-' + c.is_day}>
        <WeatherIcon code={c.weather_code} light={c.is_day} hero />
      </div>
      <div className="hero-info" key={place.lat + ',' + place.lon}>
        <h1>
          <button className="place" onClick={search} title="Change city">
            <MapPin size={24} />
            <span>{label(place)}</span>
            <ChevronDown size={20} />
          </button>
        </h1>
        <LocalTime w={w} p={p} stale={stale} />
        <div className={'reading ' + (deg.length >= 3 ? 'long' : '')}>
          {deg}
          <span>°{p.unit}</span>
        </div>
        <h2>{sky(c.weather_code, c.is_day)[1]}</h2>
        <div className="feel">
          <span>Feels like {temp(c.apparent_temperature, p.unit)}</span>
          <i />
          <span aria-label="High">
            <ArrowUp />
            {temp(d.temperature_2m_max[0], p.unit)}
          </span>
          <span aria-label="Low">
            <ArrowDown />
            {temp(d.temperature_2m_min[0], p.unit)}
          </span>
        </div>
      </div>
      <button
        className={'round frost star ' + (saved ? 'saved' : '')}
        onClick={toggle}
        aria-label={saved ? 'Remove from saved cities' : 'Save city'}
        aria-pressed={saved}
        title={saved ? 'Remove from saved cities' : 'Save city'}
      >
        <Star size={20} fill={saved ? 'currentColor' : 'none'} />
      </button>
    </section>
  )
}
export function Hourly({ w, p, open, stale }: { open: (i: number) => void } & ConditionsProps) {
  const h = w.hourly,
    start = hourIndex(w),
    ref = useRef<HTMLDivElement>(null)
  const [back, setBack] = useState(false),
    [next, setNext] = useState(true)
  function check() {
    const el = ref.current
    if (el) {
      setBack(el.scrollLeft > 3)
      setNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 3)
    }
  }
  function move(dir: number) {
    const el = ref.current
    if (el)
      el.scrollBy({
        left: dir * el.clientWidth,
        behavior:
          p.motion && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'instant',
      })
  }
  useEffect(() => {
    ref.current?.scrollTo(0, 0)
    check()
    window.addEventListener('resize', check)
    return () => window.removeEventListener('resize', check)
  }, [w.timezone, start])
  return (
    <section className="glass hourly">
      <div className="row between">
        <h2>
          <Clock3 />
          Hourly forecast
        </h2>
        <div className="row pager">
          <button
            className="round frost"
            aria-label="Previous hours"
            onClick={() => move(-1)}
            disabled={!back}
          >
            <ChevronLeft />
          </button>
          <button className="round frost" aria-label="Next hours" onClick={() => move(1)} disabled={!next}>
            <ChevronRight />
          </button>
        </div>
      </div>
      <div className="timeline" ref={ref} onScroll={check}>
        {Array.from({ length: 24 }, (_, index) => {
          const i = start + index
          return (
            <button key={i} onClick={() => open(i)} className={'hour ' + (!index ? 'now' : '')}>
              <span>{!index && !stale ? 'Now' : time(h.time[i], p.clock, true)}</span>
              <WeatherIcon
                code={!index ? w.current.weather_code : h.weather_code[i]}
                light={!index ? w.current.is_day : h.is_day[i]}
              />
              <strong>{temp(!index ? w.current.temperature_2m : h.temperature_2m[i], p.unit)}</strong>
            </button>
          )
        })}
      </div>
    </section>
  )
}
export function Week({
  w,
  p,
  stale,
  onPick,
  more,
  selected,
}: { onPick: (i: number) => void; more?: () => void; selected?: number } & ConditionsProps) {
  const d = w.daily
  const low = Math.min(...d.temperature_2m_min.filter(known)),
    high = Math.max(...d.temperature_2m_max.filter(known)),
    delta = high - low || 1
  return (
    <section className="glass week">
      <div className="row between">
        <h2>
          <CalendarDays />
          7-day forecast
        </h2>
        {more && (
          <button className="round frost" aria-label="Full forecast" title="Full forecast" onClick={more}>
            <Expand size={17} />
          </button>
        )}
      </div>
      <div className="weeklist">
        {d.time.map((t, i) => {
          const a = d.temperature_2m_min[i],
            b = d.temperature_2m_max[i]
          return (
            <button
              key={t}
              aria-pressed={selected === undefined ? undefined : selected === i}
              className={'day ' + (selected === i ? 'active' : '')}
              onClick={() => onPick(i)}
            >
              <span>{!i && !stale ? 'Today' : day(t)}</span>
              <WeatherIcon code={d.weather_code[i]} />
              <span className="low">{temp(a, p.unit)}</span>
              <span className="track">
                {known(a) && known(b) && (
                  <span
                    style={{ left: (100 * (a - low)) / delta + '%', width: (100 * (b - a)) / delta + '%' }}
                  />
                )}
              </span>
              <span>{temp(b, p.unit)}</span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
export function Forecast({
  w,
  p,
  stale,
  selected,
  onPick,
  open,
}: { selected: number; onPick: (i: number) => void; open: (i: number) => void } & ConditionsProps) {
  const h = w.hourly,
    d = w.daily,
    s = selected
  const [chart, setChart] = useState('Temperature')
  const hours = h.time.map((v, i) => (v.slice(0, 10) === d.time[s] ? i : -1)).filter((i) => i >= 0)
  const series =
    chart === 'Temperature'
      ? h.temperature_2m
      : chart === 'Rain'
        ? h.precipitation_probability
        : h.wind_speed_10m
  const vals = hours.map((i) => series[i]).filter(known)
  const min = chart === 'Temperature' ? Math.min(...vals) - 1 : 0,
    max = chart === 'Rain' ? 100 : Math.max(...vals) + 1
  const x = (i: number) => 12 + (i * 576) / (hours.length - 1),
    y = (v: number) => 130 - (112 * (v - min)) / (max - min)
  const line = hours
    .map((hr, i) => (known(series[hr]) ? x(i) + ',' + y(series[hr]) : ''))
    .filter(Boolean)
    .join(' ')
  const format = (v: number) =>
    chart === 'Temperature' ? temp(v, p.unit) : chart === 'Rain' ? num(v, '%') : speed(v, p.wind)
  return (
    <div className="forecast-page">
      <Week w={w} p={p} stale={stale} onPick={onPick} selected={s} />
      <div className="glass day-summary">
        <div className="row between">
          <div>
            <p>{day(d.time[s], 'full')}</p>
            <h2>{sky(d.weather_code[s])[1]}</h2>
            <div className="row highs">
              <ArrowUp />
              {temp(d.temperature_2m_max[s], p.unit)}
              <ArrowDown />
              {temp(d.temperature_2m_min[s], p.unit)}
            </div>
          </div>
          <WeatherIcon code={d.weather_code[s]} />
        </div>
        <div className="forecast-stats">
          <div>
            <Droplet />
            Rain chance<b>{num(d.precipitation_probability_max[s], '%')}</b>
          </div>
          <div>
            <Wind />
            Max wind<b>{speed(d.wind_speed_10m_max[s], p.wind)}</b>
          </div>
          <div>
            <Sunrise />
            Sunrise<b>{time(d.sunrise[s], p.clock)}</b>
          </div>
          <div>
            <Sunset />
            Sunset<b>{time(d.sunset[s], p.clock)}</b>
          </div>
        </div>
        <div className="row chart-controls">
          {['Temperature', 'Rain', 'Wind'].map((n) => (
            <button
              key={n}
              aria-pressed={chart === n}
              onClick={() => setChart(n)}
              className={chart === n ? 'chosen' : ''}
            >
              {n}
            </button>
          ))}
        </div>
        {vals.length ? (
          <svg
            className="trend"
            key={chart + s}
            viewBox="0 0 600 168"
            role="img"
            aria-label={
              chart +
              ' for ' +
              day(d.time[s]) +
              ', from ' +
              format(Math.min(...vals)) +
              ' to ' +
              format(Math.max(...vals))
            }
          >
            <defs>
              <linearGradient id="trend" x1="0" y1="0" x2="0" y2="1">
                <stop stopColor="#2186ff" stopOpacity=".42" />
                <stop offset="1" stopColor="#2186ff" stopOpacity="0" />
              </linearGradient>
            </defs>
            <polygon points={'12,137 ' + line + ' 588,137'} fill="url(#trend)" />
            <polyline
              pathLength="1"
              stroke="#2587f5"
              strokeWidth="3"
              fill="none"
              points={line}
              strokeLinejoin="round"
            />
            {hours.map(
              (hr, i) =>
                i % 5 === 1 &&
                known(series[hr]) && (
                  <g key={hr}>
                    <circle
                      cx={x(i)}
                      cy={y(series[hr])}
                      r="5"
                      fill="#fff"
                      stroke="#2587f5"
                      strokeWidth="3"
                    />
                    <text x={Math.max(62, x(i))} y={y(series[hr]) - 13}>
                      {format(series[hr])}
                    </text>
                    <text x={x(i)} y="158">
                      {time(h.time[hr], p.clock, true)}
                    </text>
                  </g>
                ),
            )}
          </svg>
        ) : (
          <p>No data for this day.</p>
        )}
      </div>
      <div className="glass day-table">
        <h2>
          <Clock3 />
          {day(d.time[s])} by hour
        </h2>
        <div className="table-row table-head">
          <span>Time</span>
          <span>Conditions</span>
          <span>Temp</span>
          <span>Rain</span>
          <span>Wind</span>
        </div>
        {hours.map((i) => (
          <button className="table-row" key={i} onClick={() => open(i)}>
            <span>{time(h.time[i], p.clock, true)}</span>
            <span>
              <WeatherIcon code={h.weather_code[i]} light={h.is_day[i]} />
              <span className="condition-name">{sky(h.weather_code[i], h.is_day[i])[1]}</span>
            </span>
            <b>{temp(h.temperature_2m[i], p.unit)}</b>
            <span>{num(h.precipitation_probability[i], '%')}</span>
            <span>{speed(h.wind_speed_10m[i], p.wind)}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
export function HourDetails({ w, p, i }: { w: Weather; p: Prefs; i: number }) {
  const h = w.hourly
  const data = [
    [Thermometer, 'Feels like', temp(h.apparent_temperature[i], p.unit, true)],
    [Droplet, 'Humidity', num(h.relative_humidity_2m[i], '%')],
    [Wind, 'Wind', speed(h.wind_speed_10m[i], p.wind)],
    [CloudRain, 'Rain chance', num(h.precipitation_probability[i], '%')],
    [Cloud, 'Cloud cover', num(h.cloud_cover[i], '%')],
    [Sun, 'UV index', num(h.uv_index[i], '', 1)],
  ] as const
  return (
    <>
      <div className="row modal-reading">
        <Atmospherics
          enabled={p.motion}
          code={h.weather_code[i]}
          daylight={h.is_day[i]}
          wind={h.wind_speed_10m[i]}
          direction={h.wind_direction_10m[i]}
        />
        <WeatherIcon code={h.weather_code[i]} light={h.is_day[i]} />
        <div>
          <h2>{temp(h.temperature_2m[i], p.unit, true)}</h2>
          <p>{sky(h.weather_code[i], h.is_day[i])[1]}</p>
        </div>
      </div>
      <div className="values">
        {data.map(([Icon, title, value]) => (
          <div key={title}>
            <Icon size={19} />
            <span>{title}</span>
            <b>{value}</b>
          </div>
        ))}
      </div>
    </>
  )
}
