import { describe, expect, it } from 'vitest'
import consumerSegments from '@content/consumer_segments.json'
import marketRegions from '@content/market_regions.json'
import {
  AFFORDABILITY_TUNING,
  affordabilityDetail,
  affordabilityWarningMonths,
  computeAffordability,
  loadPopContent,
  migrationProgress,
  PopContentInvalidError,
  popParticipationBand,
  popPriceCheckBand,
  popPurchasingPowerBand,
  normalizedMigrationWeights,
  redistributeSegmentShares,
  segmentBudgetCentsPerMonth,
  segmentDisposableIncomeCents,
  segmentMigrationMultiplier,
  segmentPopBudgetCentsPerMonth,
  segmentPopProfile,
  SEGMENT_MIGRATIONS,
} from '@content/segment-population'

describe('POP-1 客群月预算（BATCH-P2-001 §4.2）', () => {
  it('关键帧取值：街机 1970 = 300 分，家用机 1985 = 2000 分', () => {
    expect(segmentBudgetCentsPerMonth('arcade_enthusiasts', 1970)).toBe(300)
    expect(segmentBudgetCentsPerMonth('home_players', 1985)).toBe(2000)
  })

  it('首帧前取首帧、末帧后取末帧', () => {
    expect(segmentBudgetCentsPerMonth('arcade_enthusiasts', 1900)).toBe(300)
    expect(segmentBudgetCentsPerMonth('arcade_enthusiasts', 3000)).toBe(1200)
  })

  it('关键帧之间线性插值：PC 1985 落在 1980(2000) 与 1990(3500) 之间', () => {
    const budget = segmentBudgetCentsPerMonth('pc_gamers', 1985)
    expect(budget).toBeGreaterThan(2000)
    expect(budget).toBeLessThan(3500)
    expect(budget).toBeCloseTo(2750, 6)
  })

  it('未知客群 / 非法年份回落到缺省预算，不抛错', () => {
    expect(segmentBudgetCentsPerMonth('no_such_segment', 1990)).toBe(1000)
    expect(segmentBudgetCentsPerMonth('pc_gamers', Number.NaN)).toBe(1000)
  })
})

// 独立冻结原表，避免两条入口共用数据后一起漂移仍通过。
const LEGACY_BUDGETS = {
  arcade_enthusiasts: [[1970, 300], [1980, 500], [1990, 700], [2000, 900], [2026, 1200]],
  home_players: [[1977, 1200], [1985, 2000], [1995, 2800], [2005, 3500], [2026, 4200]],
  pc_gamers: [[1980, 2000], [1990, 3500], [2000, 5000], [2010, 6000], [2026, 7000]],
  casual_players: [[1995, 800], [2000, 1000], [2010, 1500], [2026, 2000]],
  online_gamers: [[2001, 1500], [2010, 2500], [2020, 3200], [2026, 3600]],
  mobile_gamers: [[2008, 300], [2015, 600], [2026, 900]],
} as const

const EXPECTED_SEGMENTS = [
  ['arcade_enthusiasts', 'coin_op_regulars', 400, 7000],
  ['home_players', 'household_buyers', 500, 6500],
  ['pc_gamers', 'pc_hobbyists', 800, 7500],
  ['casual_players', 'occasional_buyers', 300, 3500],
  ['online_gamers', 'online_regulars', 700, 8000],
  ['mobile_gamers', 'mobile_everyday', 300, 5000],
] as const

const EXPECTED_MARKETS = [
  ['north_america', [[10000, 10000], [10000, 10000], [10000, 10000], [10000, 10000]]],
  ['western_europe', [[9000, 9500], [9700, 9800], [10000, 9900], [10000, 9900]]],
  ['japan', [[6500, 8000], [10800, 11000], [10200, 10600], [9500, 9800]]],
  ['east_asia', [[2500, 3000], [4500, 4200], [7500, 7800], [9200, 10200]]],
  ['south_america', [[4000, 5000], [4200, 5400], [5500, 6200], [6200, 7000]]],
  ['rest_of_world', [[3000, 4000], [3400, 4300], [4500, 5200], [5500, 6000]]],
] as const

