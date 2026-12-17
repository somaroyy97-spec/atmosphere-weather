import test from 'node:test'
import assert from 'node:assert/strict'
import snapshots from '../src/snapshots.json' with { type: 'json' }
import {
  valid,
  places,
  keyOf,
  validPlace,
  preferences,
  temp,
  sky,
  time,
  day,
  compass,
  speed,
  num,
  hourIndex,
  request,
  urlFor,
} from '../src/weather.ts'
const sample = snapshots[keyOf(places[0])].weather
test('Temperature, wind and direction conversions', () => {
  assert.equal(temp(0, 'F', true), '32°F')
  assert.equal(temp(-40, 'F'), '-40°')
  assert.equal(temp(37.6, 'C'), '38°')
  assert.equal(speed(36, 'm/s'), '10 m/s')
  assert.equal(speed(16.09344, 'mph'), '10 mph')
  assert.equal(compass(359), 'N')
  assert.equal(compass(240), 'SW')
})
test('Missing readings stay unavailable, including chart inputs', () => {
  for (const n of [null, undefined, NaN, Infinity]) {
    assert.equal(temp(n, 'F'), '—')
    assert.equal(num(n, '%'), '—')
    assert.equal(speed(n, 'km/h'), '—')
  }
  assert.deepEqual(sky(null), [-1, 'Unavailable'])
})
test('Local wall-clock formatting avoids device timezone shifts at midnight', () => {
  assert.equal(time('2026-12-18T00:20', '12h'), '12:20 AM')
  assert.equal(time('2026-12-18T12:40', '12h'), '12:40 PM')
  assert.equal(time('2026-12-18T21:03', '24h'), '21:03')
  assert.equal(day('2026-12-18'), 'Friday')
})
test('Weather art follows the day and precipitation codes', () => {
  assert.equal(sky(0, 0)[0], 6)
  assert.equal(sky(0, 1)[0], 1)
  assert.equal(sky(2, 0)[0], 7)
  assert.equal(sky(2, 1)[0], 0)
  assert.equal(sky(45)[0], 8)
  assert.equal(sky(80)[0], 3)
  assert.equal(sky(85)[0], 5)
  assert.equal(sky(95)[0], 4)
})
test('All bundled forecasts have valid columns and 24 hours available', () => {
  for (const place of places) {
    assert.ok(validPlace(place))
    assert.equal(new URL(urlFor(place)).searchParams.get('timezone'), 'auto')
    const w = snapshots[keyOf(place)].weather
    assert.ok(valid(w))
    const idx = hourIndex(w)
    assert.equal(w.hourly.time[idx].slice(0, 13), w.current.time.slice(0, 13))
    assert.equal(w.hourly.time.slice(idx, idx + 24).length, 24)
  }
})
test('Reject malformed locations and damaged forecasts before display', () => {
  assert.equal(validPlace({ ...places[0], lat: 91 }), false)
  assert.equal(validPlace({ ...places[0], lon: NaN }), false)
  assert.equal(valid(null), false)
  assert.equal(valid({ ...sample, timezone: 'ZQ/invalid' }), false)
  assert.equal(valid({ ...sample, hourly: { ...sample.hourly, time: [] } }), false)
  assert.equal(valid({ ...sample, daily: { ...sample.daily, sunset: [] } }), false)
  assert.equal(valid({ ...sample, current: { ...sample.current, temperature_2m: null } }), false)
})
test('Recover safely from obsolete, duplicate and hidden widget preferences', () => {
  const p = {
    theme: 'Light',
    unit: 'C',
    clock: '12h',
    wind: 'km/h',
    motion: true,
    layout: ['wind', 'rain', 'air'],
    hidden: [],
  }
  assert.deepEqual(
    preferences(
      { ...p, theme: 'bad', unit: 'K', layout: ['wind', 'wind', 'x'], hidden: ['wind', 'rain', 'air'] },
      p,
    ),
    p,
  )
  assert.deepEqual(preferences({ ...p, layout: ['rain', 'wind'] }, p).layout, ['rain', 'wind', 'air'])
})
test('Requests reject rate limits and clear abort handlers', async (t) => {
  const mock = t.mock.method(globalThis, 'fetch', async () => new Response('', { status: 429 }))
  await assert.rejects(request('https://example.invalid'), /request failed/)
  assert.equal(mock.mock.calls[0].arguments[1].credentials, 'omit')
  const controller = new AbortController()
  controller.abort()
  mock.mock.mockImplementation(async (url, { signal }) => {
    signal.throwIfAborted()
  })
  await assert.rejects(request('https://example.invalid', controller.signal), { name: 'AbortError' })
})
