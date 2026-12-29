import {describe, expect, it} from 'vitest'
import {createGameWorld} from '@application/factories/create-game-world'
import {OPENING_DAY} from '@content/opening-scenarios'
import {defaultDesignOptions} from '@content/release-design'
import {parseSave} from '@infrastructure/storage/save-schema'
import {buildDailyDemand, type DemandProductInput} from '@simulation/services/demand-pool'
import {portBase, portCostCents, portDays, portQuote, portTargets, portedPlatformsOf} from '@content/ports'
import {deviceTargets} from '@content/platform-tech'

const base = {
  name: '新作', genreId: 'action', themeId: 'robots', designOptionIds: defaultDesignOptions(),
  fixedDevelopmentCosts: true, hrb: 0.45, budgetCapacityCents: 2_000_000,
  targetPlatformIds: ['arcade_classic'], audienceSegmentIds: ['arcade_enthusiasts'],
}

function studio(seed = 45) {
  const gw = createGameWorld(seed, { startDay: OPENING_DAY })
  const company = gw.createCompany({ name: '移植工坊', cityId: 'san_francisco', startingMarketId: 'north_america', openingScenario: 'founder' })
  company.studioEstablished = true
  const created = gw.createExecutionProject({ ...base })
  expect(created.success).toBe(true)
  const project = gw.world.projects.find(p => p.id === created.result!.projectId)!
  gw.advanceSimulation(project.developmentPlan!.estimatedDays)
  const launched = gw.launchProject(project.id, 28, 'arcade_classic', 'north_america')
  expect(launched.success).toBe(true)
  gw.advanceSimulation(14)
  return { gw, company, project, product: launched.result! }
}

const live = (gw: ReturnType<typeof createGameWorld>) => gw.world.companies.find(c => c.isPlayer)!
const findProduct = (gw: ReturnType<typeof createGameWorld>, id: string) => gw.world.products.find(p => p.id === id)!

