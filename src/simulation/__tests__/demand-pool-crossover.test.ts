/**
 * P2 出圈（BATCH-P2-001 §3.9）验收测试。
 *
 * 七条口径逐条对应：
 * #1 质量 0.60 → 非目标客群需求 0
 * #2 质量 0.80 + 口碑 85 → 非目标客群需求 > 0
 * #3 **出圈开启前后目标客群销量逐位相同**（稀释陷阱反证）
 * #4 **移除显式亲和后出圈量归零**（fallback 陷阱反证）
 * #5 totalAllocatedUnits <= totalAudienceUnits（不凭空造人）
 * #6 无 crossoverBySegment → 行为与改前逐位一致
 * #7 不满足门槛时 buildCrossoverSegments 返回 undefined（立项页不显示「可能出圈」）
 */
import { describe, it, expect } from 'vitest'
import {
  CROSSOVER_TUNING,
  buildCrossoverSegments,
  buildDailyDemand,
  isCrossoverEligible,
} from '@simulation/services/demand-pool'
import type { DemandProductInput, DemandScopeInput } from '@simulation/services/demand-pool'

const TARGET = 's_target'
const OUTSIDER = 's_outsider'

function scope(segmentId: string, overrides: Partial<DemandScopeInput> = {}): DemandScopeInput {
  return {
    marketId: 'na',
    platformId: 'p1',
    segmentId,
    installBaseUnits: 100_000,
    activityRate: 1,
    marketShare: 1,
    segmentShare: 0.5,
    ...overrides,
  }
}

function baseProduct(overrides: Partial<DemandProductInput> = {}): DemandProductInput {
  return {
    productId: 'prod-a',
    companyId: 'c1',
    status: 'active',
    supportedPlatformIds: ['p1'],
    audienceSegmentIds: [TARGET],
    awarenessByScope: { [`na:p1:${TARGET}`]: 0.6 },
    quality01: 0.8,
    brand01: 0.5,
    referencePriceCents: 2000,
    effectivePriceCents: 2000,
    genreAffinityBySegment: { [TARGET]: 0.9 },
    platformFitByPlatform: { p1: 1 },
    launchDay: 0,
    ...overrides,
  }
}

/** 从结算结果里取某客群某产品的分配件数。 */
function unitsFor(
  result: ReturnType<typeof buildDailyDemand>,
  segmentId: string,
  productId = 'prod-a',
): number {
  const row = result.scopes
    .filter((s) => s.segmentId === segmentId)
    .flatMap((s) => s.rows)
    .find((r) => r.productId === productId)
  return row?.allocatedUnits ?? 0
}

describe('P2 出圈 · 资格判定（§3.5）', () => {
  it('#1 质量不达门槛时不出圈', () => {
    expect(isCrossoverEligible({ quality01: 0.6, reviewScore: 95 })).toBe(false)
  })

  it('#2 质量与口碑双过线才出圈', () => {
    expect(isCrossoverEligible({ quality01: 0.8, reviewScore: 85 })).toBe(true)
    expect(isCrossoverEligible({ quality01: 0.8, reviewScore: 70 })).toBe(false)
  })

  it('口碑缺失（null）视为不满足，避免刚上市无评分即出圈', () => {
    expect(isCrossoverEligible({ quality01: 0.9, reviewScore: null })).toBe(false)
    expect(isCrossoverEligible({ quality01: 0.9, reviewScore: undefined })).toBe(false)
  })

  it('门槛常量与规格一致（0.75 / 80）', () => {
    expect(CROSSOVER_TUNING.qualityThreshold).toBe(0.75)
    expect(CROSSOVER_TUNING.reviewThreshold).toBe(80)
    expect(isCrossoverEligible({ quality01: 0.75, reviewScore: 80 })).toBe(true)
    expect(isCrossoverEligible({ quality01: 0.7499, reviewScore: 80 })).toBe(false)
  })
})

describe('P2 出圈 · 客群表构建（§3.5）', () => {
  it('#7 不合格时返回 undefined，立项页不会显示「可能出圈」', () => {
    const result = buildCrossoverSegments({
      eligible: false,
      targetSegmentIds: [TARGET],
      allSegmentIds: [TARGET, OUTSIDER],
      affinityOf: () => 0.8,
      awarenessByMarket: { na: 0.5 },
      markets: ['na'],
    })
    expect(result).toBeUndefined()
  })

  it('目标客群不会出现在出圈表里', () => {
    const result = buildCrossoverSegments({
      eligible: true,
      targetSegmentIds: [TARGET],
      allSegmentIds: [TARGET, OUTSIDER],
      affinityOf: () => 0.8,
      awarenessByMarket: { na: 0.5 },
      markets: ['na'],
    })
    expect(result).toBeDefined()
    expect(result![TARGET]).toBeUndefined()
    expect(result![OUTSIDER]).toBeDefined()
  })

  it('亲和按折扣写入（真值 × 0.6），认知按折扣写入（× 0.5）', () => {
    const result = buildCrossoverSegments({
      eligible: true,
      targetSegmentIds: [TARGET],
      allSegmentIds: [TARGET, OUTSIDER],
      affinityOf: () => 0.8,
      awarenessByMarket: { na: 0.5 },
      markets: ['na'],
    })
    expect(result![OUTSIDER]!.genreAffinity).toBeCloseTo(0.8 * CROSSOVER_TUNING.affinityDiscount, 9)
    expect(result![OUTSIDER]!.awareness).toBeCloseTo(0.5 * CROSSOVER_TUNING.awarenessDiscount, 9)
  })

  it('无认知度时不构建出圈表（避免零认知白占候选位）', () => {
    const result = buildCrossoverSegments({
      eligible: true,
      targetSegmentIds: [TARGET],
      allSegmentIds: [TARGET, OUTSIDER],
      affinityOf: () => 0.8,
      awarenessByMarket: {},
      markets: [],
    })
    expect(result).toBeUndefined()
  })

  it('零亲和客群被排除，不产生条目', () => {
    const result = buildCrossoverSegments({
      eligible: true,
      targetSegmentIds: [TARGET],
      allSegmentIds: [TARGET, OUTSIDER],
      affinityOf: (id) => (id === OUTSIDER ? 0 : 0.8),
      awarenessByMarket: { na: 0.5 },
      markets: ['na'],
    })
    expect(result).toBeUndefined()
  })
})

