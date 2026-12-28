import React from 'react'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { describe, expect, it, vi, beforeEach } from 'vitest'
import { CreateCompany } from '@app/create-company'
import { useGameStore } from '@ui/state/game-store'
import { formatDay } from '@i18n'
import { TUNING } from '@content/tuning'
import { OPENING_DAY } from '@content/opening-scenarios'

/**
 * P-01 创建公司验收（批次 07A）：
 * A-1 期初现金展示恒等账本期初交易 12_000_000 cents（INV-1 UI 抽查）
 * A-2 页面 DOM 无 $50,000/5_000_000 字面量（grep 断言）
 * A-3 无难度控件（DOM 断言）
 * 附加：1980 年创业日期、覆盖警告及简洁开局说明
 */

const realTuningCash = TUNING.company.startingCashCents

describe('P-01 创建公司页（create-company.tsx 改造）', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  function mockStore(hasSave: boolean) {
    const getHasSave = vi.fn().mockResolvedValue(hasSave)
    const init = vi.fn()
    const createCompany = vi.fn()
    // zustand：直接 patch store 的 action 字段（hook 订阅同一 state）
    useGameStore.setState({ getHasSave, init, createCompany } as never)
    return { getHasSave, init, createCompany }
  }

  it('A-1：固定条件摘要显示初始资金 = TUNING startingCashCents（12_000_000 cents = $120,000）', () => {
    mockStore(false)
    const { container } = render(<CreateCompany />)
    const text = container.textContent ?? ''
    expect(realTuningCash).toBe(12_000_000)
    expect(text).toContain('初始资金')
    expect(text).toContain('$120,000')
  })

  it('A-2：DOM 无 $50,000 / 5_000_000 遗留硬编码字面量', () => {
    mockStore(false)
    const { container } = render(<CreateCompany />)
    const html = container.innerHTML
    expect(html).not.toContain('$50,000')
    expect(html).not.toContain('5_000_000')
    expect(html).not.toContain('5000000')
  })

  it('仅列出 1980 年开放的起步市场', () => {
    mockStore(false)
    const { container } = render(<CreateCompany />)
    const market = screen.getByRole('combobox', { name: '起步市场' }) as HTMLSelectElement
    expect(Array.from(market.options).map(option => option.value)).toEqual(['north_america', 'western_europe', 'japan', 'rest_of_world'])
    expect(container.textContent).not.toContain('难度')
  })

  it('起始日期与模拟统一为 1980-01-01', () => {
    mockStore(false)
    const { container } = render(<CreateCompany />)
    const text = container.textContent ?? ''
    expect(text).toContain(formatDay(OPENING_DAY, OPENING_DAY))
    expect(formatDay(OPENING_DAY, OPENING_DAY)).toBe('1980-01-01 (Day 0)')
    expect(text).not.toContain('1978')
  })

  it('简明开局说明与企业身份匹配', () => {
    mockStore(false)
    const { container } = render(<CreateCompany />)
    const text = container.textContent ?? ''
    expect(text).toContain('选择发行平台与目标用户')
    expect(text).not.toContain('你拥有什么')
    fireEvent.click(screen.getByTestId('engine-founder'))
    expect(screen.getByTestId('p01-guide').textContent).toContain('查看同行需求')
  })

  it('已有存档：覆盖警告确认（M-03 禁态），确认前提交禁用', async () => {
    mockStore(true)
    const { container } = render(<CreateCompany />)
    await waitFor(() => expect(container.querySelector('[data-testid="overwrite-warning"]')).not.toBeNull())
    const submit = screen.getByRole('button', { name: /2026-01-05|开始|Start/ }) as HTMLButtonElement
    expect(submit.disabled).toBe(true)
    fireEvent.click(container.querySelector('[data-testid="overwrite-confirm"]')!)
    expect((container.querySelector('button[type="submit"], .btn[type="submit"], form button') as HTMLButtonElement).disabled).toBe(false)
  })

  it('无存档：直接可提交，提交走 init + createCompany（原子动作）', async () => {
    const { init, createCompany } = mockStore(false)
    render(<CreateCompany />)
    await waitFor(() => expect(screen.queryByTestId('overwrite-warning')).toBeNull())
    fireEvent.change(screen.getByPlaceholderText('My Game Studio'), { target: { value: 'Acme' } })
    fireEvent.change(screen.getByRole('combobox', { name: '起步市场' }), { target: { value: 'japan' } })
    fireEvent.submit(screen.getByRole('button', { name: /开始|Start/ }).closest('form')!)
    expect(init).toHaveBeenCalledWith(42, OPENING_DAY)
    expect(createCompany).toHaveBeenCalledWith('Acme', 'san_francisco', 'japan', 'founder')
  })

  it('名称为空：行内红字 error.requiredField，不产生半成品实体', async () => {
    const { init, createCompany } = mockStore(false)
    render(<CreateCompany />)
    fireEvent.submit(screen.getByRole('button', { name: /开始|Start/ }).closest('form')!)
    expect(screen.getByText('必填字段缺失')).toBeTruthy()
    expect(init).not.toHaveBeenCalled()
    expect(createCompany).not.toHaveBeenCalled()
  })
})
