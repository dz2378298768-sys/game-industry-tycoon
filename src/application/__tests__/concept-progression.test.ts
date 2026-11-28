import { describe, expect, it } from 'vitest'
import { createGameWorld } from '@application/factories/create-game-world'
import { parseSave } from '@infrastructure/storage/save-schema'
import { brandHintForSecondGame } from '@application/queries/concept-brand-hint'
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
    const estimatesBefore = JSON.stringify(game.previewExecutionProject(draft()).result!.estimates)

    const raw = saveRaw()
    const first = structuredClone(raw)
    first.companies[0]!.brandMemoryBySegment = { 'SEG-YOUTH': 9, 'SEG-HARDCORE': 1 }
    const parsedFirst = parsed(first)
    const hintFirst = brandHintForSecondGame(parsedFirst.companies[0]!, parsedFirst.products, parsedFirst.currentDayIndex)
    expect(hintFirst.hasHistory).toBe(true)
    expect(hintFirst.bySegment['SEG-YOUTH']).toEqual({ memory: 9, rank: 'strongest' })
    expect(hintFirst.bySegment['SEG-HARDCORE']).toEqual({ memory: 1, rank: 'weakest' })

    const second = structuredClone(first)
    second.companies[0]!.brandMemoryBySegment = { 'SEG-YOUTH': 1, 'SEG-HARDCORE': 9 }
    const parsedSecond = parsed(second)
    const hintSecond = brandHintForSecondGame(parsedSecond.companies[0]!, parsedSecond.products, parsedSecond.currentDayIndex)
    expect(hintSecond.bySegment['SEG-YOUTH']!.rank).toBe('weakest')
    expect(hintSecond.bySegment['SEG-HARDCORE']!.rank).toBe('strongest')
    expect(hintSecond.bySegment).not.toEqual(hintFirst.bySegment)

    const coldLoad = parsed(structuredClone(second))
    expect(brandHintForSecondGame(coldLoad.companies[0]!, coldLoad.products, coldLoad.currentDayIndex)).toEqual(hintSecond)

    // 会话缓存反证：篡改 store 里的公司记忆不得改变从 parseSave() 存档派生的提示。
    useGameStore.setState({
      company: { ...parsedFirst.companies[0]!, brandMemoryBySegment: { 'SEG-YOUTH': 100, 'SEG-HARDCORE': 0 } },
    } as never)
    expect(brandHintForSecondGame(parsedSecond.companies[0]!, parsedSecond.products, parsedSecond.currentDayIndex)).toEqual(hintSecond)

    const estimatesAfter = JSON.stringify(game.previewExecutionProject(draft()).result!.estimates)
    expect(estimatesAfter).toBe(estimatesBefore)
  })

  it('no brand history renders no hint instead of a neutral score', () => {
    const state = parsed(saveRaw())
    const hint = brandHintForSecondGame(state.companies[0]!, state.products, state.currentDayIndex)
    expect(hint).toEqual({ bySegment: {}, hasHistory: false })

    const single = structuredClone(saveRaw())
    single.companies[0]!.brandMemoryBySegment = { 'SEG-YOUTH': 5 }
    const singleState = parsed(single)
    expect(brandHintForSecondGame(singleState.companies[0]!, singleState.products, singleState.currentDayIndex).hasHistory).toBe(false)
  })

  it('product level reputation band is not used as segment criterion', () => {
    const game = createGameWorld(42)
    game.createCompany({ name: 'Sequel Studio', cityId: 'san_francisco' })
    const created = game.createExecutionProject(draft())
    expect(created.success).toBe(true)
    const raw = structuredClone(game.serialize())
    raw.companies[0]!.brandMemoryBySegment = { 'SEG-YOUTH': 8, 'SEG-HARDCORE': 2 }
    raw.products.push(makeProduct({
      companyId: raw.companies[0]!.id,
      sourceProjectId: game.world.projects[0]!.id,
      reviewScore: 20, finalQualityScore: 20,
      latestMarketFeedback: {
        dayIndex: 10, addressableUnits: 200, purchaseIntentReductionUnits: 0, allocationReductionUnits: 0,
        marketingAddedIntentUnits: 0, soldUnits: 180,
        bySegment: {
          'SEG-YOUTH': { addressableUnits: 100, soldUnits: 10 },
          'SEG-HARDCORE': { addressableUnits: 100, soldUnits: 90 },
        },
      },
    }))
    const state = parsed(raw)
    const poorBand = estimateMediaReception(state.products[0]!)
    expect(poorBand).toBe('poor')
    const hint = brandHintForSecondGame(state.companies[0]!, state.products, state.currentDayIndex)
    expect(hint.bySegment['SEG-YOUTH']!.rank).toBe('strongest')
    expect(hint.bySegment['SEG-HARDCORE']!.rank).toBe('weakest')

    const inverted = structuredClone(raw)
    inverted.products[0] = makeProduct({
      companyId: inverted.companies[0]!.id,
      sourceProjectId: game.world.projects[0]!.id,
      reviewScore: 95, finalQualityScore: 95,
      latestMarketFeedback: {
        dayIndex: 10, addressableUnits: 200, purchaseIntentReductionUnits: 0, allocationReductionUnits: 0,
        marketingAddedIntentUnits: 0, soldUnits: 180,
        bySegment: {
          'SEG-YOUTH': { addressableUnits: 100, soldUnits: 90 },
          'SEG-HARDCORE': { addressableUnits: 100, soldUnits: 10 },
        },
      },
    })
    const invertedState = parsed(inverted)
    expect(estimateMediaReception(invertedState.products[0]!)).toBe('positive')
    expect(brandHintForSecondGame(invertedState.companies[0]!, invertedState.products, invertedState.currentDayIndex)).toEqual(hint)
  })
})
