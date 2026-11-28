import { describe, expect, it } from 'vitest'
import { createGameWorld } from '@application/factories/create-game-world'
import { parseSave } from '@infrastructure/storage/save-schema'
import { brandHintForSecondGame } from '@application/queries/concept-brand-hint'
import { brandCarryoverForSecondGame } from '@application/queries/brand-carryover'
import { REC03_SEGMENT_MAP } from '@content/rec03-content'
import { estimateMediaReception } from '@application/queries/product-feedback'
import { useGameStore } from '@ui/state/game-store'
import type { BlueprintDraftInput } from '@application/mediators/game-world'
import type { Product } from '@domain/entities/product'

function saveRaw() {
  const game = createGameWorld(42, { aiCompetition: false })
  game.createCompany({ name: 'Sequel Studio', cityId: 'san_francisco' })
  return structuredClone(game.serialize())
}

function draft(): Extract<BlueprintDraftInput, { kind: 'draft' }> {
  return {
    kind: 'draft', requestId: 'concept-progression-draft', workingTitle: 'Second Game', genreId: 'simulation',
    primaryTypeId: 'SEED-MGMT_SIM', targetSegmentClaims: ['SEG-YOUTH'], platformTargets: ['PLT-ARCADE'],
    modules: [
      { templateId: 'MOD-CORE-ACTION', slotId: 'REC03-SLOT-CORE', instanceId: 'core', intensity: 3, depthSelection: 'standard', optionSelections: {}, contentPackId: null },
      { templateId: 'MOD-CONTENT-EPISODES', slotId: 'REC03-SLOT-CONTENT', instanceId: 'episodes', intensity: 3, depthSelection: 'standard', optionSelections: {}, contentPackId: 'PACK-EPISODES-P1' },
    ],
    deliveryForm: 'full', hrb: 0.45, budgetCapacityCents: 2_000_000,
  }
}

function makeProduct(overrides: Partial<Product> = {}): Product {
  return {
    id: 'product-1', sourceProjectId: 'project-1', companyId: 'c1', name: 'First Game', genreId: 'simulation',
    audienceSegmentIds: ['SEG-YOUTH'], supportedPlatformIds: ['PLT-ARCADE'], launchDay: 0, launchPriceCents: 3_000,
    qualityProfile: { gameplay: 60, technical: 60, content: 60, art: 60, innovation: 60 }, defectLevel: 10,
    finalQualityScore: 90, reviewScore: 90, brandImpact: 0, lifecycleStage: 'launch', awarenessByMarket: {},
    salesByPeriod: [], status: 'active', version: 1, createdAt: 0, updatedAt: 0, ...overrides,
  } as Product
}

function parsed(raw: ReturnType<typeof saveRaw>) {
  const result = parseSave(raw)
  if (!result.ok) throw new Error(result.errorMessage)
  return result.state
}

