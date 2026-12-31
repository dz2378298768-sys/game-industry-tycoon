import {recentOriginals} from '@content/series-history'
import {productMarketIds,servesMarket,marketRateFor} from '@content/distribution'
import {inheritedTrust,backing} from '@content/following'
import {capitalReach} from '@content/capital'
import {rivalReach} from '@content/rivalry'
import {circuitReach} from '@content/circuit'
import {stackDistributionReach} from '@content/platform-tech'
/**
 * MarketSimulationService —— M2-B 每日销售管线（DESIGN-M2-001-B v1.2 §10.3/§10.6）。
 *
 * 职责：
 *   1) 枚举可售 Product × Market × Platform、调用纯公式；
 *   2) 写入 Product.salesByPeriod（每组合至多 1 条/日）；
 *   3) 为 estimatedRefundUnits > 0 的记录生成恰好 1 条 pending auto_window RefundBatch；
 *   4) 经 FinanceService 入账 sales_revenue / platform_fee；
 *   5) 缓存 SalesExplanation 供 explainSales 查询。
 *
 * 不负责：定价、营销执行、退款兑现、生命周期推进、UI。
 */
import {seasonReach} from '@content/season'
import {houseReach} from '@content/house'
import {brandReach} from '@content/imprint'
import {momentum,coverage} from '@content/chronicle'
import {spotlight} from '@content/legacy'
import {reachFromInnovation} from '@content/innovation'
import { audienceProfile } from '@content/audience-economy'
import { TUNING } from '@content/tuning'
import { audienceFit,reception } from '@content/theme-market'
import genres from '@content/genres.json'
import {
  buildDemandScopesForDay,

  referencePriceCents,
} from '@content/c1-content'
import {
  buildDailyDemand,
  computeAudienceUnits,
  computeLaunchAwarenessFloor,
  scopeKeyOf,
} from './demand-pool'
import type { DemandProductInput, DemandScopeInput, DemandTuning } from './demand-pool'
import { awarenessByScopeOf, rollupAwarenessByMarket } from './product-awareness'
import { seedInitialAwareness } from '@content/market-inputs'
import {
  getConsumerSegment,
  getPlatform,
  isPlatformAvailable,
  isSegmentAvailable,
} from '@content/queries'
import type { Product } from '@domain/entities/product'
import { effectivePriceCents, platformEffectivePriceCents } from '@domain/value-objects'
import { stableProductKey } from './sales-formulas'
import type { SalesRecord } from '@domain/entities/sales-record'
import { makeSalesRecordId } from '@domain/entities/sales-record'
import type { RefundBatch } from '@domain/entities/refund-batch'
import { makeRefundBatchId, refundBatchIdempotencyKey } from '@domain/entities/refund-batch'
import type { FinanceService, PostTransactionCmd } from './finance-service'
import {
  ALGORITHM_VERSION,
  FORMULA_CONSTANTS_VERSION,
  SalesError,
  clampAwareness,
  computeSalesPipeline,
  computeRefundRate,
  computeWeightedQuality,
  explainSalesPipeline,
  marketingScaleKeyOf,
  perturbationContext,
  resolvePlatformFeeRate,
  resolveQualityWeights,
  resolveRandomPerturbation,
  salesTuningValuesHash,
  validateSalesTuning,
} from './sales-formulas'
import type {
  MarketInputProvider,
  QualityWeights,
  SalesExplanation,
  SalesExplainError,
  SalesFormulaMeta,
  SalesPipelineInput,
  SalesRandom,
  SalesTuning,
  SalesWarning,
} from './sales-types'
import { NULL_MARKET_INPUT_PROVIDER } from './sales-types'
import { studioWork } from '@content/studio-work'
import type { WorldState } from './world-state'

/** 重整清仓价：按 clearanceDiscountRatePercent 打折；正常产品原样。 */
function salePriceCents(product: Product): number | null {
  const base = effectivePriceCents(product)
  if (base === null) return null
  const rate = product.clearanceDiscountRatePercent ?? 0
  if (rate <= 0) return base
  return Math.max(1, Math.round(base * (1 - rate / 100)))
}


/** 3.14：某平台版本的成交价（移植版按目标平台挂牌价，缺省回落首发平台价）。 */
function salePriceForPlatform(product: Product, platformId: string): number | null {
  const base = platformEffectivePriceCents(product, platformId)
  if (base === null) return null
  const rate = product.clearanceDiscountRatePercent ?? 0
  if (rate <= 0) return base
  return Math.max(1, Math.round(base * (1 - rate / 100)))
}

export interface MarketSimulationDeps {
  finance: FinanceService
  rng: SalesRandom
  /** 输入端口；缺省 = 一律缺失 → 全部组合按规则跳过 */
  inputs?: MarketInputProvider
  onWarning?: (warning: SalesWarning) => void
  /** C1-T4：启用统一需求池管线；缺省 false，保留 M2 旧管线 */
  demandMode?: boolean
  /** C1 需求池参数；缺省 TUNING.c1.demand */
  demandTuning?: DemandTuning
}

interface CreatedRecord {
  record: SalesRecord
  explanation: SalesExplanation
}

function isFiniteNonNegative(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
}

function readSegmentWeights(segmentId: string): unknown {
  const segment = getConsumerSegment(segmentId)
  if (segment === null) return null
  return (segment as unknown as Record<string, unknown>).qualityPrefWeight
}

function readGenreWeights(genreId: string): unknown {
  const genre = genres.find((item) => item.id === genreId)
  if (genre === undefined) return null
  return (genre as unknown as Record<string, unknown>).qualityPrefWeight
}

export class MarketSimulationService {
  private readonly deps: MarketSimulationDeps
  private readonly tuning: SalesTuning
  private readonly meta: SalesFormulaMeta
  private readonly explainCache = new Map<string, SalesExplanation>()
  private warnings: SalesWarning[] = []

