import { differenceInCalendarDays, parseISO } from 'date-fns'
import { RecordItem, Person, ItemType } from '../types'
import { PikMood } from '../lib/pikIcons'
import { ITEM_META, actionFullLabel } from '../lib/recordLabels'

export function resolvePersonName(r: RecordItem, people: Person[]): string {
  if (r.personId) {
    const p = people.find(pp => pp.id === r.personId)
    if (p) return p.name
  }
  return r.personNameSnapshot || '已刪除的好友'
}

export function resolvePersonColor(r: RecordItem, people: Person[]): string {
  if (r.personId) {
    const p = people.find(pp => pp.id === r.personId)
    if (p) return p.color || '#6B7280'
  }
  return '#9CA3AF'
}

export interface HomeStats {
  todayCount: number
  monthCount: number
  monthFriendCount: number
}

export function getHomeStats(records: RecordItem[], today: string): HomeStats {
  const monthPrefix = today.slice(0, 7)
  const monthRecords = records.filter(r => r.date.startsWith(monthPrefix))
  return {
    todayCount: records.filter(r => r.date === today).length,
    monthCount: monthRecords.length,
    monthFriendCount: new Set(monthRecords.map(r => r.personId ?? r.personNameSnapshot)).size,
  }
}

export interface RecordFilters {
  personId: string
  itemType: 'all' | ItemType
  /** 搜尋文字：好友名、暱稱、備註、品項、方向、日期；空白分隔的每個詞都要符合 */
  query?: string
}

// 一筆紀錄可被搜尋的文字：好友名（以現在的名冊為準）、暱稱、備註、品項、方向、日期（2026/12/13 與 12/13 兩種寫法）
export function recordSearchText(r: RecordItem, people: Person[]): string {
  const person = r.personId ? people.find(p => p.id === r.personId) : undefined
  const [y, m, d] = r.date.split('-')
  return [
    resolvePersonName(r, people),
    person?.nickname,
    r.note,
    ITEM_META[r.itemType].label,
    actionFullLabel(r.itemType, r.actionType),
    `${y}/${m}/${d}`,
    `${Number(m)}/${Number(d)}`,
  ].filter(Boolean).join(' ').toLowerCase()
}

/** 空白（含全形空白）分隔的每個詞都要找得到；日期可用 - 或 / 輸入；不分大小寫 */
export function matchesQuery(r: RecordItem, people: Person[], query: string): boolean {
  const tokens = query.toLowerCase().split(/[\s\u3000]+/).filter(Boolean)
  if (tokens.length === 0) return true
  const text = recordSearchText(r, people)
  return tokens.every(t => text.includes(t) || text.includes(t.replace(/-/g, '/')))
}

export function filterRecords(records: RecordItem[], filters: RecordFilters, limit = 30, people: Person[] = []): RecordItem[] {
  const query = filters.query?.trim() ?? ''
  const result = records
    .filter(r => filters.personId === 'all' || r.personId === filters.personId)
    .filter(r => filters.itemType === 'all' || r.itemType === filters.itemType)
    .filter(r => matchesQuery(r, people, query))
  const hasFilter = filters.personId !== 'all' || filters.itemType !== 'all' || query !== ''
  return hasFilter ? result : result.slice(0, limit)
}

export interface DirectionCounts {
  postcard: { sent: number; received: number }
  mushroom: { sent: number; received: number }
}

export const emptyDirectionCounts = (): DirectionCounts => ({
  postcard: { sent: 0, received: 0 },
  mushroom: { sent: 0, received: 0 },
})

// 依品項與方向計數；舊資料的 helped 視同 sent（往外）
export function addToDirectionCounts(counts: DirectionCounts, r: RecordItem): void {
  counts[r.itemType][r.actionType === 'received' ? 'received' : 'sent']++
}

export function countByDirection(records: RecordItem[]): DirectionCounts {
  const counts = emptyDirectionCounts()
  for (const r of records) addToDirectionCounts(counts, r)
  return counts
}

// 首頁吉祥物的表情：今天有互動 = 開心；7 天以上沒互動 = 打瞌睡；其餘（含還沒有紀錄）= 普通
export function mascotMood(records: RecordItem[], today: string): PikMood {
  if (records.length === 0) return 'normal'
  const last = records.reduce((m, r) => (r.date > m ? r.date : m), '')
  const days = differenceInCalendarDays(parseISO(today), parseISO(last))
  if (days <= 0) return 'happy'
  return days >= 7 ? 'sleepy' : 'normal'
}
