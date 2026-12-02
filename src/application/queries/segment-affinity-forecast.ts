/**
 * 立项市场预判（BATCH-P2-001 §1.3.1 / §3.6）。
 *
 * 回答玩家一个问题：**这群人会有多想买？**——但只回答「档位」，不回答数值。
 *
 * 三条与规格对齐的约束：
 * 1. 返回的是 `AffinityBand`（挚爱/热爱/感兴趣/一般/冷淡），**不含原始亲和值**。
 *    调用方拿不到 0.68，因此不可能把它渲染出来（结构上防泄漏，比约定可靠）。
 * 2. 对目标客群给出「此刻的档位」，对非目标客群给出「做成爆款后的出圈档位」——
 *    后者是潜力预告，不是承诺，所以单独字段、单独文案。
 * 3. 顺带给出定价体检：这个价位在该客群要攒几个月，是否已超出承受范围。
 *    这是 POP-1 预算模型对玩家唯一的可见出口（§4.5 裁定 1「必须做 UI 提示」）。
 *
 * 为什么出圈档位在立项就可见：出圈的**门槛**是质量与口碑（代码里定），
 * 而**亲和**在立项时已经确定（品类×客群是内容表常量）。
 * 玩家该在立项就知道「这条路值不值得追」，而不是上市后才发现白干。
 */
import { genreSegmentAffinity, referencePriceCents } from '@content/c1-content'
import { affinityBandOf, affinityBandRank, type AffinityBand } from '@domain/value-objects/affinity-band'
import { affordabilityDetail } from '@content/segment-population'
import { CROSSOVER_TUNING } from '@simulation/services/demand-pool'

export interface SegmentAffinityForecastRow {
  segmentId: string
  /** 目标客群：当下的意愿档位 */
  band: AffinityBand
  /** 是否为玩家勾选的目标客群 */
  targeted: boolean
  /**
   * 仅非目标客群有值：达到出圈门槛（质量 + 口碑）后的意愿档位。
   * 已经打过 `CROSSOVER_TUNING.affinityDiscount` 折扣。
   */
  crossoverBand?: AffinityBand
  /** 按当前定价需要攒的月数；0 = 当月买得起 */
  monthsToAfford: number
  /** 定价已超出该客群可承受上限，正常销售会明显掉量 */
  unaffordable: boolean
}

export interface SegmentAffinityForecastInput {
  genreId: string
  platformId: string
  year: number
  /** 该年代全部可选客群 */
  segmentIds: readonly string[]
  /** 玩家勾选的目标客群 */
  targetedSegmentIds: readonly string[]
  /** 定价（美分）；缺省用该品类×平台×客群的参考价 */
  priceCents?: number
}

/**
 * 生成立项市场预判。
 *
 * 排序：目标客群在前，其次按档位从高到低，最后按客群 id —— 保证渲染确定。
 */
export function segmentAffinityForecast(
  input: SegmentAffinityForecastInput,
): SegmentAffinityForecastRow[] {
  const targets = new Set(input.targetedSegmentIds)
  const rows: SegmentAffinityForecastRow[] = []

  for (const segmentId of input.segmentIds) {
    const affinity = genreSegmentAffinity(input.genreId, segmentId)
    if (!Number.isFinite(affinity)) continue
    const targeted = targets.has(segmentId)
    const priceCents = input.priceCents ?? referencePriceCents(input.genreId, input.platformId, segmentId)
    const afford = affordabilityDetail({ priceCents, segmentId, year: input.year })

    const row: SegmentAffinityForecastRow = {
      segmentId,
      band: affinityBandOf(affinity),
      targeted,
      monthsToAfford: afford.monthsToAfford,
      unaffordable: afford.multiplier < 1,
    }
    // 出圈只对非目标客群有意义：目标客群本来就是核心盘，谈「出圈」是自欺。
    if (!targeted && affinity > 0) {
      row.crossoverBand = affinityBandOf(affinity * CROSSOVER_TUNING.affinityDiscount)
    }
    rows.push(row)
  }

  return rows.sort((a, b) => {
    if (a.targeted !== b.targeted) return a.targeted ? -1 : 1
    const rankDiff = affinityBandRank(a.band) - affinityBandRank(b.band)
    if (rankDiff !== 0) return rankDiff
    return a.segmentId.localeCompare(b.segmentId)
  })
}
