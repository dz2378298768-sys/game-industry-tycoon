/**
 * D-18 跨市场发行 · 渠道规则（内容层单一来源）。
 *
 * 取舍：
 *   - 起步市场自带自有渠道，无代理分成；
 *   - 其他市场可花 $4,500 自建渠道，30 天后可用，此后所有作品在该市场都免代理分成；
 *   - 等不及的可以先与当地发行商合作，立即可卖，该市场分成交 15%；
 *   - 签约发行商则统一按合约分成，替代当地代理费。
 */
import type {Company} from '@domain/entities/company'
import type {Product} from '@domain/entities/product'

export const PARTNER_SHARE = 0.15
export const CHANNEL_BUILD_COST_CENTS = 450_000
export const CHANNEL_BUILD_DAYS = 30

export type ReleaseChannel = 'own' | 'partner' | 'publisher'

/** 写入 Product 的发行市场与渠道方案 */
export interface ReleaseMarket {
  marketId: string
  channel: ReleaseChannel
  /** 该市场额外分成比例（不含平台费与签约发行商分成） */
  rate: number
}

export interface MarketChannelOption {
  channel: 'own' | 'partner'
  rate: number
  ownReady: boolean
  buildReadyDay?: number
}

/** 当前公司在某市场可用的发行渠道：自有渠道优先，否则当地发行商合作。 */
export function marketChannel(
  company: Pick<Company, 'startingMarketId' | 'distribution'>,
  marketId: string,
  day: number,
  deviceChannelRate = 0,
): MarketChannelOption {
  const buildReadyDay = company.distribution?.[marketId]
  const ownReady = marketId === company.startingMarketId || (buildReadyDay !== undefined && buildReadyDay <= day)
  if (ownReady) {
    return buildReadyDay === undefined
      ? { channel: 'own', rate: 0, ownReady: true }
      : { channel: 'own', rate: 0, ownReady: true, buildReadyDay }
  }
  const option: MarketChannelOption = { channel: 'partner', rate: deviceChannelRate + PARTNER_SHARE, ownReady: false }
  if (buildReadyDay !== undefined) option.buildReadyDay = buildReadyDay
  return option
}

/** 发行时写入产品的市场渠道方案（签约发行商时统一走发行商分成，当地渠道费另计）。 */
export function releaseMarketEntry(
  company: Pick<Company, 'startingMarketId' | 'distribution'>,
  marketId: string,
  day: number,
  deviceChannelRate: number,
  publisher: boolean,
): ReleaseMarket {
  if (publisher) return { marketId, channel: 'publisher', rate: deviceChannelRate }
  const option = marketChannel(company, marketId, day, deviceChannelRate)
  return { marketId, channel: option.channel, rate: option.rate }
}

/** 产品可销售的完整市场列表；缺省视为只在 launchMarketId 销售，两者皆无表示不限市场（旧档）。 */
export function productMarketIds(product: Pick<Product, 'releaseMarkets' | 'launchMarketId'>): string[] | undefined {
  if (product.releaseMarkets?.length) return product.releaseMarkets.map((entry) => entry.marketId)
  return product.launchMarketId === undefined ? undefined : [product.launchMarketId]
}

export function servesMarket(product: Pick<Product, 'releaseMarkets' | 'launchMarketId'>, marketId: string): boolean {
  const ids = productMarketIds(product)
  return ids === undefined || ids.includes(marketId)
}

export function marketRateFor(product: Pick<Product, 'releaseMarkets'|'portedPlatforms'>, marketId: string,platformId?:string): number | undefined {
  const port=product.portedPlatforms?.find(p=>p.platformId===platformId)
  if(port?.ratesByMarket?.[marketId]!==undefined)return port.ratesByMarket[marketId]
  return product.releaseMarkets?.find((entry) => entry.marketId === marketId)?.rate
}

export function channelLabel(channel: ReleaseChannel): string {
  return channel === 'own' ? '自有渠道' : channel === 'partner' ? '当地发行商合作' : '签约发行商'
}
