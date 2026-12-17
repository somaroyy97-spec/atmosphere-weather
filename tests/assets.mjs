import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
function read(path) {
  return readFileSync('dist/' + path)
}
const manifest = JSON.parse(read('manifest.webmanifest'))
test('Manifest and touch icons have the declared dimensions', () => {
  assert.equal(manifest.display, 'standalone')
  assert.ok(manifest.icons.some((i) => i.purpose === 'maskable'))
  for (const { src, sizes } of [...manifest.icons, { src: 'apple-touch-icon.png', sizes: '180x180' }]) {
    const file = read(src)
    assert.equal(file.subarray(1, 4).toString(), 'PNG')
    assert.equal(file.readUInt32BE(16) + 'x' + file.readUInt32BE(20), sizes)
  }
})
test('Favicon assets are linked, including ICO fallback and small PNGs', () => {
  const html = read('index.html').toString()
  const ico = read('favicon.ico')
  assert.ok(html.includes('/favicon.svg') && html.includes('/favicon.ico'))
  assert.equal(ico.readUInt16LE(4), 3)
  for (const [idx, n] of [16, 32, 48].entries()) {
    assert.equal(ico.readUInt8(6 + 16 * idx), n)
    assert.equal(read('favicon-' + n + '.png').readUInt32BE(16), n)
    assert.ok(html.includes('/favicon-' + n + '.png'))
  }
})
test('Offline shell caches all build files, excludes weather, map tiles and other origins, keeps unrelated caches', async () => {
  const listeners = {},
    cached = new Set(),
    deleted = []
  const self = {
    location: { origin: 'https://test.local' },
    clients: { claim: async () => {} },
    addEventListener: (k, v) => {
      listeners[k] = v
    },
  }
  const caches = {
    open: async () => ({
      addAll: async (paths) => {
        for (const p of paths) {
          assert.ok(read(p).length)
          cached.add(p)
        }
      },
      match: async (p) => (cached.has(p) ? p : undefined),
    }),
    keys: async () => ['atmosphere-old', 'other-app'],
    delete: async (key) => deleted.push(key),
  }
  vm.runInNewContext(read('sw.js').toString(), {
    self,
    caches,
    URL,
    fetch() {
      throw Error('Unexpected network request')
    },
  })
  for (const name of ['install', 'activate']) {
    let work
    listeners[name]({
      waitUntil(p) {
        work = p
      },
    })
    await work
  }
  assert.deepEqual(deleted, ['atmosphere-old'])
  for (const path of [
    '/index.html',
    '/alpine.webp',
    '/favicon.ico',
    '/favicon.svg',
    '/icon-192.png',
    '/manifest.webmanifest',
  ])
    assert.ok(cached.has(path))
  function readFromWorker(url, method = 'GET') {
    let res
    listeners.fetch({
      request: { url, method },
      respondWith(p) {
        res = p
      },
    })
    return res
  }
  assert.equal(await readFromWorker('https://test.local/'), '/index.html')
  assert.equal(await readFromWorker('https://test.local/favicon.ico'), '/favicon.ico')
  assert.equal(readFromWorker('https://api.open-meteo.com/v1/forecast'), undefined)
  assert.equal(readFromWorker('https://tile.openstreetmap.org/0/0/0.png'), undefined)
  assert.equal(readFromWorker('https://test.local/', 'POST'), undefined)
})
