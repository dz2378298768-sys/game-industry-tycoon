/**
 * DemandPool —— M3-C1 Stage 0 纯函数（DECISION-M3-C1-001 v1.3 §3/§7）。
 *
 * 单位所有权：installBase × activity × marketShare × segmentShare × purchaseIntent。
 * REC-05：价格只影响 purchaseIntent，竞争吸引力不再重复计价。
 * 份额守恒：同一 scope Σ allocatedUnits ≤ audienceUnits。
 */
import { TUNING } from '@content/tuning'
import { earlyArcadeDemand } from '@content/opening-regions'
import { computePriceDeltaEffect } from './sales-formulas'
import { calculateBudgetScope, resolvePricingModel } from './demand-pool-budget'
import type { BudgetOrderKey, PricingModel } from './demand-pool-budget'

/** REC-05 / C1 E31. Discounts can at most double the reference-price intent. */
const MAX_DISCOUNT_DEMAND_MULTIPLIER = 2

export interface DemandScopeInput {
  marketId: string
  platformId: string
  segmentId: string
  installBaseUnits: number
  activityRate: number
  marketShare: number
  segmentShare: number
  /** 0 = 平台已退市/不可售；缺省 1 */
  availability?: number
  poolCents?: number
}

export interface DemandProductInput {
  genreId?: string
  productId: string
  companyId: string
  status: 'active' | 'retired'
  supportedPlatformIds: string[]
  audienceSegmentIds: string[]
  awarenessByScope: Record<string, number>
  quality01: number
  brand01: number
  referencePriceCents: number
  effectivePriceCents: number
  /** Derived from the previous day's posted and unreversed product marketing. */
  paidMarketingLift?: number
  /** 类型×受众亲和，0–1；缺省 0.5 */
  genreAffinityBySegment: Record<string, number>
  /** P2：模块组合亲和度；缺省 1 以兼容旧产品。 */
  moduleAffinityBySegment?: Record<string, number>
  /** 平台×类型匹配，0–1；缺省 1 */
  platformFitByPlatform?: Record<string, number>
  /** 上市前 90 天的认知下限，已由调用方按质量门算好；0 = 不启用 */
  launchAwarenessFloor?: number
  launchDay: number
  /** 清仓期 availability 乘数，缺省 1 */
  clearanceAvailability?: number
  /**
   * P2 出圈（BATCH-P2-001 §3.5）：非目标客群的进入条件，已由调用方算好折扣。
   * 缺省 = 不出圈，行为与本字段引入前逐位一致。
   * **不得与 `audienceSegmentIds` 合并**——后者参与认知度平摊（product-awareness.ts:26）。
   */
  crossoverBySegment?: Record<string, CrossoverAffinity>
  /**
   * P2 品类热度（BATCH-P2-001 §2.3 M1）：0.6–1.6 的盘子乘子。
   * 只缩放 `poolUnits`，**不进 `fit`、不改购买意向**，否则玩家无法区分
   * 「时机不对」与「设计不对」（§2.5 #2）。缺省 1 = 不改变行为。
   */
  genrePopularityMultiplier?: number
  budgetOrderKey?: BudgetOrderKey
}

/** 出圈客群的亲和与认知（调用方已乘折扣）。 */
export interface CrossoverAffinity {
  /** 类型亲和（真值，禁止依赖 computeFit 的 0.5 fallback） */
  genreAffinity: number
  /** 模块亲和；缺省 1 */
  moduleAffinity?: number
  /** 平台亲和；缺省 1 */
  platformFit?: number
  /** 原始认知度，与 `awarenessByScope` 同单位（非 0–1） */
  awareness: number
}

export interface DemandScopeResult {
  scopeKey: string
  marketId: string
  platformId: string
  segmentId: string
  audienceUnits: number
  poolUnitsTotal: number
  allocatedUnitsTotal: number
  rows: DemandRow[]
  /** budget-only: target products with positive audience before intent and awareness/reach filtering. */
  eligibleProductIds?: string[]
  /** budget-only: supported products with positive intent before awareness/reach filtering. */
  positiveIntentProductIds?: string[]
}