  constructor(deps: MarketSimulationDeps) {
    const tuning: SalesTuning | undefined = TUNING.sales
    if (tuning === undefined) {
      throw new SalesError('SALES_TUNING_INVALID', 'TUNING.sales is missing')
    }
    validateSalesTuning(tuning, TUNING.version)
    this.deps = deps
    this.tuning = tuning
    this.meta = {
      tuningVersion: String(TUNING.version),
      tuningValuesHash: salesTuningValuesHash(tuning),
      formulaConstantsVersion: FORMULA_CONSTANTS_VERSION,
      algorithmVersion: ALGORITHM_VERSION,
    }
  }

  /** 最近一次 simulateDailySales 产生的告警（每次调用重置） */
  getWarnings(): readonly SalesWarning[] {
    return [...this.warnings]
  }

  /**
   * 执行某一天的销售阶段并返回新 WorldState。
   * 原子边界：先构造记录/批次（不挂载）→ bulkPostTransactions → 成功后一次性挂载。
   */
  simulateDailySales(world: WorldState, dayIndex: number): WorldState {
    this.warnings = []
    if (this.deps.demandMode === true) {
      const settled=this.simulateDailySalesWithDemand(world, dayIndex)
      // Settle even days with no demand. Keep zeros distinct from missing old saves.
      let changed=false
      const products=settled.products.map(product=>{
        if(product.sceneVersion!==2)return product
        const age=dayIndex-product.launchDay
        if((age!==1&&age!==7)||product.launchSamples?.[age])return product
        changed=true
        return {...product,launchSamples:{...product.launchSamples,[age]:{...product.tradedByScope}}}
      })
      return changed?{...settled,products}:settled
    }

    const sortedProducts = [...world.products].sort((a, b) => {
      const byCompany = a.companyId.localeCompare(b.companyId)
      return byCompany !== 0 ? byCompany : a.id.localeCompare(b.id)
    })

    const recordsByProduct = new Map<string, SalesRecord[]>()
    const explanations: SalesExplanation[] = []

    for (const product of sortedProducts) {
      const created = this.computeProductDay(product, dayIndex)
      if (created.length === 0) continue
      recordsByProduct.set(
        product.id,
        created.map((item) => item.record),
      )
      explanations.push(...created.map((item) => item.explanation))
    }

    const batches = this.buildBatches(sortedProducts, recordsByProduct, dayIndex)
    const transactions = this.buildTransactions(sortedProducts, recordsByProduct)

    if (transactions.length > 0) {
      // 销售是必得收入：余额已为负时也必须入账，不得因余额检查中止整日结算（M2-I）
      const posted = this.deps.finance.bulkPostTransactions(transactions, {
        allowNegativeBalance: true,
      })
      if (!posted.success) {
        throw new SalesError(
          'SALES_POSTING_FAILED',
          posted.errorMessage ?? 'bulk posting failed',
        )
      }
    }

    const nextProducts = world.products.map((product) => {
      const records = recordsByProduct.get(product.id)
      if (records === undefined || records.length === 0) return product
      return {
        ...product,
        salesByPeriod: [...product.salesByPeriod, ...records],
        version: product.version + 1,
        updatedAt: dayIndex,
      }
    })

    const nextState: WorldState = {
      ...world,
      products: nextProducts,
      refundBatches: [...world.refundBatches, ...batches],
    }

    for (const explanation of explanations) {
      const cacheKey = this.cacheKey(
        explanation.productId,
        explanation.dayIndex,
        explanation.marketId,
        explanation.platformId,
      )
      this.explainCache.set(cacheKey, explanation)
    }

    return nextState
  }

  /** 查询当日解释；无会话内缓存 → SALES_EXPLAIN_UNAVAILABLE（Q9） */
  explainSales(
    productId: string,
    dayIndex: number,
    marketId?: string,
    platformId?: string,
  ): SalesExplanation[] | SalesExplainError {
    const matches = [...this.explainCache.values()].filter(
      (explanation) =>
        explanation.productId === productId &&
        explanation.dayIndex === dayIndex &&
        (marketId === undefined || explanation.marketId === marketId) &&
        (platformId === undefined || explanation.platformId === platformId),
    )
    if (matches.length === 0) {
      return {
        errorCode: 'SALES_EXPLAIN_UNAVAILABLE',
        message: `No in-session sales explanation for ${productId} on day ${dayIndex}`,
      }
    }
    return matches.sort((a, b) => {
      const byMarket = a.marketId.localeCompare(b.marketId)
      return byMarket !== 0 ? byMarket : a.platformId.localeCompare(b.platformId)
    })
  }

  clearExplainCache(): void {
    this.explainCache.clear()
  }

  private cacheKey(
    productId: string,
    dayIndex: number,
    marketId: string,
    platformId: string,
  ): string {
    return `${productId}:${dayIndex}:${marketId}:${platformId}`
  }

  private warn(warning: SalesWarning): void {
    this.warnings.push(warning)
    this.deps.onWarning?.(warning)
  }

