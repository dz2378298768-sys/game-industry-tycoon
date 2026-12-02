import { afterEach, describe, it, expect, vi } from 'vitest'
import platforms from '@content/platforms.json'
import type { PlatformContent } from '@content/queries'
import { parseSave } from '@infrastructure/storage/save-schema'
import { gregorianToDayIndex } from '@domain/value-objects/day-index'
import { SalesError } from '@simulation/services/sales-formulas'
import { DEFAULT_DEMAND_TUNING, demandTuningFromContent } from '@simulation/services/demand-pool'
import { GameWorld } from '@application/mediators/game-world'
import { cloneRuntimeGraph, setBudgetDayTestHooks } from '@application/mediators/game-world-runtime'
import { brandCarryoverForSecondGame } from '@application/queries/brand-carryover'
import type { Product } from '@domain/entities/product'
import { makeCompany } from '../../__tests__/helpers'
import {
  FIXTURE,
  SALES_DAY,
  makeInputProvider,
  makePerMarketProvider,
  makeSalesProduct,
  makeSalesService,
  makeSalesWorld,
  makeStubRng,
} from './sales-fixtures'
import type { WorldState } from '@simulation/services/world-state'

/**
 * P2-02 抽成三态夹具：仅在测试内改写 `platformFee`（null / 越界）或注入未知平台，
 * 其余一律委托真实内容数据；不改生产代码与 platforms.json。
 */
const platformOverrides = vi.hoisted(() => ({
  feeById: new Map<string, number | null>(),
  extraById: new Map<string, unknown>(),
}))

vi.mock('@content/queries', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@content/queries')>()
  return {
    ...actual,
    getPlatform: (platformId: string): PlatformContent | null => {
      const extra = platformOverrides.extraById.get(platformId)
      if (extra !== undefined) return extra as PlatformContent
      const platform = actual.getPlatform(platformId)
      if (platform !== null && platformOverrides.feeById.has(platformId)) {
        return { ...platform, platformFee: platformOverrides.feeById.get(platformId) as number }
      }
      return platform
    },
    isPlatformAvailable: (platformId: string, dayIndex: number): boolean => {
      if (platformOverrides.extraById.has(platformId)) return true
      return actual.isPlatformAvailable(platformId, dayIndex)
    },
  }
})

afterEach(() => {
  platformOverrides.feeById.clear()
  platformOverrides.extraById.clear()
})

type Harness = ReturnType<typeof makeSalesService>

function run(world: WorldState, dayIndex: number, override: Harness): {
  state: WorldState
  harness: Harness
} {
  const state = override.service.simulateDailySales(world, dayIndex)
  return { state, harness: override }
}

function allRecords(world: WorldState) {
  return world.products.flatMap((product) => product.salesByPeriod)
}

describe('销售运行态分支复制', () => {
  it('复制解释图及告警并重绑账本与 RNG，不改变已解析配置', () => {
    const world = makeSalesWorld([
      makeSalesProduct(),
      makeSalesProduct({ id: 'invalid-price', launchPriceCents: 0 }),
    ])
    const rng = { ...makeStubRng(), gauss: vi.fn(() => 0) }
    const { service, finance } = makeSalesService(world, { rng })
    const warm = service.simulateDailySales(world, SALES_DAY)
    expect(allRecords(warm)).not.toHaveLength(0)
    expect(service.getWarnings()).not.toHaveLength(0)
    rng.gauss.mockClear()

    const seen = new Map<object, unknown>()
    const clone = <T>(value: T): T => cloneRuntimeGraph(value, seen)
    const draftWorld = clone(warm)
    const draftFinance = finance.fork()
    const draftRng = { ...makeStubRng(), gauss: vi.fn(() => 0.02) }
    const draft = service.fork({ finance: draftFinance, rng: draftRng }, clone)
    expect(draft['deps']).not.toBe(service['deps'])
    expect(draft['deps'].inputs).toBe(service['deps'].inputs)
    expect(draft['deps'].finance).toBe(draftFinance)
    expect(draft['deps'].rng).toBe(draftRng)
    expect(draft['tuning']).toBe(service['tuning'])
    expect(draft['meta']).toBe(service['meta'])
    expect(draftRng.gauss).not.toHaveBeenCalled()
    expect(draft['explainCache']).toEqual(service['explainCache'])
    expect(draft['explainCache']).not.toBe(service['explainCache'])
    expect(draft['warnings']).toEqual(service['warnings'])
    expect(draft['warnings']).not.toBe(service['warnings'])
    expect(draft['warnings'][0]).not.toBe(service['warnings'][0])

    const original = [...service['explainCache'].values()][0]!
    const copied = [...draft['explainCache'].values()][0]!
    expect(copied).not.toBe(original)
    expect(copied.inputs).not.toBe(original.inputs)
    expect(copied.inputs.qualityProfile).not.toBe(original.inputs.qualityProfile)
    expect(copied.inputs.qualityProfile).toBe(draftWorld.products[0]?.qualityProfile)
    expect(copied.stages).not.toBe(original.stages)
    expect(copied.stages[0]).not.toBe(original.stages[0])
    expect(copied.stages[0]?.inputs).not.toBe(original.stages[0]?.inputs)
    expect(copied.segments).not.toBe(original.segments)
    expect(copied.segments[0]).not.toBe(original.segments[0])
    expect(copied.segments[0]?.inputs).toBe(copied.inputs)
    expect(copied.segments[0]?.stages).toBe(copied.stages)
    expect(copied.demandFactors).not.toBe(original.demandFactors)
    expect(copied.financialFactors).not.toBe(original.financialFactors)
    expect(copied.financialFactors[0]).not.toBe(original.financialFactors[0])
    expect(copied.topDrivers).not.toBe(original.topDrivers)
    expect(copied.topDrivers[0]).not.toBe(original.topDrivers[0])
    expect(copied.demandFactors).toContain(copied.topDrivers[0])
    expect(copied.result).not.toBe(original.result)

    const sourceTransactions = finance.getAllTransactions().length
    draft.simulateDailySales(draftWorld, SALES_DAY + 1)
    expect(draftRng.gauss).toHaveBeenCalled()
    expect(rng.gauss).not.toHaveBeenCalled()
    expect(draftFinance.getAllTransactions().length).toBeGreaterThan(sourceTransactions)
    expect(finance.getAllTransactions()).toHaveLength(sourceTransactions)
  })

  it('复制 intent 热反馈、重绑位次表，并且不继承拒账钩子', () => {
    const world = makeSalesWorld()
    const order = new Map([[FIXTURE.projectId, 0]])
    const { service, finance, rng } = makeSalesService(world, {
      demandMode: true,
      pricingModel: 'intent',
      projectCreationIndexById: order,
    })
    const warm = service.simulateDailySales(world, SALES_DAY)
    const feedback = service.getLatestDemandFeedback(FIXTURE.productId)
    expect(feedback?.soldUnits).toBeGreaterThan(0)
    const rejectSource = vi.fn(() => '源实例上的拒账')
    service.rejectNextSalesPostForTesting(rejectSource)

    const seen = new Map<object, unknown>()
    const clone = <T>(value: T): T => cloneRuntimeGraph(value, seen)
    const draftWorld = clone(warm)
    const draftOrder = clone(order)
    const draftFinance = finance.fork()
    const draft = service.fork({ finance: draftFinance, rng: makeStubRng(), projectCreationIndexById: draftOrder, pricingModel: 'budget' }, clone)
    expect(draft['deps'].rng).not.toBe(rng)
    expect(draft['deps'].projectCreationIndexById).toBe(draftOrder)
    expect(draftOrder).not.toBe(order)
    expect(draftOrder).toEqual(order)
    expect(draft['deps'].pricingModel).toBe('budget')
    expect(draft['latestDemandFeedback']).toEqual(service['latestDemandFeedback'])
    expect(draft['latestDemandFeedback']).not.toBe(service['latestDemandFeedback'])
    expect(draft.getLatestDemandFeedback(FIXTURE.productId)).toEqual(feedback)
    expect(draft.getLatestDemandFeedback(FIXTURE.productId)).not.toBe(feedback)
    expect(draft['rejectNextNonemptySalesPost']).toBeNull()
    expect(rejectSource).not.toHaveBeenCalled()

    const reject = vi.fn(() => '测试拒账')
    const bulkPost = vi.spyOn(draftFinance, 'bulkPostTransactions')
    draft.rejectNextSalesPostForTesting(reject)
    draft.simulateDailySales({ ...draftWorld, products: [] }, SALES_DAY + 1)
    expect(reject).not.toHaveBeenCalled()
    expect(bulkPost).not.toHaveBeenCalled()
    expect(() => draft.simulateDailySales(draftWorld, SALES_DAY + 1)).toThrow(
      expect.objectContaining({ code: 'SALES_POSTING_FAILED', message: 'SALES_POSTING_FAILED: 测试拒账' }),
    )
    expect(reject).toHaveBeenCalledTimes(1)
    expect(bulkPost).toHaveBeenCalledTimes(1)
    expect(bulkPost.mock.results[0]).toMatchObject({
      type: 'return', value: { success: false, errorMessage: 'amountCents must be non-zero' },
    })
    expect(draft.getLatestDemandFeedback(FIXTURE.productId)).toEqual(feedback)
    draft.simulateDailySales(draftWorld, SALES_DAY + 1)
    expect(bulkPost).toHaveBeenCalledTimes(2)
    expect(reject).toHaveBeenCalledTimes(1)
    expect(rejectSource).not.toHaveBeenCalled()
    expect(service.getLatestDemandFeedback(FIXTURE.productId)).toBe(feedback)
    bulkPost.mockRestore()
  })
})

