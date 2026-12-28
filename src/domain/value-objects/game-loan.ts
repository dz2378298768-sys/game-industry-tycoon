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