describe('3.14 多平台发行与移植', () => {
  it('移植报价按原作开发费/工期与目标设备适配浮动，工具链引擎再减 20%', () => {
    expect(portCostCents(288_000, {adaptation: 1.12}, false)).toBe(71_000)
    expect(portCostCents(288_000, {adaptation: 1.12}, true)).toBe(57_000)
    expect(portDays(50, {adaptation: 1.12}, false)).toBe(17)
    expect(portDays(50, {adaptation: 1.12}, true)).toBe(14)
    expect(portDays(5, {adaptation: 1}, false)).toBe(14)
    expect(portDays(400, {adaptation: 1}, false)).toBe(75)
  })

  it('付费移植到家用机：到期前不上线，到期日当天新增平台版本并播种独立认知度', () => {
    const { gw, company, project, product } = studio()
    const before = gw.getFinancialOverview()?.availableCashCents ?? 0
    const prod = findProduct(gw, product.id)
    const targets = portTargets(prod, deviceTargets(gw.calendar.currentDayIndex, company.startingMarketId, live(gw)), gw.calendar.currentDayIndex)
    expect(targets.map(t => t.bucket)).toEqual(['home_console_g2', 'pc_pre_ibm'])
    const consoleTarget = targets[0]!
    const base0 = portBase(prod, project)
    const quote = portQuote({product: prod, target: consoleTarget, day: gw.calendar.currentDayIndex, baseCostCents: base0.costCents, baseDays: base0.days})
    expect(quote.priceCents).toBe(4399)

    const res = gw.portProduct(product.id, 'home_console_g2')
    expect(res.success).toBe(true)
    const job = res.result!
    expect(job.platformId).toBe('home_console_g2')
    expect(job.costCents).toBe(quote.costCents)
    expect(job.readyDay).toBe(gw.calendar.currentDayIndex + quote.days)
    expect(job.deviceId).toBe(consoleTarget.id)
    expect(gw.getFinancialOverview()?.availableCashCents).toBe(before - quote.costCents)
    expect(live(gw).ports).toHaveLength(1)

    gw.advanceSimulation(quote.days - 1)
    let now = findProduct(gw, product.id)
    expect(now.supportedPlatformIds).toEqual(['arcade_classic'])
    expect(now.portedPlatforms).toBeUndefined()
    expect(live(gw).ports).toHaveLength(1)

    gw.advanceSimulation(1)
    now = findProduct(gw, product.id)
    expect(now.supportedPlatformIds).toEqual(['arcade_classic', 'home_console_g2'])
    expect(now.portedPlatforms).toEqual([{platformId: 'home_console_g2', deviceId: consoleTarget.id, deviceLabel: consoleTarget.label, launchDay: job.readyDay, costCents: quote.costCents}])
    expect(now.platformPricesCents).toEqual({home_console_g2: 4399})
    expect(live(gw).ports).toEqual([])
    expect(now.awarenessByScope?.['north_america:home_console_g2:arcade_enthusiasts']).toBeGreaterThan(0)
    const versions = portedPlatformsOf(now)
    expect(versions.map(v => [v.platformId, v.ported])).toEqual([['arcade_classic', false], ['home_console_g2', true]])
  })

  it('移植版按目标平台价格成交，原平台继续销售，复盘可分平台列出', () => {
    const { gw, product } = studio()
    const res = gw.portProduct(product.id, 'home_console_g2')
    expect(res.success).toBe(true)
    const readyDay = res.result!.readyDay
    gw.advanceSimulation(res.result!.days)
    gw.advanceSimulation(14)
    const sold = findProduct(gw, product.id)
    const arcadeRows = sold.salesByPeriod.filter(r => r.platformId === 'arcade_classic')
    const consoleRows = sold.salesByPeriod.filter(r => r.platformId === 'home_console_g2')
    expect(consoleRows.length).toBeGreaterThan(0)
    expect(consoleRows.every(r => r.dayIndex >= readyDay)).toBe(true)
    expect(consoleRows.every(r => r.unitPriceAtSaleCents === 4399)).toBe(true)
    expect(arcadeRows.some(r => r.dayIndex > readyDay)).toBe(true)
    expect(arcadeRows.every(r => r.unitPriceAtSaleCents === 28)).toBe(true)
    expect(consoleRows.reduce((n, r) => n + r.grossUnits, 0)).toBeGreaterThan(0)
  })

  it('重复平台、进行中重复移植、停售作品与自有主机独占都拒绝', () => {
    const { gw, product } = studio()
    expect(gw.portProduct(product.id, 'arcade_classic').success).toBe(false)
    expect(gw.portProduct(product.id, 'nonexistent_platform').success).toBe(false)

    const first = gw.portProduct(product.id, 'home_console_g2')
    expect(first.success).toBe(true)
    const dup = gw.portProduct(product.id, 'pc_pre_ibm')
    expect(dup.success).toBe(false)
    expect(dup.message).toContain('已有一项移植')
    expect(live(gw).ports).toHaveLength(1)

    // 另一个世界：停售作品与自有主机独占作品不可移植
    const other = studio(46)
    const ret = other.gw.retireProduct({productId: other.product.id})
    expect(ret.success).toBe(true)
    expect(other.gw.portProduct(other.product.id, 'home_console_g2').success).toBe(false)

    const owned = studio(47)
    const exclusive = findProduct(owned.gw, owned.product.id)
    exclusive.technicalPlan = {...exclusive.technicalPlan!, consoleOwner: owned.company.id}
    expect(owned.gw.portProduct(owned.product.id, 'home_console_g2').success).toBe(false)
  })

  it('进行中的移植与已完成的平台版本可随存档往返', () => {
    const { gw, product } = studio()
    const res = gw.portProduct(product.id, 'pc_pre_ibm')
    expect(res.success).toBe(true)
    const savedPending = parseSave(JSON.parse(JSON.stringify(gw.serialize())))
    if (!savedPending.ok) throw Error(savedPending.errorMessage)
    const loadedPending = createGameWorld(45)
    loadedPending.restore(savedPending.state)
    expect(live(loadedPending).ports).toEqual(live(gw).ports)
    expect(findProduct(loadedPending, product.id).supportedPlatformIds).toEqual(['arcade_classic'])

    gw.advanceSimulation(res.result!.days)
    const done = findProduct(gw, product.id)
    const savedDone = parseSave(JSON.parse(JSON.stringify(gw.serialize())))
    if (!savedDone.ok) throw Error(savedDone.errorMessage)
    const loaded = createGameWorld(45)
    loaded.restore(savedDone.state)
    const restored = findProduct(loaded, product.id)
    expect(restored.supportedPlatformIds).toEqual(done.supportedPlatformIds)
    expect(restored.portedPlatforms).toEqual(done.portedPlatforms)
    expect(restored.platformPricesCents).toEqual(done.platformPricesCents)
    expect(live(loaded).ports).toEqual([])
  })

  it('需求池：平台独立上市日重置首发热度，分平台价格与参考价各自生效', () => {
    const scopes = [
      {marketId: 'north_america', platformId: 'arcade_classic', segmentId: 'arcade_enthusiasts', installBaseUnits: 100_000, activityRate: 1, marketShare: 1, segmentShare: 1},
      {marketId: 'north_america', platformId: 'home_console_g2', segmentId: 'arcade_enthusiasts', installBaseUnits: 100_000, activityRate: 1, marketShare: 1, segmentShare: 1},
    ]
    const product = (over: Partial<DemandProductInput>): DemandProductInput => ({
      marketModel: true, modelReach: true, scenarioReach: 1, distinctiveness: 0.5, tradedByScope: {},
      productId: 'p', companyId: 'c', status: 'active',
      supportedPlatformIds: ['arcade_classic', 'home_console_g2'], launchMarketId: 'north_america',
      audienceSegmentIds: ['arcade_enthusiasts'],
      awarenessByScope: {'north_america:arcade_classic:arcade_enthusiasts': 0.4, 'north_america:home_console_g2:arcade_enthusiasts': 0.4},
      quality01: 0.7, brand01: 0.4, referencePriceCents: 28, effectivePriceCents: 28,
      genreAffinityBySegment: {arcade_enthusiasts: 0.8}, launchDay: 0,
      ...over,
    })
    const unitsOf = (input: DemandProductInput, platformId: string) => {
      const result = buildDailyDemand({dayIndex: 110, scopes, products: [input]})
      return result.scopes.filter(s => s.platformId === platformId).reduce((n, s) => n + s.allocatedUnitsTotal, 0)
    }
    // 同一作品在 day 110：没有平台上市日时按首发日 0 计已过 110 天；移植版按移植日 100 重新起算
    const stale = product({})
    const fresh = product({platformLaunchDays: {arcade_classic: 0, home_console_g2: 100}})
    expect(unitsOf(fresh, 'home_console_g2')).toBeGreaterThan(unitsOf(stale, 'home_console_g2'))

    // 分平台参考价与成交价：家用机按 $43.99 为参照、$0.28 成交显得极便宜；改按 $43.99 成交后回落
    const cheap = product({platformLaunchDays: {arcade_classic: 0, home_console_g2: 100}, referencePriceByPlatform: {arcade_classic: 28, home_console_g2: 4399}, effectivePriceByPlatform: {arcade_classic: 28, home_console_g2: 28}})
    const fair = product({platformLaunchDays: {arcade_classic: 0, home_console_g2: 100}, referencePriceByPlatform: {arcade_classic: 28, home_console_g2: 4399}, effectivePriceByPlatform: {arcade_classic: 28, home_console_g2: 4399}})
    expect(unitsOf(cheap, 'home_console_g2')).toBeGreaterThan(unitsOf(fair, 'home_console_g2'))
  })
})
