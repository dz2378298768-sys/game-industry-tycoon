import { describe, expect, it } from 'vitest'
import { createGameWorld } from '@application/factories/create-game-world'
import type { BlueprintDraftInput } from '@application/mediators/game-world'
import { parseSave } from '@infrastructure/storage/save-schema'
import { DEFAULT_CONCEPT } from '@domain/entities/studio-concept'
import type { Product } from '@domain/entities/product'
import { makeProject } from '../../__tests__/helpers'
import { gregorianToDayIndex } from '@domain/value-objects/day-index'

function setup(pricingModel?: 'intent' | 'budget') {
  const world = createGameWorld(73, pricingModel === undefined ? {} : { pricingModel })
  world.createCompany({ name: 'REC03 Studio', cityId: 'san_francisco' })
  return world
}

function draft(overrides: Partial<Extract<BlueprintDraftInput, { kind: 'draft' }>> = {}): Extract<BlueprintDraftInput, { kind: 'draft' }> {
  return {
    kind: 'draft', requestId: 'rec03-test-request', workingTitle: 'Episode Works', genreId: 'simulation',
    primaryTypeId: 'SEED-MGMT_SIM', targetSegmentClaims: ['SEG-YOUTH'], platformTargets: ['PLT-ARCADE'],
    modules: [
      { templateId: 'MOD-CORE-ACTION', slotId: 'REC03-SLOT-CORE', instanceId: 'core', intensity: 3, depthSelection: 'standard', optionSelections: {}, contentPackId: null },
      { templateId: 'MOD-SYSTEM-PROGRESSION', slotId: 'REC03-SLOT-SUPPORT', instanceId: 'progression', intensity: 3, depthSelection: 'standard', optionSelections: {}, contentPackId: null },
      { templateId: 'MOD-CONTENT-EPISODES', slotId: 'REC03-SLOT-CONTENT', instanceId: 'episodes', intensity: 3, depthSelection: 'standard', optionSelections: {}, contentPackId: 'PACK-EPISODES-P1' },
    ],
    deliveryForm: 'full', hrb: 0.45, budgetCapacityCents: 2_000_000,
    ...overrides,
  }
}

