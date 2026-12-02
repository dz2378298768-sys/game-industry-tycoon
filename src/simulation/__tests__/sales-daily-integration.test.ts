import { describe, it, expect, vi } from 'vitest'
import { createGameWorld } from '@application/factories/create-game-world'
import { setBudgetDayTestHooks } from '@application/mediators/game-world-runtime'
import { DailyScheduler } from '@simulation/phase/daily-scheduler'
import type { BlueprintDraftInput, GameWorld } from '@application/mediators/game-world'
import * as c1Content from '@content/c1-content'
import * as popContent from '@content/segment-population'
import { TUNING } from '@content/tuning'
import { makeRefundBatchId, refundBatchIdempotencyKey, type RefundBatch } from '@domain/entities/refund-batch'
import { makeSalesRecordId } from '@domain/entities/sales-record'
import { FinanceService } from '@simulation/services/finance-service'
import { MarketSimulationService } from '@simulation/services/market-simulation-service'
import { ProjectService } from '@simulation/services/project-service'
import { RandomService } from '@simulation/services/random-service'
import { compareRefundBatchesForPosting } from '@domain/value-objects/refund-window'
import { parseSave } from '@infrastructure/storage/save-schema'
import type { WorldState } from '@simulation/services/world-state'
import {
  FIXTURE,
  SALES_DAY,
  makeInputProvider,
  makePerMarketProvider,
  makeSalesProduct,
  makeSalesService,
  makeSalesWorld,
  makeStubRng,
} from './sales-fixtures'
import {
  makeCompany,
  makeEmployee,
  makeEmployment,
  makeProject,
  makeWorld,
  seedSalaryCommitment,
} from '../../__tests__/helpers'

/**
 * 观测销售阶段调用时的项目阶段：锁住 D-11「销售先于研发」。
 * 若把销售阶段移到 applyProjectWork 之后，此处会看到 READY_TO_LAUNCH 而变红。
 */
class OrderProbeSales extends MarketSimulationService {
  public observedProjectPhases: string[] = []

  override simulateDailySales(world: WorldState, dayIndex: number): WorldState {
    this.observedProjectPhases.push(...world.projects.map((project) => project.phase))
    return super.simulateDailySales(world, dayIndex)
  }
}

function withCash(state: WorldState, balanceByCompany: Map<string, number>): WorldState {
  return {
    ...state,
    companies: state.companies.map((company) => ({
      ...company,
      cashBalanceCents: balanceByCompany.get(company.id) ?? 0,
    })),
  }
}

function allRecords(world: WorldState) {
  return world.products.flatMap((product) => product.salesByPeriod)
}

function readBudgetSave(world: WorldState): GameWorld {
  const parsed = parseSave(JSON.parse(JSON.stringify(world)))
  if (!parsed.ok) throw new Error(parsed.errorMessage)
  const restored = createGameWorld(parsed.state.saveSeed, { pricingModel: 'budget' })
  restored.restore(parsed.state)
  return restored
}

// 仅对起点后的独立交易 UUID 建立位置别名。业务键、交易顺序和引用原值参与比较。
function assertReplayLedger(expected: GameWorld, actual: GameWorld, persistedTxCount: number) {
  const left = expected.finance.getAllTransactions()
  const right = actual.finance.getAllTransactions()
  expect(right).toHaveLength(left.length)
  expect(right.slice(0, persistedTxCount)).toEqual(left.slice(0, persistedTxCount))
  const actualIds = new Set(right.map((tx) => tx.id))
  expect(actualIds.size).toBe(right.length)
  const transactionAliases = new Map<string, string>()
  for (let i = 0; i < left.length; i++) {
    const a = left[i]!
    const b = right[i]!
    expect(b.idempotencyKey).toBe(a.idempotencyKey)
    expect(b.companyId).toBe(a.companyId)
    expect(b).toEqual({ ...a, id: b.id })
    transactionAliases.set(a.id, b.id)
  }
  for (const [game, transactions] of [[expected, left], [actual, right]] as const) {
    const ledger = game.finance.getLedger()
    for (const tx of transactions) {
      expect(game.finance.getTransactionByKey(tx.idempotencyKey, tx.companyId)).toEqual(tx)
      expect(ledger.getTransactionById(tx.id)).toBe(ledger.getTransactionByKeyInCompany(tx.companyId, tx.idempotencyKey))
    }
  }
  return transactionAliases
}

const REFUND_SALE_DAY = 2
const A_ID = 'popb-prd-0000000000'
const B_ID = 'popb-prd-0000000001'
const OLD_ID = 'old-product'

