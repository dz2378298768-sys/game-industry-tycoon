import { describe, expect, it } from 'vitest'
import { createGameWorld } from '@application/factories/create-game-world'
import { useGameStore } from '@ui/state/game-store'

describe('快进中的发售决策', () => {
  it('到达发售日期即暂停，再次快进不会在同一节点重复暂停', () => {
    const world = createGameWorld(42)
    world.createCompany({ name: 'Test Studio', cityId: 'san_francisco' })
    const outcome = world.createProject({
      name: 'Ready project',
      genreId: 'action',
      budgetTotalCapCents: 2_000_000,
      plannedLaunchDay: 3,
    })
    expect(outcome.success).toBe(true)
    const project = world.world.projects.find(p => p.id === outcome.result?.id)!
    // 此用例只隔离检验日历边界，研发与交付由其他流程覆盖。
    project.phase = 'READY_TO_LAUNCH'
    useGameStore.setState({ game: world })
    const store = useGameStore.getState()
    store.refresh()
    store.setSpeed('fast')

    store.advanceDays(30)

    expect(world.calendar.currentDayIndex).toBe(3)
    expect(useGameStore.getState().speed).toBe('paused')

    store.setSpeed('fast')
    store.advanceDays(2)
    expect(world.calendar.currentDayIndex).toBe(5)
    expect(useGameStore.getState().speed).toBe('fast')
  })
})
