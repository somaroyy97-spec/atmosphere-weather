// Optional dated, attributed offline snapshots for first launch. Run under Node 24.
import { places, urlFor, valid, keyOf } from './src/weather.ts'
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
const bundle = {}
function batch(air, ps) {
  let url = urlFor(ps[0], air).replace(
    /latitude=.*?&timezone/,
    'latitude=' +
      ps.map((p) => p.lat).join(',') +
      '&longitude=' +
      ps.map((p) => p.lon).join(',') +
      '&timezone',
  )
  return JSON.parse(
    execFileSync('curl', ['--fail', '-sS', '--max-time', '35', url], { maxBuffer: 8000000 }),
  )
}
for (const ps of [places.slice(0, 6), places.slice(6)]) {
  const weather = batch(false, ps)
  let air = []
  try {
    air = batch(true, ps)
  } catch {}
  for (const [i, w] of weather.entries()) {
    if (!valid(w)) throw Error('Incomplete snapshot')
    const { timezone, current, daily, hourly } = w
    bundle[keyOf(ps[i])] = {
      weather: { timezone, current, daily, hourly, fetched: Date.now() },
      air: air[i] ? { ...air[i].current, fetched: Date.now() } : null,
    }
    console.log(ps[i].name, current.time, current.weather_code, current.temperature_2m)
  }
}
writeFileSync('src/snapshots.json', JSON.stringify(bundle))
