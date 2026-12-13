import { describe, it, expect } from 'vitest'
import {
  CACHE_PREFIX, META_CACHE, buildIdFromManifest, cachesToDelete, hashString, needsRefresh, resolveApproved,
} from './swLogic'

describe('buildIdFromManifest', () => {
  const m = [{ url: 'index.html', revision: 'a1' }, { url: 'assets/index-AAA.js', revision: null }]

  it('同樣內容永遠得到同樣代號（與排列順序無關）', () => {
    expect(buildIdFromManifest(m)).toBe(buildIdFromManifest([...m].reverse()))
  })
  it('任何檔案的網址或版本改變，代號就不同', () => {
    const base = buildIdFromManifest(m)
    expect(buildIdFromManifest([{ url: 'index.html', revision: 'a2' }, m[1]])).not.toBe(base)
    expect(buildIdFromManifest([m[0], { url: 'assets/index-BBB.js', revision: null }])).not.toBe(base)
    expect(buildIdFromManifest([...m, { url: 'x.png', revision: 'z' }])).not.toBe(base)
  })
  it('hashString 對不同字串給不同結果、對相同字串給相同結果', () => {
    expect(hashString('abc')).toBe(hashString('abc'))
    expect(hashString('abc')).not.toBe(hashString('abd'))
  })
})

describe('resolveApproved', () => {
  const names = [`${CACHE_PREFIX}v1`, `${CACHE_PREFIX}v2`, META_CACHE]
  it('記錄的已核准版本還在就沿用，不會因為有新版而換掉', () => {
    expect(resolveApproved('v1', names, 'v2')).toBe('v1')
  })
  it('第一次安裝（沒有記錄）核准這一版', () => {
    expect(resolveApproved(null, [`${CACHE_PREFIX}v2`], 'v2')).toBe('v2')
  })
  it('已核准版本的快取不見了就退回這一版，避免沒東西可提供', () => {
    expect(resolveApproved('v0', names, 'v2')).toBe('v2')
  })
})

const SCOPE = 'https://tim2840.github.io/pikmin-bloom-tracker/'

describe('cachesToDelete', () => {
  it('只留已核准版、這一版與記錄用快取，其餘舊版快取刪掉', () => {
    const names = [`${CACHE_PREFIX}v1`, `${CACHE_PREFIX}v2`, `${CACHE_PREFIX}v3`, `${CACHE_PREFIX}v4`, META_CACHE]
    expect(cachesToDelete(names, 'v2', 'v4', SCOPE).sort()).toEqual([`${CACHE_PREFIX}v1`, `${CACHE_PREFIX}v3`])
  })
  it('已核准版就是這一版時，只留這一份', () => {
    expect(cachesToDelete([`${CACHE_PREFIX}v1`, `${CACHE_PREFIX}v2`, META_CACHE], 'v2', 'v2', SCOPE)).toEqual([`${CACHE_PREFIX}v1`])
  })
  it('只清自己路徑的舊版 workbox 快取', () => {
    const names = [`workbox-precache-v2-${SCOPE}`, `workbox-runtime-${SCOPE}`, `${CACHE_PREFIX}v2`]
    expect(cachesToDelete(names, 'v2', 'v2', SCOPE).sort()).toEqual([`workbox-precache-v2-${SCOPE}`, `workbox-runtime-${SCOPE}`])
  })
  it('同網域其他網頁 App 的快取不碰，包含它們的 workbox 快取', () => {
    const names = [
      'workbox-precache-v2-https://tim2840.github.io/other-app/',
      'workbox-precache-v2-https://tim2840.github.io/pikmin-bloom-tracker-lite/',
      'some-other-app-cache',
      `${CACHE_PREFIX}v2`,
    ]
    expect(cachesToDelete(names, 'v2', 'v2', SCOPE)).toEqual([])
  })
})

describe('needsRefresh', () => {
  it('頁面版本和最新版不同才需要提示', () => {
    expect(needsRefresh('v1', 'v2')).toBe(true)
    expect(needsRefresh('v2', 'v2')).toBe(false)
  })
  it('還不知道版本時不提示', () => {
    expect(needsRefresh(null, 'v2')).toBe(false)
    expect(needsRefresh('v1', null)).toBe(false)
  })
})
