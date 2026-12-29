import React from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Employees } from '@ui/pages/employees'
import { OrganizationDesk } from '@ui/pages/organization'
import { useGameStore } from '@ui/state/game-store'
import { createGameWorld } from '@application/factories/create-game-world'
import { OPENING_DAY } from '@content/opening-scenarios'
import { configure, runOffice } from '@content/office'
import { standard, quoteConsole } from '@content/console-design'
import { ventures } from '@content/industry-network'

describe('P2-1 员工成长上 UI 与托管受阻诚实呈现', () => {
  it('真实 level_up 事件显示在员工行；无事件者如实显示尚无成长记录', () => {
    const gw = createGameWorld(42, { startDay: OPENING_DAY })
    const company = gw.createCompany({ name: '成长工作室', cityId: 'san_francisco', startingMarketId: 'north_america', openingScenario: 'rescue' })
    const first = gw.hireEmployee({ name: '甲', role: 'designer', skillLevel: 2, salaryMonthlyCents: 200_000 }).result!
    const employment = gw.personnel.getEmployment(first.id)!
    // 初始技能档 2 → expCap[2]=30，每次 WP +0.1，需 300 次升级到 3 档
    let leveledUp = false
    for (let i = 0; i < 310; i++) {
      if (gw.personnel.recordWorkPackageCompletion(employment.employmentId, 'design', OPENING_DAY + 20 + i).value?.leveledUp) {
        leveledUp = true
        break
      }
    }
    expect(leveledUp).toBe(true)
    // 生产中由 GameWorld.withPersonnel 在命令结束提交切片；此处直接调服务后手动回写事件切片
    gw.world.personEvents = gw.personnel.toSlice().personEvents
    const events = gw.world.personEvents ?? []
    expect(events.some(e => e.kind === 'level_up' && gw.personnel.employmentOfPerson(e.personId)?.employmentId === first.id)).toBe(true)
    expect(company.id).toBeTruthy()
    expect(first.id).toBeTruthy()

    useGameStore.setState({ game: gw } as never)
    useGameStore.getState().refresh()
    const { rerender } = render(<Employees />)
    expect(screen.getByTestId('growth-events').textContent).toContain('升至 3 档 · 设计')
    expect(document.body.textContent).not.toContain('成长记录待接线')
    // 无事件时如实降级，不伪造
    gw.world.personEvents = []
    rerender(<Employees />)
    expect(screen.getByTestId('growth-events').textContent).toContain('暂无成长记录')
  })

  it('托管受阻时写下真实 blocked 原因，不误报执行成功', () => {
    const gw = createGameWorld(42, { startDay: OPENING_DAY })
    const c = gw.createCompany({ name: '托管工作室', cityId: 'san_francisco', startingMarketId: 'north_america', openingScenario: 'founder', founder: 'hardware', organizationRules: true })
    expect(gw.industryOrder({ kind: 'hardware', action: 'start', name: '朝阳', design: standard, price: Math.round(quoteConsole(gw.calendar.currentDayIndex, standard).price) }).success).toBe(true)
    gw.advanceSimulation(ventures(c)[0]!.ready - gw.calendar.currentDayIndex)
    const now = gw.getPlayerCompany()!
    expect(gw.industryOrder({ kind: 'hardware', action: 'produce', batch: 50, id: ventures(now)[0]!.id }).success).toBe(true)
    expect(configure(now, gw.calendar.currentDayIndex, 'hardware', true, 0, 0, true)).toBe(true)
    const rule = now.office!.rules[0]!
    runOffice(gw, now, rule.next)
    expect(rule.blocked).toContain('本期额度不足')
    expect(rule.status).toBe(rule.blocked)
    expect(rule.count).toBe(0)
    expect(rule.periods?.[0]?.blocked).toBeGreaterThan(0)
    expect(now.office!.log.some(entry => entry.ok && entry.day === rule.next)).toBe(false)
  })

  it('部门缺员可一键自动补齐，补不齐时如实提示', () => {
    const gw = createGameWorld(42, { startDay: OPENING_DAY })
    const c = gw.createCompany({ name: '补位工作室', cityId: 'san_francisco', startingMarketId: 'north_america', openingScenario: 'rescue', organizationRules: true })
    c.organization!.stage = 2
    c.organization!.departments.push({ id: 'd1', type: 'game_production', leader: 'founder', members: ['已离职员工'], created: gw.calendar.currentDayIndex })
    const emp = gw.hireEmployee({ name: '设计师', role: 'designer', skillLevel: 2, salaryMonthlyCents: 150_000 }).result!

    useGameStore.setState({ game: gw } as never)
    useGameStore.getState().refresh()
    render(<OrganizationDesk go={() => {}} />)
    expect(screen.getByTestId('autofill-vacancies')).toBeTruthy()
    fireEvent.click(screen.getByTestId('autofill-vacancies'))
    const dept = c.organization!.departments.find(d => d.id === 'd1')!
    expect(dept.members[0]).toBe(emp.id)
    expect(screen.getByRole('status').textContent).toContain('已自动补齐 1 个部门')
  })
})
