import { describe, it, expect } from 'vitest'
import { countByDirection, filterRecords, matchesQuery, mascotMood } from './recordService'
import { Person, RecordItem } from '../types'

const rec = (itemType: RecordItem['itemType'], actionType: RecordItem['actionType']): RecordItem => ({
  id: `${itemType}-${actionType}-${Math.random()}`,
  personId: 'p1',
  personNameSnapshot: '阿明',
  date: '2026-10-01',
  itemType,
  actionType,
  createdAt: '2026-10-01',
})

describe('countByDirection', () => {
  it('往外與往內分開計算（含他人邀請我 / 對方寄來）', () => {
    const counts = countByDirection([
      rec('postcard', 'sent'), rec('postcard', 'sent'), rec('postcard', 'received'),
      rec('mushroom', 'sent'), rec('mushroom', 'received'), rec('mushroom', 'received'),
    ])
    expect(counts).toEqual({
      postcard: { sent: 2, received: 1 },
      mushroom: { sent: 1, received: 2 },
    })
  })

  it('舊資料 helped 視同往外（sent）', () => {
    expect(countByDirection([rec('mushroom', 'helped')]).mushroom).toEqual({ sent: 1, received: 0 })
  })

  it('沒有紀錄時全為 0', () => {
    expect(countByDirection([])).toEqual({
      postcard: { sent: 0, received: 0 },
      mushroom: { sent: 0, received: 0 },
    })
  })
})

describe('mascotMood', () => {
  const today = '2026-10-27'
  const r = (date: string) => ({ ...rec('postcard', 'sent'), date })

  it('今天有互動 = 開心', () => {
    expect(mascotMood([r('2026-10-27'), r('2026-09-01')], today)).toBe('happy')
  })
  it('1 到 6 天沒互動 = 普通', () => {
    expect(mascotMood([r('2026-10-26')], today)).toBe('normal')
    expect(mascotMood([r('2026-10-21')], today)).toBe('normal')
  })
  it('7 天以上沒互動 = 打瞌睡', () => {
    expect(mascotMood([r('2026-10-20')], today)).toBe('sleepy')
    expect(mascotMood([r('2026-01-01')], today)).toBe('sleepy')
  })
  it('還沒有任何紀錄 = 普通', () => {
    expect(mascotMood([], today)).toBe('normal')
  })
})

describe('搜尋紀錄', () => {
  const people: Person[] = [
    { id: 'p1', name: '栗橙', nickname: 'Chestnut', sortOrder: 0, createdAt: '2026-01-01' },
    { id: 'p2', name: 'tamago', sortOrder: 1, createdAt: '2026-01-01' },
  ]
  const r = (over: Partial<RecordItem>): RecordItem => ({ ...rec('postcard', 'sent'), personId: 'p1', personNameSnapshot: '舊名字', date: '2026-12-13', ...over })
  const records = [
    r({ id: 'a', note: '黑西格海姆-大電', itemType: 'mushroom', actionType: 'received' }),
    r({ id: 'b', personId: 'p2', note: '深谷津西公園長滑台-巨大', itemType: 'mushroom', actionType: 'received', date: '2026-12-13' }),
    r({ id: 'c', personId: 'p2', date: '2026-01-05', itemType: 'postcard', actionType: 'sent' }),
  ]

  it('空白搜尋全部符合', () => {
    expect(records.every(x => matchesQuery(x, people, '   '))).toBe(true)
  })
  it('比對好友名（以現在名冊為準，不是舊的快照名）、暱稱，不分大小寫', () => {
    expect(matchesQuery(records[0], people, '栗橙')).toBe(true)
    expect(matchesQuery(records[0], people, '舊名字')).toBe(false)
    expect(matchesQuery(records[0], people, 'chestnut')).toBe(true)
    expect(matchesQuery(records[1], people, 'TAMAGO')).toBe(true)
  })
  it('比對備註裡的地點，包含含有 - 的備註', () => {
    expect(matchesQuery(records[0], people, '大電')).toBe(true)
    expect(matchesQuery(records[0], people, '海姆-大')).toBe(true)
    expect(matchesQuery(records[1], people, '大電')).toBe(false)
  })
  it('比對品項與方向用語', () => {
    expect(matchesQuery(records[0], people, '蘑菇')).toBe(true)
    expect(matchesQuery(records[0], people, '邀請我')).toBe(true)
    expect(matchesQuery(records[2], people, '明信片')).toBe(true)
    expect(matchesQuery(records[2], people, '蘑菇')).toBe(false)
  })
  it('日期可用 12/13、2026/12/13、2026-12-13，也可用 1/5', () => {
    expect(matchesQuery(records[0], people, '12/13')).toBe(true)
    expect(matchesQuery(records[0], people, '2026/12/13')).toBe(true)
    expect(matchesQuery(records[0], people, '2026-12-13')).toBe(true)
    expect(matchesQuery(records[2], people, '1/5')).toBe(true)
    expect(matchesQuery(records[2], people, '12/13')).toBe(false)
  })
  it('空白（含全形空白）隔開的每個詞都要符合', () => {
    expect(matchesQuery(records[0], people, '栗橙 大電')).toBe(true)
    expect(matchesQuery(records[0], people, '栗橙\u3000大電')).toBe(true)
    expect(matchesQuery(records[0], people, '栗橙 巨大')).toBe(false)
  })
  it('filterRecords：有搜尋時不受 30 筆上限，並可與好友、品項篩選合用', () => {
    const many = Array.from({ length: 50 }, (_, i) => r({ id: 'm' + i, note: '大電 ' + i }))
    expect(filterRecords(many, { personId: 'all', itemType: 'all' }, 30, people)).toHaveLength(30)
    expect(filterRecords(many, { personId: 'all', itemType: 'all', query: '大電' }, 30, people)).toHaveLength(50)
    expect(filterRecords(records, { personId: 'p2', itemType: 'mushroom', query: '長滑台' }, 30, people).map(x => x.id)).toEqual(['b'])
    expect(filterRecords(records, { personId: 'p1', itemType: 'all', query: '長滑台' }, 30, people)).toEqual([])
  })
})