function refundStartingSave(): WorldState {
  // 固定存档输入中的产品和来源项目。此夹具单独验证到期顺序，预算 ID 的生成另有入口要求。
  const productA = makeSalesProduct({ id: A_ID, sourceProjectId: 'project-a', launchPriceCents: 10, defectLevel: 50 })
  const productB = makeSalesProduct({ id: B_ID, sourceProjectId: 'project-b', launchPriceCents: 10, defectLevel: 90 })
  const oldSale = {
    id: makeSalesRecordId(OLD_ID, 1, FIXTURE.marketId, FIXTURE.platformId),
    productId: OLD_ID, dayIndex: 1, marketId: FIXTURE.marketId, platformId: FIXTURE.platformId,
    grossUnits: 4, unitPriceAtSaleCents: 1, grossRevenueCents: 4, platformFeeCents: 0,
    netSalesRevenueCents: 4, estimatedRefundUnits: 0, actualRefundUnits: 0,
  }
  const oldProduct = makeSalesProduct({ id: OLD_ID, sourceProjectId: 'old-project', status: 'retired', lifecycleStage: 'retired', salesByPeriod: [oldSale] })
  const oldBatches = [10, 2].map((seq): RefundBatch => {
    const refundDay = REFUND_SALE_DAY + TUNING.sales.refundWindowDays
    const id = makeRefundBatchId(OLD_ID, oldSale.dayIndex, refundDay, seq)
    return {
      id, idempotencyKey: refundBatchIdempotencyKey(id), productId: OLD_ID, salesRecordId: oldSale.id,
      marketId: oldSale.marketId, platformId: oldSale.platformId, saleDayIndex: oldSale.dayIndex, refundDayIndex: refundDay,
      status: 'pending', source: 'player_request', firstRefundRequestId: `old-request-${seq}`,
      refundedUnits: 1, refundAmountCents: 1,
    }
  })
  const state = makeSalesWorld([productA, productB, oldProduct], {
    currentDayIndex: REFUND_SALE_DAY - 1,
    employees: [],
    projects: ['project-a', 'project-b', 'old-project'].map((id) => makeProject({ id, phase: 'LAUNCHED', teamAssignments: [] })),
    refundBatches: oldBatches,
  })
  const { finance } = makeSalesService(state)
  expect(finance.postTransaction({
    idempotencyKey: 'old-sales', companyId: FIXTURE.companyId, day: 1,
    category: 'sales_revenue', referenceId: OLD_ID, amountCents: 4, description: '旧档历史销售',
  }).success).toBe(true)
  return withCash({ ...state, transactions: finance.getAllTransactions(), schemaVersion: 3 }, new Map([[FIXTURE.companyId, 4]]))
}

function setRefundOpeningBalance(game: GameWorld) {
  const company = game.world.companies[0]!
  expect(game.finance.postTransaction({
    idempotencyKey: 'refund-fixture-opening-balance', companyId: company.id, day: REFUND_SALE_DAY,
    category: 'advance', amountCents: 100 - game.finance.getCashBalance(company.id), description: '固定到期前现金为 100 美分',
  }, { allowNegativeBalance: true }).success).toBe(true)
  game.finance.syncCash(company)
}

