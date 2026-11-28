import type { Company } from '@domain/entities/company'
import type { EstimateBundle } from '@domain/entities/product-blueprint'
import type { BrandCarryover, BrandCarryoverSegment } from '@domain/value-objects/brand-carryover'

export type { BrandCarryover, BrandCarryoverSegment } from '@domain/value-objects/brand-carryover'

/** §2.5 量纲：记忆强度 M ∈ [0,100]（业务值「记忆强度上限 100」= 代码单位值 100）。 */
const MEMORY_MIN = 0
const MEMORY_MAX = 100

/**
 * `clamp(Number.isFinite(M[cid]) ? M[cid] : 0, 0, 100)`（§2.2 / §6 #3、#4）。
 * NaN / ±Infinity → 0；负值 → 0；越界 → 夹到 [0,100]。
 */
function memoryPointsOf(value: number | undefined): number {
  if (value === undefined || !Number.isFinite(value)) return MEMORY_MIN
  return Math.min(MEMORY_MAX, Math.max(MEMORY_MIN, value))
}

/**
 * §2.2：第一款口碑进入第二款（数值层）的派生纯函数。
 *
 * - `memoryPoints = clamp(M[cid], 0, 100)`；`carryover01 = memoryPoints / 100 ∈ [0,1]`。
 * - `average01` = 目标消费者客群 `carryover01` 的算术均值；**空数组 → 0**（除零保护）；
 *   **单客群 → 该客群值**（不是 0，P1-3 裁定）。
 * - `hasHistory = 记忆表键数 >= 2`，仅提示层使用，不进入数值。
 * - **唯一数据源**：`parseSave()` 后的 `WorldState.company.brandMemoryBySegment`。禁会话缓存、
 *   禁 `getLatestDemandFeedback`、禁内存态；因此冷读档可重复。
 * - 键**一律是消费者客群 id**（`arcade_enthusiasts` …），不是标签 id（`SEG-YOUTH`）。
 *   本函数**不做标签解析**：映射由调用方经 `REC03_SEGMENT_MAP` 完成（P0-3）。
 *
 * 红线：返回值只进 `MarketFitChannel.brandCarryover01` / `brandCarryoverBySegment` 并列字段，
 * 以及结算侧 `brand01` 的既有 `memoryAverage` 来源；**不改** `positioningFit`（Jaccard）、
 * `genreFit`（cosine）、`brand01` 公式本体，也不是第五通道或综合分。
 */
export function brandCarryoverForSecondGame(
  company: Pick<Company, 'brandMemoryBySegment'>,
  consumerSegmentIds: readonly string[],
): BrandCarryover {
  const memory = company.brandMemoryBySegment ?? {}
  const bySegment: Record<string, BrandCarryoverSegment> = {}
  let sum = 0
  for (const cid of consumerSegmentIds) {
    const memoryPoints = memoryPointsOf(memory[cid])
    const carryover01 = memoryPoints / 100
    bySegment[cid] = { memoryPoints, carryover01 }
    sum += carryover01
  }
  // §6 #6：空数组 → 0（除零保护）；§6 #2：单客群 → 该客群值。
  const average01 = consumerSegmentIds.length === 0 ? 0 : sum / consumerSegmentIds.length
  return { bySegment, average01, hasHistory: Object.keys(memory).length >= 2 }
}

/**
 * §6 #7：`targetSegmentClaims` 中某标签在 `REC03_SEGMENT_MAP` 无对应消费者 id 时会被
 * `filter` 丢弃（与 `game-world.ts` 的 `legacySegmentIds` 同语义）；**全部标签无映射**时
 * `average01 = 0`，UI 不得静默显示 0，须显示显式文案。
 *
 * 返回非 `null` 即为应显示的文案键（`editor.readout.noMappedSegments`）；返回 `null` 表示正常显示数值。
 */
export function carryoverCopyKey(options: { claimCount: number; mappedSegmentCount: number }): string | null {
  if (options.claimCount > 0 && options.mappedSegmentCount === 0) return 'editor.readout.noMappedSegments'
  return null
}

/**
 * P1-5 / §6 #8：旧档读路径兜底。
 *
 * 旧快照的 `estimates` **必然非空**（`lockVersion` 传入 estimates），因此
 * `game-world.ts` 的 `saved.snapshot.estimates ?? estimateFourChannels(...)` 右侧不会触发，
 * 旧档 `marketFit.brandCarryover01` 会是 `undefined`（类型却是必填 `number`）。
 * 读路径必须 `?? 0` 兜底（显示 0、不抛错），**不得依赖该处重算补齐**。
 *
 * 有限且已存在的字段原样返回同一对象（零拷贝）；缺字段时返回补默认值后的新对象。
 */
export function withBrandCarryoverDefaults(estimates: EstimateBundle): EstimateBundle {
  const marketFit = estimates.marketFit
  const carryover01: unknown = marketFit.brandCarryover01
  const bySegment: unknown = marketFit.brandCarryoverBySegment
  const carryoverOk = typeof carryover01 === 'number' && Number.isFinite(carryover01)
  const bySegmentOk = typeof bySegment === 'object' && bySegment !== null
  if (carryoverOk && bySegmentOk) return estimates
  return {
    ...estimates,
    marketFit: {
      ...marketFit,
      brandCarryover01: carryoverOk ? (carryover01 as number) : 0,
      brandCarryoverBySegment: bySegmentOk ? (bySegment as Record<string, number>) : {},
    },
  }
}
