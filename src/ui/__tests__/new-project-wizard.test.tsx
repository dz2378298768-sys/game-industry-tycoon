import React from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import { describe, expect, it, vi, beforeEach } from 'vitest'
import { NewProject } from '@ui/pages/new-project'
import { useGameStore } from '@ui/state/game-store'
import { createGameWorld } from '@application/factories/create-game-world'
import { TUNING } from '@content/tuning'
import { availablePlatforms, availableSegments } from '@content/queries'

/**
 * P-03/P-04 立项两步向导验收（批次 07A）：
 * A-6 步 2 走查（HRB → Budget_cap → 确认成功）
 * A-7 立项后账本交易数不变（红线 R3：承诺不改现金）
 * A-8 Σ project_budget 承诺额 = Budget_cap（TC-22）
 * 第二步按实际可用资金显示预留结果，不显示占位估算与内部工作表。
 * A-39 全页面 grep qualityCeilingBand|质量上限 零命中（U5）
 * A-40 锁定后快照含 targetSegmentClaims、玩法模块、产品名称三输入
 */

describe('P-03/P-04 立项两步向导', () => {
  function boot(bankrupt = false) {
    const gw = createGameWorld(42)
    const company = gw.createCompany({ name: 'Acme', cityId: 'san_francisco' })
    if (bankrupt) (company as unknown as { status: string }).status = 'bankrupt'
    useGameStore.setState({ game: gw } as never)
    useGameStore.getState().refresh()
    return gw
  }

  beforeEach(() => {
    vi.restoreAllMocks()
  })

  function goStep2() {
    render(<NewProject onNavigate={vi.fn()} />)
    expect(screen.getByTestId('wizard-step').textContent).toContain('1')
    fireEvent.change(screen.getByTestId('product-name'), { target: { value: 'Star Quest' } })
    fireEvent.click(screen.getByTestId('segment-multiselect').querySelector('input')!)
    fireEvent.click(screen.getByTestId('lock-snapshot'))
    expect(screen.getByTestId('wizard-step').textContent).toContain('2')
  }

  it('P-03：HRB 两档 radio（0.45 默认 / 0.6），锁定生成快照（A-40）', () => {
    boot()
    render(<NewProject onNavigate={vi.fn()} />)
    expect(TUNING.project.hrbConservativeRatio).toBe(0.45)
    expect(TUNING.project.hrbStandardRatio).toBe(0.6)
    expect((screen.getByRole('radio', { name: /保守.*\$9,000/ }) as HTMLInputElement).checked).toBe(true)
    fireEvent.click(screen.getByRole('radio', { name: /标准.*\$12,000/ }))
    expect(screen.getByTestId('five-elements-summary').textContent).toContain('$12,000')
    fireEvent.change(screen.getByTestId('product-name'), { target: { value: 'Star Quest' } })
    fireEvent.click(screen.getByTestId('segment-multiselect').querySelector('input')!)
    // A-40：五要素摘要含 名称/目标用户/模块组合/方案
    const summary = screen.getByTestId('five-elements-summary').textContent ?? ''
    expect(summary).toContain('Star Quest')
    expect(summary).toContain('目标用户')
    expect(summary).toContain('模块组合')
    expect(screen.getByTestId('release-design-slots').querySelectorAll('select')).toHaveLength(4)
    fireEvent.click(screen.getByTestId('lock-snapshot'))
    expect(screen.getByTestId('wizard-step').textContent).toContain('2')
    expect(screen.getByTestId('budget-cap').textContent).toContain('$12,000')
  })

  it('名称为空禁止锁定（E-EMPTY 逐条报因，R-COM-7）', () => {
    boot()
    render(<NewProject onNavigate={vi.fn()} />)
    fireEvent.click(screen.getByTestId('lock-snapshot'))
    expect(screen.getByTestId('lock-snapshot').getAttribute('aria-disabled')).toBe('true')
    expect(screen.getByTestId('wizard-step').textContent).toContain('1')
  })

  it('八类各自提供设计选项，额外特色增加工作量并写入项目', () => {
    const game = boot()
    render(<NewProject onNavigate={vi.fn()} />)
    const genres = screen.getByRole('combobox', { name: '游戏类型' }) as HTMLSelectElement
    expect(genres.options).toHaveLength(8)
    fireEvent.change(genres, { target: { value: 'puzzle' } })
    const slots = screen.getByTestId('release-design-slots')
    expect(slots.hasAttribute('hidden')).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: '编辑玩法模块' }))
    expect(slots.hasAttribute('hidden')).toBe(false)
    expect(slots.textContent).toContain('空间拼接')
    fireEvent.change(slots.querySelector('#design-innovation')!, { target: { value: 'innovation-advanced' } })
    expect(slots.textContent).toContain('111%')
    const innovation = slots.querySelector<HTMLSelectElement>('#design-innovation')!
    expect(screen.getByTestId('five-elements-summary').textContent).toContain(innovation.selectedOptions[0]!.text)
    fireEvent.click(screen.getByRole('button', { name: '收起编辑' }))
    expect(slots.hasAttribute('hidden')).toBe(true)
    fireEvent.change(screen.getByTestId('product-name'), { target: { value: '拼图' } })
    fireEvent.click(screen.getByTestId('segment-multiselect').querySelector('input')!)
    fireEvent.click(screen.getByTestId('lock-snapshot'))
    fireEvent.click(screen.getByTestId('confirm-create'))
    expect(game.world.projects[0]).toMatchObject({
      genreId: 'puzzle',
      designOptionIds: ['core-basic', 'structure-basic', 'focus-basic', 'innovation-advanced'],
      qualityTargets: { innovation: 68 },
    })
  })

  it('A-6：开发预算联动且可确认立项（HRB 0.45）', () => {
    boot()
    goStep2()
    fireEvent.change(screen.getByTestId('budget-capacity'), { target: { value: '20000' } })
    const cap = screen.getByTestId('budget-cap').textContent ?? ''
    expect(cap).toContain('$9,000')
    expect(screen.getByTestId('confirmed-game-name').textContent).toContain('Star Quest')
    expect(screen.queryByRole('textbox')).toBeNull()
    fireEvent.click(screen.getByTestId('confirm-create'))
    // 立项成功 → project_budget 承诺 Σ = Budget_cap（A-8）
    const gw = useGameStore.getState().game!
    const { dayIndex } = useGameStore.getState()
    expect(gw.world.projects.find(project => project.name === 'Star Quest')).toMatchObject({
      productName: 'Star Quest',
      targetPlatformIds: [availablePlatforms(dayIndex)[0]!.id],
      audienceSegmentIds: [availableSegments(dayIndex)[0]!.id],
    })
    const companyId = gw.getPlayerCompany()!.id
    const sum = gw.finance.getLedger()
      .getCommitments(companyId)
      .filter(c => c.sourceType === 'project_budget')
      .reduce((s, c) => s + c.amountCents, 0)
    expect(sum).toBe(9_000_00)
    expect(useGameStore.getState().monthlySalaryCommitmentCents()).toBeGreaterThanOrEqual(0)
  })

  it('A-7：立项后账本交易数不变（承诺不改现金，红线 R3）', () => {
    const gw = boot()
    const companyId = gw.getPlayerCompany()!.id
    const txCountBefore = gw.finance.getTransactionsByCompany(companyId).length
    goStep2()
    fireEvent.change(screen.getByTestId('budget-capacity'), { target: { value: '20000' } })
    fireEvent.click(screen.getByTestId('confirm-create'))
    const txCountAfter = gw.finance.getTransactionsByCompany(companyId).length
    expect(txCountAfter).toBe(txCountBefore)
  })

  it('团队 0 时显示可用资金和预留结果，不显示占位估算或内部工作表', () => {
    boot()
    goStep2()
    const html = document.body.innerHTML
    expect(html).not.toContain('Infinity')
    expect(screen.queryByTestId('cost-est')).toBeNull()
    expect(screen.queryByTestId('wp-preview')).toBeNull()
    expect(screen.getByTestId('budget-status').textContent).toContain('按实际开支分次扣款')
  })

  it('A-39：全页面无 qualityCeilingBand / 质量上限 字样（U5）', () => {
    boot()
    const { container } = render(<NewProject onNavigate={vi.fn()} />)
    expect(container.textContent).not.toContain('qualityCeilingBand')
    expect(container.textContent).not.toContain('质量上限')
    fireEvent.change(screen.getByTestId('product-name'), { target: { value: 'Star Quest' } })
    fireEvent.click(screen.getByTestId('segment-multiselect').querySelector('input')!)
    fireEvent.click(screen.getByTestId('lock-snapshot'))
    expect(document.body.textContent).not.toContain('qualityCeilingBand')
    expect(document.body.textContent).not.toContain('质量上限')
  })

  it('预算预留超出可用现金时提示资金差额，调低预算后可以确认', () => {
    boot()
    goStep2()
    fireEvent.change(screen.getByTestId('budget-capacity'), { target: { value: '5000000' } })
    expect(screen.getByTestId('budget-status').textContent).toContain('可用资金还差')
    expect((screen.getByTestId('confirm-create') as HTMLButtonElement).disabled).toBe(true)
    fireEvent.change(screen.getByTestId('budget-capacity'), { target: { value: '20000' } })
    expect((screen.getByTestId('confirm-create') as HTMLButtonElement).disabled).toBe(false)
  })

  it('破产禁入（C-3/N-01）：aria-disabled + finance.bankrupt.blocked.create', () => {
    boot(true)
    render(<NewProject onNavigate={vi.fn()} />)
    expect(document.body.textContent).toContain('公司已破产，无法创建新项目')
    const lock = screen.getByTestId('lock-snapshot') as HTMLButtonElement
    expect(lock.disabled).toBe(true)
    expect(lock.getAttribute('aria-disabled')).toBe('true')
  })
})
