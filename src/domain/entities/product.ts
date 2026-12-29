import type {
  ProductLifecycleStage,
  ProductStatus,
} from '@domain/enums'
import type { QualityProfile } from '@domain/value-objects'
import type { SalesRecord } from './sales-record'

export interface Product {
  industryRef?: string
  id: string
  sceneVersion?:number
  launchSamples?:Record<string,Record<string,number>>
  referenceScope?:{market:string;device:string}
  comparisonDesign?:string[]
  /** D-42：开发中关键决策的回放记录 */
  decisionLog?:import('@content/development-decisions').DecisionRecord[]
  sourceProjectId: string
  predecessorProductId?: string
  launchMarketId?: string
  /** D-18：本作实际发行的市场与当地渠道。缺省时视为只在 launchMarketId 销售。 */
  releaseMarkets?: import('@content/distribution').ReleaseMarket[]
  /** 3.14：本作已完成的移植平台版本；首发平台仍记在 supportedPlatformIds[0] 与 technicalPlan 上 */
  portedPlatforms?: import('@content/ports').PortedPlatform[]
  /** 3.14：移植平台各自的挂牌价（分平台定价；首发平台仍用 launchPriceCents / pricePerUnitCents） */
  platformPricesCents?: Record<string, number>
  publisher?:import('@content/industry-network').Deal
  storefront?:import('@content/industry-network').Deal
  partnerRate?:number
  designOptionIds?: string[]
  techId?: string
  technicalPlan?: import('@content/platform-tech').TechnicalPlan
  themeId?: string
  reception?: {fit:number;wave:number;buzz:number;fatigue:number;crowd:number;loyalty:number;repeat:number;points:number}
  tradedByScope?:Record<string,number>
  audienceModel?: 1
  openingForecast?: { low:number; high:number; competitors:number; referenceCents:number }
  companyId: string
  name: string
  genreId: string
  audienceSegmentIds: string[]
  supportedPlatformIds: string[]
  firstSellingDay?: number
  launchDay: number              // 真实上市日（actualLaunchDay）
  /** 上市价；null 表示旧发售流程尚未定价。 */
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
  press?:import('@content/product-critics').PressArchive
  audienceImpact?:number
  originalStudio?:string
  inspirationId?:string
  reviewScore: number | null
  brandImpact: number
  lifecycleStage: ProductLifecycleStage
  awarenessByMarket: Record<string, number>
  /** M3-C1：按 scope（market:platform:segment）的认知度；新写入唯一来源，旧档由迁移层拆分 */
  awarenessByScope?: Record<string, number>
  /** M2：按日销售记录（唯一销售记录来源）；新上市产品初始化为 [] */
  salesByPeriod: SalesRecord[]
  status: ProductStatus
  /** C1 重整清仓折扣（0–50）；正常产品缺省 */
  clearanceDiscountRatePercent?: number
  version: number
  createdAt: number
  updatedAt: number
}
