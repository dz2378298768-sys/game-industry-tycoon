import { describe, expect, it } from 'vitest'
import { createGameWorld } from '@application/factories/create-game-world'
import { OPENING_DAY } from '@content/opening-scenarios'
import { defaultDesignOptions } from '@content/release-design'
import { parseSave } from '@infrastructure/storage/save-schema'
import { useGameStore } from '@ui/state/game-store'

const modernBase = {
  name: '现代作品', genreId: 'action', themeId: 'robots',
  fixedDevelopmentCosts: true, designOptionIds: defaultDesignOptions(),
  founderLed: true, hrb: 0.45, budgetCapacityCents: 200_000,
  targetPlatformIds: ['arcade_classic'], audienceSegmentIds: ['arcade_enthusiasts'],
}

describe('P0-7 旧路径边界：新档统一现代路径，旧档仍可读可继续', () => {
  it('新档拒绝旧创建与旧预算命令，现代项目只走 projectWork + developmentPlan', () => {
    const gw = createGameWorld(77, { startDay: OPENING_DAY })
    const owner = gw.createCompany({ name: '新工作室', cityId: 'san_francisco', startingMarketId: 'north_america', openingScenario: 'founder' })
    // 新档在 UI 门面层拒绝旧向导立项；领域 createProject 仍作为现代立项的内部载体复用
    useGameStore.setState({ game: gw } as never)
    useGameStore.getState().refresh()
    const legacy = useGameStore.getState().createProject({
      name: '旧口径立项', genreId: 'action', budgetTotalCapCents: 500_000,
      plannedLaunchDay: gw.calendar.currentDayIndex + 60,
    })
    expect(legacy.error).toContain('现代创作工作台')

    const modern = gw.createExecutionProject({ ...modernBase, name: '现代立项' })
    expect(modern.success).toBe(true)
    const project = gw.world.projects.find(p => p.id === modern.result!.projectId)!
    expect(project.developmentPlan).toBeDefined()
    expect(project.companyId).toBe(owner.id)

    expect(gw.topUpBudget({ projectId: project.id, amountCents: 10_000, reason: '旧追加', seq: 1 }).errorCode).toBe('PRJ_FIXED_DEVELOPMENT_COST')
    expect(gw.descopeProject(project.id, 0.2).errorCode).toBe('PRJ_FIXED_DEVELOPMENT_COST')
    expect(gw.delayLaunch(project.id, 30).errorCode).toBe('PRJ_FIXED_DEVELOPMENT_COST')
  })

  it('旧档项目仍可创建、追加、砍范围、延期并保存恢复', () => {
    const gw = createGameWorld(77, { startDay: OPENING_DAY })
    const owner = gw.createCompany({ name: '早期存档工作室', cityId: 'san_francisco', startingMarketId: 'north_america' })
    expect(owner.openingScenario).toBeUndefined()
    const legacy = gw.createProject({
      name: '旧档续作', genreId: 'action', budgetTotalCapCents: 500_000,
      plannedLaunchDay: gw.calendar.currentDayIndex + 60,
    })
    expect(legacy.success).toBe(true)
    const project = legacy.result!
    expect(project.developmentPlan).toBeUndefined()

    expect(gw.topUpBudget({ projectId: project.id, amountCents: 10_000, reason: '补预算', seq: 1 }).success).toBe(true)
    expect(gw.descopeProject(project.id, 0.2).success).toBe(true)
    expect(gw.delayLaunch(project.id, 30).success).toBe(true)

    const saved = parseSave(JSON.parse(JSON.stringify(gw.serialize())))
    if (!saved.ok) throw Error(saved.errorMessage)
    const loaded = createGameWorld(77)
    loaded.restore(saved.state)
    expect(loaded.world.projects.find(p => p.id === project.id)?.scopeCutRatio).toBeCloseTo(0.2, 5)
  })
})