describe('P2-002 预算回放', () => {
  it('A17 冷读退款逐笔余额及 seq，并在真实退款入账后注入旧交易冲销故障', () => {
    // 只固定外部 scope，仍由生产销售计算、生成收据和批次，并由生产日结兑现退款。
    const scopes = vi.spyOn(c1Content, 'buildDemandScopesForDay').mockImplementation(({ dayIndex }) =>
      dayIndex === REFUND_SALE_DAY ? [{
        marketId: FIXTURE.marketId, platformId: FIXTURE.platformId, segmentId: FIXTURE.segmentId,
        installBaseUnits: 26, activityRate: 1, marketShare: 1, segmentShare: 1,
      }] : [])
    const popBudget = vi.spyOn(popContent, 'segmentPopBudgetCentsPerMonth').mockReturnValue(600)
    try {
      const dueDay = REFUND_SALE_DAY + TUNING.sales.refundWindowDays
      const start = refundStartingSave()
      const live = readBudgetSave(start)
      const warmCold = readBudgetSave({ ...start, products: [...start.products].reverse() })
      for (const game of [live, warmCold]) {
        game.advanceSimulation(1)
        setRefundOpeningBalance(game)
        expect(game.world.refundBatches.filter((batch) => batch.source === 'auto_window').map((batch) => ({
          productId: batch.productId, saleDay: batch.saleDayIndex, dueDay: batch.refundDayIndex,
          amount: batch.refundAmountCents, status: batch.status,
        }))).toEqual([
          { productId: A_ID, saleDay: REFUND_SALE_DAY, dueDay, amount: 10, status: 'pending' },
          { productId: B_ID, saleDay: REFUND_SALE_DAY, dueDay, amount: 20, status: 'pending' },
        ])
      }
      // 在退款服务第一次看见这些批次前即送入乱序列表，且两支的排列不同。
      live.world.refundBatches.reverse()
      warmCold.world.refundBatches.push(warmCold.world.refundBatches.shift()!)
      for (let day = REFUND_SALE_DAY + 1; day < dueDay; day++) {
        for (const game of [live, warmCold]) {
          game.advanceSimulation(1)
          expect(game.world.refundBatches.every(({ status }) => status === 'pending')).toBe(true)
          expect(game.finance.getCashBalance(FIXTURE.companyId)).toBe(100)
          expect(game.finance.getAllTransactions().some((tx) => tx.category === 'customer_refund')).toBe(false)
        }
      }
      const cold = readBudgetSave(warmCold.serialize())
      // 冷读重建服务后再次打乱输入，避免只验证存档已带入的排列。
      cold.world.refundBatches.reverse()
      const pending = structuredClone(live.serialize())
      const old = pending.transactions[0]!
      const oldKey = 'injected-old-sale-reversal'
      const rng = live.rng.state()
      setBudgetDayTestHooks(live, {
        afterScheduler: (draftWorld, draftFinance) => {
          expect(draftWorld.refundBatches.every(({ status }) => status === 'posted')).toBe(true)
          expect(draftFinance.getAllTransactions().slice(pending.transactions.length).map((tx) => tx.category))
            .toEqual(Array<string>(4).fill('customer_refund'))
          const reversed = draftFinance.reverseTransaction(old.id, '到期退款后的独立故障注入', oldKey)
          expect(reversed.success).toBe(true)
          const ledger = draftFinance.getLedger()
          expect(ledger.getTransactionById(old.id)).toMatchObject({ status: 'reversed', reversedBy: reversed.result!.id })
          expect(ledger.getTransactionByKeyInCompany(old.companyId, oldKey)).toMatchObject({
            transactionId: reversed.result!.id, reversalOf: old.id, referenceId: old.id,
          })
          expect(ledger.getTransactionByKeyInCompany(old.companyId, old.idempotencyKey)).toBe(ledger.getTransactionById(old.id))
          throw new Error('到期退款和旧交易冲销之后故障')
        },
      })
      try {
        expect(() => live.advanceSimulation(1)).toThrow('到期退款和旧交易冲销之后故障')
      } finally {
        setBudgetDayTestHooks(live)
      }
      expect(live.serialize()).toEqual(pending)
      expect(live.rng.state()).toEqual(rng)
      expect(live.finance.hasTransaction(oldKey, old.companyId)).toBe(false)
      expect(live.finance.getTransactionByKey(old.idempotencyKey, old.companyId)).toEqual(old)
      expect(live.finance.getCashBalance(FIXTURE.companyId)).toBe(100)

      const uninterrupted = warmCold
      for (const game of [live, cold, uninterrupted]) game.advanceSimulation(1)
      // 两条自动退款之间没有任何其他入账。两条同前缀旧批次按数值 seq 排序。
      const expectedDueBatches = (game: GameWorld) => [
        ...[A_ID, B_ID].map((productId) => game.world.refundBatches.find((batch) =>
          batch.source === 'auto_window' && batch.productId === productId && batch.refundDayIndex === dueDay)!),
        ...[2, 10].map((seq) => game.world.refundBatches.find((batch) => batch.id === makeRefundBatchId(OLD_ID, 1, dueDay, seq))!),
      ]
      const assertComparatorFlipCounterfactual = (game: GameWorld) => {
        const [batchA, batchB] = expectedDueBatches(game)
        const flipped = [batchA!, batchB!].sort((a, b) => {
          if (a.refundDayIndex !== b.refundDayIndex) return a.refundDayIndex - b.refundDayIndex
          if (a.source !== b.source) return a.source === 'auto_window' ? -1 : 1
          if (a.productId !== b.productId) return a.productId > b.productId ? -1 : 1
          return compareRefundBatchesForPosting(a, b)
        })
        expect(flipped.map(({ productId }) => productId)).toEqual([B_ID, A_ID])
        const balanceByProduct = new Map<string, number>()
        let balance = 100
        for (const batch of flipped) {
          balance -= batch.refundAmountCents
          balanceByProduct.set(batch.productId, balance)
        }
        expect([balanceByProduct.get(A_ID), balanceByProduct.get(B_ID)]).toEqual([70, 80])
        expect(balance).toBe(70)
      }
      const assertDueRefunds = (game: GameWorld) => {
        const txs = game.finance.getAllTransactions().filter((tx) => tx.day === dueDay)
        const batches = expectedDueBatches(game)
        const sortedActualDue = game.world.refundBatches.filter((batch) => batch.refundDayIndex === dueDay)
          .slice().sort(compareRefundBatchesForPosting)
        expect(sortedActualDue.map(({ id }) => id)).toEqual(batches.map(({ id }) => id))
        expect(txs).toHaveLength(batches.length)
        for (const [i, batch] of batches.entries()) {
          const record = allRecords(game.world).find((record) => record.id === batch.salesRecordId)
          expect(batch.status).toBe('posted')
          expect(record?.productId).toBe(batch.productId)
          expect(record?.actualRefundUnits).toBe(batch.source === 'auto_window' ? batch.refundedUnits : 2)
          expect(txs[i]).toMatchObject({
            category: 'customer_refund', status: 'posted', referenceId: batch.productId,
            idempotencyKey: batch.idempotencyKey, amountCents: -batch.refundAmountCents,
            balanceAfterCents: [90, 70, 69, 68][i],
          })
          expect(game.finance.getTransactionByKey(batch.idempotencyKey, FIXTURE.companyId)).toEqual(txs[i])
          expect(game.finance.getLedger().getTransactionById(txs[i]!.id)).toBe(game.finance.getLedger()
            .getTransactionByKeyInCompany(FIXTURE.companyId, batch.idempotencyKey))
        }
        const reloaded = readBudgetSave(game.serialize())
        expect(reloaded.finance.getAllTransactions()).toEqual(game.finance.getAllTransactions())
        expect(reloaded.world.refundBatches).toEqual(game.world.refundBatches)
        return txs
      }
      assertComparatorFlipCounterfactual(live)
      for (const game of [live, cold, uninterrupted]) assertDueRefunds(game)
      // 每支的销售 UUID 也独立生成。用共同持久化起点全量比较，交易原次序不动。
      assertReplayLedger(live, cold, start.transactions.length)
      assertReplayLedger(live, uninterrupted, start.transactions.length)
      for (const product of live.world.products) {
        expect(cold.world.products.find(({ id }) => id === product.id)?.salesByPeriod).toEqual(product.salesByPeriod)
      }
      // 存档保留批次数组的输入排列；批次按持久化身份对账，流水仍逐笔比较原序。
      const batchesById = (game: GameWorld) => new Map(game.world.refundBatches.map((batch) => [batch.id, batch]))
      expect(batchesById(cold)).toEqual(batchesById(uninterrupted))
      expect(cold.world.events).toEqual(uninterrupted.world.events)

      assertComparatorFlipCounterfactual(cold)
    } finally {
      popBudget.mockRestore()
      scopes.mockRestore()
    }
  })

  it('A17 真实预算立项、交付、上市及定价后跨窗退款', () => {
    let saleDay = -1
    const scopes = vi.spyOn(c1Content, 'buildDemandScopesForDay').mockImplementation(({ dayIndex }) => {
      const maintenance = dayIndex % 80 === 1 && dayIndex !== saleDay
      return dayIndex === saleDay || maintenance ? [{
        marketId: FIXTURE.marketId, platformId: FIXTURE.platformId, segmentId: FIXTURE.segmentId,
        // 定期低基数成交维持 A 的生命周期；目标日使用大基数触发两笔自动退款。
        installBaseUnits: maintenance ? 100 : 3_000, activityRate: 1, marketShare: 1, segmentShare: 1,
      }] : []
    })
    const popBudget = vi.spyOn(popContent, 'segmentPopBudgetCentsPerMonth').mockReturnValue(600)
    try {
      const game = createGameWorld(73, { pricingModel: 'budget' })
      const company = game.createCompany({ name: 'A17 Release Studio', cityId: 'san_francisco' })
      const released: Array<{ executionId: string; projectId: string; productId: string }> = []
      const staffByRole = new Map<string, string[]>()
      for (const sequence of [0, 1] as const) {
        const draft: BlueprintDraftInput = {
          kind: 'draft', requestId: `a17-release-${sequence}`, workingTitle: `A17 Release ${sequence}`,
          genreId: 'action', primaryTypeId: 'action', targetSegmentClaims: ['SEG-YOUTH'],
          platformTargets: ['PLT-ARCADE'],
          modules: [
            { templateId: 'MOD-CORE-ACTION', slotId: 'REC03-SLOT-CORE', instanceId: `core-${sequence}`, intensity: 1, depthSelection: 'standard', optionSelections: {}, contentPackId: null },
            { templateId: 'MOD-CONTENT-EPISODES', slotId: 'REC03-SLOT-CONTENT', instanceId: `episodes-${sequence}`, intensity: 1, depthSelection: 'shallow', optionSelections: {}, contentPackId: 'PACK-EPISODES-P1' },
          ],
          deliveryForm: 'full', hrb: 0.45, budgetCapacityCents: 10_000_000,
        }
        const created = game.createExecutionProject(draft)
        expect(created.success, created.message).toBe(true)
        const executionId = created.result!.projectId
        const projectId = game.world.projects[game.world.projects.length - 1]!.id
        expect(executionId).toBe(`popb-exec-${String(sequence).padStart(10, '0')}`)
        expect(projectId).toBe(`popb-prj-${String(sequence).padStart(10, '0')}`)
        for (const role of ['designer', 'programmer', 'artist', 'audio_designer', 'qa'] as const) {
          const existingEmployeeIds = (staffByRole.get(role) ?? []).filter((id) =>
            game.world.employees.some((employee) => employee.id === id && employee.status === 'hired'),
          )
          while (existingEmployeeIds.length < 3) {
            const hired = game.hireEmployee({ name: `${role}-${sequence}-${existingEmployeeIds.length}`, role, skillLevel: 5, salaryMonthlyCents: 1_000 })
            expect(hired.success).toBe(true)
            existingEmployeeIds.push(hired.result!.id)
          }
          for (const employeeId of existingEmployeeIds) {
            const assigned = game.assignEmployeeToProject(employeeId, projectId, 1, 'generalist')
            expect(assigned.success, `${sequence}:${role}:${employeeId}:${assigned.message}`).toBe(true)
          }
          staffByRole.set(role, existingEmployeeIds)
        }
        expect(game.advanceProjectPhase(projectId).success).toBe(true)
        expect(game.advanceProjectPhase(projectId).success).toBe(true)
        for (let day = 0; day < 365 && game.getExecutionProject(projectId)!.project.state !== 'READY_TO_DELIVER'; day += 1) {
          game.advanceSimulation(1)
        }
        expect(game.getExecutionProject(projectId)!.project.state, JSON.stringify({ day: game.world.currentDayIndex, state: game.getExecutionProject(projectId)!.project.state, work: game.getExecutionProject(projectId)!.workPackages.map(({ remainingWorkUnits }) => remainingWorkUnits) })).toBe('READY_TO_DELIVER')
        const gate = game.getDeliveryGateEvaluation(projectId, 'full', true)
        expect(gate.pass).toBe(true)
        expect(game.submitDeliveryForProject(projectId, gate.gate, 'full', true).success).toBe(true)
        while (game.world.currentDayIndex < game.world.projects.find((project) => project.id === projectId)!.plannedLaunchDay) {
          game.advanceSimulation(1)
        }
        const launched = game.launchProject(projectId)
        expect(launched.success).toBe(true)
        const productId = launched.result!.id
        expect(productId).toBe(`popb-prd-${String(sequence).padStart(10, '0')}`)
        expect(launched.result?.sourceProjectId).toBe(projectId)
        expect(game.setProductPrice({ productId, priceCents: 30 }).success).toBe(true)
        expect(game.world.products.find(({ id }) => id === productId)?.sourceProjectId).toBe(projectId)
        if (sequence === 0) {
          for (const assignment of game.world.projects.find((project) => project.id === projectId)!.teamAssignments) {
            expect(game.unassignEmployeeFromProject(assignment.employeeId, projectId).success).toBe(true)
          }
        }
        released.push({ executionId, projectId, productId })
      }

      expect(released.map((item) => item.executionId)).toEqual(['popb-exec-0000000000', 'popb-exec-0000000001'])
      expect(released.map((item) => item.projectId)).toEqual(['popb-prj-0000000000', 'popb-prj-0000000001'])
      expect(released.map((item) => item.productId)).toEqual(['popb-prd-0000000000', 'popb-prd-0000000001'])
      expect(game.world.products.map((product) => product.companyId)).toEqual([company.id, company.id])
      expect(game.world.projects).toHaveLength(2)
      expect(game.world.projects.every((project) => project.phase === 'LAUNCHED')).toBe(true)

      saleDay = game.world.currentDayIndex + 1
      expect(game.world.products.every((product) => product.launchDay <= saleDay)).toBe(true)
      game.advanceSimulation(1)
      for (const { productId } of released) {
        const salesRecord = game.world.products.find(({ id }) => id === productId)!
          .salesByPeriod.find((sale) => sale.dayIndex === saleDay)
        expect(salesRecord).toBeDefined()
        expect(salesRecord?.grossUnits).toBeGreaterThan(0)
        expect(salesRecord?.estimatedRefundUnits).toBeGreaterThan(0)
      }
      const pendingBatches = game.world.refundBatches.filter((batch) =>
        batch.source === 'auto_window' && batch.saleDayIndex === saleDay,
      )
      expect(pendingBatches).toHaveLength(2)
      expect(pendingBatches.map((batch) => batch.productId)).toEqual(released.map((item) => item.productId))
      expect(pendingBatches.map((batch) => batch.status)).toEqual(['pending', 'pending'])
      expect(pendingBatches.map((batch) => batch.saleDayIndex)).toEqual([saleDay, saleDay])

      const dueDay = saleDay + TUNING.sales.refundWindowDays
      const pendingCold = readBudgetSave(game.serialize())
      expect(pendingCold.world.refundBatches.filter((batch) => pendingBatches.some(({ id }) => id === batch.id)).map((batch) => batch.status)).toEqual(['pending', 'pending'])
      expect(pendingCold.world.products.map((product) => product.salesByPeriod)).toEqual(game.world.products.map((product) => product.salesByPeriod))
      game.advanceSimulation(dueDay - game.world.currentDayIndex)
      const settledBatches = pendingBatches.map(({ id }) => game.world.refundBatches.find((batch) => batch.id === id)!)
      const targetBatchIds = new Set(settledBatches.map((batch) => batch.id))
      const refundTransactions = game.finance.getAllTransactions().filter((tx) =>
        tx.category === 'customer_refund' && tx.idempotencyKey !== undefined && targetBatchIds.has(tx.idempotencyKey.replace('customer-refund:', '')),
      )
      expect(refundTransactions.map((tx) => tx.referenceId)).toEqual(released.map((item) => item.productId))
      expect(settledBatches.map((batch) => batch.status)).toEqual(['posted', 'posted'])
      const allTransactions = game.finance.getAllTransactions()
      const firstRefundIndex = allTransactions.findIndex((tx) => tx.id === refundTransactions[0]!.id)
      const openingRefundBalance = allTransactions[firstRefundIndex - 1]!.balanceAfterCents
      expect(refundTransactions.map((tx) => tx.balanceAfterCents)).toEqual([
        openingRefundBalance - settledBatches[0]!.refundAmountCents,
        openingRefundBalance - settledBatches[0]!.refundAmountCents - settledBatches[1]!.refundAmountCents,
      ])
      for (const [index, batch] of settledBatches.entries()) {
        expect(refundTransactions[index]).toMatchObject({
          category: 'customer_refund', status: 'posted', referenceId: batch.productId,
          idempotencyKey: batch.idempotencyKey, amountCents: -batch.refundAmountCents,
        })
        expect(allRecords(game.world).find((record) => record.id === batch.salesRecordId)?.productId).toBe(batch.productId)
      }

      const cold = readBudgetSave(game.serialize())
      expect(cold.world.refundBatches.filter((batch) => pendingBatches.some(({ id }) => id === batch.id)).map((batch) => batch.status)).toEqual(['posted', 'posted'])
      expect(cold.world.projects.map((project) => project.id)).toEqual(released.map((item) => item.projectId))
      expect(cold.world.products.map((product) => product.id)).toEqual(released.map((item) => item.productId))
      expect(cold.world.products.map((product) => product.salesByPeriod)).toEqual(game.world.products.map((product) => product.salesByPeriod))
      expect(cold.world.refundBatches).toEqual(game.world.refundBatches)
      expect(cold.finance.getAllTransactions()).toEqual(game.finance.getAllTransactions())
      expect(cold.finance.getCashBalance(company.id)).toBe(game.finance.getCashBalance(company.id))
    } finally {
      popBudget.mockRestore()
      scopes.mockRestore()
    }
  })

  it('A17 预算冷读只从 v3 的双向引用恢复冲销幂等性', () => {
    const game = readBudgetSave(refundStartingSave())
    const original = game.finance.getAllTransactions()[0]!
    const key = 'historical-reversal'
    const reversal = game.finance.reverseTransaction(original.id, '历史冲销', key).result!
    game.finance.syncCash(game.world.companies[0]!)
    const saved = game.serialize()
    const budget = readBudgetSave(saved)
    expect(budget.finance.getAllTransactions()).toEqual(saved.transactions)
    expect(budget.finance.getLedger().getTransactionById(original.id)).toMatchObject({ status: 'reversed', reversedBy: reversal.id })
    expect(budget.finance.getLedger().getTransactionByKeyInCompany(original.companyId, key)).toMatchObject({
      transactionId: reversal.id, referenceId: original.id, reversalOf: original.id,
    })
    expect(budget.finance.reverseTransaction(original.id, '历史冲销', key).result).toEqual(reversal)
    expect(budget.finance.getAllTransactions()).toEqual(saved.transactions)

    const incomplete = readBudgetSave({ ...saved, transactions: saved.transactions.map((tx) =>
      tx.id === reversal.id ? { ...tx, referenceId: OLD_ID } : tx) })
    expect(incomplete.finance.getLedger().getTransactionById(reversal.id)?.reversalOf).toBeNull()
    expect(incomplete.finance.reverseTransaction(original.id, '历史冲销', key).success).toBe(false)
    const intent = createGameWorld(saved.saveSeed)
    intent.restore(structuredClone(saved))
    expect(intent.finance.getLedger().getTransactionById(reversal.id)?.reversalOf).toBeNull()
  })

  it('A17 已落盘返工的预算日结逐笔保留费用和工作包引用', () => {
    const setup = createGameWorld(73, { pricingModel: 'budget' })
    const company = setup.createCompany({ name: 'Replay Studio', cityId: 'san_francisco' })
    const draft: BlueprintDraftInput = {
      kind: 'draft', requestId: 'a17-rework', workingTitle: 'Replay Game', genreId: 'action',
      primaryTypeId: 'action', targetSegmentClaims: ['SEG-YOUTH'], platformTargets: ['PLT-ARCADE'],
      modules: [
        { templateId: 'MOD-CORE-ACTION', slotId: 'REC03-SLOT-CORE', instanceId: 'core', intensity: 1, depthSelection: 'standard', optionSelections: {}, contentPackId: null },
        { templateId: 'MOD-CONTENT-EPISODES', slotId: 'REC03-SLOT-CONTENT', instanceId: 'episodes', intensity: 1, depthSelection: 'standard', optionSelections: {}, contentPackId: 'PACK-EPISODES-P1' },
      ],
      deliveryForm: 'full', hrb: 0.45, budgetCapacityCents: 10_000_000,
    }
    expect(setup.createExecutionProject(draft).success).toBe(true)
    const projectId = setup.world.projects[0]!.id
    for (const role of ['designer', 'programmer', 'artist', 'audio_designer', 'qa'] as const) {
      expect(setup.hireEmployee({ name: role, role, skillLevel: 5, salaryMonthlyCents: 1_000 }).success).toBe(true)
    }
    setup.advanceSimulation(10)
    const confirmed = setup.confirmRework(projectId, 'C', 2)
    expect(confirmed.success).toBe(true)
    const sessionId = confirmed.result!.sessionId
    const saved = structuredClone(setup.serialize())
    const live = readBudgetSave(saved)
    const cold = readBudgetSave(readBudgetSave(saved).serialize())
    const unfinished = live.getExecutionProject(projectId)!.workPackages
      .filter((wp) => wp.reworkSessionId === sessionId && wp.remainingWorkUnits > 0)
    expect(unfinished.length).toBeGreaterThan(0)
    const workPackageIds = new Set(unfinished.map((wp) => wp.workPackageId))
    expect(live.finance.getCashBalance(company.id)).toBeGreaterThan(0)
    for (const game of [live, cold]) game.advanceSimulation(1)

    const liveNext = live.getExecutionProject(projectId)!
    const coldNext = cold.getExecutionProject(projectId)!
    const day = saved.currentDayIndex + 1
    const expenses = live.finance.getAllTransactions().slice(saved.transactions.length)
      .filter((tx) => tx.category === 'project_expense' && tx.referenceId !== undefined && workPackageIds.has(tx.referenceId))
    expect(expenses.length).toBeGreaterThan(0)
    for (const tx of expenses) {
      const wp = liveNext.workPackages.find((wp) => wp.workPackageId === tx.referenceId)!
      const log = liveNext.worklogs.find((log) => log.day === day && log.workPackageId === tx.referenceId)!
      expect(wp.reworkSessionId).toBe(sessionId)
      expect(log.outputWorkUnits).toBeGreaterThan(0)
      expect(log.capacityAppliedCents).toBeGreaterThan(0)
      expect(tx).toMatchObject({ day, amountCents: -log.capacityAppliedCents, companyId: company.id,
        idempotencyKey: `proj-expense:${liveNext.project.projectId}:${day}:${wp.workPackageId}:${wp.reworkMode}` })
    }
    expect(liveNext.reworkSessions.find((session) => session.sessionId === sessionId)?.costEstimate.actualCents).toBeGreaterThan(0)
    const ids = assertReplayLedger(live, cold, saved.transactions.length)
    expect(coldNext).toEqual({ ...liveNext, expenseTxIds: liveNext.expenseTxIds.map((id) => {
      expect(ids.has(id)).toBe(true)
      return ids.get(id)
    }) })
  })
})