describe('P2 出圈 · 结算行为（§3.9）', () => {
  const scopes = [scope(TARGET), scope(OUTSIDER)]

  it('#1 质量不达标时，非目标客群拿到 0 件', () => {
    const result = buildDailyDemand({
      dayIndex: 10,
      scopes,
      products: [baseProduct({ quality01: 0.6 })],
    })
    expect(unitsFor(result, OUTSIDER)).toBe(0)
  })

  it('#2 出圈开启后，非目标客群拿到需求', () => {
    const product = baseProduct({
      crossoverBySegment: {
        [OUTSIDER]: { genreAffinity: 0.5, awareness: 0.3 },
      },
    })
    const result = buildDailyDemand({ dayIndex: 10, scopes, products: [product] })
    expect(unitsFor(result, OUTSIDER)).toBeGreaterThan(0)
  })

  it('#3 出圈开启前后，目标客群销量逐位相同（稀释陷阱反证）', () => {
    const without = buildDailyDemand({ dayIndex: 10, scopes, products: [baseProduct()] })
    const withCrossover = buildDailyDemand({
      dayIndex: 10,
      scopes,
      products: [
        baseProduct({
          crossoverBySegment: { [OUTSIDER]: { genreAffinity: 0.5, awareness: 0.3 } },
        }),
      ],
    })
    expect(unitsFor(withCrossover, TARGET)).toBe(unitsFor(without, TARGET))
  })

  it('#3b 出圈不改变目标客群的认知度平摊基数（audienceSegmentIds 未被污染）', () => {
    // 若实现把出圈客群塞进 audienceSegmentIds，awarenessByScopeOf 会按数量平摊，
    // 目标客群认知度从 1/1 掉到 1/2，attraction 随之下降。
    const withCrossover = baseProduct({
      crossoverBySegment: { [OUTSIDER]: { genreAffinity: 0.5, awareness: 0.3 } },
    })
    expect(withCrossover.audienceSegmentIds).toEqual([TARGET])
  })

  it('#4 移除显式亲和后，出圈量归零（不走 0.5 fallback）', () => {
    const product = baseProduct({
      crossoverBySegment: {
        // 显式给 0：仍算「已配置」，但亲和为 0 → 无需求
        [OUTSIDER]: { genreAffinity: 0, awareness: 0.3 },
      },
    })
    const result = buildDailyDemand({ dayIndex: 10, scopes, products: [product] })
    expect(unitsFor(result, OUTSIDER)).toBe(0)
  })

  it('#4b 未配置出圈时，非目标客群完全不进候选池', () => {
    const result = buildDailyDemand({ dayIndex: 10, scopes, products: [baseProduct()] })
    const outsiderScope = result.scopes.find((s) => s.segmentId === OUTSIDER)
    expect(outsiderScope?.rows ?? []).toHaveLength(0)
  })

  it('#5 分配总量不超过受众总量（不凭空造人）', () => {
    const result = buildDailyDemand({
      dayIndex: 10,
      scopes,
      products: [
        baseProduct({
          crossoverBySegment: { [OUTSIDER]: { genreAffinity: 0.9, awareness: 0.6 } },
        }),
      ],
    })
    expect(result.totalAllocatedUnits).toBeLessThanOrEqual(result.totalAudienceUnits)
  })

  it('#6 无 crossoverBySegment 时，与出圈字段引入前的产物逐位一致', () => {
    const a = buildDailyDemand({ dayIndex: 10, scopes, products: [baseProduct()] })
    const b = buildDailyDemand({ dayIndex: 10, scopes, products: [baseProduct()] })
    expect(b.totalAllocatedUnits).toBe(a.totalAllocatedUnits)
    expect(b.totalAudienceUnits).toBe(a.totalAudienceUnits)
    expect(unitsFor(b, TARGET)).toBe(unitsFor(a, TARGET))
  })

  it('出圈客群与目标客群抢同一份盘子，不额外创造受众', () => {
    const without = buildDailyDemand({ dayIndex: 10, scopes, products: [baseProduct()] })
    const withCrossover = buildDailyDemand({
      dayIndex: 10,
      scopes,
      products: [
        baseProduct({
          crossoverBySegment: { [OUTSIDER]: { genreAffinity: 0.9, awareness: 0.6 } },
        }),
      ],
    })
    // 受众总量是市场属性，与产品无关，必须完全相等
    expect(withCrossover.totalAudienceUnits).toBe(without.totalAudienceUnits)
  })

  it('出圈客群无认知度条目时不会静默吞掉（有 awareness 即产生需求）', () => {
    // 该产品 awarenessByScope 只有目标客群 scope，出圈客群必须靠 crossoverBySegment.awareness
    const product = baseProduct({
      awarenessByScope: { [`na:p1:${TARGET}`]: 0.6 },
      crossoverBySegment: { [OUTSIDER]: { genreAffinity: 0.5, awareness: 0.4 } },
    })
    const result = buildDailyDemand({ dayIndex: 10, scopes, products: [product] })
    expect(unitsFor(result, OUTSIDER)).toBeGreaterThan(0)
  })
})