import {describe, expect, it} from 'vitest'
import {createGameWorld} from '@application/factories/create-game-world'
import {OPENING_DAY} from '@content/opening-scenarios'
import {defaultDesignOptions} from '@content/release-design'
import {parseSave} from '@infrastructure/storage/save-schema'
import {buildDailyDemand, scopeKeyOf, type DemandProductInput} from '@simulation/services/demand-pool'

const base = {
  name: '新作', genreId: 'action', themeId: 'robots', designOptionIds: defaultDesignOptions(),
  fixedDevelopmentCosts: true, hrb: 0.45, budgetCapacityCents: 2_000_000,
  targetPlatformIds: ['arcade_classic'], audienceSegmentIds: ['arcade_enthusiasts'],
}

function studio(seed = 45) {
  const gw = createGameWorld(seed, { startDay: OPENING_DAY })
  const company = gw.createCompany({ name: '跨海工作室', cityId: 'san_francisco', startingMarketId: 'north_america', openingScenario: 'founder' })
  company.studioEstablished = true
  const created = gw.createExecutionProject({ ...base })
  expect(created.success).toBe(true)
  const project = gw.world.projects.find(p => p.id === created.result!.projectId)!
  gw.advanceSimulation(project.developmentPlan!.estimatedDays)
  return { gw, company, project }
}

describe('D-18 跨市场发行 · 多市场销售与渠道分成', () => {
  it('起步市场自有渠道 + 日本当地发行商：两个市场都成交，代理 15% 只计入日本', () => {
    const { gw, project } = studio()
    const res = gw.launchProject(project.id, 28, 'arcade_classic', 'north_america', undefined, ['north_america', 'japan'])
    expect(res.success).toBe(true)
    const product = res.result!
    expect(product.releaseMarkets).toEqual([
      { marketId: 'north_america', channel: 'own', rate: 0 },
      { marketId: 'japan', channel: 'partner', rate: 0.15 },
    ])
    expect(product.launchMarketId).toBe('north_america')

    gw.advanceSimulation(7)
    const sold = gw.world.products.find(p => p.id === product.id)!
    const markets = new Set(sold.salesByPeriod.map(row => row.marketId))
    expect(markets.has('north_america')).toBe(true)
    expect(markets.has('japan')).toBe(true)
    for (const row of sold.salesByPeriod) {
      expect(['north_america', 'japan']).toContain(row.marketId)
      // arcade 平台费 30%；日本另有 15% 当地发行商分成
      const rate = row.marketId === 'japan' ? 0.45 : 0.30
      expect(Math.abs(row.grossRevenueCents * rate - row.platformFeeCents)).toBeLessThan(1)
    }

    const saved = parseSave(JSON.parse(JSON.stringify(gw.serialize())))
    if (!saved.ok) throw Error(saved.errorMessage)
    const loaded = createGameWorld(45)
    loaded.restore(saved.state)
    expect(loaded.world.products.find(p => p.id === product.id)!.releaseMarkets).toEqual(product.releaseMarkets)
  })

  it('自建渠道满 30 天后，日本市场同样走自有渠道，无 15% 代理分成', () => {
    const { gw, project } = studio()
    expect(gw.buildDistribution('japan')).toBe(true)
    gw.advanceSimulation(30)
    const res = gw.launchProject(project.id, 28, 'arcade_classic', 'north_america', undefined, ['north_america', 'japan'])
    expect(res.success).toBe(true)
    const product = res.result!
    expect(product.releaseMarkets).toEqual([
      { marketId: 'north_america', channel: 'own', rate: 0 },
      { marketId: 'japan', channel: 'own', rate: 0 },
    ])
    gw.advanceSimulation(7)
    const sold = gw.world.products.find(p => p.id === product.id)!
    const japan = sold.salesByPeriod.filter(row => row.marketId === 'japan')
    expect(japan.length).toBeGreaterThan(0)
    for (const row of japan) {
      expect(Math.abs(row.grossRevenueCents * 0.30 - row.platformFeeCents)).toBeLessThan(1)
    }
  })

  it('未成立工作室、未开放市场与未知市场不能纳入发行范围', () => {
    const { gw, project } = studio()
    const live = () => gw.world.companies.find(c => c.isPlayer)!
    live().studioEstablished = false
    expect(gw.launchProject(project.id, 28, 'arcade_classic', 'north_america', undefined, ['north_america', 'japan']).errorCode).toBe('PRJ_REGION_UNAVAILABLE')
    live().studioEstablished = true
    expect(gw.launchProject(project.id, 28, 'arcade_classic', 'north_america', undefined, ['north_america', 'east_asia']).errorCode).toBe('PRJ_REGION_UNAVAILABLE')
    expect(gw.launchProject(project.id, 28, 'arcade_classic', 'north_america', undefined, ['north_america', 'atlantis']).errorCode).toBe('PRJ_REGION_UNAVAILABLE')
    // 未成功发行前，项目仍可正常单市场发售
    expect(gw.launchProject(project.id, 28, 'arcade_classic').success).toBe(true)
  })

  it('需求池按发行市场清单分配，不向未发行市场溢出', () => {
    const scope = { marketId: 'japan', platformId: 'arcade_classic', segmentId: 'arcade_enthusiasts', installBaseUnits: 50000, marketShare: 1, segmentShare: 1, activityRate: 1 }
    const key = scopeKeyOf(scope)
    const northKey = scopeKeyOf({ ...scope, marketId: 'north_america' })
    const product: DemandProductInput = {
      productId: 'a', companyId: 'a', modelReach: true, status: 'active', launchDay: 1000,
      launchMarketId: 'north_america', releaseMarketIds: ['north_america', 'japan'],
      supportedPlatformIds: [scope.platformId], audienceSegmentIds: [scope.segmentId],
      awarenessByScope: { [key]: 100, [northKey]: 100 }, quality01: 0.8, brand01: 0.4,
      referencePriceCents: 4000, effectivePriceCents: 4000, genreAffinityBySegment: { arcade_enthusiasts: 0.9 },
    }
    const count = (marketId: string, input = product) => buildDailyDemand({
      dayIndex: 1001, products: [input], scopes: [{ ...scope, marketId }],
    }).scopes[0]?.rows.find(row => row.productId === 'a')?.allocatedUnits ?? 0
    expect(count('japan')).toBeGreaterThan(0)
    expect(count('north_america')).toBeGreaterThan(0)
    expect(count('western_europe')).toBe(0)
    // 旧口径（无 releaseMarketIds）仍只认 launchMarketId
    const legacy: DemandProductInput = { ...product }
    delete legacy.releaseMarketIds
    expect(legacy.releaseMarketIds).toBeUndefined()
    expect(count('japan', legacy)).toBe(0)
  })
})