  /**
   * C1-T4：统一需求池管线。
   * 一天只建一次全局 scope 池，所有公司产品在同一池里分份额；
   * 按 product × market × platform 聚合 segment，写入与旧管线同构的 SalesRecord。
   */
  private simulateDailySalesWithDemand(world: WorldState, dayIndex: number): WorldState {
    const launched = world.products.filter((product) => {
      if (product.status !== 'active' || product.lifecycleStage === 'retired') return false
      if (product.launchDay > dayIndex) return false
      return true
    })
    if (launched.length === 0) return world

    const platformIds = [...new Set(launched.flatMap((product) => product.supportedPlatformIds))]
    const scopes = buildDemandScopesForDay({ dayIndex, platformIds })
    if (scopes.length === 0&&!launched.some(p=>p.technicalPlan?.consoleOwner)) return world

    const brandById = new Map(world.companies.map((company) => [company.id, company.brand+((company.trust??50)-50)*.25]))
    const productById = new Map(launched.map((product) => [product.id, product]))
    const modern=world.companies.some(c=>c.isPlayer&&c.openingScenario)
    const stackWorld=world.companies.some(c=>c.isPlayer&&c.stackVersion===2)
    const seller=world.companies.find(c=>c.isPlayer&&c.openingScenario&&c.studioEstablished)
    const team=seller&&studioWork(seller,world.employees,launched,dayIndex)
    const innovator=world.companies.find(c=>c.isPlayer)
    const stores=ventures(innovator).filter(v=>v.kind==='platform'&&!v.closed&&v.ready<=dayIndex)
    const storeFor=(p:Product)=>stores.find(v=>v.id===(availableDeal(p.storefront,dayIndex)?.venture??p.technicalPlan?.store))
    const coupons=new Map(stores.map(v=>[v.id,v.community?.campaignBudget??0]))
    const demandProducts: DemandProductInput[] = []

    for (const product of launched) {
      const priceCents = salePriceCents(product)
      if (priceCents === null) {
        this.warn({
          code:
            product.pricePerUnitCents == null && product.launchPriceCents == null
              ? 'SALES_MISSING_INPUT'
              : 'SALES_INVALID_INPUT',
          message: 'effective price is missing; demand product skipped',
          productId: product.id,
        })
        continue
      }
      const platformPrices: Record<string, number> = {}
      for (const platformId of product.supportedPlatformIds) {
        const price = salePriceForPlatform(product, platformId)
        if (price !== null) platformPrices[platformId] = price
      }
      const input = this.demandProduct(product, dayIndex, priceCents, brandById.get(product.companyId) ?? 10, platformPrices)
      if (input) {
        if(modern) this.applyMarket(input,product,launched)
        const pub=availableDeal(product.publisher,dayIndex),shop=storeFor(product)
        const links=product.technicalPlan?.networkLabel?ventures(world.companies.find(c=>c.id===product.companyId)).filter(v=>!v.closed&&(v.id===product.technicalPlan?.store||v.id===product.technicalPlan?.machine)):[]
        if(pub||shop||links.length)input.scenarioReach=(input.scenarioReach??1)*(1+(pub?.boost??0)+Math.min(.35,Math.max(0,...links.filter(v=>v.kind==='hardware').map(v=>v.users))/2000))
        if(shop){
          const markets=productMarketIds(product)
          const devices=product.supportedPlatformIds.filter(id=>storeCovers(shop,product,id))
          if(markets)input.storeReach=Object.fromEntries(markets.flatMap(m=>devices.map(id=>[m+':'+id,traffic(shop,product,dayIndex,m).reach])))
          else input.scenarioReach=(input.scenarioReach??1)*traffic(shop,product,dayIndex).reach
        }
        if(team?.boost&&team.recent.includes(product))input.scenarioReach=(input.scenarioReach??1)*(1+team.boost/team.recent.length)
        if(innovator?.innovations?.length)input.scenarioReach=(input.scenarioReach??1)*reachFromInnovation(innovator,product,dayIndex,shop?.id,pub?.venture)
        if(innovator?.legacy?.letters.length)input.scenarioReach=(input.scenarioReach??1)*spotlight(innovator,'game',product.id,dayIndex)*spotlight(innovator,'platform',shop?.id,dayIndex)*spotlight(innovator,'publishing',pub?.venture,dayIndex)
        if(innovator?.capital?.length)input.scenarioReach=(input.scenarioReach??1)*capitalReach(innovator,product,dayIndex)
        if(innovator?.rivalry)input.scenarioReach=(input.scenarioReach??1)*rivalReach(innovator,product,dayIndex)
        if(innovator?.circuit?.length)input.scenarioReach=(input.scenarioReach??1)*circuitReach(innovator,product,dayIndex)
        if(innovator?.season)input.scenarioReach=(input.scenarioReach??1)*seasonReach(innovator,product,dayIndex,shop?.id,pub?.venture)
        if(innovator?.house)input.scenarioReach=(input.scenarioReach??1)*houseReach(innovator,product,dayIndex,world,shop?.id,pub?.venture)
        if(innovator?.imprints)input.scenarioReach=(input.scenarioReach??1)*brandReach(innovator,product,dayIndex,shop?.id,pub?.venture)
        if(innovator?.following){
          const lift=[product.companyId===innovator.id?backing(innovator,'game',product.id,dayIndex):1,backing(innovator,'platform',shop?.id??'',dayIndex),backing(innovator,'publishing',pub?.venture??'',dayIndex)].find(x=>x!==1)
          if(lift)input.scenarioReach=(input.scenarioReach??1)*lift
        }
        const history=innovator?.legacy?.chronicle
        if(innovator&&history?.issues.length){
          const effect=coverage(innovator,product,dayIndex,shop?.id,pub?.venture)
          input.scenarioReach=(input.scenarioReach??1)*momentum(history.issues[0],product.genreId)*effect
        }
        // 3.14：每个平台用自己的普及触达（主机 8.5% 起步 / 电脑 18% / 街机 42%），不再统一按首发平台算
        if(stackWorld&&!product.technicalPlan?.consoleOwner){
          const multiplier=input.scenarioReach??1
          input.scenarioReachByPlatform=Object.fromEntries(product.supportedPlatformIds.map(id=>[id,multiplier*stackDistributionReach(dayIndex,id)]))
        }
        demandProducts.push(input)
      }
    }

    if (demandProducts.length === 0) return world
    const machines=consoles(world.companies.find(c=>c.isPlayer))
    const consoleId=(p:DemandProductInput)=>productById.get(p.productId)?.technicalPlan?.consoleOwner?productById.get(p.productId)?.technicalPlan?.deviceId:undefined
    const shared=machines.length?scopes.map(scope=>{
      const allocated=machines.filter(v=>v.region===scope.marketId&&asDevice(v,dayIndex).bucket===scope.platformId).reduce((s,v)=>s+v.users,0)
      return allocated?{...scope,installBaseUnits:Math.max(0,scope.installBaseUnits-allocated/Math.max(.0001,scope.marketShare))}:scope
    }):scopes
    const demand = buildDailyDemand({
      dayIndex,
      scopes:shared,
      products: machines.length?demandProducts.filter(p=>!consoleId(p)):demandProducts,
      ...(this.deps.demandTuning ? { tuning: this.deps.demandTuning } : {}),
    })

    // Each console competes inside its installed base. A successor can also run older software.
    for(const v of machines){
      const titles=demandProducts.filter(p=>consoleId(p)===v.id)
      if(!titles.length)continue
      const installed=audience(machines,v.id)
      const local=scopes.filter(s=>s.marketId===v.region&&titles.some(p=>p.supportedPlatformIds.includes(s.platformId))).map(s=>({...s,installBaseUnits:installed,marketShare:1,segmentShare:1,consoleCatalog:true}))
      for(const title of titles)for(const platformId of title.supportedPlatformIds)for(const segmentId of title.audienceSegmentIds){
        if(!local.some(s=>s.platformId===platformId&&s.segmentId===segmentId))local.push({marketId:v.region,platformId,segmentId,installBaseUnits:installed,marketShare:1,segmentShare:1,activityRate:.45,consoleCatalog:true})
      }
      const sales=buildDailyDemand({dayIndex,scopes:local,products:titles,...(this.deps.demandTuning?{tuning:this.deps.demandTuning}:{})})
      demand.scopes.push(...sales.scopes)
    }
    interface AggregateRow {
      productId: string
      marketId: string
      platformId: string
      units: number
    }
    const traded = new Map<string,Record<string,number>>()
    const aggregates = new Map<string, AggregateRow>()
    for (const scope of demand.scopes) {
      for (const row of scope.rows) {
        if (row.allocatedUnits <= 0) continue
        const system=productById.get(row.productId)?.technicalPlan
        if(system?.consoleOwner){
          const counts=traded.get(row.productId)??demandProducts.find(d=>d.productId===row.productId)?.tradedByScope??{}
          const remaining=audience(machines,system.deviceId)-Object.values(counts).reduce((n,t)=>n+t,0)
          if(remaining<=0)continue
          row.allocatedUnits=Math.min(row.allocatedUnits,remaining)
        }
        if(modern){
          const counts=traded.get(row.productId)??{...demandProducts.find(d=>d.productId===row.productId)?.tradedByScope}
          counts[scope.scopeKey]=(counts[scope.scopeKey]??0)+row.allocatedUnits
          traded.set(row.productId,counts)
        }
        const key = `${row.productId}:${scope.marketId}:${scope.platformId}`
        const existing = aggregates.get(key)
        if (existing) existing.units += row.allocatedUnits
        else {
          aggregates.set(key, {
            productId: row.productId,
            marketId: scope.marketId,
            platformId: scope.platformId,
            units: row.allocatedUnits,
          })
        }
      }
    }

    const recordsByProduct = new Map<string, SalesRecord[]>()
    for (const aggregate of aggregates.values()) {
      const product = productById.get(aggregate.productId)
      if (!product) continue
      const platform = getPlatform(aggregate.platformId)
      if (!platform) continue
      const priceCents = salePriceForPlatform(product, aggregate.platformId)
      if (priceCents === null) continue
      const recordId = makeSalesRecordId(product.id, dayIndex, aggregate.marketId, aggregate.platformId)
      if (product.salesByPeriod.some((record) => record.id === recordId)) continue

      const grossRevenueCents = aggregate.units * priceCents
      const fee = resolvePlatformFeeRate(aggregate.platformId, platform.platformFee, this.tuning)
      const store=storeFor(product)
      const channel=store&&storeCovers(store,product,aggregate.platformId)?sliceOrders(store,product,dayIndex,aggregate.units,priceCents,coupons.get(store.id)??0,aggregate.marketId):undefined
      if(channel)coupons.set(channel.id,(coupons.get(channel.id)??0)-channel.rebate)
      // Only orders outside the independent store pay the default distribution fee.
      const publicGross=(aggregate.units-(channel?.units??0))*priceCents
      const otherRate=(marketRateFor(product,aggregate.marketId,aggregate.platformId)??product.partnerRate??0)+(availableDeal(product.publisher,dayIndex)?.rate??0)
      const allocations=modern?allocate(product,dayIndex,aggregate.units,priceCents,fee.rate,channel,marketRateFor(product,aggregate.marketId,aggregate.platformId)??product.partnerRate):undefined
      const platformFeeCents=allocations?allocations.reduce((sum,a)=>sum+a.amount,0):(channel?.fee??0)+Math.round(publicGross*((channel&&product.technicalPlan?.store)||product.technicalPlan?.consoleOwner?0:fee.rate)+grossRevenueCents*otherRate)
      const refundRate = computeRefundRate(product.defectLevel, this.tuning)
      const record: SalesRecord = {
        id: recordId,
        productId: product.id,
        dayIndex,
        marketId: aggregate.marketId,
        platformId: aggregate.platformId,
        ...(allocations?.length?{allocations}:{}),...(channel?{channel}:{}),grossUnits: aggregate.units,
        unitPriceAtSaleCents: priceCents,
        grossRevenueCents,
        platformFeeCents,
        netSalesRevenueCents: grossRevenueCents - platformFeeCents,
        estimatedRefundUnits: Math.floor(aggregate.units * refundRate),
        actualRefundUnits: 0,
      }
      const records = recordsByProduct.get(product.id) ?? []
      records.push(record)
      recordsByProduct.set(product.id, records)
    }

    const sortedProducts = [...launched].sort((a, b) => a.id.localeCompare(b.id))
    const batches = this.buildBatches(sortedProducts, recordsByProduct, dayIndex)
    const transactions = this.buildTransactions(sortedProducts, recordsByProduct)
    if (transactions.length > 0) {
      const posted = this.deps.finance.bulkPostTransactions(transactions, {
        allowNegativeBalance: true,
      })
      if (!posted.success) {
        throw new SalesError('SALES_POSTING_FAILED', posted.errorMessage ?? 'bulk posting failed')
      }
    }

    const nextProducts = world.products.map((product) => {
      const records = recordsByProduct.get(product.id)
      if (!records || records.length === 0) return product
      const productScopes = scopes.filter(
        (scope) =>
          servesMarket(product, scope.marketId) &&
          product.supportedPlatformIds.includes(scope.platformId) &&
          product.audienceSegmentIds.includes(scope.segmentId),
      )
      const awarenessScope = awarenessByScopeOf(product)
      const awareness = rollupAwarenessByMarket({
        awarenessByScope: awarenessScope,
        scopes: productScopes.map((scope: DemandScopeInput) => ({
          marketId: scope.marketId,
          platformId: scope.platformId,
          segmentId: scope.segmentId,
          audienceUnits: computeAudienceUnits(scope),
        })),
        fallback: product.awarenessByMarket,
      })
      return {
        ...product,
        salesByPeriod: [...product.salesByPeriod, ...records],
        ...(modern?{tradedByScope:traded.get(product.id)!}:{}),
        awarenessByScope: awarenessScope,
        awarenessByMarket: awareness,
        version: product.version + 1,
        updatedAt: dayIndex,
      }
    })

    return {
      ...world,
      products: nextProducts,
      refundBatches: [...world.refundBatches, ...batches],
    }
  }