export interface DemandRow {
  productId: string
  companyId: string
  scopeKey: string
  audienceUnits: number
  poolUnits: number
  purchaseIntent: number
  marketingAddedIntentUnits: number
  awareness01: number
  attraction: number
  share: number
  allocatedUnits: number
  /** budget 模式下的连续/整数结算诊断；intent 模式保持缺省。 */
  pricingModel?: PricingModel
  wantedUnits?: number
  copiesUnits?: number
  gate?: number
  rawUnits?: number
  soldUnits?: number
  grossCents?: number
  scopeBudgetCents?: number
  assignedBudgetCents?: number
  spendCapCents?: number
  effectivePriceCents?: number
  referencePriceCents?: number
  integerCapApplied?: boolean
  /** P2 设计对齐 C 组：当日 `fit`（四因子乘积，clamp 后）。用于复盘输入快照。 */
  fit: number
  /** P2 设计对齐 C 组：当日价格乘子。用于复盘输入快照。 */
  priceMultiplier: number
}

export interface DemandDayResult {
  dayIndex: number
  scopes: DemandScopeResult[]
  totalAllocatedUnits: number
  totalAudienceUnits: number
}

export interface DemandTuning {
  pricingModel?: PricingModel
  theta: number
  awarenessCap: number
  launchFloorDays: number
  attractionExponents: {
    awareness: number
    quality: number
    fit: number
    brand: number
  }
}

export const DEFAULT_DEMAND_TUNING: DemandTuning = {
  theta: 1.5,
  awarenessCap: 0.6,
  launchFloorDays: 90,
  attractionExponents: {
    awareness: 0.35,
    quality: 0.30,
    fit: 0.10,
    brand: 0.05,
  },
}

export function scopeKeyOf(scope: Pick<DemandScopeInput, 'marketId' | 'platformId' | 'segmentId'>): string {
  return `${scope.marketId}:${scope.platformId}:${scope.segmentId}`
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min
  return Math.min(max, Math.max(min, value))
}

function nonNegative(value: number): number {
  return Number.isFinite(value) && value > 0 ? value : 0
}

/**
 * P2 出圈：解析某客群的亲和输入。
 *
 * 两条路径严格分开，**禁止混用 fallback**：
 * - 目标客群：读 `genreAffinityBySegment`，缺省 0.5（既有行为，不动）
 * - 出圈客群：读 `crossoverBySegment`，**缺省 0**（规格 §3.9 #4：删掉显式亲和必须归零，
 *   不能回落到 0.5——否则等于把任何出圈产品当成「中等品类亲和」）
 */
function resolveAffinity(
  product: DemandProductInput,
  segmentId: string,
  platformId: string,
): { genreAffinity: number; moduleAffinity: number; platformFit: number; isCrossover: boolean } {
  const crossover = product.crossoverBySegment?.[segmentId]
  if (crossover !== undefined) {
    return {
      genreAffinity: clamp(crossover.genreAffinity, 0, 1),
      moduleAffinity: clamp(crossover.moduleAffinity ?? 1, 0, 1),
      platformFit: clamp(crossover.platformFit ?? 1, 0, 1),
      isCrossover: true,
    }
  }
  return {
    genreAffinity: clamp(product.genreAffinityBySegment[segmentId] ?? 0.5, 0, 1),
    moduleAffinity: clamp(product.moduleAffinityBySegment?.[segmentId] ?? 1, 0, 1),
    platformFit: clamp(product.platformFitByPlatform?.[platformId] ?? 1, 0, 1),
    isCrossover: false,
  }
}