const ARCADE = 'arcade_enthusiasts'
const JAPAN = 'japan'
const NA = 'north_america'

function baselineBudget(frames: readonly (readonly [number, number])[], year: number): number {
  const next = frames.findIndex(([frameYear]) => frameYear >= year)
  if (next <= 0) return next === 0 ? frames[0]![1] : frames.at(-1)![1]
  const [leftYear, leftBudget] = frames[next - 1]!
  const [rightYear, rightBudget] = frames[next]!
  return leftBudget + (rightBudget - leftBudget) * ((year - leftYear) / (rightYear - leftYear))
}

const testBudgetFrames = (frames: unknown) => ({ ...LEGACY_BUDGETS, [ARCADE]: frames })
const testRegionFrames = (frames: unknown) => marketRegions.map((row) => row.id === JAPAN ? { ...row, popKeyframes: frames } : row)
const japaneseFrames = [[1970, 6500, 8000], [1985, 10800, 11000], [2000, 10200, 10600], [2026, 9500, 9800]]
const popFixture = { segments: consumerSegments, markets: marketRegions, budgetKeyframes: LEGACY_BUDGETS }

function expectPopError(action: () => unknown, field: string, segmentId: string | null, marketId: string | null, year: number | null) {
  expect(action).toThrow(PopContentInvalidError)
  expect(action).toThrow(expect.objectContaining({
    code: 'POP_CONTENT_INVALID', field, location: { segmentId, marketId, year },
    message: expect.stringContaining(`segmentId=${segmentId ?? '*'}, marketId=${marketId ?? '*'}, year=${year ?? '*'}, field=${field}`),
  }))
}

// 取 IEEE-754 中相邻的正有限值，锁住紧邻阈值的舍入行为。
function adjacent(value: number, step: bigint): number {
  const view = new DataView(new ArrayBuffer(8))
  view.setFloat64(0, value)
  view.setBigUint64(0, view.getBigUint64(0) + step)
  return view.getFloat64(0)
}

