import { describe, it, expect } from 'vitest'
import { GameWorld } from '@application/mediators/game-world'

/**
 * BATCH-P2-005 员工全员参与：验收口径见该批次 §7。
 * 这里覆盖「不用分配就有产能」「新人自动进队」「终态不补」「旧存档自愈」四条。
 */
function boot() {
  const gw = new GameWorld(2026)
  gw.createCompany({ name: 'Auto Staffing Studio', cityId: 'san_francisco' })
  return gw
}

function createGame(gw: GameWorld, name = 'Game') {
  return gw.createProject({
    name,
    genreId: 'action',
    budgetTotalCapCents: 3_000_000,
    plannedLaunchDay: 200,
  })
}

describe('BATCH-P2-005 员工全员参与', () => {
  it('创建项目即带入全部在职员工，比例一律 100%', () => {
    const gw = boot()
    gw.hireEmployee({ name: '设计师', role: 'designer', skillLevel: 3, salaryMonthlyCents: 100_000 })
    gw.hireEmployee({ name: '程序员', role: 'programmer', skillLevel: 3, salaryMonthlyCents: 100_000 })

    const created = createGame(gw)
    expect(created.success).toBe(true)
    const project = created.result!
    expect(project.teamAssignments).toHaveLength(2)
    expect(project.teamAssignments.every((a) => a.allocationRatio === 1)).toBe(true)
  })

  it('项目建好后再招人，次日自动进队，不需要任何分配操作', () => {
    const gw = boot()
    gw.hireEmployee({ name: '设计师', role: 'designer', skillLevel: 3, salaryMonthlyCents: 100_000 })
    const created = createGame(gw)
    const projectId = created.result!.id
    expect(gw.world.projects.find((p) => p.id === projectId)!.teamAssignments).toHaveLength(1)

    gw.hireEmployee({ name: '程序员', role: 'programmer', skillLevel: 3, salaryMonthlyCents: 100_000 })
    gw.advanceSimulation(1)

    expect(gw.world.projects.find((p) => p.id === projectId)!.teamAssignments).toHaveLength(2)
  })

  it('不调用 assign 也能推进研发', () => {
    const gw = boot()
    gw.hireEmployee({ name: '设计师', role: 'designer', skillLevel: 5, salaryMonthlyCents: 100_000 })
    const created = createGame(gw)
    const projectId = created.result!.id
    // CONCEPT / PRE_PRODUCTION 不产出，进入 PRODUCTION 才有工作点
    expect(gw.advanceProjectPhase(projectId).success).toBe(true)
    expect(gw.advanceProjectPhase(projectId).success).toBe(true)
    const before = { ...gw.world.projects.find((p) => p.id === projectId)!.workRemainingByDiscipline }

    gw.advanceSimulation(10)

    const after = gw.world.projects.find((p) => p.id === projectId)!.workRemainingByDiscipline
    const spent = Object.entries(before).reduce((sum, [discipline, value]) => sum + (value - after[discipline as keyof typeof after]), 0)
    expect(spent).toBeGreaterThan(0)
  })

  it('终态项目不会被补齐', () => {
    const gw = boot()
    gw.hireEmployee({ name: '设计师', role: 'designer', skillLevel: 3, salaryMonthlyCents: 100_000 })
    const created = createGame(gw)
    const projectId = created.result!.id
    expect(gw.cancelProject(projectId).success).toBe(true)

    gw.advanceSimulation(1)

    expect(gw.world.projects.find((p) => p.id === projectId)!.teamAssignments).toHaveLength(0)
  })

  it('旧存档团队为空时，推进一天即自愈', () => {
    const gw = boot()
    gw.hireEmployee({ name: '设计师', role: 'designer', skillLevel: 3, salaryMonthlyCents: 100_000 })
    const created = createGame(gw)
    const projectId = created.result!.id

    // 模拟旧存档：名单被清空但项目仍在进行
    gw.world.projects = gw.world.projects.map((p) => (p.id === projectId ? { ...p, teamAssignments: [] } : p))
    expect(gw.world.projects.find((p) => p.id === projectId)!.teamAssignments).toHaveLength(0)

    gw.advanceSimulation(1)

    expect(gw.world.projects.find((p) => p.id === projectId)!.teamAssignments).toHaveLength(1)
  })

  it('AI 公司与玩家同规则：在研项目的团队也会被补齐', () => {
    const gw = boot()
    const hired = gw.hireEmployee({ name: 'AI 美术', role: 'artist', skillLevel: 3, salaryMonthlyCents: 100_000 })
    expect(hired.success).toBe(true)
    const created = createGame(gw)
    const projectId = created.result!.id
    // 把公司标记为非玩家（AI）并清空团队：模拟 AI 中途招到人但尚未分团队
    const playerId = gw.world.companies.find((c) => c.isPlayer)!.id
    gw.world.companies = gw.world.companies.map((c) => (c.id === playerId ? { ...c, isPlayer: false } : c))
    gw.world.projects = gw.world.projects.map((p) =>
      p.id === projectId ? { ...p, teamAssignments: [] } : p,
    )

    gw.advanceSimulation(1)

    const project = gw.world.projects.find((p) => p.id === projectId)!
    expect(project.teamAssignments).toHaveLength(1)
    expect(project.teamAssignments[0]!.allocationRatio).toBe(1)
  })

  it('进行中项目存在时，第二个项目被拒绝；到了终态后可再建', () => {
    const gw = boot()
    const first = createGame(gw, 'First')
    expect(first.success).toBe(true)

    const blocked = createGame(gw, 'Second')
    expect(blocked.success).toBe(false)
    expect(blocked.errorCode).toBe('PRJ_ONE_AT_A_TIME')

    expect(gw.cancelProject(first.result!.id).success).toBe(true)
    const third = createGame(gw, 'Third')
    expect(third.success).toBe(true)
  })
})