/** 四层单位所有权，各乘一次。 */
export function computeAudienceUnits(scope: DemandScopeInput): number {
  return (
    nonNegative(scope.installBaseUnits) *
    clamp(scope.activityRate, 0, 1) *
    clamp(scope.marketShare, 0, 1) *
    clamp(scope.segmentShare, 0, 1)
  )
}

/** 参考价保持既有购买意图。当前有效价通过已有弹性调整购买概率。 */
export function computePurchaseIntent(product: DemandProductInput, segmentId: string, platformId: string, marketId?: string): number {
  return computeIntentBreakdown(product, segmentId, platformId, marketId).intent
}

/**
 * 购买意向的分项拆解（P2 设计对齐 C 组）。
 *
 * `intent` 与 `computePurchaseIntent` **逐位相同**——本函数只是把同一公式的中间项
 * 一并返回，供复盘记录**输入快照**。不改变任何数值语义。
 */
export function computeIntentBreakdown(
  product: DemandProductInput,
  segmentId: string,
  platformId: string,
  marketId?: string,
): { intent: number; priceMultiplier: number; preference: number } {
  const resolved = resolveAffinity(product, segmentId, platformId)
  const { genreAffinity, moduleAffinity, platformFit } = resolved
  const { effectivePriceCents, referencePriceCents } = product
  if (
    !Number.isFinite(effectivePriceCents) || effectivePriceCents <= 0 ||
    !Number.isFinite(referencePriceCents) || referencePriceCents <= 0
  ) return { intent: 0, priceMultiplier: 0, preference: 1 }
  const { effect } = computePriceDeltaEffect(effectivePriceCents, referencePriceCents, TUNING.sales)
  const regional = earlyArcadeDemand(marketId, platformId)
  const preference = regional?.genreWeights[product.genreId ?? ''] ?? 1
  const priceMultiplier = Math.min(Math.exp(-effect * (regional?.priceSensitivity ?? 1)), MAX_DISCOUNT_DEMAND_MULTIPLIER)
  return {
    intent: clamp(genreAffinity * preference * moduleAffinity * platformFit * priceMultiplier, 0, 1),
    priceMultiplier,
    preference,
  }
}

export function computeLaunchAwarenessFloor(params: {
  storeVisibility: number
  genreMatch: number
  finalQualityScore: number
}): number {
  const qualityGate = clamp((params.finalQualityScore - 40) / 40, 0, 1)
  const base = 0.05 + 0.10 * clamp(params.storeVisibility, 0, 1) * clamp(params.genreMatch, 0, 1)
  return clamp(base, 0, 0.15) * qualityGate
}

/** P2 出圈门槛与折扣（单位：比例 / 倍率）。所有数值仅此处定义。 */
export const CROSSOVER_TUNING = {
  /** 出圈质量门槛（0–1）：低于此值不可能出圈 */
  qualityThreshold: 0.75,
  /** 出圈口碑门槛（0–100）：与质量门槛同时满足才出圈 */
  reviewThreshold: 80,
  /** 出圈客群亲和折扣：fit × 此值 */
  affinityDiscount: 0.6,
  /** 出圈客群认知折扣：认知度 × 此值 */
  awarenessDiscount: 0.5,
} as const

/**
 * 出圈资格判定（规格 §3.5）。
 *
 * 质量与口碑同时过线才可能出圈——平庸作品出不去，神作出得去。
 * `reviewScore` 为 null（未评分）时视为不满足，避免「刚上市无评分即出圈」。
 */
export function isCrossoverEligible(params: {
  quality01: number
  reviewScore: number | null | undefined
}): boolean {
  if (!Number.isFinite(params.quality01) || params.quality01 < CROSSOVER_TUNING.qualityThreshold) return false
  const review = params.reviewScore
  if (typeof review !== 'number' || !Number.isFinite(review)) return false
  return review >= CROSSOVER_TUNING.reviewThreshold
}

