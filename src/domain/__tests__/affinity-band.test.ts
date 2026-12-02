/**
 * P2 亲和档位（BATCH-P2-001 §1.3.1 / §1.9 #1）验收测试。
 *
 * Owner 裁定：不展示数值，只给文本档位。本测试锁定
 * ① 五档边界值逐个正确；② 非法输入归 cold；③ 档位排序；④ 文案键不含数值。
 */
import { describe, it, expect } from 'vitest'
import {
  AFFINITY_BANDS,
  AFFINITY_BAND_THRESHOLDS,
  affinityBandCopyKey,
  affinityBandOf,
  affinityBandRank,
  affinityBandsOf,
  isStrongAffinityBand,
} from '@domain/value-objects/affinity-band'

describe('P2 亲和档位（§1.3.1）', () => {
  it('#1 五档边界值逐个正确', () => {
    // 表驱动：覆盖每个阈值的「下界包含」与「下界前一档」
    const cases: Array<[number, string]> = [
      [1, 'devoted'],
      [0.7, 'devoted'],
      [0.699, 'keen'],
      [0.5, 'keen'],
      [0.499, 'interested'],
      [0.3, 'interested'],
      [0.299, 'lukewarm'],
      [0.15, 'lukewarm'],
      [0.149, 'cold'],
      [0, 'cold'],
    ]
    for (const [value, band] of cases) {
      expect(affinityBandOf(value), `value=${value}`).toBe(band)
    }
  })

  it('Owner 举例的三个数落在预期档', () => {
    expect(affinityBandOf(0.68)).toBe('keen') // 热爱
    expect(affinityBandOf(0.41)).toBe('interested') // 感兴趣
    expect(affinityBandOf(0.12)).toBe('cold') // 冷淡
  })

  it('非法输入归 cold（旧档缺字段不产生空洞）', () => {
    expect(affinityBandOf(Number.NaN)).toBe('cold')
    expect(affinityBandOf(Number.POSITIVE_INFINITY)).toBe('cold')
    expect(affinityBandOf(null)).toBe('cold')
    expect(affinityBandOf(undefined)).toBe('cold')
  })

  it('超出 0–1 的值按阈值自然落档（不做夹逼，但档位仍有效）', () => {
    expect(affinityBandOf(1.5)).toBe('devoted')
    expect(affinityBandOf(-0.5)).toBe('cold')
  })

  it('逐客群派生保持键集合一致', () => {
    const bands = affinityBandsOf({ a: 0.8, b: 0.4, c: 0.05 })
    expect(Object.keys(bands).sort()).toEqual(['a', 'b', 'c'])
    expect(bands.a).toBe('devoted')
    expect(bands.b).toBe('interested')
    expect(bands.c).toBe('cold')
  })

  it('档位排序：devoted 最高（rank 0），cold 最低', () => {
    expect(affinityBandRank('devoted')).toBe(0)
    expect(affinityBandRank('cold')).toBe(AFFINITY_BANDS.length - 1)
  })

  it('强亲和档位判定：感兴趣及以上为强', () => {
    expect(isStrongAffinityBand('devoted')).toBe(true)
    expect(isStrongAffinityBand('keen')).toBe(true)
    expect(isStrongAffinityBand('interested')).toBe(true)
    expect(isStrongAffinityBand('lukewarm')).toBe(false)
    expect(isStrongAffinityBand('cold')).toBe(false)
  })

  it('#3 文案键只携带档位名，不含任何数值', () => {
    for (const band of AFFINITY_BANDS) {
      const key = affinityBandCopyKey(band)
      expect(key).toBe(`affinity.band.${band}`)
      expect(/\d/.test(key)).toBe(false)
    }
  })

  it('阈值是内部常量，不是 i18n 键的一部分', () => {
    // 阈值只存在于代码常量里；i18n 键集合中不得出现 0.7 / 0.5 之类的阈值键
    const keys = AFFINITY_BANDS.map(affinityBandCopyKey)
    for (const key of keys) {
      expect(key).not.toContain('0.7')
      expect(key).not.toContain('threshold')
    }
    expect(AFFINITY_BAND_THRESHOLDS.devoted).toBe(0.7)
  })
})