import { describe, expect, it } from 'vitest'
import { createGameWorld } from '@application/factories/create-game-world'
import { parseSave, SAVE_SCHEMA_VERSION } from '@infrastructure/storage/save-schema'
import { DEFAULT_CONCEPT, type StudioConcept } from '@domain/entities/studio-concept'
import type { BlueprintDraftInput } from '@application/mediators/game-world'
import type { Product } from '@domain/entities/product'

const concept: StudioConcept = {
  loop: 'pressure', art: 'silhouette', music: 'melody', effects: 'impact', scope: 'bespoke', soundtrack: 'loop',
}

function draft(): Extract<BlueprintDraftInput, { kind: 'draft' }> {
  return {
    kind: 'draft', requestId: 'concept-persistence', workingTitle: 'Six Fields', genreId: 'fighting',
    primaryTypeId: 'fighting', targetSegmentClaims: ['SEG-YOUTH'], platformTargets: ['PLT-ARCADE'],
    modules: [
      { templateId: 'MOD-CORE-ACTION', slotId: 'REC03-SLOT-CORE', instanceId: 'core', intensity: 3, depthSelection: 'standard', optionSelections: {}, contentPackId: null },
      { templateId: 'MOD-CONTENT-EPISODES', slotId: 'REC03-SLOT-CONTENT', instanceId: 'episodes', intensity: 3, depthSelection: 'standard', optionSelections: {}, contentPackId: 'PACK-EPISODES-P1' },
    ],
    deliveryForm: 'full', hrb: 0.45, budgetCapacityCents: 2_000_000, studioConcept: concept,
  }
}

describe('studio concept persistence (C §6 #4)', () => {
  it('studioConcept six fields round-trip and missing concept falls back to DEFAULT_CONCEPT', () => {
    const game = createGameWorld(42)
    game.createCompany({ name: 'Save Studio', cityId: 'san_francisco' })
    game.startStudioResearch('spriteTools')
    game.advanceSimulation(30)
    game.startStudioResearch('soundTools')
    game.advanceSimulation(30)
    const firstProject = game.createProject({
      name: 'First Game', genreId: 'fighting', budgetTotalCapCents: 1_000_000, plannedLaunchDay: game.world.currentDayIndex + 30,
    })
    expect(firstProject.success).toBe(true)
    // BATCH-P2-005：同一时刻只允许一个进行中项目，占位项目直接置为终态，避免阻塞后面的立项
    game.world.projects = game.world.projects.map((item) =>
      item.id === firstProject.result!.id ? { ...item, phase: 'LAUNCHED' as const } : item,
    )
    // C §4：高级 2 维定稿要求已完成产品数 ≥ 1（业务 1 款 = 代码 1 条 active/retired 产品记录）。
    game.world.products.push({
      id: 'completed-first-game', sourceProjectId: firstProject.result!.id, companyId: game.getPlayerCompany()!.id,
      name: 'First Game', genreId: 'fighting', audienceSegmentIds: [], supportedPlatformIds: [], launchDay: 0,
      launchPriceCents: null, qualityProfile: { gameplay: 60, technical: 60, content: 60, art: 60, innovation: 60 },
      defectLevel: 0, finalQualityScore: 60, reviewScore: null, brandImpact: 0, lifecycleStage: 'retired',
      awarenessByMarket: {}, salesByPeriod: [], status: 'retired', version: 1, createdAt: 0, updatedAt: 0,
    } as Product)
    const created = game.createExecutionProject(draft())
    expect(created.success).toBe(true)

    const raw = structuredClone(game.serialize())
    expect(raw.schemaVersion).toBe(SAVE_SCHEMA_VERSION)
    const loaded = parseSave(raw)
    if (!loaded.ok) throw new Error(loaded.errorMessage)
    const project = loaded.state.projects.find((item) => item.name === 'Six Fields')
    expect(project?.studioConcept).toEqual(concept)
    expect(Object.keys(project?.studioConcept ?? {})).toEqual([
      'loop', 'art', 'music', 'effects', 'scope', 'soundtrack',
    ])

    const legacy = structuredClone(raw)
    const legacyProject = legacy.projects.find((item) => item.name === 'Six Fields')
    expect(legacyProject).toBeDefined()
    delete legacyProject!.studioConcept
    const legacyLoaded = parseSave(legacy)
    if (!legacyLoaded.ok) throw new Error(legacyLoaded.errorMessage)
    const legacyState = legacyLoaded.state
    expect(legacyState.schemaVersion).toBe(SAVE_SCHEMA_VERSION)
    expect(legacyState.projects.find((item) => item.name === 'Six Fields')?.studioConcept).toBeUndefined()
    expect(legacyState.projects.find((item) => item.name === 'Six Fields')?.studioConcept ?? DEFAULT_CONCEPT)
      .toEqual(DEFAULT_CONCEPT)
  })
})
