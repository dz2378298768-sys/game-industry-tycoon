import type { PayableReceivable } from '@domain/entities/finance'
import { dayIndexToGregorian, daysInMonth, gregorianToDayIndex } from './day-index'

export interface LoanInstallment {
  dueDay: number
  amountCents: number
  paidDay?: number
}

export interface GameLoan {
  id: string
  principalCents: number
  feeCents: number
  installments: LoanInstallment[]
}

export function createLoanPlan(
  id: string, day: number, principalCents: number, feeRate: number, months: number,
): GameLoan {
  const start = dayIndexToGregorian(day)
  const feeCents = Math.round(principalCents * feeRate)
  const total = principalCents + feeCents
  const installment = Math.floor(total / months)
  return {
    id, principalCents, feeCents,
    installments: Array.from({ length: months }, (_, index) => {
      const serialMonth = start.month - 1 + index + 1
      const year = start.year + Math.floor(serialMonth / 12)
      const month = serialMonth % 12 + 1
      return {
        dueDay: gregorianToDayIndex(year, month, Math.min(start.day, daysInMonth(year, month))),
        amountCents: index === months - 1 ? total - installment * index : installment,
      }
    }),
  }
}

export function loanPayables(companyId: string, loan: GameLoan | undefined, today: number): PayableReceivable[] {
  if (!loan) return []
  return loan.installments.flatMap((installment, index): PayableReceivable[] =>
    installment.paidDay !== undefined ? [] : [{
      itemId: `${loan.id}:${index}`,
      companyId, direction: 'payable', counterpartyId: null,
      amountCents: installment.amountCents,
      dueDate: Math.max(installment.dueDay, today),
      sourceRef: loan.id,
      settledCents: 0,
      state: installment.dueDay < today ? 'overdue' : 'open',
      settlementTxIds: [],
    }],
  )
}

// Only the original inherited rescue liability can receive a single bridge.
export function canBridge(c:{id:string;openingScenario?:string;loan?:GameLoan}){
 return c.openingScenario==='rescue'&&c.loan?.id==='rescue-debt:'+c.id&&c.loan.installments.some(x=>x.paidDay===undefined)
}
export function combineLoans(old:GameLoan,extra:GameLoan):GameLoan{
 const items=old.installments.map(x=>({...x}))
 for(const x of extra.installments){
  const existing=items.find(t=>t.dueDay===x.dueDay&&t.paidDay===undefined)
  if(existing)existing.amountCents+=x.amountCents
  else items.push({...x})
 }
 return {...extra,principalCents:old.principalCents+extra.principalCents,feeCents:old.feeCents+extra.feeCents,installments:items.sort((a,b)=>a.dueDay-b.dueDay)}
}