  private applyMarket(input:DemandProductInput,p:Product,catalog:Product[]){
    input.marketModel=true
    input.modelReach=true
    input.distinctiveness=novelty(p.genreId,p.designOptionIds,p.techId,catalog,p.id,p.launchMarketId)
    if(p.tradedByScope){ input.tradedByScope=p.tradedByScope; return }
    // Old saves contain market totals only. Distribute past sales once, with no invented reviews.
    const counts:Record<string,number>={}
    for(const r of p.salesByPeriod){
      const n=p.audienceSegmentIds.length
      p.audienceSegmentIds.forEach((id,i)=>{
        const key=[r.marketId,r.platformId,id].join(':')
        counts[key]=(counts[key]??0)+Math.floor(r.grossUnits/n)+(i<r.grossUnits%n?1:0)
      })
    }
    input.tradedByScope=counts
  }

  private demandProduct(product: Product, dayIndex: number, priceCents: number, brand: number, platformPrices?: Record<string, number>): DemandProductInput | null {
    const segments = product.audienceSegmentIds.filter(id => isSegmentAvailable(id, dayIndex))
    const availablePlatforms = product.supportedPlatformIds.filter(id => isPlatformAvailable(id, dayIndex))
    const platforms = platformPrices ? availablePlatforms.filter(id => platformPrices[id] !== undefined) : availablePlatforms
    if (segments.length === 0 || platforms.length === 0) return null
    const affinity = Object.fromEntries(segments.map(id => [id, audienceFit(product.genreId, id, product.audienceModel ? product.designOptionIds : undefined,product.reception,product.techId,product.sceneVersion?product.themeId:undefined)]))
    const genreMatch = Object.values(affinity).reduce((sum, value) => sum + value, 0) / segments.length
    const releaseMarkets=productMarketIds(product)
    return {
      modelReach: product.audienceModel===1, productId: product.id, companyId: product.companyId, status: 'active',
      ...(product.launchMarketId ? { launchMarketId: product.launchMarketId } : {}),
      ...(releaseMarkets ? { releaseMarketIds: releaseMarkets } : {}),
      supportedPlatformIds: platforms, audienceSegmentIds: segments,
      platformLaunchDays: Object.fromEntries(platforms.map((id) => [
        id,
        id === product.supportedPlatformIds[0] ? product.launchDay : (product.portedPlatforms?.find((entry) => entry.platformId === id)?.launchDay ?? product.launchDay),
      ])),
      referencePriceByPlatform: Object.fromEntries(platforms.map((id) => [id, referencePriceCents(product.genreId, id, segments[0]!)])),
      awarenessByScope: awarenessByScopeOf(product),
      quality01: Math.max(0, Math.min(1, product.finalQualityScore / 100)),
      brand01: Math.max(0, Math.min(1, brand / 100)),
      referencePriceCents: referencePriceCents(product.genreId, platforms[0]!, segments[0]!),
      effectivePriceCents: priceCents,
      ...(platformPrices ? { effectivePriceByPlatform: Object.fromEntries(platforms.map((id) => [id, platformPrices[id] ?? priceCents])) } : {}),
      genreAffinityBySegment: affinity,
      launchAwarenessFloor: computeLaunchAwarenessFloor({ storeVisibility: 1, genreMatch, finalQualityScore: product.finalQualityScore }),
      launchDay: product.launchDay,
      clearanceAvailability: product.clearanceDiscountRatePercent ? 0.7 : 1,
    }
  }

