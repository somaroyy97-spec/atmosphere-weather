import { Component, useEffect, useState, useRef, lazy, Suspense } from 'react'
import type { ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import {
  House,
  CalendarDays,
  Map,
  MapPin,
  Search,
  Settings,
  RefreshCw,
  X,
  Download,
  ChevronDown,
  SlidersHorizontal,
  ChevronRight,
  WifiOff,
  Info,
  LoaderCircle,
  Sparkles,
  CloudOff,
  Check,
} from 'lucide-react'
import '@fontsource-variable/dm-sans'
import './styles.css'
import './motion.css'
import { EffectsPreview } from './Atmospherics'
import { sceneFor } from './scene'
import { getStored, save, keyOf, preferences, westCoast, time, day, label } from './weather'
import type { Place, Prefs } from './weather'
import { Hero, Hourly, Week, Forecast, HourDetails } from './conditions'
import { useConditions, SearchPanel, Cities } from './locations'
import { Widgets, Editor, WidgetModal, widgetTypes, initial } from './widgets'
const Radar = lazy(() => import('./Radar'))

type Installation = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }
let deferred: Installation | undefined
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  deferred = e as Installation
  window.dispatchEvent(new Event('install-ready'))
})
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch(() => {})
}
function Modal({ title, children, close }: { title: string; children: ReactNode; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    el.querySelector<HTMLInputElement>('input[type="text"], input:not([type])')?.focus()
    document.body.style.overflow = 'hidden'
    return () => {
      el.close()
      document.body.style.overflow = ''
    }
  }, [])
  return (
    <dialog
      className="glass"
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
      aria-labelledby="modalTitle"
    >
      <div className="modal-inner">
        <div className="between row modal-header">
          <h2 id="modalTitle">{title}</h2>
          <button aria-label="Close" className="round frost" onClick={close}>
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
function Preferences({
  p,
  setP,
  edit,
  about,
  preview,
}: {
  p: Prefs
  setP: (p: Prefs) => void
  edit: () => void
  about: () => void
  preview: () => void
}) {
  const [ready, install] = useState(!!deferred),
    [installed, done] = useState(matchMedia('(display-mode: standalone)').matches)
  useEffect(() => {
    const ready = () => install(true),
      finish = () => done(true)
    window.addEventListener('install-ready', ready)
    window.addEventListener('appinstalled', finish)
    return () => {
      window.removeEventListener('install-ready', ready)
      window.removeEventListener('appinstalled', finish)
    }
  }, [])
  function group(name: string, field: 'unit' | 'wind' | 'clock' | 'theme', options: string[]) {
    return (
      <div className="choice row between">
        <span>{name}</span>
        <div className="row segments">
          {options.map((val) => (
            <button
              key={val}
              aria-pressed={p[field] === val}
              className={p[field] === val ? 'chosen' : ''}
              onClick={() => setP({ ...p, [field]: val })}
            >
              {field === 'unit' ? '°' : ''}
              {val}
            </button>
          ))}
        </div>
      </div>
    )
  }
  return (
    <div className="preferences">
      {group('Temperature', 'unit', ['C', 'F'])}
      {group('Wind speed', 'wind', ['km/h', 'mph', 'm/s'])}
      {group('Clock', 'clock', ['12h', '24h'])}
      {group('Theme', 'theme', ['Light', 'Dark', 'System'])}
      <div className="row between choice">
        <span>Weather animation</span>
        <button
          aria-label="Weather animation"
          role="switch"
          aria-checked={p.motion}
          className={'switch ' + (p.motion ? 'on' : '')}
          onClick={() => setP({ ...p, motion: !p.motion })}
        >
          <i />
        </button>
      </div>
      <button className="menu-item" onClick={preview}>
        <Sparkles />
        Preview weather effects
        <ChevronRight />
      </button>
      <button className="menu-item" onClick={edit}>
        <SlidersHorizontal />
        Customize widgets
        <ChevronRight />
      </button>
      <button className="menu-item" onClick={about}>
        <Info />
        Data & privacy
        <ChevronRight />
      </button>
      <div className="install">
        <h3>
          <Download size={20} />
          {installed ? 'App installed' : 'Install Atmosphere'}
        </h3>
        {!installed &&
          (ready ? (
            <button
              className="pill primary"
              onClick={async () => {
                const event = deferred
                if (event) {
                  await event.prompt()
                  if ((await event.userChoice).outcome === 'accepted') done(true)
                  deferred = undefined
                  install(false)
                }
              }}
            >
              Install app
            </button>
          ) : (
            <p className="hint">
              Open this site in your browser. On iPhone, choose Share → Add to Home Screen. On Android or
              desktop, look for Install app or Add to Home screen in the browser menu.
            </p>
          ))}
        <p className="hint">
          Forecasts are saved on this device. Offline launch depends on your browser and site access.
        </p>
      </div>
    </div>
  )
}
function About() {
  const [cleared, clear] = useState(false)
  function reset() {
    try {
      const keys = Object.keys(localStorage).filter((k) => k.startsWith('atmo:'))
      keys.forEach((k) => localStorage.removeItem(k))
      clear(true)
      window.location.replace(location.pathname)
      window.location.reload()
    } catch {
      clear(true)
    }
  }
  return (
    <div className="about">
      <h3>Forecasts & air quality</h3>
      <p>
        Forecasts and location search by{' '}
        <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">
          Open-Meteo
        </a>
        . City names from GeoNames. Air quality estimates from CAMS via Open-Meteo. Values are rounded and
        converted to your chosen units.{' '}
        <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">
          CC BY 4.0
        </a>
        .
      </p>
      <h3>Maps & radar</h3>
      <p>
        Radar imagery by{' '}
        <a href="https://www.rainviewer.com/" target="_blank" rel="noreferrer">
          RainViewer
        </a>
        , with map data from{' '}
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
          OpenStreetMap contributors
        </a>
        . Coverage varies by location.
      </p>
      <h3>Privacy & storage</h3>
      <p>
        City searches go to Open-Meteo. Using your location sends coordinates rounded to two decimals to
        weather services. Map providers receive tile requests for the area you view.
      </p>
      <p>
        Preferences, saved cities and forecasts stay in this browser. Resetting removes your saved choices
        and returns to Monterey.
      </p>
      <details>
        <summary>Reset local data</summary>
        <button className="pill frost" onClick={reset}>
          {cleared ? 'Resetting…' : 'Confirm reset'}
        </button>
      </details>
    </div>
  )
}
const nav = [
  ['today', 'Today', House],
  ['forecast', 'Forecast', CalendarDays],
  ['radar', 'Radar', Map],
  ['cities', 'Cities', MapPin],
] as const
function route() {
  return nav.find((n) => n[0] === location.hash.slice(1))?.[0] || 'today'
}
function App() {
  const [page, go] = useState(route),
    [modal, show] = useState(''),
    [place, setPlace] = useState<Place>(() => getStored('place', westCoast))
  const [p, setP] = useState<Prefs>(() => preferences(getStored('prefs', initial), initial)),
    [saved, setSaved] = useState<Place[]>(() => getStored('saved', []))
  const [hour, setHour] = useState(0),
    [selected, pick] = useState(0),
    [refresh, update] = useState(0),
    [toast, notify] = useState('')
  const { w, air, busy, failed } = useConditions(place, refresh)
  const [darkSystem, dark] = useState(matchMedia('(prefers-color-scheme: dark)').matches)
  const theme = p.theme === 'System' ? (darkSystem ? 'Dark' : 'Light') : p.theme
  const stale = !!w && (failed || Date.now() - w.fetched > 3600000)
  const active = saved.some((s) => keyOf(s) === keyOf(place))
  useEffect(() => {
    const mq = matchMedia('(prefers-color-scheme: dark)')
    const sync = () => dark(mq.matches)
    const navigate = () => {
      go(route())
      show('')
      window.scrollTo(0, 0)
    }
    function keys(e: KeyboardEvent) {
      if (
        (e.key === '/' || ((e.metaKey || e.ctrlKey) && e.key === 'k')) &&
        !document.querySelector('dialog')
      ) {
        e.preventDefault()
        show('search')
      }
    }
    mq.addEventListener('change', sync)
    window.addEventListener('hashchange', navigate)
    window.addEventListener('keydown', keys)
    return () => {
      mq.removeEventListener('change', sync)
      window.removeEventListener('hashchange', navigate)
      window.removeEventListener('keydown', keys)
    }
  }, [])
  useEffect(() => {
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', theme === 'Dark' ? '#0c2245' : '#a5d6f9')
    document.documentElement.dataset.theme = theme
    document.documentElement.dataset.motion = String(
      p.motion && !(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData,
    )
    save('prefs', p)
  }, [p, theme])
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => notify(''), 2200)
    return () => clearTimeout(t)
  }, [toast])
  function navigate(to: ReturnType<typeof route>) {
    if (to === page) {
      window.scrollTo(0, 0)
      show('')
    } else location.hash = to
  }
  function select(city: Place) {
    setPlace(city)
    save('place', city)
    pick(0)
    window.scrollTo(0, 0)
    const recent = getStored<Place[]>('recent', [])
    save('recent', [city, ...recent.filter((c) => keyOf(c) !== keyOf(city))].slice(0, 6))
    if (modal === 'add' && !saved.some((v) => keyOf(city) === keyOf(v))) toggle(city)
    show('')
    if (page === 'cities' && modal !== 'add') navigate('today')
  }
  function toggle(city: Place) {
    const found = saved.some((c) => keyOf(c) === keyOf(city))
    const next = found ? saved.filter((c) => keyOf(c) !== keyOf(city)) : [...saved, city]
    setSaved(next)
    save('saved', next)
    notify(found ? 'Removed from saved cities' : city.name + ' saved')
  }
  const open = (i: number) => {
      setHour(i)
      show('hour')
    },
    search = () => show('search'),
    edit = () => show('edit'),
    about = () => show('about')
  const close = () => show('')
  const props = w ? { w, p, stale } : null
  const title =
    modal === 'preview'
      ? 'Weather effects'
      : modal === 'settings'
        ? 'Settings'
        : modal === 'about'
          ? 'Data & privacy'
          : modal === 'edit'
            ? 'Customize highlights'
            : modal === 'hour' && w
              ? day(w.hourly.time[hour], 'mini') + ' · ' + time(w.hourly.time[hour], p.clock)
              : modal === 'search'
                ? 'Search cities'
                : modal === 'add'
                  ? 'Add city'
                  : widgetTypes[modal as keyof typeof widgetTypes]?.title
  const relevantAir = air && w && Math.abs(air.fetched - w.fetched) < 7200000 ? air : null
  return (
    <>
      <a
        className="skip"
        href="#content"
        onClick={(e) => {
          e.preventDefault()
          document.querySelector<HTMLElement>('main')?.focus()
        }}
      >
        Skip to weather
      </a>
      <div
        className="scenery"
        data-scene={w ? sceneFor(w.current.weather_code, w.current.is_day) : 'quiet'}
      />
      <div className="shell">
        <header>
          <button className="brand" aria-label="Atmosphere" onClick={() => navigate('today')}>
            <img src="/icon-96.png" width="42" height="42" alt="" />
            Atmosphere
          </button>
          <nav className="frost" aria-label="Main">
            {nav.map(([id, name, Icon]) => (
              <button
                key={id}
                aria-current={page === id ? 'page' : undefined}
                className={page === id ? 'primary' : ''}
                onClick={() => {
                  if (id === 'forecast') pick(0)
                  navigate(id)
                }}
              >
                <Icon />
                {name}
              </button>
            ))}
          </nav>
          <div className="actions row">
            <button
              className="round frost"
              title="Search cities (/)"
              aria-label="Search cities"
              onClick={search}
            >
              <Search />
            </button>
            <div className="frost units row">
              {(['C', 'F'] as const).map((u) => (
                <button
                  key={u}
                  aria-pressed={p.unit === u}
                  className={p.unit === u ? 'chosen' : ''}
                  onClick={() => setP({ ...p, unit: u })}
                >
                  °{u}
                </button>
              ))}
            </div>
            <button
              className="round frost"
              aria-label="Settings"
              title="Settings"
              onClick={() => show('settings')}
            >
              <Settings />
            </button>
          </div>
        </header>
        <main key={page} id="content" tabIndex={-1}>
          {(page === 'forecast' || page === 'radar') && (
            <div className="page-title row between">
              <h1>{page === 'forecast' ? 'Forecast' : 'Radar'}</h1>
              <button className="frost pill" onClick={search}>
                <MapPin size={19} />
                {place.name}
                <ChevronDown size={18} />
              </button>
            </div>
          )}
          {page !== 'cities' && page !== 'radar' && w && (failed || stale) && (
            <div className="glass offline row" role="status">
              <WifiOff size={18} />
              <span>
                {busy ? 'Updating' : 'Saved forecast'} · {day(w.current.time, 'date')} ·{' '}
                {time(w.current.time, p.clock)}
              </span>
              <button aria-label="Retry forecast" onClick={() => update((n) => n + 1)}>
                <RefreshCw size={18} />
              </button>
            </div>
          )}
          {page === 'cities' ? (
            <Cities
              current={place}
              p={p}
              saved={saved}
              select={select}
              toggle={toggle}
              search={() => show('add')}
            />
          ) : page === 'radar' ? (
            <Suspense fallback={<div className="glass empty">Loading map…</div>}>
              <Radar place={place} p={p} zone={w?.timezone} />
            </Suspense>
          ) : !w || !props ? (
            <div className="glass empty">
              {busy ? (
                <>
                  <LoaderCircle className="spin" size={36} />
                  <h2>Finding weather for {place.name}…</h2>
                </>
              ) : (
                <>
                  <CloudOff size={38} />
                  <h2>Forecast unavailable for {place.name}</h2>
                  <p>Check your connection or choose another city.</p>
                  <div className="row">
                    <button className="pill primary" onClick={() => update((v) => v + 1)}>
                      Try again
                    </button>
                    <button className="pill frost" onClick={search}>
                      Change city
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : page === 'forecast' ? (
            <Forecast
              {...props}
              selected={selected}
              onPick={(i) => {
                pick(i)
                if (matchMedia('(max-width: 900px)').matches) window.scrollTo(0, 0)
              }}
              open={open}
            />
          ) : (
            <>
              <div className="dashboard">
                <Hero
                  {...props}
                  place={place}
                  saved={active}
                  toggle={() => toggle(place)}
                  search={search}
                />
                <Hourly {...props} open={open} />
                <Week
                  {...props}
                  onPick={(i) => {
                    pick(i)
                    navigate('forecast')
                  }}
                  more={() => {
                    pick(0)
                    navigate('forecast')
                  }}
                />
              </div>
              <Widgets w={w} p={p} air={relevantAir} edit={edit} show={show} />
            </>
          )}
        </main>
        <footer className="row between">
          {w && page !== 'cities' && page !== 'radar' && (
            <button disabled={busy} onClick={() => update((v) => v + 1)} title="Refresh weather">
              <RefreshCw className={busy ? 'spin' : ''} size={15} />
              {busy
                ? 'Updating…'
                : (failed || stale ? 'Saved ' : 'Updated ') + time(w.current.time, p.clock)}
            </button>
          )}
          <button onClick={about}>
            <Info size={15} />
            Data & privacy
          </button>
        </footer>
      </div>
      {modal && (
        <Modal key={modal} title={title} close={close}>
          {modal === 'settings' ? (
            <Preferences p={p} setP={setP} edit={edit} about={about} preview={() => show('preview')} />
          ) : modal === 'preview' ? (
            <>
              <EffectsPreview enabled={p.motion} />
              <button className="pill frost" onClick={() => show('settings')}>
                <Settings size={18} />
                Settings
              </button>
            </>
          ) : modal === 'about' ? (
            <About />
          ) : modal === 'edit' ? (
            <Editor
              p={p}
              done={(v) => {
                setP(v)
                close()
                notify('Layout saved')
              }}
            />
          ) : modal === 'search' || modal === 'add' ? (
            <SearchPanel saved={saved} toggle={toggle} select={select} />
          ) : w && modal === 'hour' ? (
            <HourDetails w={w} p={p} i={hour} />
          ) : w && modal in widgetTypes ? (
            <WidgetModal w={w} air={relevantAir} id={modal} p={p} />
          ) : null}
        </Modal>
      )}
      {toast && (
        <div className="toast row" role="status">
          <Check size={17} />
          {toast}
        </div>
      )}
    </>
  )
}
class AppBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="shell">
        <div className="scenery" />
        <section className="glass empty" role="alert">
          <img src="/icon-96.png" width="64" height="64" alt="Atmosphere" />
          <h1>Unable to display this view</h1>
          <p>Your saved cities are still on this device.</p>
          <button
            className="pill primary"
            onClick={() => {
              location.hash = 'today'
              location.reload()
            }}
          >
            Reload weather
          </button>
        </section>
      </div>
    )
  }
}
createRoot(document.getElementById('root')!).render(
  <AppBoundary>
    <App />
  </AppBoundary>,
)
