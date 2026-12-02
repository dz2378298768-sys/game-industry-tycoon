import { describe, expect, it } from 'vitest'
import { gregorianToDayIndex } from '@domain/value-objects/day-index'
import { buildDemandScopesForDay, platformSegmentShare } from '@content/c1-content'

const MARKET = 'north_america'

/** 与 `demand-pool.ts:computeAudienceUnits` 同式，用于对账。 */
function unitsOf(scope: {
  installBaseUnits: number
  activityRate: number
  marketShare: number
  segmentShare: number
}): number {
  return scope.installBaseUnits * scope.activityRate * scope.marketShare * scope.segmentShare
}

function populationBySegment(dayIndex: number): Record<string, number> {
  const scopes = buildDemandScopesForDay({ dayIndex, marketIds: [MARKET] })
  const result: Record<string, number> = {}
  for (const scope of scopes) {
    result[scope.segmentId] = (result[scope.segmentId] ?? 0) + unitsOf(scope)
  }
  return result
}

function rawPopulationBySegment(dayIndex: number): Record<string, number> {
  const scopes = buildDemandScopesForDay({ dayIndex, marketIds: [MARKET] })
  const result: Record<string, number> = {}
  for (const scope of scopes) {
    const raw = platformSegmentShare(scope.platformId, scope.marketId, scope.segmentId, dayIndex)
    result[scope.segmentId] = (result[scope.segmentId] ?? 0) +
      scope.installBaseUnits * scope.activityRate * scope.marketShare * raw
  }
  return result
}

const sum = (record: Record<string, number>) =>
  Object.values(record).reduce((total, value) => total + value, 0)

describe('POP-2 群体迁移接入 scope 构建（BATCH-P2-001 §4.3 / §4.4）', () => {
  it('迁移起点年份无变化：逐位等于原始份额（§4.4 口径 4）', () => {
    const dayIndex = gregorianToDayIndex(1988, 6, 1)
    const migrated = populationBySegment(dayIndex)
    const raw = rawPopulationBySegment(dayIndex)
    for (const segmentId of Object.keys(raw)) {
      expect(migrated[segmentId]).toBeCloseTo(raw[segmentId]!, 9)
    }
  })

  it('迁移中途（1992）街机爱好者人口下降，家用机玩家上升', () => {
    const dayIndex = gregorianToDayIndex(1992, 6, 1)
    const migrated = populationBySegment(dayIndex)
    const raw = rawPopulationBySegment(dayIndex)

    // 两个客群都必须真实存在于该市场，否则这条断言没有意义
    expect(raw.arcade_enthusiasts ?? 0).toBeGreaterThan(0)
    expect(raw.home_players ?? 0).toBeGreaterThan(0)

    expect(migrated.arcade_enthusiasts!).toBeLessThan(raw.arcade_enthusiasts!)
    expect(migrated.home_players!).toBeGreaterThan(raw.home_players!)
  })

  it('市场总人口严格守恒：迁移只换主人，不造人（§4.4 口径 3）', () => {
    for (const year of [1992, 1996, 2004, 2012, 2020]) {
      const dayIndex = gregorianToDayIndex(year, 6, 1)
      expect(sum(populationBySegment(dayIndex))).toBeCloseTo(sum(rawPopulationBySegment(dayIndex)), 6)
    }
  })

  it('迁移后每个 scope 的份额仍为正，不产生负数人口（§4.4 口径 5）', () => {
    for (const year of [1992, 2004, 2012, 2026]) {
      const dayIndex = gregorianToDayIndex(year, 6, 1)
      const scopes = buildDemandScopesForDay({ dayIndex, marketIds: [MARKET] })
      expect(scopes.length).toBeGreaterThan(0)
      for (const scope of scopes) {
        expect(scope.segmentShare).toBeGreaterThan(0)
        expect(Number.isFinite(scope.segmentShare)).toBe(true)
      }
    }
  })
})