  estimateOpeningSales(world: WorldState, params: {
    companyId: string; marketId: string; partnerRate?:number;network?:import('@content/platform-tech').TechnicalPlan;selfHosted?:boolean;distributionBoost?:number;genreId: string; platformId: string; segmentIds: string[]
    excludeProductId?:string;releaseDay?: number; projectedQuality?: number; techId?:string; themeId?:string; predecessorProductId?:string; designOptionIds?: string[]; priceCents?: number
  }) {
    const dayIndex = params.releaseDay ?? world.currentDayIndex
    const scopes = buildDemandScopesForDay({
      dayIndex, platformIds: [params.platformId], marketIds: [params.marketId], segmentIds: params.segmentIds,
    })
    const system=params.network?.consoleOwner?params.network.deviceId:undefined
    if(system)for(const segmentId of params.segmentIds){
      if(!scopes.some(s=>s.segmentId===segmentId))scopes.push({marketId:params.marketId,platformId:params.platformId,segmentId,installBaseUnits:0,activityRate:.45,marketShare:1,segmentShare:1,consoleCatalog:true})
    }
    if (scopes.length === 0) return null
    if(system)for(const scope of scopes){
      scope.installBaseUnits=audience(consoles(world.companies.find(c=>c.isPlayer)),system)
      scope.marketShare=1
      scope.segmentShare=1;scope.consoleCatalog=true
    }
    const company = world.companies.find(candidate => candidate.id === params.companyId)
    if (!company) return null
    const team=studioWork(company,world.employees,world.products,dayIndex)
    const count=team.recent.length+(team.recent.some(p=>p.launchDay===dayIndex)?0:1)
    const reach=system?1:company.stackVersion===2?stackDistributionReach(dayIndex,params.platformId):1
    const demo=reach*(company.openingScenario?1+team.boost/Math.max(1,count):1)
    const reference = referencePriceCents(params.genreId, params.platformId, scopes[0]!.segmentId)
    const brandById = new Map(world.companies.map(candidate => [candidate.id, candidate.brand]))
    const catalog = world.products.flatMap(product => {
      if((product.technicalPlan?.consoleOwner?product.technicalPlan.deviceId:undefined)!==system)return []
      if (product.status !== 'active' || product.lifecycleStage === 'retired' || product.launchDay > dayIndex) return []
      const price = salePriceCents(product)
      if (price === null) return []
      const platformPrice = salePriceForPlatform(product, params.platformId)
      const input = this.demandProduct(product, dayIndex, price, brandById.get(product.companyId) ?? 10, platformPrice === null ? undefined : {[params.platformId]: platformPrice})
      if(input && company.openingScenario)this.applyMarket(input,product,world.products)
      if(input&&company.stackVersion===2)input.scenarioReach=product.technicalPlan?.consoleOwner?1:stackDistributionReach(dayIndex,product.supportedPlatformIds.includes(params.platformId)?params.platformId:product.supportedPlatformIds[0])
      return input ? [input] : []
    })
    const scopeIds = scopes.map(scopeKeyOf)
    const competitors = catalog.filter(product => product.companyId !== company.id &&
      product.supportedPlatformIds.includes(params.platformId) &&
      (!product.launchMarketId || product.launchMarketId === params.marketId) &&
      scopeIds.some(id => product.awarenessByScope[id] !== undefined)).length
    const response=params.themeId ? reception(world.products.filter(p=>p.id!==params.excludeProductId),params.marketId,dayIndex,params.genreId,params.themeId,params.designOptionIds??[],params.predecessorProductId,params.techId) : undefined
    if(response&&company.following&&params.predecessorProductId){
      const [prior]=recentOriginals(world.products,params.predecessorProductId,params.excludeProductId,dayIndex)
      if(prior){
        const carry=inheritedTrust(company,world.products,prior,params.marketId,params.platformId,[...params.segmentIds],dayIndex)
        response.points+=(carry??response.loyalty)-response.loyalty
        response.loyalty=carry??response.loyalty

      }
    }
    const affinity = Object.fromEntries(params.segmentIds.map(id => [id, audienceFit(params.genreId, id, params.designOptionIds,response,params.techId,params.themeId)]))
    const genreMatch = Object.values(affinity).reduce((sum, value) => sum + value, 0) / params.segmentIds.length
    const solve = (quality: number, scenarioReach=1) => {
      const prior=params.predecessorProductId ? world.products.find(p=>p.id===params.predecessorProductId && p.companyId===company.id) : undefined
      const inherited=(prior?.awarenessByMarket[params.marketId]??0)*TUNING.project.sequelAwarenessShare
      const releaseBrand=company.openingScenario?company.brand:Math.min(100,company.brand+Math.round(quality/10))
      const awareness = Math.min(1,(seedInitialAwareness(releaseBrand, dayIndex, params.marketId)[params.marketId] ?? 0)+inherited)
      const draft: DemandProductInput = {
        marketModel:!!company.openingScenario,scenarioReach:scenarioReach*demo*(1+(params.distributionBoost??0)),distinctiveness:novelty(params.genreId,params.designOptionIds,params.techId,world.products,'',params.marketId),
        modelReach: Boolean(params.designOptionIds), productId: 'release-preview', companyId: company.id, status: 'active', launchMarketId: params.marketId,
        supportedPlatformIds: [params.platformId], audienceSegmentIds: params.segmentIds,
        awarenessByScope: Object.fromEntries(scopeIds.map(id => [id, awareness])),
        quality01: quality / 100, brand01: releaseBrand / 100,
        referencePriceCents: reference, effectivePriceCents: params.priceCents ?? reference, genreAffinityBySegment: affinity,
        launchAwarenessFloor: computeLaunchAwarenessFloor({ storeVisibility: 1, genreMatch, finalQualityScore: quality }),
        launchDay: dayIndex,
      }
      return buildDailyDemand({
        dayIndex, scopes, products: [...catalog, draft],
        ...(this.deps.demandTuning ? { tuning: this.deps.demandTuning } : {}),
      }).scopes.reduce((sum, scope) => sum + (scope.rows.find(row => row.productId === draft.productId)?.allocatedUnits ?? 0), 0)
    }
    const quality = params.projectedQuality
    const numbers = quality === undefined ? [solve(55), solve(85)] : [solve(Math.max(0, quality - 4)), solve(Math.min(100, quality + 4))]
    if(company.openingScenario){
      const lo=solve(Math.max(0,(quality??70)-8),.78),hi=solve(Math.min(100,(quality??70)+6),1.22)
      const step=Math.pow(10,Math.max(0,Math.floor(Math.log10(Math.max(1,hi)))-1))
      numbers.splice(0,numbers.length,Math.floor(lo/step)*step,Math.ceil(hi/step)*step)
    }
    const fee = resolvePlatformFeeRate(params.platformId, getPlatform(params.platformId)?.platformFee, this.tuning)
    const netUnit = Math.round((params.priceCents ?? reference) * (1-(params.selfHosted?0:fee.rate)-(params.partnerRate??0))*10000)/10000
    return { response, netUnit, audience:Math.round(scopes.reduce((s,x)=>s+audienceProfile(x,dayIndex).active,0)), low: Math.min(...numbers), high: Math.max(...numbers), priceCents: reference, competitors }
  }