describe('REC-03 project creation contract', () => {
  it('derives budget project, execution, and product identities from the stable project slot', () => {
    const world = setup('budget')
    const created = world.createExecutionProject(draft({ requestId: 'budget-stable-id' }))
    expect(created.success).toBe(true)
    const executionId = created.result!.projectId
    const legacy = world.world.projects[0]!
    expect(executionId).toBe('popb-exec-0000000000')
    expect(legacy.id).toBe('popb-prj-0000000000')
    expect(world.getExecutionProject(executionId)).toBeDefined()

    const project = makeProject({
      ...legacy,
      phase: 'READY_TO_LAUNCH',
      plannedLaunchDay: 0,
      workRemainingByDiscipline: { design: 0, programming: 0, art: 0, qa: 0 },
      workTotalByDiscipline: { ...legacy.workTotalByDiscipline, qa: 0 },
    })
    world.world.projects[0] = project
    const executionIndex = (world as unknown as { executionProjects: Map<string, unknown> }).executionProjects
    executionIndex.delete(executionId)
    executionIndex.delete(legacy.id)
    const projectService = (world as unknown as { projects: { reset: (items: typeof world.world.projects) => void } }).projects
    projectService.reset([project])
    const launch = world.launchProject(legacy.id)
    if (!launch.success) throw new Error(`launch failed: ${launch.errorCode} ${launch.message ?? ''}`)
    expect(launch.success).toBe(true)
    expect(launch.result?.id).toBe('popb-prd-0000000000')
    expect(launch.result?.sourceProjectId).toBe(legacy.id)

    const parsed = parseSave(structuredClone(world.serialize()))
    if (!parsed.ok) throw new Error(parsed.errorMessage)
    const loaded = setup('budget')
    loaded.restore(parsed.state)
    expect(loaded.world.projects[0]?.id).toBe(legacy.id)
    expect(loaded.world.products[0]?.id).toBe('popb-prd-0000000000')
  })

  it('keeps intent mode on UUID identities', () => {
    const world = setup('intent')
    const created = world.createExecutionProject(draft({ requestId: 'intent-uuid-id' }))
    expect(created.success).toBe(true)
    expect(created.result!.projectId).not.toMatch(/^popb-exec-/)
    expect(world.world.projects[0]!.id).not.toMatch(/^popb-prj-/)
  })
  it('freezes the editor choices, decomposes their work, and restores the concept', () => {
    const world = setup()
    const input = draft({ genreId: 'fighting', primaryTypeId: 'fighting' })
    const base = world.previewExecutionProject(input).result!
    const concept = { ...DEFAULT_CONCEPT, loop: 'pressure', effects: 'impact' } as const
    const edited = { ...input, studioConcept: concept }
    const preview = world.previewExecutionProject(edited).result!
    expect(preview.estimates!.workUnits.byDiscipline.code).toBeGreaterThan(base.estimates!.workUnits.byDiscipline.code)
    expect(preview.snapshot?.frozenBlueprint.positioning.studioConcept).toEqual(concept)
    expect(world.createExecutionProject(edited).success).toBe(true)
    const project = world.world.projects[0]!
    expect(world.getExecutionProject(project.id)?.workPackages.map((wp) => wp.baselineWorkUnits))
      .toEqual(preview.workPackages.map((wp) => wp.baselineWorkUnits))
    const save = parseSave(structuredClone(world.serialize()))
    if (!save.ok) throw new Error(save.errorMessage)
    const loaded = setup()
    loaded.restore(save.state)
    expect(loaded.world.projects[0]?.studioConcept).toEqual(concept)
  })

  it('enforces studio tools and platform requirements at the project command', () => {
    const world = setup()
    const input = draft({ genreId: 'fighting', primaryTypeId: 'fighting', studioConcept: { ...DEFAULT_CONCEPT, scope: 'bespoke' } })
    expect(world.createExecutionProject(input).errorCode).toBe('STUDIO_CONCEPT_REQUIREMENTS')
    expect(world.startStudioResearch('spriteTools').success).toBe(true)
    world.advanceSimulation(30)
    // C §4：研究完成但第一款产品数为 0 时，高级 2 维仍只在预览态开放。
    expect(world.previewExecutionProject(input).errorCode).toBe('STUDIO_CONCEPT_REQUIREMENTS')
    world.world.products.push({
      id: 'completed-first-game', sourceProjectId: 'legacy-1', companyId: world.getPlayerCompany()!.id,
      name: 'First Game', genreId: 'fighting', audienceSegmentIds: [], supportedPlatformIds: [], launchDay: 0,
      launchPriceCents: null, qualityProfile: { gameplay: 60, technical: 60, content: 60, art: 60, innovation: 60 },
      defectLevel: 0, finalQualityScore: 60, reviewScore: null, brandImpact: 0, lifecycleStage: 'retired',
      awarenessByMarket: {}, salesByPeriod: [], status: 'retired', version: 1, createdAt: 0, updatedAt: 0,
    } as Product)
    expect(world.previewExecutionProject(input).success).toBe(true)
    expect(world.createExecutionProject({ ...input, studioConcept: { ...DEFAULT_CONCEPT, soundtrack: 'adaptive' } }).errorCode)
      .toBe('STUDIO_CONCEPT_REQUIREMENTS')
  })
  it('uses the personnel growth rule for mentoring, charges once, and preserves training after loading', () => {
    const world = setup()
    const mentor = world.hireEmployee({ name: 'Mentor', role: 'artist', skillLevel: 5, salaryMonthlyCents: 10_000 }).result!
    const trainee = world.hireEmployee({ name: 'Trainee', role: 'artist', skillLevel: 1, salaryMonthlyCents: 10_000 }).result!
    const personId = world.world.employments!.find((employment) => employment.employmentId === trainee.id)!.personId
    const cash = world.getPlayerCompany()!.cashBalanceCents
    expect(world.runMentorship(trainee.id, mentor.id, 'art').errorCode).toBe('mentorship.invalid')
    expect(world.runMentorship(mentor.id, trainee.id, 'art').success).toBe(true)
    expect(world.getPlayerCompany()!.cashBalanceCents).toBe(cash - 100_000)
    const save = parseSave(structuredClone(world.serialize()))
    if (!save.ok) throw new Error(save.errorMessage)
    const restored = setup()
    restored.restore(save.state)
    expect(restored.world.persons!.find((person) => person.personId === personId)?.skills.exp.art).toBeGreaterThan(0)
    expect(restored.runMentorship(mentor.id, trainee.id, 'art').errorCode).toBe('mentorship.cooldown')
  })

  it.each(['san_francisco', 'london', 'tokyo'])('cold-loads the competitive opening in %s and settles the same sales', (cityId) => {
    const world = createGameWorld(42, { aiCompetition: true })
    world.createCompany({ name: 'Release test', cityId })
    world.advanceSimulation(1)
    const save = parseSave(structuredClone(world.serialize()))
    if (!save.ok) throw new Error(save.errorMessage)
    const restored = createGameWorld(42, { aiCompetition: true })
    restored.restore(save.state)
    expect(restored.world.products).toHaveLength(3)
    world.advanceSimulation(1)
    restored.advanceSimulation(1)
    expect(restored.world.products.map((product) => product.salesByPeriod))
      .toEqual(world.world.products.map((product) => product.salesByPeriod))
  })

  it('applies research to new work after completion and survives a save and reload', () => {
    const world = setup()
    const workload = (game: ReturnType<typeof setup>) =>
      game.previewExecutionProject(draft()).result!.estimates!.workUnits.byDiscipline
    const before = workload(world)
    const cash = world.getPlayerCompany()!.cashBalanceCents
    expect(world.startStudioResearch('spriteTools').success).toBe(true)
    expect(world.startStudioResearch('spriteTools').idempotent).toBe(true)
    expect(world.startStudioResearch('soundTools').errorCode).toBe('research.busy')
    expect(world.getPlayerCompany()!.cashBalanceCents).toBe(cash - 300_000)
    expect(workload(world)).toEqual(before)

    const save = parseSave(structuredClone(world.serialize()))
    if (!save.ok) throw new Error(save.errorMessage)
    const restored = setup()
    restored.restore(save.state)
    restored.advanceSimulation(30)
    expect(workload(restored).art).toBeLessThan(before.art)
    expect(workload(restored).code).toBe(before.code)
    expect(restored.startStudioResearch('soundTools').success).toBe(true)
  })

  it('透传选定题材到冻结蓝图并在真实上市产品保留来源题材', () => {
    const world = setup()
    world.restore({ ...world.serialize(), currentDayIndex: gregorianToDayIndex(1970, 1, 1) })
    const input = draft({ settingId: 'sci_fi', budgetCapacityCents: 10_000_000 })
    const preview = world.previewExecutionProject(input)
    expect(preview.success).toBe(true)
    if (!preview.success) return
    expect(preview.result!.snapshot?.frozenBlueprint.positioning.settingIds).toEqual(['sci_fi'])
    const created = world.createExecutionProject(input)
    expect(created.success).toBe(true)
    const projectId = world.world.projects[0]!.id
    for (const role of ['designer', 'programmer', 'artist', 'audio_designer', 'qa'] as const) {
      const employee = world.hireEmployee({ name: role, role, skillLevel: 5, salaryMonthlyCents: 1_000 }).result!
      expect(world.assignEmployeeToProject(employee.id, projectId, 1, 'generalist').success).toBe(true)
    }
    expect(world.advanceProjectPhase(projectId).success).toBe(true)
    expect(world.advanceProjectPhase(projectId).success).toBe(true)
    for (let day = 0; day < 365 && world.getExecutionProject(projectId)!.project.state !== 'READY_TO_DELIVER'; day += 1) {
      world.advanceSimulation(1)
    }
    const gate = world.getDeliveryGateEvaluation(projectId, 'full', true)
    expect(gate.pass).toBe(true)
    expect(world.submitDeliveryForProject(projectId, gate.gate, 'full', true).success).toBe(true)
    world.advanceSimulation(220)
    expect(world.launchProject(projectId).success).toBe(true)
    expect(world.world.products.find((product) => product.sourceProjectId === projectId)?.settingIds).toEqual(['sci_fi'])
    const save = parseSave(structuredClone(world.serialize()))
    if (!save.ok) throw new Error(save.errorMessage)
    const restored = setup()
    restored.restore(save.state)
    expect(restored.world.products.find((product) => product.sourceProjectId === projectId)?.settingIds).toEqual(['sci_fi'])
  })

  it('rejects an unknown theme consistently in preview, REC03 submit, and ordinary project creation', () => {
    const world = setup()
    const settingId = 'unknown'
    const errorCode = 'PRJ_THEME_UNKNOWN'
    const companyId = world.world.companies[0]!.id
    const ledgerBefore = structuredClone(world.finance.getLedger().getCommitments(companyId))
    const input = draft({ settingId })
    expect(world.previewExecutionProject(input)).toMatchObject({ success: false, errorCode })
    expect(world.createExecutionProject(input)).toMatchObject({ success: false, errorCode })
    expect(world.createProject({
      name: 'Invalid theme project', genreId: 'simulation', settingId,
      budgetTotalCapCents: 2_000_000, plannedLaunchDay: world.world.currentDayIndex + 365,
    })).toMatchObject({ success: false, errorCode })
    expect(world.finance.getLedger().getCommitments(companyId)).toEqual(ledgerBefore)
    expect(world.world.projects).toHaveLength(0)
  })

  it('derives work and audience affinity from the selected module combination', () => {
    const world = setup()
    const withProgression = world.previewExecutionProject(draft())
    const withoutProgression = world.previewExecutionProject(draft({
      requestId: 'rec03-no-progression',
      modules: draft().modules.filter((module) => module.templateId !== 'MOD-SYSTEM-PROGRESSION'),
    }))
    expect(withProgression.success && withoutProgression.success).toBe(true)
    if (!withProgression.success || !withoutProgression.success) return
    expect(withProgression.result!.estimates!.workUnits.byDiscipline.design).toBeGreaterThan(withoutProgression.result!.estimates!.workUnits.byDiscipline.design)
    expect(withProgression.result!.estimates!.workUnits.byDiscipline.code).toBeGreaterThan(withoutProgression.result!.estimates!.workUnits.byDiscipline.code)
    expect(withProgression.result!.estimates!.marketFit!.affinity['SEG-HARDCORE']).toBeGreaterThan(withoutProgression.result!.estimates!.marketFit!.affinity['SEG-HARDCORE'] ?? 0)
    expect(withProgression.result!.decomposition!.snapshotId).toBe(withProgression.result!.snapshotId)
    expect(withProgression.result!.snapshot!.frozenBlueprint.contentPacks[0]!.era).toEqual({ fromYear: 1970, toYear: 2026 })
  })

  it('replays creates idempotently and rejects requestId reuse with a different payload', () => {
    const world = setup()
    const input = draft()
    const first = world.createExecutionProject(input)
    const replay = world.createExecutionProject(input)
    const mismatch = world.createExecutionProject({ ...input, workingTitle: 'Changed title' })
    expect(first.success).toBe(true)
    expect(replay).toMatchObject({ success: true, idempotent: true, result: first.result })
    expect(mismatch).toMatchObject({ success: false, errorCode: 'REC03_REQUEST_PAYLOAD_MISMATCH' })
    expect(world.finance.getLedger().getCommitments(world.getPlayerCompany()!.id).filter((c) => c.sourceType === 'project_budget')).toHaveLength(1)
  })

  it('restores snapshot associations and snapshotRef reuses the existing project', () => {
    const world = setup()
    const input = draft()
    const created = world.createExecutionProject(input)
    expect(created.success).toBe(true)
    const snapshot = world.previewExecutionProject(input)
    expect(snapshot.success).toBe(true)
    if (!snapshot.success) return
    const saved = structuredClone(world.serialize())
    const restored = setup()
    restored.restore(saved)
    const projectCount = restored.world.projects.length
    const ref: BlueprintDraftInput = {
      kind: 'snapshotRef', requestId: 'rec03-snapshot-ref', snapshotId: snapshot.result!.snapshotId!,
      versionId: snapshot.result!.versionId!, workingTitle: input.workingTitle, genreId: input.genreId,
      plannedLaunchDay: restored.world.currentDayIndex + 200, hrb: input.hrb, budgetCapacityCents: input.budgetCapacityCents,
    }
    const reused = restored.createExecutionProject(ref)
    expect(reused.success).toBe(true)
    expect(restored.world.projects).toHaveLength(projectCount)
    expect(restored.finance.getLedger().getCommitments(restored.getPlayerCompany()!.id).filter((c) => c.sourceType === 'project_budget')).toHaveLength(1)
  })

  it('rejects an unknown genre even when the primary type alias is valid', () => {
    const world = setup()
    const result = world.previewExecutionProject(draft({ genreId: 'genre-does-not-exist' }))
    expect(result).toMatchObject({ success: false, errorCode: 'REC03_INPUT_INVALID' })
  })

  it('advances all five-discipline work through simulated days until naturally ready to deliver', () => {
    const world = setup()
    const input = draft({ budgetCapacityCents: 10_000_000 })
    const preview = world.previewExecutionProject(input)
    expect(preview.success).toBe(true)
    expect(preview.result!.estimates!.workUnits.byDiscipline.audio).toBeGreaterThan(0)
    const created = world.createExecutionProject(input)
    expect(created.success).toBe(true)
    const projectId = world.world.projects[0]!.id
    for (const role of ['designer', 'programmer', 'artist', 'audio_designer', 'qa'] as const) {
      const hired = world.hireEmployee({ name: role, role, skillLevel: 5, salaryMonthlyCents: 1_000 })
      expect(hired.success).toBe(true)
      expect(world.assignEmployeeToProject(hired.result!.id, projectId, 1, 'generalist').success).toBe(true)
    }
    const audioEmployee = world.world.employees.find((employee) => employee.role === 'audio_designer')!
    const audioPerson = world.world.persons?.find((person) => person.currentEmploymentId === audioEmployee.id)
    if (audioPerson === undefined) throw new Error('audio employee person projection missing')
    expect(audioPerson.skills.level.audio).toBe(5)
    expect(world.getExecutionSummary(projectId)!.capacityByDiscipline.audio).toBeCloseTo(1.4)
    expect(world.getExecutionSummary(projectId)!.costEstInfinite).toBe(false)
    expect(world.advanceProjectPhase(projectId).success).toBe(true)
    expect(world.advanceProjectPhase(projectId).success).toBe(true)

    const initial = world.getExecutionProject(projectId)!
    expect(initial.project.state).toBe('ACTIVE')
    expect(initial.workPackages.some((wp) => wp.state === 'DONE')).toBe(false)
    for (let day = 0; day < 365 && world.getExecutionProject(projectId)!.project.state !== 'READY_TO_DELIVER'; day += 1) {
      world.advanceSimulation(1)
    }

    const advanced = world.getExecutionProject(projectId)!
    expect(advanced.workPackages.every((wp) => wp.state === 'DONE' || wp.state === 'DEACTIVATED')).toBe(true)
    expect(advanced.project.state).toBe('READY_TO_DELIVER')
    expect(advanced.worklogs.length).toBeGreaterThan(0)
    expect(world.world.projects[0]!.phase).toBe('READY_TO_LAUNCH')
    expect(world.launchProject(projectId)).toMatchObject({ success: false, errorCode: 'PRJ_DELIVERY_REQUIRED' })

    const gate = world.getDeliveryGateEvaluation(projectId, 'full', true)
    expect(gate.pass).toBe(true)
    const delivered = world.submitDeliveryForProject(projectId, gate.gate, 'full', true)
    expect(delivered.success).toBe(true)
    expect(world.getExecutionProject(projectId)!.project.state).toBe('COMPLETED')
    world.advanceSimulation(220)
    const launched = world.launchProject(projectId)
    expect(launched.success).toBe(true)
    expect(world.world.products).toHaveLength(1)
  })

  it('publishes a new frozen intensity only after work completes, including across a save', () => {
    let world = setup()
    const created = world.createExecutionProject(draft({ requestId: 'rec03-rework', budgetCapacityCents: 10_000_000 }))
    expect(created.success).toBe(true)
    const projectId = world.world.projects[0]!.id
    const executionId = created.result!.projectId
    const snapshotId = world.getExecutionProject(projectId)!.project.snapshotId
    const initialIntensity = world.getExecutionSummary(projectId)!.coreIntensity!
    const intensity = initialIntensity === 5 ? 4 : initialIntensity + 1
    for (const role of ['designer', 'programmer', 'artist', 'audio_designer', 'qa'] as const) {
      const hired = world.hireEmployee({ name: role, role, skillLevel: 5, salaryMonthlyCents: 1_000 })
      expect(hired.success).toBe(true)
      expect(world.assignEmployeeToProject(hired.result!.id, projectId, 1, 'generalist').success).toBe(true)
    }
    world.advanceSimulation(10)
    expect(world.getReworkEstimate(projectId, 'C', intensity)).toMatchObject({ available: true, costInfinite: false })
    expect(world.confirmRework(projectId, 'C', intensity).success).toBe(true)
    expect(world.getExecutionProject(projectId)!.project.snapshotId).toBe(snapshotId)
    const saved = JSON.parse(JSON.stringify(world.serialize()))
    world = createGameWorld(saved.saveSeed)
    world.restore(saved)
    for (let day = 0; day < 365 && world.getExecutionSummary(projectId)!.reworkStatus === 'active'; day++) {
      world.advanceSimulation(1)
    }
    expect(world.getExecutionSummary(projectId)).toMatchObject({ coreIntensity: intensity, reworkStatus: 'completed' })
    expect(world.getExecutionProject(projectId)!.project.snapshotId).not.toBe(snapshotId)
    expect(world.getExecutionProject(executionId)).toBe(world.getExecutionProject(projectId))
    for (let day = 0; day < 365 && world.getExecutionProject(projectId)!.project.state !== 'READY_TO_DELIVER'; day++) {
      world.advanceSimulation(1)
    }
    expect(world.getDeliveryGateEvaluation(projectId, 'full', true).pass).toBe(true)
  })

  it('mirrors legacy cancellation into the execution lifecycle and releases future work', () => {
    const world = setup()
    const created = world.createExecutionProject(draft({ requestId: 'rec03-cancel-test', budgetCapacityCents: 2_000_000 }))
    expect(created.success).toBe(true)
    const projectId = world.world.projects[0]!.id
    expect(world.getExecutionProject(projectId)!.project.state).toBe('ACTIVE')
    expect(world.cancelProject(projectId).success).toBe(true)
    world.advanceSimulation(1)
    expect(world.world.projects[0]!.phase).toBe('CANCELLED')
    expect(world.getExecutionProject(projectId)!.project.state).toBe('CANCELLED')
  })
})
