// Generate a revisioned offline shell from the final output. Weather and map requests stay out of Cache Storage.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
const paths = readdirSync('dist', { recursive: true, withFileTypes: true })
  .filter((d) => d.isFile() && d.name !== 'sw.js')
  .map((d) => d.parentPath.slice(4) + '/' + d.name)
const hash = createHash('sha256')
for (const path of paths.sort()) hash.update(path).update(readFileSync('dist' + path))
const id = 'atmosphere-' + hash.digest('hex').slice(0, 12)
writeFileSync(
  'dist/sw.js',
  `
const id=${JSON.stringify(id)}, files=${JSON.stringify(paths)};
self.addEventListener('install',e=> e.waitUntil(caches.open(id).then(c=>c.addAll(files))))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  const keys=await caches.keys()
  await Promise.all(keys.filter(k=>k.startsWith('atmosphere-')&&k!==id).map(k=>caches.delete(k)))
  await self.clients.claim()
})()))
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url)
 if(u.origin!==self.location.origin||e.request.method!=='GET')return
 const path=u.pathname==='/'?'/index.html':u.pathname
 if(files.includes(path))e.respondWith(caches.open(id).then(async c=>await c.match(path)||fetch(e.request)))
})
`,
)