  private computeProductDay(product: Product, dayIndex: number): CreatedRecord[] {
    if (product.status !== 'active' || product.lifecycleStage === 'retired') return []
    if (product.launchDay > dayIndex) return []

    // M2-D：唯一取价入口（挂牌价 × 折扣，含折扣取整）
    const basePrice = product.pricePerUnitCents ?? product.launchPriceCents
    const priceCents = salePriceCents(product)
    if (priceCents === null) {
      // 保留 B 批的两种告警语义：完全未定价 vs 定价非法（T17 依赖此区分）
      const missing = basePrice === null || basePrice === undefined
      this.warn({
        code: missing ? 'SALES_MISSING_INPUT' : 'SALES_INVALID_INPUT',
        message: missing
          ? 'launchPriceCents is missing; product skipped'
          : 'launchPriceCents must be a positive integer; product skipped',
        productId: product.id,
      })
      return []
    }

    const allowedMarkets=productMarketIds(product)
    const markets = Object.keys(product.awarenessByMarket)
      .filter(id => allowedMarkets === undefined || allowedMarkets.includes(id))
      .sort()
    if (markets.length === 0) return []

    const segments = product.audienceSegmentIds.filter((id) => isSegmentAvailable(id, dayIndex))
    if (segments.length === 0) {
      this.warn({
        code: 'SALES_MISSING_INPUT',
        message: 'no available audience segment; product skipped',
        productId: product.id,
      })
      return []
    }
    if (segments.length > 1) {
      this.warn({
        code: 'SALES_MULTI_SEGMENT_DEFERRED',
        message: `multiple available segments; using ${segments[0]} only`,
        productId: product.id,
      })
    }
    const segmentId = segments[0]
    if (segmentId === undefined) return []

    const platforms = [...new Set(product.supportedPlatformIds)]
      .filter((id) => isPlatformAvailable(id, dayIndex))
      .sort()
    if (platforms.length === 0) return []

    const quality = this.resolveQuality(product, segmentId)
    const marketingScaleCents =
      this.tuning.marketingResponseScaleCents[marketingScaleKeyOf(product.lifecycleStage)]

    const created: CreatedRecord[] = []

    for (const marketId of markets) {
      const awarenessRaw = product.awarenessByMarket[marketId]
      if (typeof awarenessRaw !== 'number' || !Number.isFinite(awarenessRaw)) {
        this.warn({
          code: 'SALES_MISSING_INPUT',
          message: 'awarenessByMarket entry is missing or invalid; market skipped',
          productId: product.id,
          marketId,
        })
        continue
      }
      const awareness = clampAwareness(awarenessRaw, this.tuning.awarenessCap)

      for (const platformId of platforms) {
        const platform = getPlatform(platformId)
        if (platform === null) continue

        const fee = resolvePlatformFeeRate(platformId, platform.platformFee, this.tuning)
        if (fee.unknownPlatform) {
          this.warn({
            code: 'SALES_UNKNOWN_PLATFORM',
            message: `platform ${platformId} has no category mapping; using TUNING fallback`,
            productId: product.id,
            marketId,
            platformId,
          })
        }

        const bundle = (this.deps.inputs ?? NULL_MARKET_INPUT_PROVIDER).getMarketInput({
          product,
          marketId,
          platformId,
          segmentId,
          dayIndex,
        })
        if (bundle === null) {
          this.warn({
            code: 'SALES_MISSING_INPUT',
            message: 'market input bundle is missing; combination skipped',
            productId: product.id,
            marketId,
            platformId,
          })
          continue
        }
        if (!isFiniteNonNegative(bundle.eligibleAudience)) {
          this.warn({
            code: 'SALES_MISSING_INPUT',
            message: 'eligibleAudience is missing or invalid; combination skipped',
            productId: product.id,
            marketId,
            platformId,
          })
          continue
        }
        if (
          bundle.competitionFactor === null ||
          bundle.competitionFactor === undefined ||
          !Number.isFinite(bundle.competitionFactor)
        ) {
          this.warn({
            code: 'SALES_MISSING_INPUT',
            message: 'competitionFactor is missing or invalid; combination skipped',
            productId: product.id,
            marketId,
            platformId,
          })
          continue
        }

        const categoryInterest = this.resolveOverride(
          bundle.categoryInterest,
          this.tuning.categoryInterest,
          product.id,
          marketId,
          platformId,
        )
        const baseConsideration = this.resolveOverride(
          bundle.baseConsideration,
          this.tuning.baseConsideration,
          product.id,
          marketId,
          platformId,
        )
        const dailyMarketingSpendCents = this.resolveOverride(
          bundle.dailyMarketingSpendCents,
          0,
          product.id,
          marketId,
          platformId,
        )
        if (
          categoryInterest === null ||
          baseConsideration === null ||
          dailyMarketingSpendCents === null
        ) {
          continue
        }

        const randomPerturbation = resolveRandomPerturbation(
          this.deps.rng,
          perturbationContext({
            productId: product.id,
            entityKey: stableProductKey(product),
            dayIndex,
            marketId,
            platformId,
            segmentId,
          }),
          this.tuning,
        )

        const input: SalesPipelineInput = {
          productId: product.id,
          companyId: product.companyId,
          dayIndex,
          marketId,
          platformId,
          segmentId,
          eligibleAudience: bundle.eligibleAudience,
          awareness,
          categoryInterest,
          baseConsideration,
          qualityProfile: product.qualityProfile,
          qualityWeights: quality.weights,
          qualityWeightSource: quality.weightSource,
          qualityScore: quality.score,
          reviewScore: product.reviewScore,
          competitionFactor: bundle.competitionFactor,
          priceCents,
          basePriceCents: priceCents,
          dailyMarketingSpendCents,
          marketingResponseScaleCents: marketingScaleCents,
          defectLevel: product.defectLevel,
          platformFeeRate: fee.rate,
          platformFeeSource: fee.source,
          randomPerturbation,
        }

        // 0 销量不产生记录，也不产生解释对象（归因对数分解在 0 处退化）
        const pre = computeSalesPipeline(input, this.tuning, this.deps.rng)
        if (pre.grossUnits === 0) continue

        const explanation = explainSalesPipeline(input, this.tuning, this.meta, this.deps.rng)
        const result = explanation.result

        const recordId = makeSalesRecordId(product.id, dayIndex, marketId, platformId)
        if (product.salesByPeriod.some((record) => record.id === recordId)) continue

        const record: SalesRecord = {
          id: recordId,
          productId: product.id,
          dayIndex,
          marketId,
          platformId,
          grossUnits: result.grossUnits,
          unitPriceAtSaleCents: result.unitPriceAtSaleCents,
          grossRevenueCents: result.grossRevenueCents,
          platformFeeCents: result.platformFeeCents,
          netSalesRevenueCents: result.netSalesRevenueCents,
          estimatedRefundUnits: result.estimatedRefundUnits,
          actualRefundUnits: 0,
        }

        created.push({ record, explanation })
      }
    }

    return created
  }

