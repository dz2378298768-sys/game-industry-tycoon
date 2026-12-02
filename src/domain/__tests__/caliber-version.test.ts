/**
 * P2 口径版本 + 复盘快照 + 四因子固化（BATCH-P2-001 §1.9 #7/#8/#9/#11）。
 */
import { describe, it, expect } from 'vitest'
import {
  CALIBER_CURRENT,
  CALIBER_LEGACY,
  caliberNoticeKey,
  isCurrentCaliber,
  normalizeCaliberVersion,
} from '@domain/value-objects/caliber-version'

describe('P2 口径版本（§1.7）', () => {
  it('#11 当前版本号非空且为 p2 口径', () => {
    expect(CALIBER_CURRENT).toBe('p2-2026.11')
    expect(CALIBER_CURRENT.length).toBeGreaterThan(0)
  })

  it('#8 缺失口径一律归一为 legacy（旧档不崩溃）', () => {
    expect(normalizeCaliberVersion(undefined)).toBe(CALIBER_LEGACY)
    expect(normalizeCaliberVersion(null)).toBe(CALIBER_LEGACY)
    expect(normalizeCaliberVersion('')).toBe(CALIBER_LEGACY)
    expect(normalizeCaliberVersion('   ')).toBe(CALIBER_LEGACY)
  })

  it('#8 旧档（p1）不等于当前口径，复盘需提示', () => {
    expect(isCurrentCaliber('p1')).toBe(false)
    expect(caliberNoticeKey('p1')).toBe('caliber.legacyNotice')
  })

  it('当前口径不提示', () => {
    expect(isCurrentCaliber(CALIBER_CURRENT)).toBe(true)
    expect(caliberNoticeKey(CALIBER_CURRENT)).toBeNull()
  })

  it('未知版本号保留原值，不静默当当前口径', () => {
    expect(normalizeCaliberVersion('p9-future')).toBe('p9-future')
    expect(isCurrentCaliber('p9-future')).toBe(false)
  })

  it('前后空白被裁掉', () => {
    expect(normalizeCaliberVersion('  p2-2026.11  ')).toBe('p2-2026.11')
    expect(isCurrentCaliber('  p2-2026.11  ')).toBe(true)
  })
})