describe('BATCH-P2-002 V0.4 S1 POP 纯内容', () => {
  it('A01 六客群档案与锚预算逐位', () => {
    for (const [segmentId, occupationKey, gameBudgetShareBp, gameSensitivityBp] of EXPECTED_SEGMENTS) {
      for (const [marketId, frames] of EXPECTED_MARKETS) {
        const [regionIncomeIndexBp, regionGameCultureBp] = frames[0]
        const budget = (LEGACY_BUDGETS[segmentId][0][1] * (regionIncomeIndexBp / 10000)) * (regionGameCultureBp / 10000)
        const participation = (gameSensitivityBp / 10000) * (regionGameCultureBp / 10000)
        const disposableIncomeCents = budget / ((gameBudgetShareBp / 10000) * participation)
        expect(segmentPopProfile(segmentId, marketId, 1970)).toEqual({
          occupationKey, gameBudgetShareBp, gameSensitivityBp, regionIncomeIndexBp, regionGameCultureBp,
          disposableIncomeCents, participation,
        })
        expect(segmentDisposableIncomeCents(segmentId, marketId, 1970)).toBe(disposableIncomeCents)
      }
      for (let year = 1970; year <= 2026; year += 1) {
        const expected = baselineBudget(LEGACY_BUDGETS[segmentId], year)
        expect(segmentBudgetCentsPerMonth(segmentId, year)).toBe(expected)
        expect(segmentPopBudgetCentsPerMonth(segmentId, NA, year)).toBe(expected)
      }
    }
    const year = 2001.5
    const expected = baselineBudget(LEGACY_BUDGETS[ARCADE], year)
    expect(expected).not.toBe(Math.round(expected))
    expect(segmentPopBudgetCentsPerMonth(ARCADE, NA, year)).toBe(expected)
    const profile = segmentPopProfile(ARCADE, NA, year)
    expect(profile.disposableIncomeCents).toBe(expected / (0.04 * 0.7))
    expect(Math.round(profile.disposableIncomeCents) * (0.04 * 0.7)).not.toBe(expected)
  })

  it('A02 地区四帧、中点、端点与 1985 日本双指数', () => {
    const years = [1970, 1985, 2000, 2026]
    for (const [marketId, values] of EXPECTED_MARKETS) {
      const expectRegion = (year: number, income: number, culture: number) => {
        expect(segmentPopProfile(ARCADE, marketId, year)).toMatchObject({
          regionIncomeIndexBp: income, regionGameCultureBp: culture,
        })
      }
      values.forEach(([income, culture], i) => expectRegion(years[i]!, income, culture))
      expectRegion(1900, values[0][0], values[0][1])
      expectRegion(3000, values[3][0], values[3][1])
      for (let i = 1; i < values.length; i += 1) {
        const [a, b] = values[i - 1]!
        const [c, d] = values[i]!
        expectRegion((years[i - 1]! + years[i]!) / 2, (a + c) / 2, (b + d) / 2)
      }
    }
    const earlyBudget = segmentPopBudgetCentsPerMonth(ARCADE, JAPAN, 1972.1)
    expect(earlyBudget).toBeCloseTo(342 * 0.7102 * 0.842, 10)
    const japan1985 = segmentPopBudgetCentsPerMonth('home_players', JAPAN, 1985)
    expect(japan1985).toBe(2000 * 1.08 * 1.10)
    expect(japan1985 / 30).toBeCloseTo(79.2, 12) // 79.2 美分/人/日 = $0.792
    expect(japan1985).not.toBe(2000 * 1.08)
  })

  it('A03 错误内容唯一拒绝：缺键、错键、重复键及帧', () => {
    const load = (patch: Partial<Record<keyof typeof popFixture, unknown>>) => loadPopContent({ ...popFixture, ...patch })
    expectPopError(() => load({ segments: consumerSegments.slice(1) }), 'segmentId', ARCADE, null, null)
    expectPopError(() => load({ segments: [...consumerSegments, { ...consumerSegments[0]!, id: 'wrong' }] }), 'segmentId', 'wrong', null, null)
    expectPopError(() => load({ segments: [...consumerSegments, consumerSegments[0]!] }), 'segmentId', ARCADE, null, null)
    expectPopError(() => load({ markets: marketRegions.slice(1) }), 'marketId', null, NA, null)
    expectPopError(() => load({ markets: [...marketRegions, { ...marketRegions[0]!, id: 'wrong' }] }), 'marketId', null, 'wrong', null)
    expectPopError(() => load({ markets: [...marketRegions, marketRegions[0]!] }), 'marketId', null, NA, null)
    const { arcade_enthusiasts: removed, ...otherFrames } = LEGACY_BUDGETS
    expect(removed).toHaveLength(5)
    expectPopError(() => load({ budgetKeyframes: otherFrames }), 'budgetKeyframes', ARCADE, null, null)
    expectPopError(() => load({ budgetKeyframes: { ...LEGACY_BUDGETS, wrong: [[1970, 300]] } }), 'budgetKeyframes', 'wrong', null, null)
    expectPopError(() => load({ budgetKeyframes: testBudgetFrames([]) }), 'budgetKeyframes', ARCADE, null, null)
    expectPopError(() => load({ budgetKeyframes: testBudgetFrames([[1980, 500], [1970, 300]]) }), 'budgetKeyframes.year', ARCADE, null, 1970)
    expectPopError(() => load({ budgetKeyframes: testBudgetFrames([[1970, 300], [1970, 500]]) }), 'budgetKeyframes.year', ARCADE, null, 1970)
    expectPopError(() => load({ budgetKeyframes: testBudgetFrames([[Infinity, 300]]) }), 'budgetKeyframes.year', ARCADE, null, Infinity)
    for (const invalidFrames of [undefined, [], japaneseFrames.slice(1)]) {
      expectPopError(() => load({ markets: testRegionFrames(invalidFrames) }), 'popKeyframes', null, JAPAN, null)
    }
    expectPopError(() => load({ markets: testRegionFrames([...japaneseFrames].reverse()) }), 'popKeyframes.year', null, JAPAN, 2026)
    expectPopError(() => load({ markets: testRegionFrames([[1969, 6500, 8000], ...japaneseFrames.slice(1)]) }), 'popKeyframes.year', null, JAPAN, 1969)
  })

  it('A03 错误内容唯一拒绝：预算、地区指数、支出和敏感度', () => {
    for (const value of [0, -1, NaN, Infinity, -Infinity, '100']) {
      expectPopError(() => loadPopContent({ ...popFixture, budgetKeyframes: testBudgetFrames([[1970, value]]) }), 'budgetCentsPerMonth', ARCADE, null, 1970)
      expectPopError(() => loadPopContent({ ...popFixture, markets: testRegionFrames([[1970, value, 8000], ...japaneseFrames.slice(1)]) }), 'regionIncomeIndexBp', null, JAPAN, 1970)
      expectPopError(() => loadPopContent({ ...popFixture, markets: testRegionFrames([[1970, 6500, value], ...japaneseFrames.slice(1)]) }), 'regionGameCultureBp', null, JAPAN, 1970)
    }
    for (const field of ['gameBudgetShareBp', 'gameSensitivityBp'] as const) {
      for (const value of [0, -1, NaN, Infinity, 0.5, 10001, '100']) {
        const segments = consumerSegments.map((row) => row.id === ARCADE ? { ...row, [field]: value } : row)
        expectPopError(() => loadPopContent({ ...popFixture, segments }), field, ARCADE, null, null)
      }
    }
    const segments = consumerSegments.map((row) => row.id === ARCADE ? { ...row, occupationKey: '' } : row)
    expectPopError(() => loadPopContent({ ...popFixture, segments }), 'occupationKey', ARCADE, null, null)
    const markets = marketRegions.map((row) => row.id === NA ? { ...row, popKeyframes: [[1970, 10001, 10000], ...row.popKeyframes.slice(1)] } : row)
    expectPopError(() => loadPopContent({ ...popFixture, markets }), 'regionIncomeIndexBp', null, NA, 1970)
  })

  it('A03 新查询拒绝未知键、非法年份、预算溢出和下溢，并保留合法端点', () => {
    for (const query of [segmentPopBudgetCentsPerMonth, segmentDisposableIncomeCents, segmentPopProfile]) {
      expectPopError(() => query('constructor', NA, 1970), 'segmentId', 'constructor', NA, 1970)
      expectPopError(() => query(ARCADE, 'toString', 1970), 'marketId', ARCADE, 'toString', 1970)
      for (const year of [NaN, Infinity, -Infinity]) {
        expectPopError(() => query(ARCADE, NA, year), 'year', ARCADE, NA, year)
      }
    }
    for (const budget of [Number.MIN_VALUE, Number.MAX_VALUE]) {
      const { segmentPopBudgetCentsPerMonth: lookup } = loadPopContent({ ...popFixture, budgetKeyframes: testBudgetFrames([[1970, budget]]) })
      expect(lookup(ARCADE, NA, 1970)).toBe(budget)
      const year = budget === Number.MIN_VALUE ? 1970 : 1985
      const marketId = budget === Number.MIN_VALUE ? 'east_asia' : JAPAN
      expectPopError(() => lookup(ARCADE, marketId, year), 'budgetCentsPerMonth', ARCADE, marketId, year)
    }
    expect(segmentPopBudgetCentsPerMonth(ARCADE, NA, -Number.MAX_VALUE)).toBe(300)
    expect(segmentPopBudgetCentsPerMonth(ARCADE, NA, Number.MAX_VALUE)).toBe(1200)
    expect(segmentBudgetCentsPerMonth('unknown', 1970)).toBe(1000)
    expect(segmentBudgetCentsPerMonth(ARCADE, Infinity)).toBe(1000)
  })

  it('A04 三个档位共用边界：每条下界及相邻浮点数', () => {
    const bands = [
      [popParticipationBand, 0.67, 'about_half', 'most'],
      [popParticipationBand, 0.33, 'few', 'about_half'],
      [(ratio: number) => popPurchasingPowerBand(ratio, 1), 1, 'average', 'comfortable'],
      [(ratio: number) => popPurchasingPowerBand(ratio, 1), 0.60, 'tight', 'average'],
      [(copiesPerHead: number) => popPriceCheckBand(copiesPerHead, 1), 0.20, 'strained', 'affordable'],
      [(copiesPerHead: number) => popPriceCheckBand(copiesPerHead, 1), 0.05, 'unaffordable', 'strained'],
    ] as const
    for (const [select, threshold, below, above] of bands) {
      expect(select(adjacent(threshold, -1n))).toBe(below)
      expect(select(threshold)).toBe(above)
      expect(select(adjacent(threshold, 1n))).toBe(above)
    }
    expect(popPurchasingPowerBand(6, 10)).toBe('average')
    expect(popPurchasingPowerBand(6, 11)).toBe('tight')
    expect(popPriceCheckBand(20, 100)).toBe('affordable')
    expect(popPriceCheckBand(20, 101)).toBe('strained')
    expect(popPriceCheckBand(5, 101)).toBe('unaffordable')
  })

  it('A04 低参与归少数且不再扣预算，文化可过百但参与钳到 1', () => {
    const profile = segmentPopProfile(ARCADE, 'east_asia', 1970)
    expect(profile.participation).toBe(0.7 * 0.3)
    expect(popParticipationBand(profile.participation)).toBe('few')
    const budget = 300 * 0.25 * 0.3
    expect(segmentPopBudgetCentsPerMonth(ARCADE, 'east_asia', 1970)).toBe(budget)
    expect(profile.disposableIncomeCents).toBe(budget / (0.04 * (0.7 * 0.3)))
    const segments = consumerSegments.map((row) => row.id === ARCADE ? { ...row, gameBudgetShareBp: 1, gameSensitivityBp: 10000 } : row)
    const input = loadPopContent({ ...popFixture, segments })
    const japan = input.segmentPopProfile(ARCADE, JAPAN, 1985)
    expect(japan.regionGameCultureBp).toBe(11000)
    expect(japan.participation).toBe(1)
    expect(popParticipationBand(japan.participation)).toBe('most')
    expect(input.segmentPopBudgetCentsPerMonth(ARCADE, JAPAN, 1985)).toBe(600 * 1.08 * 1.10)
  })
})