describe('first-game reputation reaches the second-game readout (C §3.5)', () => {
  it('first game brand memory changes second game readout after cold load', () => {
    const game = createGameWorld(42)
    game.createCompany({ name: 'Sequel Studio', cityId: 'san_francisco' })
    // before：尚无品牌记忆 → 延续度必须是 0（缺省中性，不伪造中性分）
    const before = game.previewExecutionProject(draft()).result!.estimates!
    expect(before.marketFit.brandCarryover01).toBe(0)

    // P2-3：先给玩家公司写入**消费者客群 id** 键的记忆（与生产写入侧同键），再取估算；
    // 否则两处取同一 game 结果相同、断言恒等（跑不通「随口碑变化」）。
    game.getPlayerCompany()!.brandMemoryBySegment = { arcade_enthusiasts: 9, pc_gamers: 1 }
    const after = game.previewExecutionProject(draft()).result!.estimates!
    // 冻结语义守住：历史口碑**不进** Jaccard（positioningFit）/ cosine（genreFit）
    expect(after.marketFit.positioningFit).toBe(before.marketFit.positioningFit)
    expect(after.marketFit.genreFit).toBe(before.marketFit.genreFit)
    expect(after.marketFit.positioningFitBand).toBe(before.marketFit.positioningFitBand)
    // 数值层：draft 宣称 SEG-YOUTH → 映射到 arcade_enthusiasts（9 → 0.09）
    expect(after.marketFit.brandCarryover01).toBeCloseTo(0.09, 12)
    expect(after.marketFit.brandCarryover01).not.toBe(before.marketFit.brandCarryover01)
    expect(after.marketFit.brandCarryoverBySegment).toEqual({ arcade_enthusiasts: 0.09 })

    const raw = saveRaw()
    const first = structuredClone(raw)
    first.companies[0]!.brandMemoryBySegment = { 'arcade_enthusiasts': 9, 'pc_gamers': 1 }
    const parsedFirst = parsed(first)
    const hintFirst = brandHintForSecondGame(parsedFirst.companies[0]!, parsedFirst.products, parsedFirst.currentDayIndex)
    expect(hintFirst.hasHistory).toBe(true)
    expect(hintFirst.bySegment['arcade_enthusiasts']).toEqual({ memory: 9, rank: 'strongest' })
    expect(hintFirst.bySegment['pc_gamers']).toEqual({ memory: 1, rank: 'weakest' })

    const second = structuredClone(first)
    second.companies[0]!.brandMemoryBySegment = { 'arcade_enthusiasts': 1, 'pc_gamers': 9 }
    const parsedSecond = parsed(second)
    const hintSecond = brandHintForSecondGame(parsedSecond.companies[0]!, parsedSecond.products, parsedSecond.currentDayIndex)
    expect(hintSecond.bySegment['arcade_enthusiasts']!.rank).toBe('weakest')
    expect(hintSecond.bySegment['pc_gamers']!.rank).toBe('strongest')
    expect(hintSecond.bySegment).not.toEqual(hintFirst.bySegment)

    const coldLoad = parsed(structuredClone(second))
    expect(brandHintForSecondGame(coldLoad.companies[0]!, coldLoad.products, coldLoad.currentDayIndex)).toEqual(hintSecond)

    // 会话缓存反证：篡改 store 里的公司记忆不得改变从 parseSave() 存档派生的提示。
    useGameStore.setState({
      company: { ...parsedFirst.companies[0]!, brandMemoryBySegment: { 'arcade_enthusiasts': 100, 'pc_gamers': 0 } },
    } as never)
    expect(brandHintForSecondGame(parsedSecond.companies[0]!, parsedSecond.products, parsedSecond.currentDayIndex)).toEqual(hintSecond)
  })

  // §5 #8 新增：延续度数值层的冷读档稳定性 + 会话缓存免疫（唯一数据源 = parseSave() 后存档）
  it('brand carryover is cold-load stable and immune to session cache tampering', () => {
    const game = createGameWorld(42)
    game.createCompany({ name: 'Sequel Studio', cityId: 'san_francisco' })
    game.getPlayerCompany()!.brandMemoryBySegment = { arcade_enthusiasts: 40, pc_gamers: 10 }
    const estimates = game.previewExecutionProject(draft()).result!.estimates!
    // 立项预估：宣称 SEG-YOUTH → arcade_enthusiasts（40 → 0.40）
    expect(estimates.marketFit.brandCarryover01).toBeCloseTo(0.4, 12)

    const raw = structuredClone(game.serialize())
    const coldA = parsed(structuredClone(raw))
    const coldB = parsed(structuredClone(raw))
    const claims = ['SEG-YOUTH'].map((tag) => REC03_SEGMENT_MAP[tag]).filter((x): x is string => x !== undefined)
    const carryA = brandCarryoverForSecondGame(coldA.companies[0]!, claims)
    const carryB = brandCarryoverForSecondGame(coldB.companies[0]!, claims)
    // 冷读档可重复：同一存档两次读出的延续度逐位相等
    expect(carryA).toEqual(carryB)
    expect(carryA.average01).toBeCloseTo(0.4, 12)

    // 会话缓存篡改：store 里的公司记忆改成 0，不得影响从存档派生的延续度
    useGameStore.setState({
      company: { ...coldA.companies[0]!, brandMemoryBySegment: { arcade_enthusiasts: 0 } },
    } as never)
    expect(brandCarryoverForSecondGame(coldA.companies[0]!, claims)).toEqual(carryA)
  })

  it('no brand history renders no hint instead of a neutral score', () => {
    const state = parsed(saveRaw())
    const hint = brandHintForSecondGame(state.companies[0]!, state.products, state.currentDayIndex)
    expect(hint).toEqual({ bySegment: {}, hasHistory: false })

    const single = structuredClone(saveRaw())
    single.companies[0]!.brandMemoryBySegment = { 'arcade_enthusiasts': 5 }
    const singleState = parsed(single)
    expect(brandHintForSecondGame(singleState.companies[0]!, singleState.products, singleState.currentDayIndex).hasHistory).toBe(false)
  })

  it('product level reputation band is not used as segment criterion', () => {
    const game = createGameWorld(42)
    game.createCompany({ name: 'Sequel Studio', cityId: 'san_francisco' })
    const created = game.createExecutionProject(draft())
    expect(created.success).toBe(true)
    const raw = structuredClone(game.serialize())
    raw.companies[0]!.brandMemoryBySegment = { 'arcade_enthusiasts': 8, 'pc_gamers': 2 }
    raw.products.push(makeProduct({
      companyId: raw.companies[0]!.id,
      sourceProjectId: game.world.projects[0]!.id,
      reviewScore: 20, finalQualityScore: 20,
      latestMarketFeedback: {
        dayIndex: 10, addressableUnits: 200, purchaseIntentReductionUnits: 0, allocationReductionUnits: 0,
        marketingAddedIntentUnits: 0, soldUnits: 180,
        bySegment: {
          'arcade_enthusiasts': { addressableUnits: 100, soldUnits: 10 },
          'pc_gamers': { addressableUnits: 100, soldUnits: 90 },
        },
      },
    }))
    const state = parsed(raw)
    const poorBand = estimateMediaReception(state.products[0]!)
    expect(poorBand).toBe('poor')
    const hint = brandHintForSecondGame(state.companies[0]!, state.products, state.currentDayIndex)
    expect(hint.bySegment['arcade_enthusiasts']!.rank).toBe('strongest')
    expect(hint.bySegment['pc_gamers']!.rank).toBe('weakest')

    const inverted = structuredClone(raw)
    inverted.products[0] = makeProduct({
      companyId: inverted.companies[0]!.id,
      sourceProjectId: game.world.projects[0]!.id,
      reviewScore: 95, finalQualityScore: 95,
      latestMarketFeedback: {
        dayIndex: 10, addressableUnits: 200, purchaseIntentReductionUnits: 0, allocationReductionUnits: 0,
        marketingAddedIntentUnits: 0, soldUnits: 180,
        bySegment: {
          'arcade_enthusiasts': { addressableUnits: 100, soldUnits: 90 },
          'pc_gamers': { addressableUnits: 100, soldUnits: 10 },
        },
      },
    })
    const invertedState = parsed(inverted)
    expect(estimateMediaReception(invertedState.products[0]!)).toBe('positive')
    expect(brandHintForSecondGame(invertedState.companies[0]!, invertedState.products, invertedState.currentDayIndex)).toEqual(hint)
  })
})
