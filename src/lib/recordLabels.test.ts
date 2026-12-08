import { describe, it, expect } from 'vitest'
import { actionButtonLabel, actionFullLabel, actionStyle, buildQuickActionLabel, DIRECTIONS } from './recordLabels'

describe('recordLabels', () => {
  it('新增方向只提供 sent / received（helped 為舊資料相容值）', () => {
    expect(DIRECTIONS).toEqual(['sent', 'received'])
  })

  it('actionButtonLabel 依品項與方向回傳短標籤', () => {
    expect(actionButtonLabel('postcard', 'sent')).toBe('→ 寄給對方')
    expect(actionButtonLabel('postcard', 'received')).toBe('← 對方寄來')
    expect(actionButtonLabel('mushroom', 'sent')).toBe('→ 我邀請他')
    expect(actionButtonLabel('mushroom', 'received')).toBe('← 他邀請我')
  })

  it('actionFullLabel 仍能顯示舊資料的 helped', () => {
    expect(actionFullLabel('mushroom', 'helped')).toBe('協助打蘑菇')
  })

  it('buildQuickActionLabel 產生口語化標籤', () => {
    expect(buildQuickActionLabel('小美', 'postcard', 'sent')).toBe('寄明信片給 小美')
    expect(buildQuickActionLabel('阿明', 'mushroom', 'received')).toBe('阿明 邀我打蘑菇')
  })
})

describe('actionStyle', () => {
  it('明信片與蘑菇用不同色系，四種組合各有自己的顏色', () => {
    const styles = [
      actionStyle('postcard', 'sent'), actionStyle('postcard', 'received'),
      actionStyle('mushroom', 'sent'), actionStyle('mushroom', 'received'),
    ]
    expect(new Set(styles).size).toBe(4)
  })
  it('同一品項的顏色不會跟另一個品項重疊（明信片橘黃系、蘑菇紫系）', () => {
    for (const a of ['sent', 'received'] as const) {
      expect(actionStyle('postcard', a)).toMatch(/amber|orange/)
      expect(actionStyle('mushroom', a)).toMatch(/violet|fuchsia/)
    }
  })
  it('舊資料 helped 視同往外', () => {
    expect(actionStyle('mushroom', 'helped')).toBe(actionStyle('mushroom', 'sent'))
  })
})
