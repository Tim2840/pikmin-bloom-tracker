import { ItemType, ActionType } from '../types'

// 品項名稱（圖示用 components/PikIcon 的 ItemIcon，不再用 emoji）
export const ITEM_META: Record<ItemType, { label: string }> = {
  postcard: { label: '明信片' },
  mushroom: { label: '蘑菇' },
}

// 新增紀錄時可選的方向：兩種品項都用「往外 / 往內」雙向
// （helped 為舊資料相容值，不再提供新增）
export const DIRECTIONS: ActionType[] = ['sent', 'received']

// 表單按鈕用的短標籤（品項已在上方選擇，不重複品項名）
export function actionButtonLabel(itemType: ItemType, actionType: ActionType): string {
  if (itemType === 'mushroom') {
    if (actionType === 'received') return '← 他邀請我'
    if (actionType === 'helped') return '協助打'
    return '→ 我邀請他'
  }
  // postcard
  if (actionType === 'received') return '← 對方寄來'
  return '→ 寄給對方'
}

// 列表 / 摘要用的完整語句（含品項脈絡）
export function actionFullLabel(itemType: ItemType, actionType: ActionType): string {
  if (itemType === 'mushroom') {
    if (actionType === 'received') return '← 他邀請我打蘑菇'
    if (actionType === 'helped') return '協助打蘑菇'
    return '→ 我邀請他打蘑菇'
  }
  if (actionType === 'received') return '← 對方寄來明信片'
  return '→ 寄給對方明信片'
}

// 快捷動作按鈕的自動標籤（口語化）
export function buildQuickActionLabel(personName: string, itemType: ItemType, actionType: ActionType): string {
  if (itemType === 'mushroom') {
    return actionType === 'received' ? `${personName} 邀我打蘑菇` : `邀 ${personName} 打蘑菇`
  }
  return actionType === 'received' ? `${personName} 寄明信片來` : `寄明信片給 ${personName}`
}

// 紀錄標籤（pill）配色：明信片用橘黃系、蘑菇用紫系，一眼分得出品項；
// 同一品項的往外 / 往內再用相鄰色相區分（方向本身另有 → / ← 箭頭）。舊資料的 helped 視同往外。
export function actionStyle(itemType: ItemType, actionType: ActionType): string {
  const received = actionType === 'received'
  if (itemType === 'mushroom') return received ? 'bg-fuchsia-100 text-fuchsia-800' : 'bg-violet-100 text-violet-800'
  return received ? 'bg-orange-100 text-orange-800' : 'bg-amber-100 text-amber-800'
}

// 統計頁用的方向標籤（往外 / 往內）
export const STAT_LABELS: Record<ItemType, { sent: string; received: string }> = {
  postcard: { sent: '寄出', received: '收到' },
  mushroom: { sent: '我邀他', received: '他邀我' },
}
