import { describe, expect, it } from 'vitest'
import {
  calculateBudgetScope,
  computeBudgetQualityGate,
  resolvePricingModel,
  PopSettlementInvalidError,
} from '@simulation/services/demand-pool-budget'
import type { BudgetCandidateInput } from '@simulation/services/demand-pool-budget'

function candidate(overrides: Partial<BudgetCandidateInput> = {}): BudgetCandidateInput {
  return {
    productId: 'a',
    orderKey: { kind: 'project', index: 0 },
    wantedUnits: 1000,
    attraction: 1,
    quality01: 1,
    effectivePriceCents: 100,
    referencePriceCents: 100,
    ...overrides,
  }
}

describe('P2-002 budget demand engine', () => {
  it('keeps intent as the default pricing model and rejects unknown values', () => {
    expect(resolvePricingModel(undefined)).toBe('intent')
    expect(resolvePricingModel('intent')).toBe('intent')
    expect(resolvePricingModel('budget')).toBe('budget')
    expect(() => resolvePricingModel('other')).toThrow('Invalid C1 pricingModel')
  })

  it('retains continuous diagnostics for a positive pool below one cent', () => {
    const result = calculateBudgetScope({
      audienceUnits: 10,
      poolCents: 0.5,
      theta: 1,
      candidates: [candidate()],
    })
    expect(result.rows[0]).toMatchObject({
      share: 1,
      assignedBudgetCents: 0.5,
      spendCapCents: 0,
      copiesUnits: 0.005,
      gate: 1,
      rawUnits: 0.005,
      soldUnits: 0,
      grossCents: 0,
    })
    expect(result.grossCents).toBe(0)
  })

  it('keeps continuous rows but settles zero units for a zero audience', () => {
    const result = calculateBudgetScope({
      audienceUnits: 0,
      poolCents: 100,
      theta: 1,
      candidates: [candidate()],
    })
    expect(result.rows[0]).toMatchObject({ share: 1, copiesUnits: 1, gate: 1, rawUnits: 1, soldUnits: 0, integerCapApplied: false })
    expect(result.soldUnits).toBe(0)
  })

  it('rejects non-finite aggregate attraction weight', () => {
    expect(() => calculateBudgetScope({
      audienceUnits: 1,
      poolCents: 100,
      theta: 2,
      candidates: [
        candidate({ productId: 'a', orderKey: { kind: 'project', index: 0 }, attraction: 1e154 }),
        candidate({ productId: 'b', orderKey: { kind: 'project', index: 1 }, attraction: 1e154 }),
      ],
    })).toThrow('POP_SETTLEMENT_INVALID')
  })

  it('applies the quality gate after price requirement without affecting attraction', () => {
    expect(computeBudgetQualityGate(0.1, 100, 100)).toBe(0)
    expect(computeBudgetQualityGate(0.5, 100, 100)).toBe(1)
    expect(computeBudgetQualityGate(0.45, 200, 100)).toBeCloseTo((0.45 - 0.1) / (0.5 * 2 ** 0.25 - 0.1), 12)
    expect(computeBudgetQualityGate(0.92, 400, 100)).toBe(1)
    expect(computeBudgetQualityGate(0.5, 1, 1000)).toBe(1)
    expect(computeBudgetQualityGate(0.1, 1, 1000)).toBe(0)
  })

  it('keeps price and quality out of budget share while applying the gate to units', () => {
    const result = calculateBudgetScope({
      audienceUnits: 1000,
      poolCents: 10_000,
      theta: 1.5,
      candidates: [
        candidate({ productId: 'a', orderKey: { kind: 'project', index: 0 }, quality01: 0.2, effectivePriceCents: 200 }),
        candidate({ productId: 'b', orderKey: { kind: 'project', index: 1 }, quality01: 0.9, effectivePriceCents: 100 }),
      ],
    })
    expect(result.rows.map(({ share }) => share)).toEqual([0.5, 0.5])
    expect(result.rows[0]!.gate).toBeLessThan(result.rows[1]!.gate)
    expect(result.rows[0]!.assignedBudgetCents).toBe(5000)
    expect(result.rows[1]!.assignedBudgetCents).toBe(5000)
  })

  it('uses stable project order for integer commitments and sales regardless of input IDs', () => {
    const input = [
      candidate({ productId: 'uuid-z', orderKey: { kind: 'project', index: 1 }, effectivePriceCents: 1, attraction: 0.5428835233189814 }),
      candidate({ productId: 'uuid-a', orderKey: { kind: 'project', index: 0 }, effectivePriceCents: 1, attraction: 0.34199518933533946 }),
    ]
    const run = (candidates: readonly BudgetCandidateInput[]) => calculateBudgetScope({
      audienceUnits: 10,
      poolCents: 2.9999999999999996,
      theta: 1.5,
      candidates,
    })
    const forward = run(input)
    const reversed = run([...input].reverse())
    expect(forward.rows.map(({ productId, spendCapCents, soldUnits, grossCents }) => [productId, spendCapCents, soldUnits, grossCents]))
      .toEqual(reversed.rows.map(({ productId, spendCapCents, soldUnits, grossCents }) => [productId, spendCapCents, soldUnits, grossCents]))
    expect(forward.rows.map(({ soldUnits }) => soldUnits)).toEqual([1, 1])
    expect(forward.rows.map(({ integerCapApplied }) => integerCapApplied)).toEqual([false, true])
    expect(forward.grossCents).toBe(2)
  })

  it('caps aggregate integer sales by both audience and spendable money', () => {
    const result = calculateBudgetScope({
      audienceUnits: 1.9,
      poolCents: 500,
      theta: 1,
      candidates: [candidate({ effectivePriceCents: 100 }), candidate({ productId: 'b', orderKey: { kind: 'project', index: 1 }, effectivePriceCents: 100 })],
    })
    expect(result.soldUnits).toBeLessThanOrEqual(1)
    expect(result.grossCents).toBeLessThanOrEqual(result.spendableCents)
    expect(result.rows.reduce((sum, row) => sum + row.grossCents, 0)).toBe(result.grossCents)
  })

  it('reports integer cap only when an actual audience or affordability cap reduces scaled raw units', () => {
    const audienceLimited = calculateBudgetScope({
      audienceUnits: 1.5,
      poolCents: 500,
      theta: 1,
      candidates: [candidate()],
    })
    expect(audienceLimited.rows[0]?.integerCapApplied).toBe(true)

    const priceAffordable = calculateBudgetScope({
      audienceUnits: 10,
      poolCents: 150,
      theta: 1,
      candidates: [candidate({ effectivePriceCents: 100, wantedUnits: 10 })],
    })
    expect(priceAffordable.rows[0]?.integerCapApplied).toBe(true)
  })

  it('returns an empty pool for no candidates and rejects invalid scope money', () => {
    expect(calculateBudgetScope({ audienceUnits: 0, poolCents: 0, theta: 1, candidates: [] })).toMatchObject({ soldUnits: 0, grossCents: 0, rows: [] })
    expect(() => calculateBudgetScope({ audienceUnits: 1, poolCents: Number.MAX_VALUE, theta: 1, candidates: [] })).toThrow(PopSettlementInvalidError)
    expect(() => calculateBudgetScope({ audienceUnits: 1, poolCents: 1, theta: 1, candidates: [candidate(), candidate()] })).toThrow('duplicateProductId')
  })
})
