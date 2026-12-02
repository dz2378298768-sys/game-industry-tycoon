import { afterEach, describe, expect, it, vi } from 'vitest'
import { createGameWorld } from '@application/factories/create-game-world'
import { FinanceService } from '@simulation/services/finance-service'
import { setBudgetDayTestHooks } from '@application/mediators/game-world-runtime'
import * as marketContent from '@content/c1-content'
import * as population from '@content/segment-population'
import { makeRefundBatchId, refundBatchIdempotencyKey } from '@domain/entities/refund-batch'
import { makeSalesRecordId } from '@domain/entities/sales-record'
import { makeProject } from '../../__tests__/helpers'
import { FIXTURE, makeSalesProduct, makeSalesWorld } from './sales-fixtures'

function createBudgetFixture() {
  const saleId = makeSalesRecordId(FIXTURE.productId, 1, FIXTURE.marketId, FIXTURE.platformId)
  const batchId = makeRefundBatchId(FIXTURE.productId, 1, 2, 1)
  const product = makeSalesProduct({
    launchPriceCents: 10,
    salesByPeriod: [{
      id: saleId, productId: FIXTURE.productId, dayIndex: 1,
      marketId: FIXTURE.marketId, platformId: FIXTURE.platformId,
      grossUnits: 4, unitPriceAtSaleCents: 10, grossRevenueCents: 40, platformFeeCents: 0,
      netSalesRevenueCents: 40, estimatedRefundUnits: 0, actualRefundUnits: 0,
    }],
  })
  const state = makeSalesWorld([product], {
    currentDayIndex: 1,
    employees: [],
    projects: [makeProject({ id: FIXTURE.projectId, phase: 'LAUNCHED', teamAssignments: [] })],
    refundBatches: [{
      id: batchId, idempotencyKey: refundBatchIdempotencyKey(batchId), productId: product.id,
      salesRecordId: saleId, marketId: FIXTURE.marketId, platformId: FIXTURE.platformId,
      saleDayIndex: 1, refundDayIndex: 2, status: 'pending', source: 'player_request',
      firstRefundRequestId: 'runtime-refund', refundedUnits: 1, refundAmountCents: 10,
    }],
  })
  const game = createGameWorld(state.saveSeed, { pricingModel: 'budget' })
  game.restore(state)
  const ledger = game.finance.getLedger()
  const previousSale = game.finance.postTransaction({
    idempotencyKey: 'runtime-old-sale', companyId: FIXTURE.companyId, day: 1,
    category: 'sales_revenue', amountCents: 40, description: '既有销售', referenceId: product.id,
  })
  expect(previousSale.success).toBe(true)
  game.finance.syncCash(game.world.companies[0]!)
  return { game, ledger, previousSale: previousSale.result! }
}

afterEach(() => vi.restoreAllMocks())

