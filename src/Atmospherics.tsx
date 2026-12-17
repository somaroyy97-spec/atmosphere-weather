import { memo, useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { sceneFor, windLean, shouldAnimate } from './scene'
import { sky } from './weather'

type MotionProps = { code: number; daylight: number; wind?: number; direction?: number; enabled: boolean }
const flecks = Array.from({ length: 32 }, (_, i) => ({
  x: (i * 41 + 4) % 101,
  y: (i * 19 + i * i * 11 + 5) % 95,
  depth: ((i * 17) % 31) / 31,
  delay: -((i * 0.727) % 7),
}))

export const Atmospherics = memo(function Atmospherics({
  code,
  daylight,
  wind = 10,
  direction = 225,
  enabled,
}: MotionProps) {
  const ref = useRef<HTMLDivElement>(null)
  const [running, start] = useState(false)
  useEffect(() => {
    if (!enabled) {
      start(false)
      return
    }
    const root = ref.current!
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const network = (navigator as Navigator & { connection?: EventTarget & { saveData?: boolean } })
      .connection
    let inFrame = true
    const sync = () =>
      start(shouldAnimate(enabled, media.matches, !!network?.saveData, !document.hidden && inFrame))
    const observer =
      typeof IntersectionObserver === 'function'
        ? new IntersectionObserver(([entry]) => {
            inFrame = entry.isIntersecting
            sync()
          })
        : null
    observer?.observe(root)
    document.addEventListener('visibilitychange', sync)
    network?.addEventListener('change', sync)
    media.addEventListener('change', sync)
    sync()
    return () => {
      observer?.disconnect()
      document.removeEventListener('visibilitychange', sync)
      network?.removeEventListener('change', sync)
      media.removeEventListener('change', sync)
    }
  }, [enabled])
  const scene = sceneFor(code, daylight)
  const drops = scene === 'rain' || scene === 'thunder',
    snow = scene === 'snow',
    night = scene === 'night'
  const count = drops ? (code < 60 ? 16 : 32) : snow ? 26 : night ? 18 : 0
  return (
    <div
      className={'air-layer fx-' + scene}
      aria-hidden="true"
      ref={ref}
      style={
        {
          '--lean': windLean(wind, direction) + 'deg',
          '--pace': Math.max(8, 25 - (wind || 0) * 0.38) + 's',
        } as CSSProperties
      }
    >
      {running && (
        <div className="air-motion" key={scene}>
          {scene === 'sun' || scene === 'breeze' ? (
            <>
              <div className="sunbeams" />
              <div className="light-ring" />
            </>
          ) : null}
          {scene === 'cloud' || scene === 'breeze' || scene === 'mist' || scene === 'thunder' ? (
            <>
              <div className="wisp" />
              <div className="wisp wisp-low" />
            </>
          ) : null}
          {scene === 'thunder' && <div className="stormlight" />}
          {!!count && (
            <div className="flecks">
              {flecks.slice(0, count).map(({ x, y, depth, delay }, i) => {
                const size = drops ? 1.3 : night && i % 4 === 0 ? 10 : 2 + depth * 3.6
                return (
                  <i
                    key={i}
                    style={
                      {
                        left: x + '%',
                        top: night ? y + '%' : undefined,
                        width: size,
                        height: drops ? 13 + depth * 17 : size,
                        animationDuration:
                          (drops ? 0.73 + depth * 0.63 : snow ? 5.5 + depth * 5 : 2.2 + depth * 3) + 's',
                        animationDelay: delay + 's',
                        '--alpha': 0.35 + depth * 0.57,
                      } as CSSProperties
                    }
                  />
                )
              })}
            </div>
          )}
        </div>
      )}
    </div>
  )
})
const examples = [
  [0, 1, 'Sunshine'],
  [2, 1, 'Clouds'],
  [63, 1, 'Rain'],
  [95, 1, 'Thunder'],
  [73, 1, 'Snow'],
  [45, 1, 'Fog'],
  [0, 0, 'Night'],
] as const
export function EffectsPreview({ enabled }: { enabled: boolean }) {
  const [selected, choose] = useState(2)
  const [code, daylight, title] = examples[selected]
  return (
    <div className="demo">
      <div className="stage" data-night={!daylight}>
        <Atmospherics enabled={enabled} code={code} daylight={daylight} />
        <img
          src={'/icons/' + (code === 0 && daylight ? 'hero' : sky(code, daylight)[0]) + '.webp'}
          alt=""
        />
        <b aria-live="polite">{title}</b>
      </div>
      <div className="effect-choices" role="group" aria-label="Preview a weather effect">
        {examples.map(([c, d, name], i) => (
          <button
            className={selected === i ? 'chosen' : ''}
            aria-label={name}
            title={name}
            key={name}
            aria-pressed={i === selected}
            onClick={() => choose(i)}
          >
            <img src={'/icons/small/' + sky(c, d)[0] + '.webp'} alt="" />
          </button>
        ))}
      </div>
      <p className="hint">
        These previews leave your forecast unchanged. On the dashboard, effects follow local conditions.
        Reduced motion and data saver settings take priority.
      </p>
    </div>
  )
}