  private resolveOverride(
    value: number | undefined,
    fallback: number,
    productId: string,
    marketId: string,
    platformId: string,
  ): number | null {
    if (value === undefined) return fallback
    if (!isFiniteNonNegative(value)) {
      this.warn({
        code: 'SALES_INVALID_INPUT',
        message: 'market input override is invalid; combination skipped',
        productId,
        marketId,
        platformId,
      })
      return null
    }
    return value
  }

  private resolveQuality(
    product: Product,
    segmentId: string,
  ): { weights: QualityWeights; weightSource: 'segment' | 'genre' | 'tuning' | 'fallback'; score: number } {
    const resolved = resolveQualityWeights(
      readSegmentWeights(segmentId),
      readGenreWeights(product.genreId),
      this.tuning.qualityPrefWeightDefault,
    )
    const quality = computeWeightedQuality(
      product.qualityProfile,
      resolved.weights,
      this.tuning.qualityScoreFallback,
    )
    return {
      weights: resolved.weights,
      weightSource: quality.source === 'fallback' ? 'fallback' : resolved.source,
      score: quality.score,
    }
  }

  private buildBatches(
    sortedProducts: Product[],
    recordsByProduct: Map<string, SalesRecord[]>,
    dayIndex: number,
  ): RefundBatch[] {
    const batches: RefundBatch[] = []
    const refundDayIndex = dayIndex + this.tuning.refundWindowDays

    for (const product of sortedProducts) {
      const records = recordsByProduct.get(product.id)
      if (records === undefined) continue
      const withBatch = records
        .filter((record) => record.estimatedRefundUnits > 0)
        .sort((a, b) => {
          const byMarket = a.marketId.localeCompare(b.marketId)
          return byMarket !== 0 ? byMarket : a.platformId.localeCompare(b.platformId)
        })
      let seq = 0
      for (const record of withBatch) {
        seq += 1
        const id = makeRefundBatchId(product.id, dayIndex, refundDayIndex, seq)
        batches.push({
          id,
          productId: product.id,
          salesRecordId: record.id,
          marketId: record.marketId,
          platformId: record.platformId,
          saleDayIndex: dayIndex,
          refundDayIndex,
          refundedUnits: record.estimatedRefundUnits,
          refundAmountCents: record.estimatedRefundUnits * record.unitPriceAtSaleCents,
          source: 'auto_window',
          status: 'pending',
          idempotencyKey: refundBatchIdempotencyKey(id),
        })
      }
    }
    return batches
  }