describe('销售管线服务（T10–T21 / T24–T26 / T28 / T32 / T34 / T36–T37）', () => {
  it('P2-002 同世界新项目正常上市首日预算销售可用稳定键，前一日冷读结果一致', () => {
    const game = new GameWorld(321, makeInputProvider(), { pricingModel: 'budget' })
    const company = game.createCompany({ name: 'Fresh Launch Studio', cityId: 'san_francisco' })
    const hires = [
      { name: 'Designer', role: 'designer' as const },
      { name: 'Programmer', role: 'programmer' as const },
      { name: 'Artist', role: 'artist' as const },
      { name: 'QA', role: 'qa' as const },
    ].map((employee) => game.hireEmployee({ ...employee, skillLevel: 3, salaryMonthlyCents: 50_000 }))
    expect(hires.every((hire) => hire.success)).toBe(true)

    const created = game.createProject({
      name: 'First live project',
      genreId: 'action',
      budgetTotalCapCents: 3_000_000,
      plannedLaunchDay: 30,
      targetPlatformIds: ['arcade_pre_1975'],
      audienceSegmentIds: ['arcade_enthusiasts'],
    })
    const projectId = created.result?.id
    if (!projectId) throw new Error('project not created')
    expect(game.advanceProjectPhase(projectId).success).toBe(true)
    expect(game.advanceProjectPhase(projectId).success).toBe(true)
    game.advanceSimulation(220)
    expect(game.world.projects.find((project) => project.id === projectId)?.phase).toBe('READY_TO_LAUNCH')

    const launched = game.launchProject(projectId)
    expect(launched.success).toBe(true)
    const productId = launched.result?.id
    if (!productId) throw new Error('product not launched')
    expect(game.setProductPrice({ productId, priceCents: 2999 }).success).toBe(true)

    const beforeSales = structuredClone(game.serialize())
    const restored = new GameWorld(321, makeInputProvider(), { pricingModel: 'budget' })
    restored.restore(structuredClone(beforeSales))
    const orderMap = (world: GameWorld) =>
      (world.sales as unknown as { deps: { projectCreationIndexById: ReadonlyMap<string, number> } })
        .deps.projectCreationIndexById
    expect(orderMap(game).get(projectId)).toBe(0)
    expect(orderMap(restored).get(projectId)).toBe(0)

    setBudgetDayTestHooks(game, {
      afterScheduler() {
        throw new Error('injected post-sales day failure')
      },
    })
    try {
      expect(() => game.advanceSimulation(1)).toThrow('injected post-sales day failure')
    } finally {
      setBudgetDayTestHooks(game)
    }
    expect(game.serialize()).toEqual(beforeSales)
    expect(orderMap(game).get(projectId)).toBe(0)

    game.advanceSimulation(1)
    restored.advanceSimulation(1)
    const liveSales = game.world.products.find((product) => product.id === productId)?.salesByPeriod
    const coldSales = restored.world.products.find((product) => product.id === productId)?.salesByPeriod
    expect(liveSales?.length).toBeGreaterThan(0)
    expect(coldSales).toEqual(liveSales)
    expect(restored.finance.getAllTransactions().map(({ category, amountCents, idempotencyKey }) => ({
      category,
      amountCents,
      idempotencyKey,
    }))).toEqual(game.finance.getAllTransactions().map(({ category, amountCents, idempotencyKey }) => ({
      category,
      amountCents,
      idempotencyKey,
    })))
    expect(company.id).toBe(game.world.companies[0]?.id)
  })

  it('P2-002 新项目立项后立即进入预算稳定排序索引，失败创建与冷读不改变位次', () => {
    const game = new GameWorld(123, makeInputProvider(), { pricingModel: 'budget' })
    game.createCompany({ name: 'Index Studio', cityId: 'san_francisco' })
    const created = game.createProject({
      name: 'First project',
      genreId: 'action',
      budgetTotalCapCents: 3_000_000,
      plannedLaunchDay: 200,
      targetPlatformIds: ['arcade_pre_1975'],
      audienceSegmentIds: ['arcade_enthusiasts'],
    })
    const projectId = created.result?.id
    if (!projectId) throw new Error('project not created')

    const getOrder = (world: GameWorld) =>
      (world.sales as unknown as { deps: { projectCreationIndexById: ReadonlyMap<string, number> } })
        .deps.projectCreationIndexById

    expect(getOrder(game).get(projectId)).toBe(0)
    expect(game.createProject({
      name: 'Rejected project',
      genreId: 'action',
      budgetTotalCapCents: 3_000_000,
      plannedLaunchDay: 200,
      targetPlatformIds: ['arcade_pre_1975'],
      audienceSegmentIds: ['arcade_enthusiasts'],
    }).success).toBe(false)
    expect([...getOrder(game)]).toEqual([[projectId, 0]])

    const restored = new GameWorld(123, makeInputProvider(), { pricingModel: 'budget' })
    restored.restore(structuredClone(game.serialize()))
    expect([...getOrder(restored)]).toEqual([[projectId, 0]])
  })

  it('P2-002 预算模式：GameWorld.advanceSimulation 从统一配置解析并完成真实日结', () => {
    const tuning = demandTuningFromContent('budget')
    expect(demandTuningFromContent().pricingModel).toBe('intent')
    expect(tuning.pricingModel).toBe('budget')
    expect(() => demandTuningFromContent('invalid')).toThrow('Invalid C1 pricingModel')

    const world = makeSalesWorld([makeSalesProduct({ id: 'budget-entry-product', sourceProjectId: FIXTURE.projectId, launchDay: SALES_DAY })])
    const game = new GameWorld(world.saveSeed, makeInputProvider(), { pricingModel: 'budget' })
    game.restore(world)
    game.advanceSimulation(1)

    const product = game.world.products[0]!
    const record = product.salesByPeriod[0]
    const feedback = product.latestPurchaseConstraintSummary
    const transactions = game.finance.getAllTransactions()
    const fingerprint = {
      tuning: { pricingModel: tuning.pricingModel, theta: tuning.theta, awarenessCap: tuning.awarenessCap, launchFloorDays: tuning.launchFloorDays },
      dayIndex: game.world.currentDayIndex,
      record: record && {
        marketId: record.marketId,
        platformId: record.platformId,
        grossUnits: record.grossUnits,
        unitPriceAtSaleCents: record.unitPriceAtSaleCents,
        grossRevenueCents: record.grossRevenueCents,
        platformFeeCents: record.platformFeeCents,
        netSalesRevenueCents: record.netSalesRevenueCents,
      },
      feedback: feedback && {
        soldUnits: feedback.soldUnits,
        constraints: feedback.constraints,
        emptyReason: feedback.emptyReason,
        caliberVersion: feedback.caliberVersion,
      },
      transactions: transactions.map(({ category, amountCents }) => ({ category, amountCents })),
    }

    expect(record).toBeDefined()
    expect(record?.unitPriceAtSaleCents).toBe(2999)
    expect(record?.grossRevenueCents).toBe((record?.grossUnits ?? 0) * 2999)
    expect(record?.grossUnits).toBeGreaterThan(0)
    expect(feedback?.soldUnits).toBe(record?.grossUnits)
    expect(transactions.some((tx) => tx.amountCents === record?.grossRevenueCents)).toBe(true)
    expect(fingerprint).toMatchSnapshot()
  })

  it('P2-002 预算只写约束首评/最近摘要，不覆写 legacy 反馈', () => {
    const product = makeSalesProduct({
      id: 'budget-isolation-product',
      sourceProjectId: 'budget-isolation-project',
      latestMarketFeedback: {
        dayIndex: 1,
        addressableUnits: 22,
        purchaseIntentReductionUnits: 3,
        allocationReductionUnits: 2,
        marketingAddedIntentUnits: 1,
        soldUnits: 4,
        bySegment: { arcade_enthusiasts: { addressableUnits: 22, soldUnits: 4 } },
      },
      caliberVersion: 'legacy-listing-marker',
      fitBreakdown: { sentinel: { genreAffinity: 0.1, themeAffinity: 1, moduleAffinity: 1, platformFit: 1, combined: 0.1, themeFit: 1 } },
    })
    const legacyFeedback = structuredClone(product.latestMarketFeedback)
    const legacyBreakdown = structuredClone(product.fitBreakdown)
    const world = makeSalesWorld([product])
    const harness = makeSalesService(world, {
      demandMode: true,
      pricingModel: 'budget',
      projectCreationIndexById: new Map([['budget-isolation-project', 0]]),
    })

    const state = harness.service.simulateDailySales(world, SALES_DAY)
    const after = state.products[0]!
    expect(after.latestMarketFeedback).toEqual(legacyFeedback)
    expect(after.caliberVersion).toBe('legacy-listing-marker')
    expect(after.fitBreakdown).toEqual(legacyBreakdown)
    expect(harness.service.getLatestDemandFeedback(product.id)).toBeUndefined()
    expect(after.latestPurchaseConstraintSummary).toMatchObject({
      dayIndex: SALES_DAY,
      pricingModel: 'budget',
      caliberVersion: 'p2-pop-budget-2026.11',
    })
    expect(after.purchaseConstraintSnapshot).toEqual(expect.objectContaining({
      ...after.latestPurchaseConstraintSummary,
      scopes: expect.any(Array),
    }))
    expect(after.latestPurchaseConstraintSummary?.soldUnits).toBeGreaterThan(0)
    expect(after.latestPurchaseConstraintSummary?.emptyReason).toBeUndefined()
  })

  it('P2-002 budget records zero-sales evaluations and no-scope reason without legacy writes', () => {
    const noReach = makeSalesProduct({
      id: 'budget-no-reach',
      sourceProjectId: 'budget-no-reach-project',
      audienceSegmentIds: ['arcade_enthusiasts'],
      awarenessByScope: { 'north_america:arcade_pre_1975:arcade_enthusiasts': 0 },
    })
    const noScope = makeSalesProduct({
      id: 'budget-no-scope',
      sourceProjectId: 'budget-no-scope-project',
      supportedPlatformIds: ['unknown-platform'],
    })
    const world = makeSalesWorld([noReach, noScope])
    const harness = makeSalesService(world, {
      demandMode: true,
      pricingModel: 'budget',
      projectCreationIndexById: new Map([
        ['budget-no-reach-project', 0],
        ['budget-no-scope-project', 1],
      ]),
    })
    const state = harness.service.simulateDailySales(world, SALES_DAY)
    const noReachAfter = state.products.find(({ id }) => id === noReach.id)!
    expect(noReachAfter.latestPurchaseConstraintSummary).toMatchObject({
      dayIndex: SALES_DAY,
      pricingModel: 'budget',
      caliberVersion: 'p2-pop-budget-2026.11',
      soldUnits: 0,
      emptyReason: 'noReach',
    })
    expect(noReachAfter.purchaseConstraintSnapshot).toEqual(expect.objectContaining({
      ...noReachAfter.latestPurchaseConstraintSummary,
      scopes: [],
    }))
    const noScopeAfter = state.products.find(({ id }) => id === noScope.id)!
    expect(noScopeAfter.latestPurchaseConstraintSummary).toMatchObject({
      dayIndex: SALES_DAY,
      pricingModel: 'budget',
      soldUnits: 0,
      emptyReason: 'noScope',
    })
    expect(noScopeAfter.purchaseConstraintSnapshot).toEqual(expect.objectContaining({
      ...noScopeAfter.latestPurchaseConstraintSummary,
      scopes: [],
    }))
    expect(state.products.every(({ latestMarketFeedback, caliberVersion, fitBreakdown }) =>
      latestMarketFeedback === undefined && caliberVersion === undefined && fitBreakdown === undefined)).toBe(true)
  })

  it('P2-002 预算模式：真实日结使用预算成交并按真实售价入账', () => {
    const product = makeSalesProduct({
      id: 'budget-product-1',
      sourceProjectId: 'budget-project-1',
      launchPriceCents: 2999,
    })
    const world = makeSalesWorld([product])
    const harness = makeSalesService(world, {
      demandMode: true,
      pricingModel: 'budget',
      projectCreationIndexById: new Map([['budget-project-1', 0]]),
    })

    const state = harness.service.simulateDailySales(world, SALES_DAY)
    const record = allRecords(state).find((item) => item.productId === product.id)
    expect(record).toBeDefined()
    expect(record?.unitPriceAtSaleCents).toBe(2999)
    expect(record?.grossRevenueCents).toBe((record?.grossUnits ?? 0) * 2999)
    expect(record?.grossUnits).toBeGreaterThan(0)
    expect(state.products.find(({ id }) => id === product.id)?.latestPurchaseConstraintSummary?.soldUnits).toBe(record?.grossUnits)
    expect(harness.finance.getAllTransactions().some((tx) => tx.amountCents === record?.grossRevenueCents)).toBe(true)
  })

  it('T10 多 segment：只取第一个可用族群，受众不相加', () => {
    const product = makeSalesProduct({
      audienceSegmentIds: ['arcade_enthusiasts', 'home_players'],
      supportedPlatformIds: ['arcade_classic'],
    })
    const world = makeSalesWorld([product], { currentDayIndex: 2999 })
    const harness = makeSalesService(world, {
      inputs: {
        getMarketInput: ({ segmentId }) => ({
          eligibleAudience: segmentId === 'arcade_enthusiasts' ? 120_000 : 90_000,
          competitionFactor: 0.15,
          categoryInterest: 0.6,
          baseConsideration: 0.5,
          dailyMarketingSpendCents: 100_000,
        }),
      },
    })
    const state = harness.service.simulateDailySales(world, 3000)
    const records = allRecords(state)
    expect(records).toHaveLength(1)
    expect(harness.service.getWarnings().map((w) => w.code)).toContain(
      'SALES_MULTI_SEGMENT_DEFERRED',
    )
    const explanation = harness.service.explainSales(FIXTURE.productId, 3000)
    expect(Array.isArray(explanation)).toBe(true)
    if (Array.isArray(explanation)) {
      expect(explanation[0]?.inputs.segmentId).toBe('arcade_enthusiasts')
      expect(explanation[0]?.inputs.eligibleAudience).toBe(120_000)
    }
  })

  it('T11 多市场：各自独立成记录，不共享受众', () => {
    const product = makeSalesProduct({
      awarenessByMarket: { japan: 0.45, north_america: 0.3 },
    })
    const world = makeSalesWorld([product])
    const harness = makeSalesService(world, {
      inputs: makePerMarketProvider({
        japan: {
          eligibleAudience: 120_000,
          competitionFactor: 0.15,
          categoryInterest: 0.6,
          baseConsideration: 0.5,
          dailyMarketingSpendCents: 100_000,
        },
        north_america: {
          eligibleAudience: 50_000,
          competitionFactor: 0.15,
          categoryInterest: 0.6,
          baseConsideration: 0.5,
          dailyMarketingSpendCents: 100_000,
        },
      }),
    })
    const state = harness.service.simulateDailySales(world, SALES_DAY)
    const records = allRecords(state)
    expect(records).toHaveLength(2)
    expect(records[0]?.marketId).toBe('japan')
    expect(records[1]?.marketId).toBe('north_america')
    expect(records[0]?.grossUnits).toBeGreaterThan(records[1]?.grossUnits ?? 0)
  })

  it('T14 工作示例端到端：1,593 件 / $47,774.07 / 抽成 / 净额 / 批次', () => {
    const world = makeSalesWorld()
    const harness = makeSalesService(world, { rng: makeStubRng(0.02) })
    const state = harness.service.simulateDailySales(world, SALES_DAY)

    const record = allRecords(state)[0]
    expect(record).toBeDefined()
    expect(record?.id).toBe('SR-PROD-1-30-japan-arcade_pre_1975')
    expect(record?.grossUnits).toBe(1593)
    expect(record?.unitPriceAtSaleCents).toBe(2999)
    expect(record?.grossRevenueCents).toBe(4_777_407)
    expect(record?.platformFeeCents).toBe(1_433_222)
    expect(record?.netSalesRevenueCents).toBe(3_344_185)
    // ADJ-18 §6：refundRate 0.05 权威；本工作示例缺陷档下夹取后退款率 0.04 → 1,593 × 0.04 = 63 件。
    expect(record?.estimatedRefundUnits).toBe(63)
    expect(record?.actualRefundUnits).toBe(0)

    expect(state.refundBatches).toHaveLength(1)
    const batch = state.refundBatches[0]
    expect(batch?.saleDayIndex).toBe(SALES_DAY)
    expect(batch?.refundDayIndex).toBe(SALES_DAY + 14)
    expect(batch?.refundedUnits).toBe(63)
    expect(batch?.refundAmountCents).toBe(63 * 2999)
    expect(batch?.source).toBe('auto_window')
    expect(batch?.status).toBe('pending')

    expect(harness.finance.getCashBalance(FIXTURE.companyId)).toBe(3_344_185)
    const txs = harness.finance.getAllTransactions()
    expect(txs).toHaveLength(2)
    expect(txs.map((tx) => tx.category)).toEqual(['sales_revenue', 'platform_fee'])
    expect(txs.map((tx) => tx.amountCents)).toEqual([4_777_407, -1_433_222])
  })

  it('T15 记录 12 字段 + 批次契约 + parseSave 往返', () => {
    const world = makeSalesWorld()
    const harness = makeSalesService(world, { rng: makeStubRng(0.02) })
    const state = harness.service.simulateDailySales(world, SALES_DAY)
    const record = allRecords(state)[0]!
    const batch = state.refundBatches[0]!
    const saved: WorldState = {
      ...state,
      companies: state.companies.map((company) => ({
        ...company,
        cashBalanceCents: harness.finance.getCashBalance(company.id),
      })),
      transactions: harness.finance.getAllTransactions(),
    }

    expect(Object.keys(record).sort()).toEqual(
      [
        'actualRefundUnits',
        'dayIndex',
        'estimatedRefundUnits',
        'grossRevenueCents',
        'grossUnits',
        'id',
        'marketId',
        'netSalesRevenueCents',
        'platformFeeCents',
        'platformId',
        'productId',
        'unitPriceAtSaleCents',
      ].sort(),
    )
    expect(batch.id).toBe('RB-PROD-1-30-44-1')
    expect(batch.idempotencyKey).toBe(`customer-refund:${batch.id}`)
    expect(batch.salesRecordId).toBe(record.id)

    const parsed = parseSave(saved)
    expect(parsed.ok).toBe(true)
    if (parsed.ok) {
      expect(parsed.state.products[0]?.salesByPeriod).toHaveLength(1)
      expect(parsed.state.refundBatches).toHaveLength(1)
    }
  })

  it('T16 competitionFactor ≥ 1 → 考虑比例 0，无记录/交易，余额不变', () => {
    for (const competitionFactor of [1, 1.5]) {
      const world = makeSalesWorld()
      const harness = makeSalesService(world, { inputs: makeInputProvider({ competitionFactor }) })
      const state = harness.service.simulateDailySales(world, SALES_DAY)
      expect(allRecords(state)).toHaveLength(0)
      expect(state.refundBatches).toHaveLength(0)
      expect(harness.finance.getAllTransactions()).toHaveLength(0)
      expect(harness.finance.getCashBalance(FIXTURE.companyId)).toBe(0)
    }
  })

  it('T17 price null/0/负数/小数 → 跳过该产品；合法产品正常', () => {
    const invalidPrices = [null, 0, -100, 2999.5] as const
    const products: Product[] = invalidPrices.map((price, index) =>
      makeSalesProduct({
        id: `PROD-BAD-${index}`,
        launchPriceCents: price,
      }),
    )
    products.push(makeSalesProduct({ id: 'PROD-OK' }))
    const world = makeSalesWorld(products)
    const harness = makeSalesService(world, { rng: makeStubRng(0.02) })
    const state = harness.service.simulateDailySales(world, SALES_DAY)

    const records = allRecords(state)
    expect(records).toHaveLength(1)
    expect(records[0]?.productId).toBe('PROD-OK')
    const codes = harness.service.getWarnings().map((w) => w.code)
    expect(codes).toContain('SALES_MISSING_INPUT')
    expect(codes).toContain('SALES_INVALID_INPUT')
  })

  it('T18 缺失输入：端口缺失跳过；受众 0 无记录；认知度缺失跳过该市场', () => {
    const missingWorld = makeSalesWorld()
    const missingPort = makeSalesService(missingWorld, { inputs: makeInputProvider(null) })
    const missingState = missingPort.service.simulateDailySales(missingWorld, SALES_DAY)
    expect(allRecords(missingState)).toHaveLength(0)
    expect(missingPort.service.getWarnings().map((w) => w.code)).toContain('SALES_MISSING_INPUT')

    const zeroAudienceWorld = makeSalesWorld()
    const zeroAudience = makeSalesService(zeroAudienceWorld, {
      inputs: makeInputProvider({ eligibleAudience: 0 }),
    })
    const zeroState = zeroAudience.service.simulateDailySales(zeroAudienceWorld, SALES_DAY)
    expect(allRecords(zeroState)).toHaveLength(0)
    expect(zeroAudience.finance.getAllTransactions()).toHaveLength(0)

    const badWorld = makeSalesWorld([
      makeSalesProduct({
        awarenessByMarket: {
          japan: 0.45,
          north_america: undefined as unknown as number,
        },
      }),
    ])
    const badAwareness = makeSalesService(badWorld)
    const badState = badAwareness.service.simulateDailySales(badWorld, SALES_DAY)
    const badRecords = allRecords(badState)
    expect(badRecords).toHaveLength(1)
    expect(badRecords[0]?.marketId).toBe('japan')
    expect(badAwareness.service.getWarnings().map((w) => w.code)).toContain('SALES_MISSING_INPUT')
  })

  it('T19 平台可用性：未上市/不存在平台跳过，仅可用平台出记录', () => {
    const world = makeSalesWorld([
      makeSalesProduct({
        supportedPlatformIds: ['arcade_pre_1975', 'pc_windows', 'does_not_exist'],
      }),
    ])
    const harness = makeSalesService(world)
    const state = harness.service.simulateDailySales(world, SALES_DAY)
    const records = allRecords(state)
    expect(records).toHaveLength(1)
    expect(records[0]?.platformId).toBe('arcade_pre_1975')
  })

  it('T20 pc 平台 0% 抽成：净额=毛收入，仅 1 笔收入交易', () => {
    const world = makeSalesWorld(
      [
        makeSalesProduct({
          supportedPlatformIds: ['pc_pre_ibm'],
          audienceSegmentIds: ['pc_gamers'],
        }),
      ],
      { currentDayIndex: 3749 },
    )
    const harness = makeSalesService(world)
    const state = harness.service.simulateDailySales(world, 3750)
    const record = allRecords(state)[0]
    expect(record?.platformId).toBe('pc_pre_ibm')
    expect(record?.platformFeeCents).toBe(0)
    expect(record?.netSalesRevenueCents).toBe(record?.grossRevenueCents)
    const txs = harness.finance.getAllTransactions()
    expect(txs).toHaveLength(1)
    expect(txs[0]?.category).toBe('sales_revenue')
  })

  it('T21 交易字段：类别/符号/公司/引用/日/幂等键逐项', () => {
    const world = makeSalesWorld()
    const harness = makeSalesService(world, { rng: makeStubRng(0.02) })
    harness.service.simulateDailySales(world, SALES_DAY)
    const [revenue, fee] = harness.finance.getAllTransactions()
    expect(revenue).toBeDefined()
    expect(fee).toBeDefined()

    expect(revenue?.companyId).toBe('company-1')
    expect(revenue?.day).toBe(SALES_DAY)
    expect(revenue?.category).toBe('sales_revenue')
    expect(revenue?.amountCents).toBe(4_777_407)
    expect(revenue?.referenceId).toBe('PROD-1')
    expect(revenue?.idempotencyKey).toBe('sales:PROD-1:japan:arcade_pre_1975:30')

    expect(fee?.companyId).toBe('company-1')
    expect(fee?.day).toBe(SALES_DAY)
    expect(fee?.category).toBe('platform_fee')
    expect(fee?.amountCents).toBe(-1_433_222)
    expect(fee?.referenceId).toBe('PROD-1')
    expect(fee?.idempotencyKey).toBe('platform-fee:PROD-1:japan:arcade_pre_1975:30')
  })

  it('T19 服务层抽成三态：记录值缺失/越界 → 类别默认（pinball / pc_online / mobile_g1）', () => {
    const cases = [
      // pinball 属 arcade（0.5），与平台记录值 0.30 不同，可区分优先级
      { platformId: 'pinball', dayIndex: 730, segmentId: 'arcade_enthusiasts', categoryRate: 0.5 },
      // pc_online 属 pc（0），按 id 映射而非 platformType='online'
      { platformId: 'pc_online', dayIndex: 11_323, segmentId: 'pc_gamers', categoryRate: 0 },
      // mobile_g1 属 digital（0.3）
      { platformId: 'mobile_g1', dayIndex: 13_879, segmentId: 'pc_gamers', categoryRate: 0.3 },
    ] as const

    for (const scenario of cases) {
      for (const fee of [null, 1.5] as const) {
        platformOverrides.feeById.set(scenario.platformId, fee)

        const product = makeSalesProduct({
          supportedPlatformIds: [scenario.platformId],
          audienceSegmentIds: [scenario.segmentId],
        })
        const world = makeSalesWorld([product], { currentDayIndex: scenario.dayIndex - 1 })
        const harness = makeSalesService(world)
        const state = harness.service.simulateDailySales(world, scenario.dayIndex)

        const record = allRecords(state)[0]
        expect(record?.platformId).toBe(scenario.platformId)
        expect(record?.platformFeeCents).toBe(
          Math.round((record?.grossRevenueCents ?? 0) * scenario.categoryRate),
        )

        const explanation = harness.service.explainSales(product.id, scenario.dayIndex)
        expect(Array.isArray(explanation)).toBe(true)
        if (!Array.isArray(explanation)) throw new Error('explanation missing')
        expect(explanation[0]?.inputs.platformFeeSource).toBe('category')
        expect(explanation[0]?.inputs.platformFeeRate).toBeCloseTo(scenario.categoryRate, 10)
      }
    }
  })

  it('T21 服务层抽成三态：未知平台 id → TUNING 0.30 + SALES_UNKNOWN_PLATFORM', () => {
    const platformId = 'future_platform'
    platformOverrides.extraById.set(platformId, {
      id: platformId,
      displayName: 'Future Platform',
      displayNameZh: '未来平台',
      platformType: 'pc',
      earliestAvailabilityYear: 1970,
      platformFee: null,
    })

    const product = makeSalesProduct({ supportedPlatformIds: [platformId] })
    const world = makeSalesWorld([product])
    const harness = makeSalesService(world)
    const state = harness.service.simulateDailySales(world, SALES_DAY)

    const record = allRecords(state)[0]
    expect(record?.platformId).toBe(platformId)
    expect(record?.platformFeeCents).toBe(
      Math.round((record?.grossRevenueCents ?? 0) * 0.3),
    )
    expect(harness.service.getWarnings().map((warning) => warning.code)).toContain(
      'SALES_UNKNOWN_PLATFORM',
    )

    const explanation = harness.service.explainSales(product.id, SALES_DAY)
    expect(Array.isArray(explanation)).toBe(true)
    if (!Array.isArray(explanation)) throw new Error('explanation missing')
    expect(explanation[0]?.inputs.platformFeeSource).toBe('tuning')
    expect(explanation[0]?.inputs.platformFeeRate).toBeCloseTo(0.3, 10)
  })

  it('T22 未注册公司 → SALES_POSTING_FAILED，无挂载、无残留交易', () => {
    const world = makeSalesWorld()
    const harness = makeSalesService(world, { registerCompany: false })
    expect(() => harness.service.simulateDailySales(world, SALES_DAY)).toThrow(SalesError)
    expect(() => harness.service.simulateDailySales(world, SALES_DAY)).toThrow(
      /SALES_POSTING_FAILED/,
    )
    expect(harness.finance.getAllTransactions()).toHaveLength(0)
    expect(world.products[0]?.salesByPeriod).toHaveLength(0)
    expect(world.refundBatches).toHaveLength(0)
  })

  it('T24 explainSales：缓存命中返回数组；未缓存返回结构化错误', () => {
    const world = makeSalesWorld()
    const harness = makeSalesService(world, { rng: makeStubRng(0.02) })
    const state = harness.service.simulateDailySales(world, SALES_DAY)

    const hit = harness.service.explainSales('PROD-1', SALES_DAY)
    expect(Array.isArray(hit)).toBe(true)
    if (Array.isArray(hit)) {
      expect(hit).toHaveLength(1)
      expect(hit[0]?.marketId).toBe('japan')
      expect(hit[0]?.platformId).toBe('arcade_pre_1975')
      expect(hit[0]?.inputs.dayIndex).toBe(SALES_DAY)
    }

    const miss = harness.service.explainSales('PROD-1', SALES_DAY + 1)
    expect(miss).toEqual({
      errorCode: 'SALES_EXPLAIN_UNAVAILABLE',
      message: expect.stringContaining('PROD-1'),
    })

    // 次日执行后，当日缓存仍在
    harness.service.simulateDailySales(state, SALES_DAY + 1)
    expect(Array.isArray(harness.service.explainSales('PROD-1', SALES_DAY))).toBe(true)
  })

  it('T25 explanation.result 与记录逐字段一致，含 1 段', () => {
    const world = makeSalesWorld()
    const harness = makeSalesService(world, { rng: makeStubRng(0.02) })
    const state = harness.service.simulateDailySales(world, SALES_DAY)
    const record = allRecords(state)[0]!
    const explanation = harness.service.explainSales('PROD-1', SALES_DAY)
    if (!Array.isArray(explanation)) throw new Error('explanation missing')

    const target = explanation[0]!
    expect(target.segments).toHaveLength(1)
    expect(target.segments[0]?.segmentId).toBe('arcade_enthusiasts')
    expect(target.result.grossUnits).toBe(record.grossUnits)
    expect(target.result.unitPriceAtSaleCents).toBe(record.unitPriceAtSaleCents)
    expect(target.result.grossRevenueCents).toBe(record.grossRevenueCents)
    expect(target.result.platformFeeCents).toBe(record.platformFeeCents)
    expect(target.result.netSalesRevenueCents).toBe(record.netSalesRevenueCents)
    expect(target.result.estimatedRefundUnits).toBe(record.estimatedRefundUnits)
    expect(target.result.actualRefundUnits).toBe(record.actualRefundUnits)
    expect(target.stages.length).toBeGreaterThanOrEqual(7)
  })

  it('T26 归因守恒：需求因子贡献和=毛销量，财务因子和=净额', () => {
    const world = makeSalesWorld()
    const harness = makeSalesService(world, { rng: makeStubRng(0.02) })
    harness.service.simulateDailySales(world, SALES_DAY)
    const explanation = harness.service.explainSales('PROD-1', SALES_DAY)
    if (!Array.isArray(explanation)) throw new Error('explanation missing')
    const target = explanation[0]!

    const demandSum = target.demandFactors.reduce((sum, f) => sum + f.contributionUnits, 0)
    expect(demandSum).toBeCloseTo(target.result.grossUnits, 6)
    expect(demandSum + target.attributionResidualUnits).toBeCloseTo(
      target.result.grossUnits,
      6,
    )
    expect(target.attributionResidualUnits).toBe(0)

    const financialSum = target.financialFactors.reduce((sum, f) => sum + f.contributionCents, 0)
    expect(financialSum).toBe(target.result.netSalesRevenueCents)
    const priceFactor = target.financialFactors.find((f) => f.factorId === 'price')
    const feeFactor = target.financialFactors.find((f) => f.factorId === 'platformFeeRate')
    expect(priceFactor?.shareOfNet).toBe(1)
    expect(feeFactor?.shareOfNet).toBeCloseTo(-target.result.platformFeeCents / target.result.netSalesRevenueCents, 10)
    expect(target.demandFactors).toHaveLength(11)
    expect(target.demandFactors.map((f) => f.factorId)).toContain('marketingResponseLift')
  })

  it('T27 同输入两次执行 explain 深度相等（含 inputHash）', () => {
    const runOnce = () => {
      const world = makeSalesWorld()
      const harness = makeSalesService(world, { rng: makeStubRng(0.02) })
      harness.service.simulateDailySales(world, SALES_DAY)
      return harness.service.explainSales('PROD-1', SALES_DAY)
    }
    const a = runOnce()
    const b = runOnce()
    expect(Array.isArray(a)).toBe(true)
    expect(a).toEqual(b)
    if (Array.isArray(a)) {
      expect(a[0]?.inputHash).toBe(b && Array.isArray(b) ? b[0]?.inputHash : undefined)
      expect(a[0]?.tuningVersion).toBe('3')
      expect(a[0]?.formulaConstantsVersion).toBe('sales-formulas-v1')
    }
  })

  it('T28 跨日：2 记录 / 2 批次 / 4 交易，余额 2 倍', () => {
    const world = makeSalesWorld()
    const harness = makeSalesService(world, { rng: makeStubRng(0.02) })
    const day1 = harness.service.simulateDailySales(world, SALES_DAY)
    const day2 = harness.service.simulateDailySales(day1, SALES_DAY + 1)

    expect(allRecords(day2)).toHaveLength(2)
    expect(day2.refundBatches).toHaveLength(2)
    expect(harness.finance.getAllTransactions()).toHaveLength(4)
    expect(harness.finance.getCashBalance(FIXTURE.companyId)).toBe(6_688_370)
    expect(new Set(day2.refundBatches.map((batch) => batch.id)).size).toBe(2)
  })

  it('T32 边界：每记录 ≤1 pending auto 批次，无退款交易，schemaVersion 保持 v2', () => {
    const world = makeSalesWorld([
      makeSalesProduct({ awarenessByMarket: { japan: 0.45, north_america: 0.3 } }),
    ])
    const harness = makeSalesService(world)
    const state = harness.service.simulateDailySales(world, SALES_DAY)
    for (const record of allRecords(state)) {
      const related = state.refundBatches.filter(
        (batch) => batch.salesRecordId === record.id && batch.status !== 'rejected',
      )
      expect(related).toHaveLength(1)
      expect(related[0]?.source).toBe('auto_window')
      expect(related[0]?.status).toBe('pending')
    }
    expect(
      harness.finance.getAllTransactions().some((tx) => tx.category === 'customer_refund'),
    ).toBe(false)
    expect(state.schemaVersion).toBe(2)
  })

  it('T34 pending 唯一性：多市场 seq 唯一、ID 不冲突、重放不新增', () => {
    const world = makeSalesWorld([
      makeSalesProduct({ awarenessByMarket: { japan: 0.45, north_america: 0.3 } }),
    ])
    const harness = makeSalesService(world)
    const state = harness.service.simulateDailySales(world, SALES_DAY)
    const records = allRecords(state)
    expect(records).toHaveLength(2)
    expect(state.refundBatches).toHaveLength(2)
    const ids = state.refundBatches.map((batch) => batch.id)
    expect(new Set(ids).size).toBe(2)
    expect(ids[0]?.endsWith('-1')).toBe(true)
    expect(ids[1]?.endsWith('-2')).toBe(true)
    expect(new Set(state.refundBatches.map((batch) => batch.idempotencyKey)).size).toBe(2)

    const txCount = harness.finance.getAllTransactions().length
    const rerun = harness.service.simulateDailySales(state, SALES_DAY)
    expect(allRecords(rerun)).toHaveLength(2)
    expect(rerun.refundBatches).toHaveLength(2)
    expect(harness.finance.getAllTransactions()).toHaveLength(txCount)
  })

  it('T35 platforms.json 数据：pc 系列 0，digital_download 0.30', () => {
    const byId = new Map(platforms.map((platform) => [platform.id, platform]))
    for (const id of ['pc_pre_ibm', 'pc_ibm_compatible', 'pc_windows', 'pc_online']) {
      expect(byId.get(id)?.platformFee).toBe(0)
    }
    expect(byId.get('digital_download')?.platformFee).toBe(0.3)
    expect(byId.get('pinball')?.platformFee).toBe(0.3)
    expect(byId.get('home_console_g2')?.platformFee).toBe(0.3)
  })

  it('T36 生命周期：long_tail 正常销售，retired 跳过', () => {
    const world = makeSalesWorld([
      makeSalesProduct({ id: 'PROD-LONG', lifecycleStage: 'long_tail' }),
      makeSalesProduct({ id: 'PROD-STOP', lifecycleStage: 'retired' }),
    ])
    const harness = makeSalesService(world)
    const state = harness.service.simulateDailySales(world, SALES_DAY)
    const records = allRecords(state)
    expect(records).toHaveLength(1)
    expect(records[0]?.productId).toBe('PROD-LONG')
  })

  it('T37 estimated=0：记录存在但 0 批次', () => {
    const world = makeSalesWorld([
      makeSalesProduct({ awarenessByMarket: { japan: 0.45 } }),
    ])
    const harness = makeSalesService(world, {
      inputs: makeInputProvider({ eligibleAudience: 1000 }),
      rng: makeStubRng(0.02),
    })
    const state = harness.service.simulateDailySales(world, SALES_DAY)
    const record = allRecords(state)[0]
    expect(record).toBeDefined()
    expect(record?.grossUnits).toBeGreaterThan(0)
    expect(record?.estimatedRefundUnits).toBe(0)
    expect(state.refundBatches).toHaveLength(0)
    expect(harness.finance.getAllTransactions()).toHaveLength(2)
  })
})