/**
 * 构建出圈客群表（规格 §3.5）。
 *
 * 只为「不在 `audienceSegmentIds` 内、且该年代可用」的客群生成条目。
 * 亲和用**显式计算的真值 × 折扣**，绝不留给 `computeFit` 走 0.5 fallback。
 *
 * @param targetSegmentIds 目标客群（不会出现在返回值里）
 * @param allSegmentIds 该年代全部可用客群
 * @param affinityOf 某客群对该品类（含题材）的亲和真值，0–1
 * @param awarenessByMarket 该市场当前的认知度原始值（0–1 之外的同一标度）
 */
export function buildCrossoverSegments(params: {
  eligible: boolean
  targetSegmentIds: readonly string[]
  allSegmentIds: readonly string[]
  affinityOf: (segmentId: string) => number
  moduleAffinityOf?: (segmentId: string) => number
  platformFitOf?: (platformId: string) => number
  awarenessByMarket: Readonly<Record<string, number>>
  markets: readonly string[]
}): Record<string, CrossoverAffinity> | undefined {
  if (!params.eligible) return undefined
  const targets = new Set(params.targetSegmentIds)
  const result: Record<string, CrossoverAffinity> = {}
  // 认知度：多市场取最大值，再乘折扣。取最大而非求和，避免多市场产品重复放大。
  const marketValues = params.markets
    .map((marketId) => params.awarenessByMarket[marketId])
    .filter((value): value is number => typeof value === 'number' && Number.isFinite(value))
  if (marketValues.length === 0) return undefined
  const baseAwareness = Math.max(...marketValues) * CROSSOVER_TUNING.awarenessDiscount
  if (!(baseAwareness > 0)) return undefined
  for (const segmentId of params.allSegmentIds) {
    if (targets.has(segmentId)) continue
    const affinity = params.affinityOf(segmentId)
    if (!Number.isFinite(affinity) || affinity <= 0) continue
    result[segmentId] = {
      genreAffinity: clamp(affinity * CROSSOVER_TUNING.affinityDiscount, 0, 1),
      moduleAffinity: clamp(params.moduleAffinityOf?.(segmentId) ?? 1, 0, 1),
      awareness: baseAwareness,
    }
  }
  return Object.keys(result).length > 0 ? result : undefined
}

export function computeAwareness01(params: {
  awareness: number
  launchAwarenessFloor: number
  dayIndex: number
  launchDay: number
  tuning?: Pick<DemandTuning, 'awarenessCap' | 'launchFloorDays'>
}): number {
  const tuning = params.tuning ?? DEFAULT_DEMAND_TUNING
  const raw = clamp(params.awareness / tuning.awarenessCap, 0, 1)
  const elapsed = params.dayIndex - params.launchDay
  if (elapsed < 0) return 0
  const floorWindow = tuning.launchFloorDays
  let floor = 0
  if (elapsed < floorWindow) {
    floor = clamp(params.launchAwarenessFloor, 0, 1)
  } else if (elapsed < floorWindow * 2) {
    // 窗口结束后 90 天线性淡出，避免第 90 天直接掉到 0
    const fade = 1 - (elapsed - floorWindow) / floorWindow
    floor = clamp(params.launchAwarenessFloor, 0, 1) * clamp(fade, 0, 1)
  }
  return Math.max(raw, floor)
}

export function computeMarketingLift(spendCents: number, marketingBaseCents: number): number {
  const base = Math.max(1, marketingBaseCents)
  return clamp(1 + 0.5 * Math.log1p(nonNegative(spendCents) / base), 1.0, 2.0)
}

export function computeAttraction(params: {
  awareness01: number
  quality01: number
  fit: number
  brand01: number
  marketingLift?: number
  availability?: number
  tuning?: Pick<DemandTuning, 'attractionExponents'>
}): number {
  const e = (params.tuning ?? DEFAULT_DEMAND_TUNING).attractionExponents
  return (
    Math.pow(clamp(params.awareness01, 0, 1), e.awareness) *
    Math.pow(clamp(params.quality01, 0, 1), e.quality) *
    Math.pow(clamp(params.fit, 0, 1), e.fit) *
    Math.pow(clamp(params.brand01, 0, 1), e.brand) *
    nonNegative(params.marketingLift ?? 1) *
    clamp(params.availability ?? 1, 0, 1)
  )
}

