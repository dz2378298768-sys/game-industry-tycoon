import { describe, expect, it, vi } from 'vitest'
import { GameWorld } from '@application/mediators/game-world'
import { GameWorldRuntime, setBudgetDayTestHooks } from '@application/mediators/game-world-runtime'
import { makeEmployee, makeProject } from '../../__tests__/helpers'

function budgetWorld(): GameWorld {
  return new GameWorld(17, undefined, { pricingModel: 'budget' })
}

describe('GameWorld budget runtime', () => {
  it('commits budget days one at a time and preserves the successful prefix on failure', () => {
    const game = budgetWorld()
    const runs: number[] = []
    const failure = new Error('test day failure')
    setBudgetDayTestHooks(game, {
      afterScheduler: (draft) => {
        runs.push(draft.currentDayIndex)
        expect(game.calendar.currentDayIndex).toBe(draft.currentDayIndex - 1)
        if (draft.currentDayIndex === 2) throw failure
      },
    })
    expect(() => game.advanceSimulation(3)).toThrow(failure)
    expect(runs).toEqual([1, 2])
    expect(game.world.currentDayIndex).toBe(1)
    expect(game.calendar.currentDayIndex).toBe(1)
    setBudgetDayTestHooks(game)
    game.advanceSimulation(2)
    const control = budgetWorld()
    control.advanceSimulation(3)
    expect(game.serialize()).toEqual(control.serialize())
    expect(game.rng.state()).toEqual(control.rng.state())
  })

  it('keeps committed handles readable and rejects previously bound writes during rollback', () => {
    const game = budgetWorld()
    const other = budgetWorld()
    const company = game.createCompany({ name: '事务工作室', cityId: 'tokyo' })
    const before = structuredClone(game.serialize())
    const host = game['runtimeRoot']!
    const initialRoot = host.read()
    const rawWorld = game.world
    const ledger = game.finance.getLedger()
    const { calendar, finance } = game
    const getCash = finance.getCashBalance.bind(finance)
    const advance = game.advanceSimulation.bind(game)
    const advanceDay = calendar.advanceDay.bind(calendar)
    const failure = new Error('first day failure')
    setBudgetDayTestHooks(game, {
      afterScheduler: (draft, draftFinance) => {
        expect(host.read()).toBe(initialRoot)
        expect(initialRoot).not.toBe(game)
        expect(draft).not.toBe(rawWorld)
        expect(draftFinance.getLedger()).not.toBe(ledger)
        expect(game.world).toBe(rawWorld)
        expect(game.serialize()).toEqual(before)
        expect(game.finance.getLedger()).toBe(ledger)
        expect(getCash(company.id)).toBe(company.cashBalanceCents)
        expect(calendar.currentDayIndex).toBe(0)
        expect(() => advance(1)).toThrow('BUDGET_DAY_LOCKED')
        expect(advanceDay).toThrow('BUDGET_DAY_LOCKED')
        expect(() => { game.world = draft }).toThrow('BUDGET_DAY_LOCKED')
        expect(() => game.restore(before)).toThrow('BUDGET_DAY_LOCKED')
        expect(() => game.listCandidates()).toThrow('BUDGET_DAY_LOCKED')
        expect(() => game.listPendingHires()).toThrow('BUDGET_DAY_LOCKED')
        expect(() => game.previewRecruitImpact('candidate')).toThrow('BUDGET_DAY_LOCKED')
        expect(() => game.getDeliveryGateEvaluation('project', 'full')).toThrow('BUDGET_DAY_LOCKED')
        expect(() => finance.registerCompany('blocked')).toThrow('BUDGET_DAY_LOCKED')
        expect(() => { game.finance = finance }).toThrow('BUDGET_DAY_LOCKED')
        other.advanceSimulation(1)
        expect(other.calendar.currentDayIndex).toBe(1)
        throw failure
      },
    })
    expect(() => game.advanceSimulation(1)).toThrow(failure)
    expect(host.read()).toBe(initialRoot)
    expect(game.world).toBe(rawWorld)
    expect(game.finance.getLedger()).toBe(ledger)
    expect(game.serialize()).toEqual(before)
    let settledDraft: typeof rawWorld | undefined
    let settledFinance: typeof finance | undefined
    setBudgetDayTestHooks(game, {
      afterScheduler: (draft, draftFinance) => {
        expect(host.read()).toBe(initialRoot)
        settledDraft = draft
        settledFinance = draftFinance
      },
    })
    game.advanceSimulation(1)
    expect(host.read()).not.toBe(initialRoot)
    expect(host.read().finance).toBe(settledFinance)
    expect(host.read().world.currentDayIndex).toBe(settledDraft?.currentDayIndex)
    expect(game.world).toBe(host.read().world)
    expect(game.world).not.toBe(rawWorld)
    expect(game.calendar).toBe(calendar)
    expect(game.finance).toBe(finance)
    expect(calendar.currentDayIndex).toBe(1)
    expect(getCash(company.id)).toBe(game.world.companies[0]?.cashBalanceCents)
  })

  it('preserves bound delegates across cold read and keeps scheduler spy dispatch nonrecursive', () => {
    const game = budgetWorld()
    const calendar = game.calendar
    const root = game['runtimeRoot']!.read()
    const execute = game.scheduler.executeDay.bind(game.scheduler)
    const executeSpy = vi.spyOn(game.scheduler, 'executeDay').mockImplementation(function (this: typeof root.scheduler, state, day) {
      expect(this).toBe(root.scheduler)
      return execute(state, day)
    })
    const financeSpy = vi.spyOn(game.finance, 'getLedger').mockImplementation(function (this: typeof root.finance) {
      expect(this).toBe(root.finance)
      return root.finance.getLedger()
    })
    try {
      expect(game.scheduler.executeDay(game.world, 1).currentDayIndex).toBe(1)
      expect(executeSpy).toHaveBeenCalledOnce()
      expect(game.finance.getLedger()).toBe(root.finance.getLedger())
      expect(financeSpy).toHaveBeenCalledOnce()
    } finally {
      executeSpy.mockRestore()
      financeSpy.mockRestore()
    }
    calendar.setSpeed('fast')
    game.advanceSimulation(1)
    expect(calendar.getSpeed()).toBe('fast')
    const currentScheduler = game['runtimeRoot']!.read().scheduler
    const oldScheduler = vi.spyOn(root.scheduler, 'executeDay')
    const currentExecute = vi.spyOn(currentScheduler, 'executeDay')
    try {
      expect(currentScheduler).not.toBe(root.scheduler)
      expect(execute(game.world, 2).currentDayIndex).toBe(2)
      expect(currentExecute).toHaveBeenCalledOnce()
      expect(currentExecute.mock.contexts[0]).toBe(currentScheduler)
      expect(oldScheduler).not.toHaveBeenCalled()
    } finally {
      oldScheduler.mockRestore()
      currentExecute.mockRestore()
    }
    const loaded = { ...game.serialize(), currentDayIndex: 7 }
    game.restore(loaded)
    expect(game.world).not.toBe(loaded)
    expect(game.world.companies).not.toBe(loaded.companies)
    expect(game.calendar).toBe(calendar)
    expect(calendar.getSpeed()).toBe('normal')
    expect(calendar.currentDayIndex).toBe(7)
    expect(execute(game.world, 8).currentDayIndex).toBe(8)
  })

  it('preserves live world and service assignment compatibility in intent mode', () => {
    const intent = new GameWorld(17, undefined, { pricingModel: 'intent' })
    const replacement = new GameWorld(23, undefined, { pricingModel: 'intent' })
    const state = replacement.world
    intent.world = state
    intent.finance = replacement.finance
    expect(intent.world).toBe(state)
    expect(intent.finance).toBe(replacement.finance)
    intent.world.events = []
    expect(intent.world.events).toBe(state.events)
    const budget = budgetWorld()
    expect(() => { budget.finance = replacement.finance }).toThrow('BUDGET_SERVICE_REPLACEMENT')
    budget.world = state
    expect(budget.world).toBe(state)
  })

  it('keeps edits to budget serialized companies, transactions and indexes outside the runtime', () => {
    const game = budgetWorld()
    const company = game.createCompany({ name: '快照工作室', cityId: 'san_francisco' })
    const original = game.serialize()
    const modified = game.serialize()
    modified.companies[0]!.name = '外部编辑'
    modified.companies.push({ ...modified.companies[0]!, id: 'external-company' })
    modified.transactions[0]!.description = '外部编辑'
    modified.rec04RecruitingGuardByCompany![company.id] = {
      state: 'eligible', projectId: null, seedKey: 'external-project', requiredDisciplines: [], supplementSequence: 0,
    }
    modified.rec03Requests!.push({ key: 'external-project', value: {} })
    expect(game.world.companies).toHaveLength(1)
    expect(game.world.companies[0]!.name).toBe(company.name)
    expect(game.finance.getAllTransactions()).toEqual(original.transactions)
    expect(game.serialize()).toEqual(original)
    const restored = budgetWorld()
    restored.restore(original)
    game.advanceSimulation(1)
    restored.advanceSimulation(1)
    expect(game.serialize()).toEqual(restored.serialize())
  })

  it('preserves the committed root when cold restore cannot replay the ledger', () => {
    const game = budgetWorld()
    game.createCompany({ name: '存档事务', cityId: 'san_francisco' })
    game.advanceSimulation(1)
    const host = game['runtimeRoot']!
    const committed = host.read()
    const calendar = game.calendar
    const ledger = game.finance.getLedger()
    const before = structuredClone(game.serialize())
    const invalid = { ...before, currentDayIndex: 9, transactions: [
      { ...before.transactions[0]!, amountCents: Number.NaN },
    ] }
    expect(() => game.restore(invalid)).toThrow()
    expect(host.read()).toBe(committed)
    expect(game.calendar).toBe(calendar)
    expect(game.finance.getLedger()).toBe(ledger)
    expect(game.serialize()).toEqual(before)
    game.restore({ ...before, currentDayIndex: 9 })
    expect(host.read()).not.toBe(committed)
    expect(calendar.currentDayIndex).toBe(9)
  })

  it('uses the currently committed ledger for immediate personnel writes after a day commits', () => {
    const game = budgetWorld()
    game.createCompany({ name: '共享账本', cityId: 'san_francisco' })
    const previousLedger = game.finance.getLedger()
    game.advanceSimulation(1)
    const ledger = game.finance.getLedger()
    expect(ledger).not.toBe(previousLedger)
    const post = vi.spyOn(ledger, 'postTransaction').mockReturnValue({
      success: false, errorCode: 'FIN_TEST_FAILURE', errorMessage: 'forced failure',
    })
    try {
      const result = game.hireEmployee({ name: '开发者', role: 'programmer', skillLevel: 3, salaryMonthlyCents: 50_000 })
      expect(result.success).toBe(false)
      expect(post).toHaveBeenCalledOnce()
      expect(game.world.employees).toHaveLength(0)
      expect(game.employees.listAll()).toHaveLength(0)
    } finally {
      post.mockRestore()
    }
  })

  it('forks service lists without merging entries that only share an id', () => {
    const game = budgetWorld()
    const sharedProject = makeProject({ id: 'shared-project' })
    const worldProject = makeProject({ id: 'duplicate-project' })
    const serviceProject = { ...worldProject, name: '服务项目' }
    const sharedEmployee = makeEmployee({ id: 'shared-employee' })
    const worldEmployee = makeEmployee({ id: 'duplicate-employee' })
    const serviceEmployee = { ...worldEmployee, name: '服务员工' }
    game.world.projects = [sharedProject, worldProject]
    game.world.employees = [sharedEmployee, worldEmployee]
    game.projects.reset([sharedProject, serviceProject])
    game.employees.reset([sharedEmployee, serviceEmployee])
    const runtime = game['runtimeRoot']!
    const deps = game.sales['deps']
    expect(deps.projectCreationIndexById).toBe(game['projectCreationIndexById'])
    expect(deps.finance).toBeUndefined()
    expect(game.scheduler['deps']).toBeUndefined()
    expect(Reflect.set(game.sales, 'deps', { finance: runtime.read().finance })).toBe(false)
    expect(Reflect.set(game.scheduler, 'unknown', () => undefined)).toBe(false)
    const fork = GameWorld['forkRuntime'](runtime.read())
    const [sharedDraftProject, separateDraftProject] = fork.projects.listAll()
    const [sharedDraftEmployee, separateDraftEmployee] = fork.employees.listAll()
    expect(sharedDraftProject).toBe(fork.world.projects[0])
    expect(sharedDraftProject).not.toBe(sharedProject)
    expect(separateDraftProject).toEqual(serviceProject)
    expect(separateDraftProject).not.toBe(serviceProject)
    expect(separateDraftProject).not.toBe(fork.world.projects[1])
    expect(sharedDraftEmployee).toBe(fork.world.employees[0])
    expect(sharedDraftEmployee).not.toBe(sharedEmployee)
    expect(separateDraftEmployee).toEqual(serviceEmployee)
    expect(separateDraftEmployee).not.toBe(serviceEmployee)
    expect(separateDraftEmployee).not.toBe(fork.world.employees[1])
  })

  it('does not publish a draft when validation fails', () => {
    const committed = { day: 0 }
    const runtime = new GameWorldRuntime(committed)
    expect(() => runtime.run(
      (base) => ({ ...base }),
      (draft) => { draft.day = 1 },
      () => { throw new Error('invalid draft') },
    )).toThrow('invalid draft')
    expect(runtime.read()).toBe(committed)
    expect(runtime.isLocked()).toBe(false)
  })

  it('rejects a stale expected root without changing the published value', () => {
    const initial = { day: 0 }
    const current = { day: 1 }
    const runtime = new GameWorldRuntime(initial)
    runtime.compareAndSwap(initial, current)
    expect(() => runtime.compareAndSwap(initial, { day: 2 })).toThrow('BUDGET_DAY_BASE_CHANGED')
    expect(runtime.read()).toBe(current)
  })
})