describe('POP-1 支付能力（BATCH-P2-001 §4.5 裁定 1）', () => {
  it('街机参考价（28 分 / 1970）完全买得起，且不需攒钱', () => {
    const detail = affordabilityDetail({ priceCents: 28, segmentId: 'arcade_enthusiasts', year: 1970 })
    expect(detail.multiplier).toBe(1)
    expect(detail.monthsToAfford).toBe(0)
    expect(detail.budgetCentsPerMonth).toBe(300)
  })

  it('参考量级的卡带价（1985 家用机 3999 分）不被误伤', () => {
    expect(computeAffordability({ priceCents: 3999, segmentId: 'home_players', year: 1985 })).toBe(1)
  })

  it('畸形高价对该客群归零（超出攒钱上限 1.5 倍）', () => {
    // 街机 1970：预算 300 × 6 = 1800 上限 → 2700 分以上视为买不起
    expect(computeAffordability({ priceCents: 100_000, segmentId: 'arcade_enthusiasts', year: 1970 })).toBe(0)
  })

  it('天花板区间内线性衰减，且单调不增', () => {
    const ceiling = 300 * AFFORDABILITY_TUNING.savingMonths
    const low = computeAffordability({ priceCents: ceiling * 0.6, segmentId: 'arcade_enthusiasts', year: 1970 })
    const high = computeAffordability({ priceCents: ceiling * 1.2, segmentId: 'arcade_enthusiasts', year: 1970 })
    expect(low).toBeGreaterThan(high)
    expect(low).toBeLessThanOrEqual(1)
    expect(high).toBeGreaterThan(0)
  })

  it('攒钱月数：≤ 一个月记 0，超出后按整月向上取整', () => {
    expect(affordabilityDetail({ priceCents: 300, segmentId: 'arcade_enthusiasts', year: 1970 }).monthsToAfford).toBe(0)
    expect(affordabilityDetail({ priceCents: 301, segmentId: 'arcade_enthusiasts', year: 1970 }).monthsToAfford).toBe(1)
    expect(affordabilityDetail({ priceCents: 1_100, segmentId: 'arcade_enthusiasts', year: 1970 }).monthsToAfford).toBe(3)
  })

  it('只在攒钱月数 ≥ 12 时才建议提示，避免噪音', () => {
    expect(affordabilityWarningMonths(6)).toBeNull()
    expect(affordabilityWarningMonths(12)).toBe(12)
  })

  it('非法价格不产生 0 以外的副作用（倍率退回 1）', () => {
    expect(computeAffordability({ priceCents: 0, segmentId: 'pc_gamers', year: 1990 })).toBe(1)
    expect(computeAffordability({ priceCents: Number.NaN, segmentId: 'pc_gamers', year: 1990 })).toBe(1)
  })
})

