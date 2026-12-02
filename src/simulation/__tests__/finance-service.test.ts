import { describe, it, expect } from 'vitest'
import { FinanceService } from '@simulation/services/finance-service'

function baseCmd(overrides: Partial<Parameters<FinanceService['postTransaction']>[0]> = {}) {
  return {
    idempotencyKey: 'k1',
    companyId: 'c1',
    day: 0,
    category: 'advance' as const,
    amountCents: 5_000_000,
    description: 'opening',
    ...overrides,
  }
}

describe('FinanceService', () => {
  it('fork 保留滞后的现金同步基线，分支回写不更新原服务', () => {
    const fin = new FinanceService()
    const parentCompany = { id: 'c1', cashBalanceCents: 0 }
    fin.registerCompany('c1')
    fin.registerCompany('c2')
    fin.rememberSyncedCash('c2', 0)
    fin.postTransaction(baseCmd({ amountCents: 1_000 }))
    fin.syncCash(parentCompany)
    fin.postTransaction(baseCmd({ idempotencyKey: 'k2', amountCents: 500 }))

    const fork = fin.fork()
    expect(fork.getLedger()).not.toBe(fin.getLedger())
    expect(fork.getCashBalance('c1')).toBe(1_500)
    expect(fork.getSyncedCash('c1')).toBe(1_000)
    expect(fork.getSyncedCash('c2')).toBe(0)
    expect(fork.getSyncedCash('unknown')).toBeUndefined()

    const branchCompany = { ...parentCompany }
    fork.postTransaction(baseCmd({ idempotencyKey: 'branch', amountCents: 100 }))
    fork.syncCash(branchCompany)
    expect(branchCompany.cashBalanceCents).toBe(1_600)
    expect(fork.getSyncedCash('c1')).toBe(1_600)
    expect(parentCompany.cashBalanceCents).toBe(1_000)
    expect(fin.getSyncedCash('c1')).toBe(1_000)
    expect(fin.getCashBalance('c1')).toBe(1_500)
    expect(fin.hasTransaction('branch', 'c1')).toBe(false)
  })

  it('注册公司后初始余额为 0', () => {
    const fin = new FinanceService()
    fin.registerCompany('c1')
    expect(fin.getCashBalance('c1')).toBe(0)
  })

  it('初始化交易只入账一次，重复提交由幂等键拦截', () => {
    const fin = new FinanceService()
    fin.registerCompany('c1')
    const first = fin.postTransaction(baseCmd())
    const second = fin.postTransaction(baseCmd())

    expect(first.success).toBe(true)
    expect(second.success).toBe(true)
    expect(second.idempotent).toBe(true)
    expect(fin.getCashBalance('c1')).toBe(5_000_000)
    expect(fin.getAllTransactions()).toHaveLength(1)
  })

  it('余额不足时拒绝自主支出', () => {
    const fin = new FinanceService()
    fin.registerCompany('c1')
    fin.postTransaction(baseCmd({ amountCents: 1000 }))
    const r = fin.postTransaction({
      idempotencyKey: 'k2',
      companyId: 'c1',
      day: 1,
      category: 'project_expense',
      amountCents: -2000,
      description: 'overspend',
    })
    expect(r.success).toBe(false)
    expect(r.errorCode).toBe('FIN_INSUFFICIENT_CASH')
    expect(fin.getCashBalance('c1')).toBe(1000)
  })

  it('固定结算允许形成负现金', () => {
    const fin = new FinanceService()
    fin.registerCompany('c1')
    fin.postTransaction(baseCmd({ amountCents: 100 }))
    const r = fin.postTransaction(
      {
        idempotencyKey: 'salary:1',
        companyId: 'c1',
        day: 30,
        category: 'salary',
        amountCents: -150,
        description: 'salary',
      },
      { allowNegativeBalance: true },
    )
    expect(r.success).toBe(true)
    expect(fin.getCashBalance('c1')).toBe(-50)
    expect(fin.isInFinancialDistress('c1')).toBe(true)
  })

  it('重放交易可重建余额', () => {
    const fin = new FinanceService()
    fin.registerCompany('c1')
    fin.postTransaction(baseCmd())
    fin.postTransaction({
      idempotencyKey: 'k2',
      companyId: 'c1',
      day: 1,
      category: 'salary',
      amountCents: -100,
      description: 'salary',
    })
    const txs = fin.getAllTransactions()

    const rebuilt = new FinanceService()
    rebuilt.registerCompany('c1')
    const balances = rebuilt.replay(txs, ['c1'])
    expect(balances.get('c1')).toBe(4_999_900)
    expect(rebuilt.getCashBalance('c1')).toBe(4_999_900)
  })

  it('未注册公司的交易被拒绝', () => {
    const fin = new FinanceService()
    const r = fin.postTransaction(baseCmd({ companyId: 'ghost' }))
    expect(r.success).toBe(false)
    expect(r.errorCode).toBe('FIN_COMPANY_NOT_REGISTERED')
  })
})
