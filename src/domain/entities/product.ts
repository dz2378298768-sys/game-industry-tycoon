import type {
  ProductLifecycleStage,
  ProductStatus,
} from '@domain/enums'
import type { QualityProfile } from '@domain/value-objects'
import type { SalesRecord } from './sales-record'

export type PurchaseConstraintEmptyReason = 'noScope' | 'invalidPrice' | 'invalidReference' | 'noIntent' | 'noReach'

export type PurchaseConstraintLabel = 'demand' | 'budget' | 'tied' | 'quality' | 'integerCap'

export interface PurchaseConstraintScope {
  scopeKey: string
  audienceUnits: number
  wantedUnits: number
  copiesUnits: number
  soldUnits: number
  gate: number
  scopeBudgetCents: number
  assignedBudgetCents: number
  spendCapCents: number
  effectivePriceCents: number
  referencePriceCents: number
  share: number
  constraints: PurchaseConstraintLabel[]
}

export interface PurchaseConstraintSnapshot {
  dayIndex: number
  pricingModel: 'budget'
  caliberVersion?: string
  soldUnits: number
  scopes?: PurchaseConstraintScope[]
  emptyReason?: PurchaseConstraintEmptyReason
}

export interface PurchaseConstraintSummary {
  dayIndex: number
  pricingModel: 'budget'
  caliberVersion?: string
  soldUnits: number
  constraints: PurchaseConstraintLabel[]
  emptyReason?: PurchaseConstraintEmptyReason
}

export interface Product {
  id: string
  sourceProjectId: string
  predecessorProductId?: string
  studioConcept?: import('./studio-concept').StudioConcept
  lastMaintenanceDay?: number
  companyId: string
  name: string
  genreId: string
  /** 立项时选择的题材；旧存档缺省表示未记录。 */
  settingIds?: string[]
  audienceSegmentIds: string[]
  /** P2：冻结蓝图中的模块组合，供市场反馈与第二款产品复盘使用。 */
  moduleTemplateIds?: string[]
  /** P2：模块组合对消费者细分的亲和度，键为 segmentId，值为 0..1。 */
  moduleAffinityBySegment?: Record<string, number>
  supportedPlatformIds: string[]
  launchDay: number              // 真实上市日（actualLaunchDay）
  /** 上市价；null 表示未定价（上市时一律为 null，M2-D 由玩家首次定价写入） */
  launchPriceCents: number | null
  /** M2-D：当前挂牌价（成交价 = 挂牌价 ×(1-折扣率/100)，四舍五入）；缺省取 launchPriceCents */
  pricePerUnitCents?: number
  /** M2-D：当前折扣百分比整数 0..50；0 = 显式取消折扣，缺省 ≡ 0 */
  discountRatePercent?: number
  /** M2-D：最近一次改价/折扣生效日（7 天冷却判据）；缺省视为从未变更 */
  lastPriceChangeDay?: number
  /** 原始五维质量快照（生产阶段累积），不是最终总质量 */
  qualityProfile: QualityProfile
  defectLevel: number      // 0-100
  /** 最终总质量 = 100 - defectLevel（0-100） */
  finalQualityScore: number
  reviewScore: number | null
  brandImpact: number
  lifecycleStage: ProductLifecycleStage
  awarenessByMarket: Record<string, number>
  /** M3-C1：按 scope（market:platform:segment）的认知度；新写入唯一来源，旧档由迁移层拆分 */
  awarenessByScope?: Record<string, number>
  /** M2：按日销售记录（唯一销售记录来源）；新上市产品初始化为 [] */
  salesByPeriod: SalesRecord[]
  /** 预算日首次成功评估的约束输入快照；旧档缺省表示未记录。 */
  purchaseConstraintSnapshot?: PurchaseConstraintSnapshot
  /** 预算日最近一次成功评估摘要；旧档缺省表示未记录。 */
  latestPurchaseConstraintSummary?: PurchaseConstraintSummary
  latestMarketFeedback?: {
    dayIndex: number
    addressableUnits: number
    purchaseIntentReductionUnits: number
    allocationReductionUnits: number
    marketingAddedIntentUnits: number
    priorDayMarketingSpendCents?: number
    soldUnits: number
    bySegment: Record<string, { addressableUnits: number; soldUnits: number }>
    /**
     * P2 设计对齐 C 组（BATCH-P2-001 §1.5）：当日判断的**输入快照**。
     *
     * 只记录、**不做因果分解**——REC-06 明确：当前数据无法识别价格/质量/认知度
     * 各自造成的独立销量变化。任何角色不得据此输出「主要因为 X」类结论。
     * 可选字段；旧档缺省即视为未记录，复盘降级为 REC-06 三段差分。
     */
    intentInputs?: {
      awareness01: number
      quality01: number
      fitCombined: number
      brand01: number
      priceMultiplier: number
      /** P2 品类热度乘子（1.0 = 常态） */
      genrePopularity: number
      /** 是否有非目标客群在本日买到（出圈是否发生） */
      crossoverSegments: string[]
    }
  }
  /**
   * P2 设计对齐 B 组（BATCH-P2-001 §1.4）：上市时固化的四因子拆分，供复盘还原。
   *
   * 键 = 消费者客群 id（不是标签 id）。不存这份，复盘只能看结果、不能看原因。
   * 可选字段；旧档缺省视为未记录（`withFitBreakdownDefaults` 读路径兜底）。
   */
  fitBreakdown?: Record<string, {
    genreAffinity: number
    themeAffinity: number
    moduleAffinity: number
    platformFit: number
    /** 四者乘积，clamp 后 */
    combined: number
    /** 题材契合独立乘子（不在 combined 内） */
    themeFit: number
  }>
  /**
   * P2 设计对齐 E 组（BATCH-P2-001 §1.7）：本次判断所用公式版本。
   * 调阈值后旧档复盘可标注「按当时规则算的」，避免「我记得是 1.30 怎么变成 1.05」。
   * 缺省视为 `'p1'`（本批次之前的规则）。
   */
  caliberVersion?: string
  status: ProductStatus
  /** C1 重整清仓折扣（0–50）；正常产品缺省 */
  clearanceDiscountRatePercent?: number
  version: number
  createdAt: number
  updatedAt: number
}
