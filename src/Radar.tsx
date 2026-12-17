import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { Play, Pause, LocateFixed, RefreshCw, Layers } from 'lucide-react'
import { request, keyOf } from './weather'
import type { Place, Prefs } from './weather'
type Frame = { path: string; time: number }
export default function Radar({ place, p, zone }: { place: Place; p: Prefs; zone?: string }) {
  const ref = useRef<HTMLDivElement>(null),
    map = useRef<L.Map | null>(null),
    layer = useRef<L.TileLayer | null>(null)
  const [frames, set] = useState<Frame[]>([]),
    [index, choose] = useState(0),
    [playing, play] = useState(false),
    [opacity, change] = useState(75)
  const [refresh, retry] = useState(0),
    [status, message] = useState('Loading radar…'),
    [broken, fail] = useState(false),
    [empty, missing] = useState(false)
  const center: L.LatLngTuple = [place.lat, place.lon]
  useEffect(() => {
    if (!ref.current) return
    const m = L.map(ref.current, {
      center,
      zoom: 6,
      minZoom: 2,
      maxZoom: 10,
      scrollWheelZoom: false,
      attributionControl: false,
    })
    map.current = m
    L.control.attribution({ prefix: false }).addTo(m)
    fail(false)
    missing(false)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    })
      .on('tileerror', () => fail(true))
      .addTo(m)
    const placeLabel = document.createElement('span')
    placeLabel.textContent = place.name
    L.circleMarker(center, { radius: 8, color: '#fff', weight: 3, fillColor: '#0c75fc', fillOpacity: 1 })
      .addTo(m)
      .bindTooltip(placeLabel, { permanent: true, direction: 'top', offset: [0, -10] })
    const ro = new ResizeObserver(() => m.invalidateSize())
    ro.observe(ref.current)
    return () => {
      ro.disconnect()
      m.remove()
      map.current = null
      layer.current = null
    }
  }, [keyOf(place), refresh])
  useEffect(() => {
    const ac = new AbortController()
    play(false)
    set([])
    message('Loading radar…')
    request('https://api.rainviewer.com/public/weather-maps.json', ac.signal)
      .then((r) => {
        if (ac.signal.aborted) return
        const list: Frame[] = r.radar.past.filter(
          (f: Frame) => /^\/v2\/radar\/[a-z0-9]+$/i.test(f.path) && Number.isFinite(f.time),
        )
        if (!list.length) throw Error()
        set(list)
        choose(list.length - 1)
        message('')
      })
      .catch(() => {
        if (!ac.signal.aborted) message('Radar is unavailable. Try refreshing in a moment.')
      })
    return () => ac.abort()
  }, [refresh])
  const frame = frames[index]
  useEffect(() => {
    const m = map.current
    if (!frame || !m) return
    const url = 'https://tilecache.rainviewer.com' + frame.path + '/256/{z}/{x}/{y}/2/1_1.png'
    if (layer.current) layer.current.setUrl(url)
    else
      layer.current = L.tileLayer(url, {
        maxNativeZoom: 7,
        opacity: opacity / 100,
        attribution: '<a href="https://www.rainviewer.com/">RainViewer</a>',
      })
        .on('tileerror', () => missing(true))
        .addTo(m)
  }, [frame, keyOf(place), refresh])
  useEffect(() => {
    layer.current?.setOpacity(opacity / 100)
  }, [opacity])
  useEffect(() => {
    if (!playing) return
    const i = setInterval(() => choose((k) => (k + 1) % frames.length), 1150)
    return () => clearInterval(i)
  }, [playing, frames])
  const when = (v: Frame) =>
    v
      ? new Date(v.time * 1000).toLocaleTimeString('en-US', {
          timeZone: zone || 'UTC',
          hour: 'numeric',
          minute: '2-digit',
          hour12: p.clock === '12h',
        })
      : '—'
  return (
    <section className="glass radar">
      <div className="row between">
        <h2>
          <Layers />
          Precipitation radar
        </h2>
        <div className="row">
          <button
            className="round frost"
            aria-label="Center on city"
            onClick={() => map.current?.setView(center, 6)}
          >
            <LocateFixed size={20} />
          </button>
          <button className="round frost" aria-label="Refresh radar" onClick={() => retry((n) => n + 1)}>
            <RefreshCw size={18} />
          </button>
        </div>
      </div>
      <div className="map" ref={ref} aria-label={'Interactive radar map centered on ' + place.name} />
      {(status || broken || empty) && (
        <p role="status">
          {status} {broken && 'Some map tiles could not load.'}{' '}
          {empty && 'Some radar tiles could not load.'}
        </p>
      )}
      {frame && (
        <>
          <div className="row playback">
            <button
              className="round primary"
              aria-label={playing ? 'Pause radar' : 'Play radar'}
              onClick={() => play(!playing)}
            >
              {playing ? <Pause size={19} /> : <Play size={19} />}
            </button>
            <div>
              <input
                aria-label="Radar timeline"
                type="range"
                min={0}
                max={frames.length - 1}
                value={index}
                onChange={(e) => {
                  play(false)
                  choose(+e.target.value)
                }}
              />
              <div className="row between">
                <span>{when(frames[0])}</span>
                <b>
                  {when(frame)} {zone ? 'local' : 'UTC'}
                </b>
                <span>{when(frames.at(-1)!)}</span>
              </div>
            </div>
          </div>
          <div className="row between radar-settings">
            <label className="row">
              Opacity
              <input
                aria-label="Radar opacity"
                type="range"
                min={0}
                max={100}
                value={opacity}
                onChange={(e) => change(+e.target.value)}
              />
              {opacity}%
            </label>
            <div className="row">
              Light
              <span className="rain-scale" />
              Heavy
            </div>
          </div>
        </>
      )}
      <p className="hint">
        Past two hours of radar from{' '}
        <a target="_blank" rel="noreferrer" href="https://www.rainviewer.com/">
          RainViewer
        </a>
        . Blank areas can mean no precipitation or no radar coverage.
      </p>
    </section>
  )
}