function computeFit(product: DemandProductInput, scope: DemandScopeInput): number {
  const resolved = resolveAffinity(product, scope.segmentId, scope.platformId)
  return clamp(resolved.genreAffinity * resolved.moduleAffinity * resolved.platformFit, 0.05, 1)
}

function computeBudgetFit(product: DemandProductInput, scope: DemandScopeInput): number {
  const resolved = resolveAffinity(product, scope.segmentId, scope.platformId)
  return clamp(resolved.genreAffinity * resolved.moduleAffinity * resolved.platformFit, 0, 1)
}

function computeBudgetAttraction(params: {
  awareness01: number
  fit: number
  brand01: number
  availability: number
  tuning: DemandTuning
}): number {
  const exponents = params.tuning.attractionExponents
  return (
    Math.pow(clamp(params.awareness01, 0, 1), exponents.awareness) *
    Math.pow(clamp(params.fit, 0, 1), exponents.fit) *
    Math.pow(clamp(params.brand01, 0, 1), exponents.brand) *
    clamp(params.availability, 0, 1)
  )
}

/**
 * 产品能否进入该 scope。
 *
 * 目标客群：平台在支持列表内即通过（既有行为）。
 * 出圈客群：平台在支持列表内 **且** `crossoverBySegment` 显式列出该客群才通过。
 * 出圈判定不读 `audienceSegmentIds`——那条数组同时承担认知度平摊职责，
 * 合并会让目标客群认知度被稀释（规格 §3.4 红线）。
 */
function productSupportsScope(product: DemandProductInput, scope: DemandScopeInput): boolean {
  if (product.status !== 'active') return false
  if (!product.supportedPlatformIds.includes(scope.platformId)) return false
  if (product.audienceSegmentIds.includes(scope.segmentId)) return true
  return product.crossoverBySegment?.[scope.segmentId] !== undefined
}

/**
 * 同一 scope 内按 attraction^θ 分份额；整数用最大余数法。
 * 每个产品上限 floor(poolUnits)，总量上限 floor(audienceUnits)。
 */
