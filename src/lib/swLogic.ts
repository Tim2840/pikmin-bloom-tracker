// Service Worker 的版本管理邏輯（純函式，方便測試；sw.ts 與頁面都會用到）。
//
// 為什麼要自己管版本：瀏覽器預設會在「所有頁面都關掉」後，自動讓背景下載好的新版接手，
// 結果使用者沒按「更新」，重新打開 App 就已經是新版。這裡改成：
//   每個版本各存一份快取（piklog-<版本>），另記一個「已核准版本」；
//   不管有沒有新版下載好，網頁一律從「已核准版本」的快取提供，直到使用者按「更新」才換成最新版。

export const CACHE_PREFIX = 'piklog-'
export const META_CACHE = 'piklog-meta'
/** 舊版（workbox 產生的 Service Worker）使用的快取名稱前綴，換新機制後要清掉 */
const LEGACY_CACHE_PREFIX = 'workbox-'

export interface ManifestEntry {
  url: string
  revision?: string | null
}

/** FNV-1a 32 位元雜湊，轉成 36 進位字串 */
export function hashString(input: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h.toString(36)
}

/** 由打包清單算出這一版的代號：任何檔案的網址或內容版本改變，代號就會不同 */
export function buildIdFromManifest(entries: ManifestEntry[]): string {
  const lines = entries.map(e => `${e.url}|${e.revision ?? ''}`).sort()
  return hashString(lines.join('\n'))
}

/** 已核准版本：記錄存在且它的快取還在就沿用；否則（第一次安裝、快取被清掉）核准這一版 */
export function resolveApproved(stored: string | null, cacheNames: string[], buildId: string): string {
  if (stored && cacheNames.includes(CACHE_PREFIX + stored)) return stored
  return buildId
}

/**
 * 要刪掉的快取：只保留「已核准版」與「這一版」（以及記錄用的 meta）。
 * 同一個網域（例如 xxx.github.io）底下可能有別的網頁 App，快取是共用的，所以只動自己的：
 * 自己前綴的快取，以及舊版 workbox 快取中名稱結尾是自己路徑（scope）的那幾個。
 */
export function cachesToDelete(cacheNames: string[], approved: string, buildId: string, scope: string): string[] {
  const keep = new Set([META_CACHE, CACHE_PREFIX + approved, CACHE_PREFIX + buildId])
  const isOurLegacy = (n: string) => n.startsWith(LEGACY_CACHE_PREFIX) && n.endsWith(scope)
  return cacheNames.filter(n => !keep.has(n) && (n.startsWith(CACHE_PREFIX) || isOurLegacy(n)))
}

/** 這個頁面跑的版本（myVersion）不是最新（latest）時，才需要顯示「有新版本」 */
export function needsRefresh(myVersion: string | null, latest: string | null): boolean {
  return myVersion !== null && latest !== null && myVersion !== latest
}
