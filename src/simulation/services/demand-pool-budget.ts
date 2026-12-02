export type PricingModel = 'intent' | 'budget'

export function resolvePricingModel(value: unknown): PricingModel {
  if (value === undefined) return 'intent'
  if (value === 'intent' || value === 'budget') return value
  throw new Error(`Invalid C1 pricingModel: ${String(value)}`)
}

export const BUDGET_PRICE_GATE = {
  qualityFloor: 0.1,
  qualityBar: 0.5,
  priceBeta: 0.25,
} as const

export interface BudgetOrderKey {
  kind: 'opening' | 'project'
  index?: number
  id?: string
}

export interface BudgetCandidateInput {
  productId: string
  orderKey: BudgetOrderKey
  wantedUnits: number
  attraction: number
  quality01: number
  effectivePriceCents: number
  referencePriceCents: number
}

export interface BudgetCandidateResult extends BudgetCandidateInput {
  gate: number
  weight: number
  share: number
  assignedBudgetCents: number
  spendCapCents: number
  copiesUnits: number
  rawUnits: number
  soldUnits: number
  grossCents: number
  integerCapApplied: boolean
}

export interface BudgetScopeResult {
  audienceUnits: number
  poolCents: number
  spendableCents: number
  soldUnits: number
  grossCents: number
  rows: BudgetCandidateResult[]
}

export class PopSettlementInvalidError extends Error {
  readonly code = 'POP_SETTLEMENT_INVALID'

  constructor(field: string) {
    super(`POP_SETTLEMENT_INVALID: field=${field}`)
    this.name = 'PopSettlementInvalidError'
  }
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value))
}

function compareText(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0
}

export function compareOrderKey(a: BudgetOrderKey, b: BudgetOrderKey): number {
  if (a.kind !== b.kind) return a.kind === 'opening' ? -1 : 1
  if (a.kind === 'opening') return compareText(a.id ?? '', b.id ?? '')
  return (a.index ?? -1) - (b.index ?? -1)
}

export function computeBudgetQualityGate(quality01: number, effectivePriceCents: number, referencePriceCents: number): number {
  if (
    !Number.isFinite(quality01) ||
    !Number.isSafeInteger(effectivePriceCents) || effectivePriceCents <= 0 ||
    !Number.isSafeInteger(referencePriceCents) || referencePriceCents <= 0
  ) return 0

  const quality = clamp01(quality01)
  if (quality <= BUDGET_PRICE_GATE.qualityFloor) return 0

  const priceRel = effectivePriceCents / referencePriceCents
  if (!Number.isFinite(priceRel) || priceRel <= 0) return 0
  const required = BUDGET_PRICE_GATE.qualityBar * priceRel ** BUDGET_PRICE_GATE.priceBeta
  if (required <= BUDGET_PRICE_GATE.qualityFloor) return 1
  return clamp01((quality - BUDGET_PRICE_GATE.qualityFloor) / (required - BUDGET_PRICE_GATE.qualityFloor))
}

function validateScope(audienceUnits: number, poolCents: number, theta: number): number {
  if (!Number.isFinite(audienceUnits) || audienceUnits < 0 || !Number.isSafeInteger(Math.floor(audienceUnits))) throw new PopSettlementInvalidError('audienceUnits')
  if (!Number.isFinite(poolCents) || poolCents < 0) throw new PopSettlementInvalidError('poolCents')
  if (!Number.isSafeInteger(Math.floor(poolCents))) throw new PopSettlementInvalidError('poolCents')
  if (!Number.isFinite(theta) || theta <= 0) throw new PopSettlementInvalidError('theta')
  return Math.floor(poolCents)
}