describe('POP-2 群体迁移（BATCH-P2-001 §4.3）', () => {
  it('迁移进度：起点前 0、终点后等于 rate、中间线性', () => {
    const arcadeToHome = SEGMENT_MIGRATIONS[0]!
    expect(migrationProgress(arcadeToHome, 1988)).toBe(0)
    expect(migrationProgress(arcadeToHome, 1995)).toBe(arcadeToHome.rate)
    const mid = migrationProgress(arcadeToHome, 1990)
    expect(mid).toBeGreaterThan(0)
    expect(mid).toBeLessThan(arcadeToHome.rate)
  })

  it('缺省零行为：无迁移生效的年份逐位等于输入', () => {
    const shares = { arcade_enthusiasts: 0.6, home_players: 0.4 }
    const migrated = redistributeSegmentShares({ shares, year: 1970 })
    expect(migrated).toEqual(shares)
  })

  it('总量严格守恒：迁出量等于迁入量', () => {
    const shares = { arcade_enthusiasts: 0.6, home_players: 0.25, mobile_gamers: 0.15 }
    for (const year of [1990, 1995, 2000, 2015, 2026]) {
      const migrated = redistributeSegmentShares({ shares, year })
      const sum = Object.values(migrated).reduce((total, value) => total + value, 0)
      expect(sum).toBeCloseTo(1, 12)
    }
  })

  it('1995 街机→家用机 完成 50%：源减少、目标同等增加', () => {
    const shares = { arcade_enthusiasts: 0.6, home_players: 0.4 }
    const migrated = redistributeSegmentShares({ shares, year: 1995 })
    expect(migrated.arcade_enthusiasts).toBeCloseTo(0.3, 12)
    expect(migrated.home_players).toBeCloseTo(0.7, 12)
  })

  it('目标客群不在本 scope 时整条迁移丢弃，不凭空造人', () => {
    // 只有街机爱好者（家用机玩家尚未诞生）
    const migrated = redistributeSegmentShares({ shares: { arcade_enthusiasts: 1 }, year: 1995 })
    expect(migrated).toEqual({ arcade_enthusiasts: 1 })
  })

  it('源客群不在本 scope 时同样丢弃', () => {
    const migrated = redistributeSegmentShares({ shares: { home_players: 1 }, year: 1995 })
    expect(migrated).toEqual({ home_players: 1 })
  })

  it('多段迁移串联（家用机同时收街机、又迁往移动）不产生负数', () => {
    const shares = { arcade_enthusiasts: 0.2, home_players: 0.5, pc_gamers: 0.2, mobile_gamers: 0.1 }
    const migrated = redistributeSegmentShares({ shares, year: 2026 })
    for (const value of Object.values(migrated)) expect(value).toBeGreaterThanOrEqual(0)
    const sum = Object.values(migrated).reduce((total, value) => total + value, 0)
    expect(sum).toBeCloseTo(1, 12)
  })

  it('净迁移乘子：迁出方 <1、迁入方 >1、无关方 =1', () => {
    expect(segmentMigrationMultiplier('arcade_enthusiasts', 2000)).toBeLessThan(1)
    expect(segmentMigrationMultiplier('home_players', 2000)).toBeGreaterThan(1)
    expect(segmentMigrationMultiplier('casual_players', 2000)).toBe(1)
  })

  it('归一化权重总和为 1，空输入返回空对象', () => {
    const weights = normalizedMigrationWeights(['arcade_enthusiasts', 'home_players', 'pc_gamers'], 1995)
    const sum = Object.values(weights).reduce((total, value) => total + value, 0)
    expect(sum).toBeCloseTo(1, 12)
    expect(normalizedMigrationWeights([], 1995)).toEqual({})
  })
})
