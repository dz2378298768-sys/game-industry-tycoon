/**
 * P2 品类热度曲线（BATCH-P2-001 §2.5）验收测试。
 *
 * 五条口径：
 * #1 同产品在热度 1.4 与 0.7 年份上市，受众盘子比值 ≈ 2:1
 * #2 热度不改变 fit 与购买意向结构，只改盘子
 * #3 缺省（旧档/表缺失）为 1.0
 * #4 热度档位文案与乘子阈值一致
 * #5 旧档不崩溃、不升 SAVE_SCHEMA_VERSION
 */
import { describe, it, expect } from 'vitest'
import {
  POPULARITY_BAND_THRESHOLDS,
  genrePopularityMultiplier,
  popularityBandOf,
  popularityTrendOf,
} from '@content/genre-popularity'
import { buildDailyDemand, computePurchaseIntent } from '@simulation/services/demand-pool'
import type { DemandProductInput, DemandScopeInput } from '@simulation/services/demand-pool'

function scope(overrides: Partial<DemandScopeInput> = {}): DemandScopeInput {
  return {
    marketId: 'na',
    platformId: 'p1',
    segmentId: 's1',
    installBaseUnits: 100_000,
    activityRate: 1,
    marketShare: 1,
    segmentShare: 1,
    ...overrides,
  }
}

function product(overrides: Partial<DemandProductInput> = {}): DemandProductInput {
  return {
    productId: 'prod-a',
    companyId: 'c1',
    status: 'active',
    supportedPlatformIds: ['p1'],
    audienceSegmentIds: ['s1'],
    awarenessByScope: { 'na:p1:s1': 0.6 },
    quality01: 0.8,
    brand01: 0.5,
    referencePriceCents: 2000,
    effectivePriceCents: 2000,
    genreAffinityBySegment: { s1: 0.9 },
    platformFitByPlatform: { p1: 1 },
    launchDay: 0,
    ...overrides,
  }
}

describe('P2 品类热度 · 曲线（§2.3 M1）', () => {
  it('街机 1983 处于热度峰值，1992 已退潮', () => {
    expect(genrePopularityMultiplier('arcade', 1983)).toBeCloseTo(1.4, 5)
    expect(genrePopularityMultiplier('arcade', 1992)).toBeCloseTo(0.7, 5)
  })

  it('格斗 1992 峰值 1.4，射击 2003 峰值 1.4', () => {
    expect(genrePopularityMultiplier('fighting', 1992)).toBeCloseTo(1.4, 5)
    expect(genrePopularityMultiplier('shooter', 2003)).toBeCloseTo(1.4, 5)
  })

  it('#3 未知品类 / 缺省 id / 非法年份一律 1.0', () => {
    expect(genrePopularityMultiplier(undefined, 1990)).toBe(1)
    expect(genrePopularityMultiplier('not_a_genre', 1990)).toBe(1)
    expect(genrePopularityMultiplier('arcade', Number.NaN)).toBe(1)
  })

  it('关键帧之间线性插值，不做阶跃', () => {
    // arcade: 1978=1.4 → 1983=1.4（平台期），1983→1988 下降
    const mid = genrePopularityMultiplier('arcade', 1985.5)
    expect(mid).toBeGreaterThan(1.0)
    expect(mid).toBeLessThan(1.4)
  })

  it('早于首帧取首帧值，晚于末帧取末帧值（不外推爆炸）', () => {
    expect(genrePopularityMultiplier('arcade', 1900)).toBe(1.0)
    expect(genrePopularityMultiplier('arcade', 2999)).toBe(0.6)
  })

  it('#4 档位阈值与乘子一致', () => {
    expect(popularityBandOf(1.4)).toBe('hot')
    expect(popularityBandOf(POPULARITY_BAND_THRESHOLDS.hot)).toBe('hot')
    expect(popularityBandOf(1.0)).toBe('steady')
    expect(popularityBandOf(0.9)).toBe('steady')
    expect(popularityBandOf(0.7)).toBe('fading')
    expect(popularityBandOf(Number.NaN)).toBe('steady')
  })

  it('趋势方向：升温 / 平稳 / 退潮', () => {
    expect(popularityTrendOf('shooter', 1998)).toBe('up')
    expect(popularityTrendOf('arcade', 1990)).toBe('down')
    expect(popularityTrendOf('arcade', 1980)).toBe('flat')
  })
})

describe('P2 品类热度 · 结算行为（§2.5）', () => {
  it('#1 热度 1.4 与 0.7 的盘子比值 ≈ 2:1', () => {
    const hot = buildDailyDemand({
      dayIndex: 10,
      scopes: [scope()],
      products: [product({ genrePopularityMultiplier: 1.4 })],
    })
    const cold = buildDailyDemand({
      dayIndex: 10,
      scopes: [scope()],
      products: [product({ genrePopularityMultiplier: 0.7 })],
    })
    const hotRow = hot.scopes[0]!.rows[0]!
    const coldRow = cold.scopes[0]!.rows[0]!
    expect(hotRow.poolUnits / coldRow.poolUnits).toBeCloseTo(2, 5)
  })

  it('#2 热度不改变购买意向（intent 逐位相同）', () => {
    const a = buildDailyDemand({
      dayIndex: 10,
      scopes: [scope()],
      products: [product({ genrePopularityMultiplier: 1.4 })],
    })
    const b = buildDailyDemand({
      dayIndex: 10,
      scopes: [scope()],
      products: [product({ genrePopularityMultiplier: 0.7 })],
    })
    expect(a.scopes[0]!.rows[0]!.purchaseIntent).toBe(b.scopes[0]!.rows[0]!.purchaseIntent)
  })

  it('#2b 热度不改变受众总量（audienceUnits 是市场属性）', () => {
    const a = buildDailyDemand({
      dayIndex: 10,
      scopes: [scope()],
      products: [product({ genrePopularityMultiplier: 1.4 })],
    })
    const b = buildDailyDemand({
      dayIndex: 10,
      scopes: [scope()],
      products: [product({ genrePopularityMultiplier: 0.7 })],
    })
    expect(a.totalAudienceUnits).toBe(b.totalAudienceUnits)
  })

  it('#3 缺省热度 = 1.0，与显式 1.0 逐位一致', () => {
    const implicit = buildDailyDemand({ dayIndex: 10, scopes: [scope()], products: [product()] })
    const explicit = buildDailyDemand({
      dayIndex: 10,
      scopes: [scope()],
      products: [product({ genrePopularityMultiplier: 1 })],
    })
    expect(implicit.totalAllocatedUnits).toBe(explicit.totalAllocatedUnits)
  })

  it('#5 缺省路径不崩溃（旧档没有该字段）', () => {
    const result = buildDailyDemand({ dayIndex: 10, scopes: [scope()], products: [product()] })
    expect(result.scopes).toHaveLength(1)
  })

  it('热度不影响 computePurchaseIntent 的返回值（同一产品同一客群）', () => {
    const withHeat = product({ genrePopularityMultiplier: 1.6 })
    const without = product()
    expect(computePurchaseIntent(withHeat, 's1', 'p1')).toBe(computePurchaseIntent(without, 's1', 'p1'))
  })

  it('热度过高时仍不超过受众总量（不凭空造人）', () => {
    const result = buildDailyDemand({
      dayIndex: 10,
      scopes: [scope()],
      products: [product({ genrePopularityMultiplier: 1.6 })],
    })
    expect(result.totalAllocatedUnits).toBeLessThanOrEqual(result.totalAudienceUnits)
  })
})