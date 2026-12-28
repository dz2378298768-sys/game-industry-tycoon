import { describe, expect, it } from 'vitest'
import { createGameWorld } from '@application/factories/create-game-world'
import { createLoanPlan } from '@domain/value-objects/game-loan'
import { gregorianToDayIndex } from '@domain/value-objects/day-index'
import { parseSave } from '@infrastructure/storage/save-schema'

describe('小额贷款', () => {
  it('跨月限在有效日期内，分期金额精确加总到本息', () => {
    const quote = createLoanPlan('quote', gregorianToDayIndex(1972, 1, 31), 500_000, 0.06, 6)
    expect(quote.installments[0]?.dueDay).toBe(gregorianToDayIndex(1972, 2, 29))
    expect(quote.installments[1]?.dueDay).toBe(gregorianToDayIndex(1972, 3, 31))
    expect(quote.installments.reduce((sum, row) => sum + row.amountCents, 0)).toBe(530_000)
  })

  it('贷款入账、预测计入应付，读档后每期只扣一次', () => {
    const world = createGameWorld(42)
    const company = world.createCompany({ name: '贷款试玩', cityId: 'san_francisco' })
    const openingCash = world.finance.getCashBalance(company.id)
    expect(world.takeSmallLoan(123)).toMatchObject({ success: false, errorCode: 'LOAN_INVALID_AMOUNT' })
    const result = world.takeSmallLoan(500_000)
    expect(result.success).toBe(true)
    const loan = result.result!
    expect(world.finance.getCashBalance(company.id)).toBe(openingCash + 500_000)
    expect(world.takeSmallLoan(500_000)).toMatchObject({ success: false, errorCode: 'LOAN_ALREADY_ACTIVE' })
    const first = loan.installments[0]!
    expect(world.getFinancialOverview()?.availableCashCents).toBe(openingCash + 500_000 - first.amountCents)
    expect(world.getCashForecast()?.projectedOutflows.find(row => row.month === '1970-02')?.amountCents).toBe(first.amountCents)

    const saved = parseSave(JSON.parse(JSON.stringify(world.serialize())))
    if (!saved.ok) throw new Error(saved.errorMessage)
    const restored = createGameWorld(42)
    restored.restore(saved.state)
    expect(restored.getPlayerCompany()?.loan).toEqual(loan)
    restored.advanceSimulation(first.dueDay + 1)
    const repayments = restored.finance.getTransactionsByCompany(company.id).filter(tx => tx.category === 'loan_repayment')
    expect(repayments).toHaveLength(1)
    expect(repayments[0]).toMatchObject({ day: first.dueDay, amountCents: -first.amountCents })
    expect(restored.getPlayerCompany()?.loan?.installments[0]?.paidDay).toBe(first.dueDay)
    expect(restored.getPlayerCompany()?.cashBalanceCents).toBe(restored.finance.getCashBalance(company.id))
  })
})