export function allocateScope(params: {
  audienceUnits: number
  candidates: Array<{ productId: string; poolUnits: number; attraction: number }>
  theta?: number
}): { allocations: Map<string, { share: number; allocatedUnits: number }>; totalUnits: number; droppedUnits: number } {
  const theta = params.theta ?? DEFAULT_DEMAND_TUNING.theta
  const audience = Math.max(0, Math.floor(nonNegative(params.audienceUnits)))
  const candidates = params.candidates
    .filter((c) => nonNegative(c.poolUnits) > 0 && Number.isFinite(c.attraction) && c.attraction > 0)
    .slice()
    .sort((a, b) => a.productId.localeCompare(b.productId))

  const allocations = new Map<string, { share: number; allocatedUnits: number }>()
  if (candidates.length === 0 || audience === 0) {
    return { allocations, totalUnits: 0, droppedUnits: 0 }
  }

  const weights = candidates.map((c) => Math.pow(c.attraction, theta))
  const weightSum = weights.reduce((sum, w) => sum + w, 0)
  if (!Number.isFinite(weightSum) || weightSum <= 0) {
    return { allocations, totalUnits: 0, droppedUnits: 0 }
  }

  // 注意：`poolUnits` 是单个产品的需求上限，`share` 只决定它分到多少权重份额，
  // 所以 ΣrawUnits ≈ ΣpoolUnits，可以超过受众总量（P2 品类热度会把 pool 抬到 audience 之上）。
  // 人口是硬上限：超出部分按「件数从多到少」等比削减，**不凭空造人**
  // （BATCH-P2-001 §2.5 / §3.9 #5）。ΣpoolUnits ≤ audience 时削减量为 0，逐位不变。
  const raw = candidates.map((c, index) => {
    const share = weights[index]! / weightSum
    const rawUnits = nonNegative(c.poolUnits) * share
    const cap = Math.floor(nonNegative(c.poolUnits))
    const units = Math.min(cap, Math.floor(rawUnits))
    return {
      productId: c.productId,
      share,
      rawUnits,
      cap,
      units,
      remainder: rawUnits - Math.floor(rawUnits),
    }
  })

  let total = raw.reduce((sum, r) => sum + r.units, 0)
  const rawSum = raw.reduce((sum, r) => sum + r.rawUnits, 0)
  const target = Math.min(audience, Math.floor(rawSum), raw.reduce((sum, r) => sum + r.cap, 0))

  // 人口上限削减：只在 total > target 时发生。按件数降序削减，最大余数相同则按 id 升序，
  // 保证结果确定、可复现（与既有的 productId 字典序 tie-break 一致）。
  if (total > target) {
    let over = total - target
    const trimOrder = raw
      .slice()
      .sort((a, b) => {
        if (b.units !== a.units) return b.units - a.units
        return a.productId.localeCompare(b.productId)
      })
    for (const row of trimOrder) {
      if (over <= 0) break
      const cut = Math.min(row.units, over)
      row.units -= cut
      over -= cut
    }
    total = raw.reduce((sum, r) => sum + r.units, 0)
  }

  const residual = Math.max(0, target - total)

  const byRemainder = raw
    .slice()
    .sort((a, b) => {
      if (b.remainder !== a.remainder) return b.remainder - a.remainder
      return a.productId.localeCompare(b.productId)
    })

  let left = residual
  for (const row of byRemainder) {
    if (left <= 0) break
    if (row.units >= row.cap) continue
    row.units += 1
    left -= 1
    total += 1
  }

  for (const row of raw) {
    allocations.set(row.productId, { share: row.share, allocatedUnits: row.units })
  }
  return { allocations, totalUnits: total, droppedUnits: Math.max(0, rawSum - total) }
}