  private buildTransactions(
    sortedProducts: Product[],
    recordsByProduct: Map<string, SalesRecord[]>,
  ): PostTransactionCmd[] {
    const commands: PostTransactionCmd[] = []
    for (const product of sortedProducts) {
      const records = recordsByProduct.get(product.id)
      if (records === undefined) continue
      for (const record of records) {
        if (record.grossRevenueCents > 0) {
          commands.push({
            idempotencyKey: `sales:${record.productId}:${record.marketId}:${record.platformId}:${record.dayIndex}`,
            companyId: product.companyId,
            day: record.dayIndex,
            category: 'sales_revenue',
            amountCents: record.grossRevenueCents,
            referenceId: record.productId,
            description: `Sales revenue ${record.id}`,
          })
        }
        const system=product.technicalPlan
        if(system?.consoleOwner&&system.consoleOwner!==product.companyId){
          const royalty=Math.floor(record.grossRevenueCents*system.channelRate)
          if(royalty>0)commands.push({companyId:system.consoleOwner,day:record.dayIndex,category:'contract_payment',amountCents:royalty,referenceId:system.deviceId,idempotencyKey:'console:'+record.id,description:system.deviceLabel+' · 《'+product.name+'》授权分成'})
        }
        for(const deal of [availableDeal(product.publisher,record.dayIndex),availableDeal(product.storefront,record.dayIndex)]){
          if(!deal||deal.owner===product.companyId)continue
          const amountCents=deal===product.storefront?(record.channel?.fee??0):Math.floor(record.grossRevenueCents*deal.rate)
          if(amountCents>0)commands.push({companyId:deal.owner,day:record.dayIndex,category:'contract_payment',amountCents,referenceId:deal.venture,idempotencyKey:'split:'+deal.venture+':'+record.id,description:'《'+product.name+'》'+(deal===product.publisher?'发行':'平台')+'分成'})
        }
        if (record.platformFeeCents > 0) {
          commands.push({
            idempotencyKey: `platform-fee:${record.productId}:${record.marketId}:${record.platformId}:${record.dayIndex}`,
            companyId: product.companyId,
            day: record.dayIndex,
            category: 'platform_fee',
            amountCents: -record.platformFeeCents,
            referenceId: record.productId,
            description: `Platform fee ${record.id}`,
          })
        }
      }
    }
    return commands
  }
}

function novelty(genre:string,options:readonly string[]|undefined,tech:string|undefined,all:Product[],self:string,region?:string){
 const distinctive=!!tech || options?.[3]==='innovation-advanced'
 if(!distinctive)return 0
 const peers=all.filter(p=>p.id!==self&&p.status==='active' && p.genreId===genre && (!region||!p.launchMarketId||p.launchMarketId===region) &&
  (tech?p.techId===tech:p.designOptionIds?.[3]==='innovation-advanced'))
 return (tech&&tech!==genre?.94:.48)/(1+peers.length)
}

import {allocate} from '@content/settlement'
import {consoles,audience,asDevice} from '@content/console-design'
import {traffic,sliceOrders,storeCovers} from '@content/platform-ecosystem'
import {availableDeal,ventures} from '@content/industry-network'
