import type { Company } from '@domain/entities/company'
import type { Product } from '@domain/entities/product'

export type BrandMemoryRank = 'strongest' | 'middle' | 'weakest'

export interface BrandHint {
  bySegment: Record<string, { memory: number; rank: BrandMemoryRank }>
  hasHistory: boolean
}

/**
 * C §3.5：第一款口碑进入第二款设计台的**呈现层**派生纯函数。
 *
 * 唯一判据是 `company.brandMemoryBySegment` 在客群之间的相对序关系；
 * 不设绝对阈值、不判正负、不做客群级 0–100 评价分。
 * `products` / `dayIndex` 属于 WorldState 签名，但**不参与排序**：
 * `latestMarketFeedback.bySegment` 只是件数上下文，`reviewScore` /
 * `finalQualityScore` / 产品级 ReputationBand 都不是客群判据。
 * 平行/全零按 segmentId 字典序稳定 tie-break，保证冷读档文案可重复。
 */
export function brandHintForSecondGame(
  company: Company,
  products: Product[],
  dayIndex: number,
): BrandHint {
  void products
  void dayIndex
  const memory = company.brandMemoryBySegment
  const entries = Object.entries(memory ?? {})
  if (entries.length < 2) return { bySegment: {}, hasHistory: false }

  const ordered = [...entries].sort((a, b) => {
    if (b[1] !== a[1]) return b[1] - a[1]
    return a[0].localeCompare(b[0])
  })
  const bySegment: BrandHint['bySegment'] = {}
  ordered.forEach(([segmentId, value], index) => {
    const rank: BrandMemoryRank = index === 0
      ? 'strongest'
      : index === ordered.length - 1 ? 'weakest' : 'middle'
    bySegment[segmentId] = { memory: value, rank }
  })
  return { bySegment, hasHistory: true }
}