describe('服务边界（补充）', () => {
  it('非 active 产品跳过', () => {
    const world = makeSalesWorld([makeSalesProduct({ status: 'retired' })])
    const harness = makeSalesService(world)
    const state = harness.service.simulateDailySales(world, SALES_DAY)
    expect(allRecords(state)).toHaveLength(0)
  })

  it('launchDay > dayIndex 时不销售', () => {
    const world = makeSalesWorld([makeSalesProduct({ launchDay: SALES_DAY + 1 })])
    const harness = makeSalesService(world)
    const state = harness.service.simulateDailySales(world, SALES_DAY)
    expect(allRecords(state)).toHaveLength(0)
  })

  it('run 辅助：返回同一 harness 便于连续调用', () => {
    const world = makeSalesWorld()
    const harness = makeSalesService(world)
    const first = run(world, SALES_DAY, harness)
    expect(first.state.products[0]?.salesByPeriod).toHaveLength(1)
  })
})

/**
 * TASK-BRAND-NUMERIC-001 §5 #7 / #13（P2-4 观测）。
 *
 * `brandMemoryBySegment` 经 `brand01`（market-simulation-service，公式逐字不变）进入需求侧
 * 吸引力（`attractionExponents.brand = 0.05`，权重最小、非主导）。
 *
 * 夹具说明（如实记录，避免「测试假绿」）：吸引力在同一 scope 内只决定**份额**
 * （`allocateScope`：单产品 share 恒为 1），因此品牌记忆只有在**存在竞争产品**时才会改变件数。
 * 本夹具用「同市场/平台/客群的两款同构产品」制造竞争，只让玩家公司的品牌记忆变化。
 */