describe('销售日集成（T23 / T27 / T29–T31 / T38）', () => {
  it('T23 存档恢复后重执行同日：无新增，幂等键集合逐项相等', () => {
    const world = makeSalesWorld()
    const direct = makeSalesService(world, { rng: makeStubRng(0.02) })
    const state = direct.service.simulateDailySales(world, SALES_DAY)
    const baselineKeys = direct.finance
      .getAllTransactions()
      .map((tx) => tx.idempotencyKey)
    const baselineBalance = direct.finance.getCashBalance(FIXTURE.companyId)

    const saved = withCash(
      { ...state, transactions: direct.finance.getAllTransactions() },
      new Map([[FIXTURE.companyId, direct.finance.getCashBalance(FIXTURE.companyId)]]),
    )
    const parsed = parseSave(saved)
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return

    const restored = makeSalesService(parsed.state, { rng: makeStubRng(0.02) })
    const replayState = restored.service.simulateDailySales(
      { ...parsed.state, currentDayIndex: SALES_DAY - 1 },
      SALES_DAY,
    )

    expect(allRecords(replayState)).toHaveLength(1)
    expect(replayState.refundBatches).toHaveLength(1)
    expect(restored.finance.getAllTransactions().map((tx) => tx.idempotencyKey)).toEqual(
      baselineKeys,
    )
    expect(restored.finance.getCashBalance(FIXTURE.companyId)).toBe(baselineBalance)
  })

  it('T27 同 seed 两次执行结果深度相等', () => {
    const build = () => {
      const world = structuredClone(makeSalesWorld())
      const harness = makeSalesService(world)
      const state = harness.service.simulateDailySales(world, SALES_DAY)
      return {
        state,
        txs: harness.finance.getAllTransactions().map((tx) => tx.idempotencyKey),
        balance: harness.finance.getCashBalance(FIXTURE.companyId),
      }
    }
    const a = build()
    const b = build()
    expect(a.state).toEqual(b.state)
    expect(a.txs).toEqual(b.txs)
    expect(a.balance).toBe(b.balance)
  })

  it('T29 恢复后 explainSales 缓存不可用，但后续销售正常', () => {
    const world = makeSalesWorld()
    const direct = makeSalesService(world, { rng: makeStubRng(0.02) })
    const state = direct.service.simulateDailySales(world, SALES_DAY)
    expect(Array.isArray(direct.service.explainSales('PROD-1', SALES_DAY))).toBe(true)

    const saved = withCash(
      { ...state, transactions: direct.finance.getAllTransactions() },
      new Map([[FIXTURE.companyId, direct.finance.getCashBalance(FIXTURE.companyId)]]),
    )
    const parsed = parseSave(saved)
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return

    const restored = makeSalesService(parsed.state, { rng: makeStubRng(0.02) })
    expect(restored.service.explainSales('PROD-1', SALES_DAY)).toEqual({
      errorCode: 'SALES_EXPLAIN_UNAVAILABLE',
      message: expect.stringContaining('PROD-1'),
    })

    const next = restored.service.simulateDailySales(parsed.state, SALES_DAY + 1)
    expect(allRecords(next)).toHaveLength(2)
  })

  it('T30 月度结算日：销售交易先于工资/租金入账', () => {
    const world = makeSalesWorld(
      [makeSalesProduct({ awarenessByMarket: { japan: 0.45 } })],
      { employees: [makeEmployee()] },
    )
    // CODE-06：月薪唯一产出点 = ②流水线（承诺兑现），键 `<commitmentId>:<YYYY-MM>`；
    // 手工构造的 legacy world 需同步注册 Employment + 薪资承诺（§15.1 夹具口径）。
    const emp = world.employees[0]!
    const employment = makeEmployment({
      employmentId: emp.id,
      personId: `d03-per-${emp.id}`,
      companyId: emp.companyId,
      role: emp.role,
      salaryMonthlyCents: emp.salaryMonthlyCents,
      status: 'active',
    })
    world.employments = [employment]
    const harness = makeSalesService(world, { rng: makeStubRng(0.02) })
    seedSalaryCommitment(harness.finance, employment)
    const scheduler = new DailyScheduler({ finance: harness.finance, sales: harness.service })
    scheduler.executeDay(world, SALES_DAY)

    const keys = harness.finance.getAllTransactions().map((tx) => tx.idempotencyKey)
    const salesIndex = keys.findIndex((key) => key.startsWith('sales:'))
    const feeIndex = keys.findIndex((key) => key.startsWith('platform-fee:'))
    const salaryIndex = keys.findIndex((key) => key.startsWith('d03-sal-'))
    const rentIndex = keys.findIndex((key) => key.startsWith('rent:'))

    expect(salesIndex).toBeGreaterThanOrEqual(0)
    expect(feeIndex).toBeGreaterThan(salesIndex)
    expect(salaryIndex).toBeGreaterThan(feeIndex)
    expect(rentIndex).toBeGreaterThan(salaryIndex)
  })

  it('T31 多公司多产品入账顺序：company → product → market → platform', () => {
    const world = makeSalesWorld(
      [
        makeSalesProduct({ id: 'PROD-B', companyId: 'company-2', awarenessByMarket: { japan: 0.45, north_america: 0.3 } }),
        makeSalesProduct({ id: 'PROD-A', companyId: 'company-1' }),
      ],
      {
        companies: [
          makeCompany({ id: 'company-1', cashBalanceCents: 0 }),
          makeCompany({ id: 'company-2', cashBalanceCents: 0 }),
        ],
      },
    )
    const harness = makeSalesService(world, {
      inputs: makePerMarketProvider({
        japan: {
          eligibleAudience: 120_000,
          competitionFactor: 0.15,
          categoryInterest: 0.6,
          baseConsideration: 0.5,
          dailyMarketingSpendCents: 100_000,
        },
        north_america: {
          eligibleAudience: 50_000,
          competitionFactor: 0.15,
          categoryInterest: 0.6,
          baseConsideration: 0.5,
          dailyMarketingSpendCents: 100_000,
        },
      }),
    })
    harness.service.simulateDailySales(world, SALES_DAY)
    const keys = harness.finance.getAllTransactions().map((tx) => tx.idempotencyKey)
    expect(keys).toEqual([
      'sales:PROD-A:japan:arcade_pre_1975:30',
      'platform-fee:PROD-A:japan:arcade_pre_1975:30',
      'sales:PROD-B:japan:arcade_pre_1975:30',
      'platform-fee:PROD-B:japan:arcade_pre_1975:30',
      'sales:PROD-B:north_america:arcade_pre_1975:30',
      'platform-fee:PROD-B:north_america:arcade_pre_1975:30',
    ])
  })

  it('T38 真实上市路径：Day D 研发完成→launch，D 不销售、D+1 恰好 1 条', () => {
    const launchDay = 40
    const world = makeWorld({
      companies: [makeCompany({ cashBalanceCents: 0 })],
      employees: [makeEmployee()],
      projects: [
        makeProject({
          phase: 'QA',
          plannedLaunchDay: launchDay,
          targetPlatformIds: ['arcade_pre_1975'],
          workTotalByDiscipline: { design: 100, programming: 100, art: 100, qa: 100 },
          // QA 已完成 → 当日研发阶段推进到 READY_TO_LAUNCH（真实研发完成）
          workRemainingByDiscipline: { design: 0, programming: 0, art: 0, qa: 0 },
        }),
      ],
      products: [],
      currentDayIndex: launchDay - 1,
    })

    const finance = new FinanceService()
    finance.registerCompany('company-1')
    const sales = new OrderProbeSales({
      finance,
      rng: makeStubRng(0.02),
      inputs: makeInputProvider(),
    })
    const scheduler = new DailyScheduler({ finance, sales })

    const dayD = scheduler.executeDay(world, launchDay)
    // 销售阶段必须看到研发前的 QA（若移到研发后则为 READY_TO_LAUNCH → 反证变红）
    expect(sales.observedProjectPhases).toEqual(['QA'])
    expect(dayD.projects[0]?.phase).toBe('READY_TO_LAUNCH')
    expect(allRecords(dayD)).toHaveLength(0)

    const projects = new ProjectService()
    projects.reset(dayD.projects)
    const launched = projects.launch('project-1', launchDay)
    expect(launched.success).toBe(true)
    if (!launched.success || !launched.result) throw new Error('launch failed')
    expect(launched.result.product.launchDay).toBe(launchDay)

    const product = {
      ...launched.result.product,
      // launch() 产出无定价/认知度（M1 现状）；补 M2-D/F 接通前的夹具数据
      launchPriceCents: FIXTURE.priceCents,
      awarenessByMarket: { [FIXTURE.marketId]: 0.45 },
      supportedPlatformIds: ['arcade_pre_1975'],
    }
    const withProduct: WorldState = {
      ...dayD,
      projects: projects.listAll(),
      products: [product],
    }
    const dayNext = scheduler.executeDay(withProduct, launchDay + 1)

    const records = allRecords(dayNext)
    expect(records).toHaveLength(1)
    expect(records[0]?.dayIndex).toBe(launchDay + 1)
    expect(records.every((record) => record.dayIndex !== launchDay)).toBe(true)
  })

  it('调度器未注入销售服务时保持 M1 行为（无记录）', () => {
    const world = makeSalesWorld()
    const harness = makeSalesService(world, { rng: makeStubRng(0.02) })
    const scheduler = new DailyScheduler({ finance: harness.finance })
    const state = scheduler.executeDay(world, SALES_DAY)
    expect(allRecords(state)).toHaveLength(0)
    expect(
      harness.finance.getAllTransactions().filter((tx) => tx.category === 'sales_revenue'),
    ).toHaveLength(0)
  })

  it('真实随机源可复现（同 seed → 同记录）', () => {
    const run = (seed: number) => {
      const world = makeSalesWorld()
      const rng = new RandomService(seed)
      const harness = makeSalesService(world, { rng, inputs: makeInputProvider() })
      return allRecords(harness.service.simulateDailySales(world, SALES_DAY))
    }
    expect(run(7)).toEqual(run(7))
  })
})