/** 一天的完整需求池：先算 audience，再按 scope 分配。 */
export function buildDailyDemand(params: {
  dayIndex: number
  scopes: DemandScopeInput[]
  products: DemandProductInput[]
  tuning?: DemandTuning
  pricingModel?: PricingModel
}): DemandDayResult {
  const tuning = params.tuning ?? DEFAULT_DEMAND_TUNING
  const pricingModel = resolvePricingModel(params.pricingModel ?? tuning.pricingModel)
  const results: DemandScopeResult[] = []
  let totalAllocated = 0
  let totalAudience = 0

  for (const scope of params.scopes.slice().sort((a, b) => scopeKeyOf(a).localeCompare(scopeKeyOf(b)))) {
    const key = scopeKeyOf(scope)
    const audienceUnits = computeAudienceUnits(scope)
    const availability = clamp(scope.availability ?? 1, 0, 1)
    if ((audienceUnits <= 0 && pricingModel === 'intent') || availability <= 0) {
      results.push({
        scopeKey: key,
        marketId: scope.marketId,
        platformId: scope.platformId,
        segmentId: scope.segmentId,
        audienceUnits,
        poolUnitsTotal: 0,
        allocatedUnitsTotal: 0,
        rows: [],
        ...(pricingModel === 'budget' ? { eligibleProductIds: [], positiveIntentProductIds: [] } : {}),
      })
      totalAudience += audienceUnits
      continue
    }

    const candidates = []
    const eligibleProductIds = new Set<string>()
    const positiveIntentProductIds = new Set<string>()
    for (const product of params.products) {
      if (!productSupportsScope(product, scope)) continue
      const resolved = resolveAffinity(product, scope.segmentId, scope.platformId)
      if (pricingModel === 'budget' && resolved.isCrossover) continue
      if (pricingModel === 'budget' && audienceUnits > 0 &&
        product.supportedPlatformIds.includes(scope.platformId) && product.audienceSegmentIds.includes(scope.segmentId)) {
        eligibleProductIds.add(product.productId)
      }
      const regional = earlyArcadeDemand(scope.marketId, scope.platformId)
      const preference = regional?.genreWeights[product.genreId ?? ''] ?? 1
      const interest = clamp(resolved.genreAffinity * preference * resolved.moduleAffinity * resolved.platformFit, 0, 1)
      const baseIntent = pricingModel === 'budget'
        ? interest
        : computePurchaseIntent(product, scope.segmentId, scope.platformId, scope.marketId)
      const promotion = clamp(product.paidMarketingLift ?? 1, 1, 2) - 1
      const purchaseIntent = baseIntent + baseIntent * (1 - baseIntent) * promotion
      // 品类热度只缩放「有多少人可能买」，不改变意向本身（§2.5 #2 边界）。
      // 缺省 1 → 与字段引入前逐位一致。
      const popularity = nonNegative(product.genrePopularityMultiplier ?? 1) || 1
      const poolUnits = audienceUnits * purchaseIntent * popularity
      if (pricingModel === 'budget' && product.supportedPlatformIds.includes(scope.platformId) &&
        product.audienceSegmentIds.includes(scope.segmentId) && purchaseIntent > 0 && poolUnits > 0) {
        positiveIntentProductIds.add(product.productId)
      }
      if (poolUnits <= 0) continue
      // 出圈 scope 没有 awarenessByScope 条目（该数组只覆盖目标客群），
      // 必须回落到 crossoverBySegment 的显式认知度；两者都没有 → 不产生需求。
      const crossover = product.crossoverBySegment?.[scope.segmentId]
      const awareness = product.awarenessByScope[key] ?? crossover?.awareness
      if (awareness === undefined) continue
      const fit = pricingModel === 'budget' ? computeBudgetFit(product, scope) : computeFit(product, scope)
      const awareness01 = computeAwareness01({
        awareness,
        launchAwarenessFloor: pricingModel === 'budget' ? 0 : (product.launchAwarenessFloor ?? 0),
        dayIndex: params.dayIndex,
        launchDay: product.launchDay,
        tuning,
      })
      const availabilityFactor = pricingModel === 'budget'
        ? availability
        : availability * clamp(product.clearanceAvailability ?? 1, 0, 1)
      const attraction = pricingModel === 'budget'
        ? computeBudgetAttraction({ awareness01, fit, brand01: product.brand01, availability: availabilityFactor, tuning })
        : computeAttraction({ awareness01, quality01: product.quality01, fit, brand01: product.brand01, availability: availabilityFactor, tuning })
      const marketingAddedIntentUnits = Math.floor(poolUnits) - Math.floor(audienceUnits * baseIntent * popularity)
      const breakdown = computeIntentBreakdown(product, scope.segmentId, scope.platformId, scope.marketId)
      candidates.push({
        productId: product.productId,
        companyId: product.companyId,
        purchaseIntent,
        poolUnits,
        marketingAddedIntentUnits,
        awareness01,
        attraction,
        fit,
        priceMultiplier: pricingModel === 'budget' ? 1 : breakdown.priceMultiplier,
        wantedUnits: pricingModel === 'budget' ? audienceUnits * clamp(purchaseIntent * popularity, 0, 1) : poolUnits,
        quality01: product.quality01,
        effectivePriceCents: product.effectivePriceCents,
        referencePriceCents: product.referencePriceCents,
        orderKey: product.budgetOrderKey,
      })
    }

    const budgetResult = pricingModel === 'budget'
      ? calculateBudgetScope({
          audienceUnits,
          poolCents: scope.poolCents ?? 0,
          theta: tuning.theta,
          candidates: candidates.map((candidate) => {
            if (candidate.orderKey === undefined) throw new Error(`Missing budget order key: ${candidate.productId}`)
            return {
              productId: candidate.productId,
              orderKey: candidate.orderKey,
              wantedUnits: candidate.wantedUnits,
              attraction: candidate.attraction,
              quality01: candidate.quality01,
              effectivePriceCents: candidate.effectivePriceCents,
              referencePriceCents: candidate.referencePriceCents,
            }
          }),
        })
      : undefined
    const allocation = pricingModel === 'intent'
      ? allocateScope({ audienceUnits, candidates, theta: tuning.theta })
      : undefined
    const budgetByProduct = new Map(budgetResult?.rows.map((row) => [row.productId, row]) ?? [])
    const rows: DemandRow[] = candidates
      .slice()
      .sort((a, b) => a.productId.localeCompare(b.productId))
      .map((candidate) => {
        const a = allocation?.allocations.get(candidate.productId)
        const budget = budgetByProduct.get(candidate.productId)
        return {
          productId: candidate.productId,
          companyId: candidate.companyId,
          scopeKey: key,
          audienceUnits,
          poolUnits: candidate.poolUnits,
          purchaseIntent: candidate.purchaseIntent,
          marketingAddedIntentUnits: candidate.marketingAddedIntentUnits,
          awareness01: candidate.awareness01,
          attraction: candidate.attraction,
          share: budget?.share ?? a?.share ?? 0,
          allocatedUnits: budget?.soldUnits ?? a?.allocatedUnits ?? 0,
          ...(budget !== undefined ? {
            pricingModel,
            wantedUnits: budget.wantedUnits,
            copiesUnits: budget.copiesUnits,
            gate: budget.gate,
            rawUnits: budget.rawUnits,
            soldUnits: budget.soldUnits,
            grossCents: budget.grossCents,
            scopeBudgetCents: budgetResult!.poolCents,
            assignedBudgetCents: budget.assignedBudgetCents,
            spendCapCents: budget.spendCapCents,
            effectivePriceCents: budget.effectivePriceCents,
            referencePriceCents: budget.referencePriceCents,
            integerCapApplied: budget.integerCapApplied,
          } : {}),
          fit: candidate.fit,
          priceMultiplier: candidate.priceMultiplier,
        }
      })

    const allocated = rows.reduce((sum, row) => sum + row.allocatedUnits, 0)
    results.push({
      scopeKey: key,
      marketId: scope.marketId,
      platformId: scope.platformId,
      segmentId: scope.segmentId,
      audienceUnits,
      poolUnitsTotal: candidates.reduce((sum, c) => sum + c.poolUnits, 0),
      allocatedUnitsTotal: allocated,
      rows,
      ...(pricingModel === 'budget' ? {
        eligibleProductIds: [...eligibleProductIds].sort(),
        positiveIntentProductIds: [...positiveIntentProductIds].sort(),
      } : {}),
    })
    totalAllocated += allocated
    totalAudience += audienceUnits
  }

  return {
    dayIndex: params.dayIndex,
    scopes: results,
    totalAllocatedUnits: totalAllocated,
    totalAudienceUnits: totalAudience,
  }
}

/** 从 TUNING 读取 C1 需求池参数；缺省回退默认值。 */
export function demandTuningFromContent(pricingModelOverride?: unknown): DemandTuning {
  const c1 = (TUNING as unknown as { c1?: { demand?: Partial<DemandTuning> } }).c1?.demand
  return {
    ...DEFAULT_DEMAND_TUNING,
    ...c1,
    pricingModel: resolvePricingModel(pricingModelOverride ?? c1?.pricingModel),
    attractionExponents: {
      ...DEFAULT_DEMAND_TUNING.attractionExponents,
      ...(c1?.attractionExponents ?? {}),
    },
  }
}
