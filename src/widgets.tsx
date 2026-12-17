import { useState } from 'react'
import {
  Wind,
  Droplet,
  Sun,
  Sunset,
  Leaf,
  Eye,
  Gauge,
  CloudRain,
  Cloud,
  SlidersHorizontal,
  ChevronUp,
  ChevronDown,
  Check,
  RotateCcw,
  Thermometer,
} from 'lucide-react'
import { compass, hourIndex, known, num, speed, temp, time, day } from './weather'
import type { Weather, Air, Prefs } from './weather'
export const widgetTypes = {
  wind: { title: 'Wind', icon: Wind },
  humidity: { title: 'Humidity', icon: Droplet },
  uv: { title: 'UV index', icon: Sun },
  sun: { title: 'Sunset', icon: Sunset },
  air: { title: 'Air quality', icon: Leaf },
  visibility: { title: 'Visibility', icon: Eye },
  pressure: { title: 'Pressure', icon: Gauge },
  rain: { title: 'Precipitation', icon: CloudRain },
  clouds: { title: 'Cloud cover', icon: Cloud },
  feels: { title: 'Feels like', icon: Thermometer },
}
export const widgetNames = Object.keys(widgetTypes)
export const initial: Prefs = {
  unit: 'C',
  wind: 'km/h',
  clock: '12h',
  motion: true,
  theme: 'Light',
  layout: widgetNames,
  hidden: ['clouds', 'feels'],
}
type Props = { w: Weather; p: Prefs; air: Air | null }
function uvName(n: number) {
  return !known(n)
    ? 'Unavailable'
    : n < 3
      ? 'Low'
      : n < 6
        ? 'Moderate'
        : n < 8
          ? 'High'
          : n < 11
            ? 'Very high'
            : 'Extreme'
}
function aqi(n: number) {
  return !known(n)
    ? 'Unavailable'
    : n <= 50
      ? 'Good'
      : n <= 100
        ? 'Moderate'
        : n <= 150
          ? 'Sensitive groups'
          : n <= 200
            ? 'Unhealthy'
            : n <= 300
              ? 'Very unhealthy'
              : 'Hazardous'
}
function mins(t: string) {
  return t ? +t.slice(11, 13) * 60 + +t.slice(14, 16) : NaN
}
function data({ w, p, air }: Props, id: string) {
  const c = w.current,
    h = w.hourly,
    d = w.daily,
    i = hourIndex(w),
    u = p.unit
  const uv = known(h.uv_index[i]) ? Math.round(h.uv_index[i]) : NaN,
    wind = (n: number) => speed(n, p.wind)
  const sunrise = time(d.sunrise[0], p.clock),
    sunset = time(d.sunset[0], p.clock)
  const length = mins(d.sunset[0]) - mins(d.sunrise[0])
  const aq = air?.us_aqi ?? NaN
  const val: Record<string, { v: string; sub: string; details: string[][]; title?: string }> = {
    wind: {
      v: wind(c.wind_speed_10m),
      sub: known(c.wind_direction_10m)
        ? compass(c.wind_direction_10m) + ' · ' + num(c.wind_direction_10m, '°')
        : 'Direction unavailable',
      details: [
        ['Direction', compass(c.wind_direction_10m) + ' ' + num(c.wind_direction_10m, '°')],
        ['Gusts', wind(c.wind_gusts_10m)],
        ['Daily maximum', wind(d.wind_speed_10m_max[0])],
      ],
    },
    humidity: {
      v: num(c.relative_humidity_2m, '%'),
      sub: 'Dew point ' + temp(c.dew_point_2m, u),
      details: [
        ['Dew point', temp(c.dew_point_2m, u, true)],
        ['Air temperature', temp(c.temperature_2m, u, true)],
        ['Feels like', temp(c.apparent_temperature, u, true)],
      ],
    },
    uv: {
      v: num(uv),
      sub: uvName(uv),
      details: [
        ['Level', uvName(uv)],
        ['Daily maximum', num(d.uv_index_max[0], '', 1)],
        ['Cloud cover', num(c.cloud_cover, '%')],
      ],
    },
    sun: {
      v: sunset,
      sub: 'Sunrise ' + sunrise,
      details: [
        ['Sunrise', sunrise],
        ['Sunset', sunset],
        ['Daylight', known(length) ? Math.floor(length / 60) + ' h ' + (length % 60) + ' min' : '—'],
        ['Next sunrise', time(d.sunrise[1], p.clock)],
      ],
    },
    air: {
      v: num(aq),
      sub: 'US AQI · ' + aqi(aq),
      details: air
        ? [
            ['US AQI', aqi(aq)],
            ['PM2.5', num(air.pm2_5, ' µg/m³', 1)],
            ['PM10', num(air.pm10, ' µg/m³', 1)],
            ['Ozone', num(air.ozone, ' µg/m³', 1)],
            ['Nitrogen dioxide', num(air.nitrogen_dioxide, ' µg/m³', 1)],
            ['Sulphur dioxide', num(air.sulphur_dioxide, ' µg/m³', 1)],
            ['Carbon monoxide', num(air.carbon_monoxide, ' µg/m³', 1)],
            ['Reading', day(air.time, 'date') + ' · ' + time(air.time, p.clock)],
          ]
        : [],
    },
    visibility: {
      v: known(h.visibility[i]) ? num(h.visibility[i] / 1000, ' km', 1) : '—',
      sub: 'Horizontal range',
      details: [
        ['Cloud cover', num(c.cloud_cover, '%')],
        ['Relative humidity', num(c.relative_humidity_2m, '%')],
        ['Dew point', temp(c.dew_point_2m, u, true)],
      ],
    },
    pressure: {
      v: num(c.pressure_msl, ' hPa'),
      sub: 'Sea level',
      details: [
        ['Mean sea level', num(c.pressure_msl, ' hPa', 1)],
        ['Inches of mercury', known(c.pressure_msl) ? num(c.pressure_msl / 33.864, ' inHg', 2) : '—'],
      ],
    },
    rain: {
      v: num(d.precipitation_sum[0], ' mm', 1),
      sub: 'Daily total',
      details: [
        ['Daily probability', num(d.precipitation_probability_max[0], '%')],
        ['This hour', num(h.precipitation_probability[i], '%')],
        ['Daily total', num(d.precipitation_sum[0], ' mm', 1)],
      ],
    },
    clouds: {
      v: num(c.cloud_cover, '%'),
      sub: 'Sky covered',
      details: [
        ['Humidity', num(c.relative_humidity_2m, '%')],
        ['Visibility', known(h.visibility[i]) ? num(h.visibility[i] / 1000, ' km', 1) : '—'],
      ],
    },
    feels: {
      v: temp(c.apparent_temperature, u),
      sub: 'Air temp ' + temp(c.temperature_2m, u),
      details: [
        ['Wind', wind(c.wind_speed_10m)],
        ['Humidity', num(c.relative_humidity_2m, '%')],
        ['Temperature', temp(c.temperature_2m, u, true)],
      ],
    },
  }
  return val[id]
}
function Compass({ dir }: { dir: number }) {
  return (
    <svg className="dial" viewBox="-55 -55 110 110" aria-hidden>
      <circle r="52" fill="var(--film)" stroke="var(--edge)" strokeWidth="1" />
      {Array.from({ length: 48 }, (_, i) => (
        <line
          key={i}
          transform={'rotate(' + i * 7.5 + ')'}
          y1="-47"
          y2={i % 3 === 0 ? -40 : -43}
          stroke="currentColor"
          opacity={i % 3 === 0 ? 0.7 : 0.36}
          strokeWidth="1.4"
        />
      ))}
      {['N', 'E', 'S', 'W'].map((t, i) => (
        <text
          key={t}
          x={[0, 32, 0, -32][i]}
          y={[-27, 4, 36, 4][i]}
          textAnchor="middle"
          fontSize="12"
          fill="currentColor"
          fontWeight="600"
        >
          {t}
        </text>
      ))}
      {known(dir) && (
        <g transform={'rotate(' + dir + ')'}>
          <path d="M0 -28L6 1L-6 1Z" fill="#117eff" />
          <path d="M0 28L6 0L-6 0Z" fill="#8199b2" />
          <circle r="4.5" fill="white" stroke="#1683fd" strokeWidth="2" />
        </g>
      )}
    </svg>
  )
}
function SunArc({ w }: { w: Weather }) {
  const start = mins(w.daily.sunrise[0]),
    end = mins(w.daily.sunset[0]),
    pos = (mins(w.current.time) - start) / (end - start)
  return (
    <svg className="sun-arc" viewBox="0 0 200 68" preserveAspectRatio="none" aria-hidden>
      <defs>
        <linearGradient id="daylight" x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#ffb432" stopOpacity=".62" />
          <stop offset="1" stopColor="#ffe597" stopOpacity=".12" />
        </linearGradient>
      </defs>
      <path
        d="M10 56Q100 -38 190 56"
        fill="url(#daylight)"
        stroke="#df942a"
        strokeWidth="1.8"
        strokeDasharray="4 4"
      />
      <path d="M2 56H198" fill="none" stroke="currentColor" opacity=".38" strokeWidth="1.5" />
      {pos >= 0 && pos <= 1 && (
        <circle
          cx={10 + 180 * pos}
          cy={56 - 188 * pos * (1 - pos)}
          r="7.5"
          fill="#ffb12e"
          stroke="#fff9dc"
          strokeWidth="2"
        />
      )}
    </svg>
  )
}
function Graphic({ w, air, id }: { w: Weather; air: Air | null; id: string }) {
  const c = w.current,
    h = w.hourly,
    i = hourIndex(w)
  if (id === 'wind') return <Compass dir={c.wind_direction_10m} />
  if (id === 'humidity' || id === 'clouds') {
    const a = id === 'humidity' ? c.relative_humidity_2m : c.cloud_cover
    return (
      <div className="wave-gauge">
        <div style={{ height: (a ?? 0) + '%' }} />
      </div>
    )
  }
  if (id === 'sun') return <SunArc w={w} />
  if (id === 'uv' || id === 'air') {
    const v = id === 'uv' ? h.uv_index[i] : air?.us_aqi,
      cap = id === 'uv' ? 11 : 300
    return (
      <div className={'spectrum ' + id}>
        {known(v) && <i style={{ left: Math.min(100, (100 * v) / cap) + '%' }} />}
      </div>
    )
  }
  const raw =
    id === 'pressure'
      ? h.pressure_msl
      : id === 'rain'
        ? h.precipitation_probability
        : id === 'feels'
          ? h.apparent_temperature
          : h.visibility
  const arr = raw.slice(i, i + 18).filter(known),
    min = Math.min(...arr),
    max = Math.max(...arr)
  return (
    <svg className="spark" viewBox="0 0 180 30" preserveAspectRatio="none" aria-hidden>
      {id === 'rain' ? (
        arr.map((a, j) => (
          <rect
            key={j}
            width="6"
            rx="3"
            height={3 + a * 0.27}
            y={27 - a * 0.27}
            x={j * 10 + 2}
            fill="#328efa"
          />
        ))
      ) : (
        <polyline
          fill="none"
          stroke="#287ae4"
          strokeWidth="2.5"
          points={arr
            .map((v, j) => j * 10.58 + ',' + (max === min ? 16 : 27 - (23 * (v - min)) / (max - min)))
            .join(' ')}
        />
      )}
    </svg>
  )
}
export function Widgets({
  edit,
  show,
  ...props
}: Props & { edit: () => void; show: (id: string) => void }) {
  const ids = props.p.layout.filter((n) => !props.p.hidden.includes(n) && n in widgetTypes)
  return (
    <>
      <div className="highlights-title row between">
        <h2>{props.w.fetched < Date.now() - 3600000 ? 'Weather highlights' : "Today's highlights"}</h2>
        <button className="pill frost" onClick={edit}>
          <SlidersHorizontal size={17} />
          Customize
        </button>
      </div>
      <div className="highlights">
        {ids.map((id) => {
          const { icon: Icon, title } = widgetTypes[id as keyof typeof widgetTypes]
          const { v, sub } = data(props, id)
          const [value, unit] = v.split(' ')
          return (
            <button key={id} className={'glass tile ' + id} onClick={() => show(id)}>
              <span className="tile-name">
                <Icon size={21} />
                {title}
              </span>
              <span className="metric">
                {value}
                {unit && <small> {unit}</small>}
              </span>
              <span className="sub">{sub}</span>
              <Graphic id={id} w={props.w} air={props.air} />
            </button>
          )
        })}
      </div>
    </>
  )
}
export function WidgetModal({ id, ...props }: Props & { id: string }) {
  const { v, sub, details } = data(props, id)
  return (
    <>
      <div className={'tile metric-detail ' + id}>
        <span className="metric">{v}</span>
        <span className="sub">{sub}</span>
        <Graphic id={id} w={props.w} air={props.air} />
      </div>
      <div className="values">
        {details.map(([key, value]) => (
          <div key={key}>
            <span>{key}</span>
            <b>{value}</b>
          </div>
        ))}
      </div>
      {id === 'air' && (
        <p className="hint">
          Air quality estimates from CAMS via Open-Meteo.{' '}
          {props.air
            ? 'Values use the US AQI scale.'
            : 'No reading available. Try refreshing the forecast.'}
        </p>
      )}
      {['rain', 'pressure', 'visibility', 'feels'].includes(id) && (
        <p className="hint">
          {id === 'rain' ? 'Hourly precipitation probability' : 'Hourly trend'} over the next 18 hours.
        </p>
      )}
    </>
  )
}
export function Editor({ p, done }: { p: Prefs; done: (p: Prefs) => void }) {
  const [list, setList] = useState(p.layout),
    [hidden, hide] = useState(p.hidden)
  function move(i: number, delta: number) {
    const next = [...list]
    next.splice(i + delta, 0, ...next.splice(i, 1))
    setList(next)
  }
  return (
    <>
      <p className="hint">Choose the details you want and change their order.</p>
      <div className="editor">
        {list.map((id, i) => {
          const { title, icon: Icon } = widgetTypes[id as keyof typeof widgetTypes]
          const on = !hidden.includes(id)
          return (
            <div key={id} className="row">
              <button
                aria-pressed={on}
                disabled={on && hidden.length === list.length - 1}
                onClick={() => hide(on ? [...hidden, id] : hidden.filter((k) => k !== id))}
              >
                <span className={'check ' + (on ? 'checked' : '')}>{on && <Check size={15} />}</span>
                <Icon size={18} />
                {title}
              </button>
              <button aria-label={'Move ' + title + ' up'} disabled={i === 0} onClick={() => move(i, -1)}>
                <ChevronUp size={20} />
              </button>
              <button
                aria-label={'Move ' + title + ' down'}
                disabled={i === list.length - 1}
                onClick={() => move(i, 1)}
              >
                <ChevronDown size={20} />
              </button>
            </div>
          )
        })}
      </div>
      <div className="row between after">
        <button
          className="pill"
          onClick={() => {
            setList(initial.layout)
            hide(initial.hidden)
          }}
        >
          <RotateCcw size={16} />
          Reset
        </button>
        <button className="pill primary" onClick={() => done({ ...p, layout: list, hidden })}>
          Save layout
        </button>
      </div>
    </>
  )
}