describe('预算日原子边界', () => {
  it('生产日结已入账的到期退款和后置旧账冲销均随失败丢弃，重试只入账一次', () => {
    vi.spyOn(marketContent, 'buildDemandScopesForDay').mockReturnValue([])
    const { game, ledger, previousSale } = createBudgetFixture()
    const committed = game.world
    const original = structuredClone(game.serialize())
    const reversalKey = 'test-reversal'
    const failure = new Error('退款与旧交易冲销后故障')
    setBudgetDayTestHooks(game, {
      afterScheduler(draft, finance) {
        expect(draft.refundBatches[0]?.status).toBe('posted')
        expect(finance.getAllTransactions().at(-1)?.category).toBe('customer_refund')
        const reversal = finance.reverseTransaction(previousSale.id, '运行时故障注入', reversalKey)
        expect(reversal.success).toBe(true)
        const draftLedger = finance.getLedger()
        expect(draftLedger.getTransactionById(previousSale.id)).toMatchObject({
          status: 'reversed', reversedBy: reversal.result!.id,
        })
        expect(draftLedger.getTransactionByKeyInCompany(FIXTURE.companyId, reversalKey)).toMatchObject({
          transactionId: reversal.result!.id, reversalOf: previousSale.id,
        })
        expect(game.world).toBe(committed)
        expect(game.finance.getLedger()).toBe(ledger)
        expect(game.finance.hasTransaction(reversalKey, FIXTURE.companyId)).toBe(false)
        expect(game.calendar.currentDayIndex).toBe(1)
        expect(game.serialize()).toEqual(original)
        throw failure
      },
    })
    expect(() => game.advanceSimulation(1)).toThrow(failure)
    expect(game.serialize()).toEqual(original)
    expect(ledger.getTransactionById(previousSale.id)?.status).toBe('posted')
    setBudgetDayTestHooks(game)
    game.advanceSimulation(1)
    expect(game.world.refundBatches[0]?.status).toBe('posted')
    expect(game.finance.getAllTransactions().filter(({ category }) => category === 'customer_refund')).toHaveLength(1)
    expect(game.finance.hasTransaction(reversalKey, FIXTURE.companyId)).toBe(false)
  })

  it.each([false, true])('非空生产销售批拒账丢弃当天全部分支状态，重试产生正常销量（热摘要=%s）', (warm) => {
    vi.spyOn(marketContent, 'buildDemandScopesForDay').mockReturnValue([{
      marketId: FIXTURE.marketId, platformId: FIXTURE.platformId, segmentId: FIXTURE.segmentId,
      installBaseUnits: 26, activityRate: 1, marketShare: 1, segmentShare: 1,
    }])
    vi.spyOn(population, 'segmentPopBudgetCentsPerMonth').mockReturnValue(600)
    const { game } = createBudgetFixture()
    if (warm) game.advanceSimulation(1)
    const feedback = game.world.products[0]!.latestPurchaseConstraintSummary
    if (warm) expect(feedback).toBeDefined()
    else expect(feedback).toBeUndefined()
    const rejectedDay = game.calendar.currentDayIndex + 1
    const beginning = structuredClone(game.serialize())
    const ledger = game.finance.getLedger()
    const rng = game.rng.state()
    const rejectSalesPost = vi.fn(() => '运行时销售拒账')
    const realBulkPost = vi.spyOn(FinanceService.prototype, 'bulkPostTransactions')
    setBudgetDayTestHooks(game, { rejectSalesPost })
    expect(() => game.advanceSimulation(1)).toThrow('SALES_POSTING_FAILED: 运行时销售拒账')
    expect(rejectSalesPost).toHaveBeenCalledOnce()
    const salesBatchCallIndex = realBulkPost.mock.calls.findIndex(([commands]) =>
      commands.some(({ category }) => category === 'sales_revenue' || category === 'platform_fee'))
    expect(salesBatchCallIndex).toBeGreaterThanOrEqual(0)
    expect(realBulkPost.mock.calls[salesBatchCallIndex]![0].every(({ category }) =>
      category === 'sales_revenue' || category === 'platform_fee')).toBe(true)
    expect(realBulkPost.mock.results[salesBatchCallIndex]).toMatchObject({
      type: 'return', value: { success: false, errorMessage: 'amountCents must be non-zero' },
    })
    expect(game.serialize()).toEqual(beginning)
    expect(game.finance.getLedger()).toBe(ledger)
    expect(game.rng.state()).toEqual(rng)
    expect(game.world.products[0]!.latestPurchaseConstraintSummary).toBe(feedback)
    setBudgetDayTestHooks(game)
    game.advanceSimulation(1)
    expect(game.world.products[0]!.salesByPeriod.find((record) => record.dayIndex === rejectedDay)?.grossUnits).toBeGreaterThan(0)
    expect(game.world.products[0]!.latestPurchaseConstraintSummary).not.toBe(feedback)
  })

  it('真实日结完成后现金对齐校验失败不会发布根', () => {
    vi.spyOn(marketContent, 'buildDemandScopesForDay').mockReturnValue([])
    const { game, ledger } = createBudgetFixture()
    const before = structuredClone(game.serialize())
    setBudgetDayTestHooks(game, {
      afterScheduler(draft) {
        expect(draft.refundBatches[0]?.status).toBe('posted')
        const company = draft.companies[0]!
        draft.companies[0] = { ...company, cashBalanceCents: company.cashBalanceCents + 1 }
      },
    })
    expect(() => game.advanceSimulation(1)).toThrow(/cash|FIN_LEDGER_INCONSISTENT/i)
    expect(game.serialize()).toEqual(before)
    expect(game.finance.getLedger()).toBe(ledger)
    setBudgetDayTestHooks(game)
    game.advanceSimulation(1)
    expect(game.calendar.currentDayIndex).toBe(2)
  })
})
