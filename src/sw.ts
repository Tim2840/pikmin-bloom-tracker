// @ts-nocheck
// Service Worker 環境：WebWorker 型別與 DOM 型別不能同時載入，所以此檔不納入 tsc（見 tsconfig.app.json），
// 邏輯放在 lib/swLogic.ts 做單元測試，整體行為以「重新打開 App 仍是舊版」的實機流程驗證。
import { CACHE_PREFIX, META_CACHE, buildIdFromManifest, cachesToDelete, resolveApproved } from './lib/swLogic'

const MANIFEST = self.__WB_MANIFEST // 由打包流程注入：這一版所有檔案
const SCOPE = self.registration.scope
const BUILD_ID = buildIdFromManifest(MANIFEST)
const MY_CACHE = CACHE_PREFIX + BUILD_ID
const APPROVED_KEY = SCOPE + '__piklog_approved__'

let approvedMemo = null

async function readApproved() {
  const meta = await caches.open(META_CACHE)
  const res = await meta.match(APPROVED_KEY)
  return res ? (await res.text()) || null : null
}
async function writeApproved(id) {
  approvedMemo = id
  const meta = await caches.open(META_CACHE)
  await meta.put(APPROVED_KEY, new Response(id))
}
async function getApproved() {
  if (!approvedMemo) approvedMemo = await readApproved()
  return approvedMemo
}

// 下載這一版的全部檔案，存成自己的一份快取，但先不使用。
// 下載完成就立刻接手（skipWaiting）：因為提供網頁時一律看「已核准版本」，所以接手不會讓畫面變成新版。
self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(MY_CACHE)
    const urls = [...new Set(MANIFEST.map(entry => new URL(entry.url, SCOPE).href))] // 清單裡同一個檔案可能重複出現
    await Promise.all(urls.map(async (url) => {
      const res = await fetch(new Request(url, { cache: 'reload' })) // 避開瀏覽器暫存，確保抓到的是這一版
      if (!res.ok) throw new Error(`precache failed: ${url} ${res.status}`) // 任何一個失敗就整個放棄，下次再試
      await cache.put(url, res)
    }))
    await self.skipWaiting()
  })())
})

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys()
    const stored = await readApproved()
    const approved = resolveApproved(stored, names, BUILD_ID)
    if (approved !== stored) await writeApproved(approved)
    else approvedMemo = approved
    await Promise.all(cachesToDelete(names, approved, BUILD_ID, SCOPE).map(n => caches.delete(n)))
    await self.clients.claim()
    await broadcastState()
  })())
})

async function currentState() {
  return { type: 'STATE', approved: await getApproved(), latest: BUILD_ID }
}
async function broadcastState() {
  const state = await currentState()
  for (const client of await self.clients.matchAll({ type: 'window' })) client.postMessage(state)
}

self.addEventListener('message', (event) => {
  const data = event.data
  if (!data) return
  if (data.type === 'GET_STATE') {
    event.waitUntil(currentState().then(s => event.source && event.source.postMessage(s)))
  } else if (data.type === 'APPROVE_LATEST') {
    // 使用者按了「更新」：從現在起提供最新版，並清掉舊版快取
    event.waitUntil((async () => {
      await writeApproved(BUILD_ID)
      const names = await caches.keys()
      await Promise.all(cachesToDelete(names, BUILD_ID, BUILD_ID, SCOPE).map(n => caches.delete(n)))
      if (event.source) event.source.postMessage({ type: 'APPROVED', approved: BUILD_ID })
    })())
  } else if (data.type === 'SKIP_WAITING') {
    self.skipWaiting() // 相容舊版頁面送來的訊息
  }
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET' || !req.url.startsWith(SCOPE)) return // 只處理本站；Supabase、Google 等外部請求不碰
  event.respondWith(respond(req))
})

async function respond(req) {
  const approved = await getApproved()
  const cacheName = CACHE_PREFIX + (approved || BUILD_ID)
  const navigating = req.mode === 'navigate'
  // ignoreVary：伺服器回應帶 Vary: Origin 時，載入 JS 模組（會帶 Origin）會比對不到安裝時存的檔案
  let res = await caches.match(req, { cacheName, ignoreSearch: navigating, ignoreVary: true })
  if (!res && navigating) res = await caches.match(SCOPE + 'index.html', { cacheName, ignoreVary: true }) // 單頁應用：任何頁面都給 index.html
  return res || fetch(req)
}