describe('品牌记忆 → 第二款结算件数（TASK-BRAND-NUMERIC-001）', () => {
  const DAY = gregorianToDayIndex(1978, 6, 1)

  function settledUnitsWithMemory(memory: Record<string, number>): { mine: number; rival: number; total: number } {
    const mine = makeSalesProduct({ id: 'PROD-1', companyId: 'company-1', supportedPlatformIds: ['arcade_classic'] })
    const rival = makeSalesProduct({ id: 'PROD-2', companyId: 'company-2', supportedPlatformIds: ['arcade_classic'] })
    const world = makeSalesWorld([mine, rival], {
      currentDayIndex: DAY - 1,
      companies: [
        makeCompany({ id: 'company-1', brand: 10, brandMemoryBySegment: memory }),
        makeCompany({ id: 'company-2', brand: 10, brandMemoryBySegment: { arcade_enthusiasts: 0 } }),
      ],
    })
    const harness = makeSalesService(world, { demandMode: true })
    const state = harness.service.simulateDailySales(world, DAY)
    const sum = (productId: string) => state.products
      .find((product) => product.id === productId)!
      .salesByPeriod.reduce((total, record) => total + record.grossUnits, 0)
    return { mine: sum('PROD-1'), rival: sum('PROD-2'), total: sum('PROD-1') + sum('PROD-2') }
  }

  it('brand memory changes second game settled units through brand01', () => {
    const high = settledUnitsWithMemory({ arcade_enthusiasts: 100 })
    const low = settledUnitsWithMemory({ arcade_enthusiasts: 0 })

    expect(high.mine).toBeGreaterThan(0)
    // 记忆高 → brand01 高 → 相对吸引力高 → 分得更多件数
    expect(high.mine).toBeGreaterThan(low.mine)
    // 反向：同一总池下对手分得更少（不是把池子整体放大）
    expect(high.rival).toBeLessThan(low.rival)
    expect(high.total).toBe(low.total)

    // N7：统一来源的等价断言 —— 有限且 ∈[0,100] 时 `average01 × 100` 与原 memoryAverage 逐位相等
    // （取二进制可精确表示的 50 / 25，避免浮点尾差造成假红）。
    const memory = { arcade_enthusiasts: 50, home_players: 25 }
    const ids = ['arcade_enthusiasts', 'home_players']
    const legacyAverage = ids.reduce((sum, id) => sum + (memory[id as keyof typeof memory] ?? 0), 0) / ids.length
    expect(brandCarryoverForSecondGame({ brandMemoryBySegment: memory }, ids).average01 * 100).toBe(legacyAverage)

    // 红线：brand01 公式本体（0.7 / 0.3 权重 + brand 默认 10）与吸引力指数（0.05）不变
    expect(DEFAULT_DEMAND_TUNING.attractionExponents.brand).toBe(0.05)
    const brand01High = Math.max(0, Math.min(1, ((10 * 0.7) + 100 * 0.3) / 100))
    const brand01Low = Math.max(0, Math.min(1, ((10 * 0.7) + 0 * 0.3) / 100))
    expect(brand01High).toBeCloseTo(0.37, 12)
    expect(brand01Low).toBeCloseTo(0.07, 12)
  })

  it('records observed settled-unit delta from brand memory for later calibration', () => {
    // 观测用例（§5 #13 / P2-4）：记录「记忆高 / 记忆低」的实测结算件数差值，供后续人工校准。
    // **不设 10% 硬阈值**（赢家恒赢是否成立待数值平衡验证：本夹具实测差值远小于 10%）。
    // 数据不进存档、不进日志，因此**不是**校准数据源（N8），只作为本用例可核对的实测证据。
    const high = settledUnitsWithMemory({ arcade_enthusiasts: 90 })
    const low = settledUnitsWithMemory({ arcade_enthusiasts: 10 })
    const deltaUnits = high.mine - low.mine
    expect(Number.isFinite(deltaUnits)).toBe(true)
    expect(deltaUnits).not.toBe(0)
    expect(high.mine).toBeGreaterThan(low.mine)
    // 总池不变：差异来自份额重分配，不是需求总量变化
    expect(high.total).toBe(low.total)
  })
})