export function calculateBudgetScope(params: {
  audienceUnits: number
  poolCents: number
  theta: number
  candidates: readonly BudgetCandidateInput[]
}): BudgetScopeResult {
  const spendableCents = validateScope(params.audienceUnits, params.poolCents, params.theta)
  const sourceIds = new Set<string>()
  const orderKeys = new Set<string>()
  const rows = params.candidates.flatMap((candidate) => {
    if (sourceIds.has(candidate.productId)) throw new PopSettlementInvalidError('duplicateProductId')
    sourceIds.add(candidate.productId)
    const key = candidate.orderKey.kind === 'opening'
      ? `opening:${candidate.orderKey.id ?? ''}`
      : `project:${candidate.orderKey.index ?? ''}`
    if (
      (candidate.orderKey.kind === 'opening' && (!candidate.orderKey.id || candidate.orderKey.index !== undefined)) ||
      (candidate.orderKey.kind === 'project' && (!Number.isSafeInteger(candidate.orderKey.index) || candidate.orderKey.index! < 0 || candidate.orderKey.id !== undefined)) ||
      (candidate.orderKey.kind !== 'opening' && candidate.orderKey.kind !== 'project') ||
      orderKeys.has(key)
    ) throw new PopSettlementInvalidError('budgetOrderKey')
    orderKeys.add(key)

    const validPrice = Number.isSafeInteger(candidate.effectivePriceCents) && candidate.effectivePriceCents > 0
    const validReference = Number.isSafeInteger(candidate.referencePriceCents) && candidate.referencePriceCents > 0
    const attraction = candidate.attraction
    if (
      !validPrice || !validReference || !Number.isFinite(candidate.wantedUnits) || candidate.wantedUnits <= 0 ||
      !Number.isFinite(attraction) || attraction <= 0
    ) return []

    const weight = attraction ** params.theta
    if (!Number.isFinite(weight) || weight <= 0) return []
    const gate = computeBudgetQualityGate(candidate.quality01, candidate.effectivePriceCents, candidate.referencePriceCents)
    return [{ ...candidate, gate, weight, share: 0, assignedBudgetCents: 0, spendCapCents: 0, copiesUnits: 0, rawUnits: 0, soldUnits: 0, grossCents: 0, integerCapApplied: false }]
  }).sort((a, b) => compareOrderKey(a.orderKey, b.orderKey))

  const totalWeight = rows.reduce((sum, row) => sum + row.weight, 0)
  if (!Number.isFinite(totalWeight)) throw new PopSettlementInvalidError('totalWeight')
  if (rows.length === 0 || totalWeight <= 0) {
    return { audienceUnits: params.audienceUnits, poolCents: params.poolCents, spendableCents, soldUnits: 0, grossCents: 0, rows }
  }

  for (const row of rows) {
    row.share = row.weight / totalWeight
    row.assignedBudgetCents = params.poolCents * row.share
  }

  let uncommitted = spendableCents
  for (const row of rows) {
    row.spendCapCents = Math.min(Math.floor(row.assignedBudgetCents), uncommitted)
    uncommitted -= row.spendCapCents
    row.copiesUnits = row.assignedBudgetCents / row.effectivePriceCents
    row.rawUnits = row.gate * Math.min(row.wantedUnits, row.copiesUnits)
  }

  const rawTotal = rows.reduce((sum, row) => sum + row.rawUnits, 0)
  const audienceScale = rawTotal > params.audienceUnits && rawTotal > 0 ? params.audienceUnits / rawTotal : 1
  let audienceLeft = Math.floor(params.audienceUnits)
  for (const row of rows) {
    const scaledRaw = row.rawUnits * audienceScale
    const unitsAffordable = Math.floor(row.spendCapCents / row.effectivePriceCents)
    row.soldUnits = Math.min(Math.floor(scaledRaw), unitsAffordable, audienceLeft)
    row.integerCapApplied = row.soldUnits < scaledRaw
    row.grossCents = row.soldUnits * row.effectivePriceCents
    if (!Number.isSafeInteger(row.soldUnits) || !Number.isSafeInteger(row.grossCents) || row.grossCents < 0) {
      throw new PopSettlementInvalidError('grossCents')
    }
    audienceLeft -= row.soldUnits
  }

  const grossCents = rows.reduce((sum, row) => sum + row.grossCents, 0)
  if (!Number.isSafeInteger(grossCents) || grossCents > spendableCents) throw new PopSettlementInvalidError('grossCents')
  return {
    audienceUnits: params.audienceUnits,
    poolCents: params.poolCents,
    spendableCents,
    soldUnits: rows.reduce((sum, row) => sum + row.soldUnits, 0),
    grossCents,
    rows,
  }
}
