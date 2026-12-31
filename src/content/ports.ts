/**
 * 3.14 多平台发行与移植 · 规则（内容层单一来源）。
 *
 * 取舍：
 *   - 已上市作品可以付费移植到另一台仍在运营的设备，不另开项目、不占正作编号；
 *   - 移植费按原作开发费的 22% 估算，随目标设备适配难度浮动；
 *   - 移植工期按原作工期的 30% 估算，限制在 14–75 天；引擎带「移植工具链」能力时费用与工期降 20%；
 *   - 完成后同一作品在原平台继续销售，同时在新平台按独立的平台范围结算，
 *     新平台有自己的首发认知度与首发热度窗口（不继承原平台的衰减进度）。
 */
import {platformAvailability,referencePriceCents} from './c1-content'
import type {DeviceTarget} from './platform-tech'
import type {Product} from '@domain/entities/product'

export const PORT_COST_RATIO = 0.22
export const PORT_DAY_RATIO = 0.3
export const PORT_MIN_DAYS = 14
export const PORT_MAX_DAYS = 75
export const PORT_ENGINE_DISCOUNT = 0.2
export const PORT_MIN_COST_CENTS = 50_000
export const PORT_FALLBACK_COST_CENTS = 1_500_000
export const PORT_FALLBACK_DAYS = 45
export const PORT_AWARENESS_SPILL = 0.5

/** 进行中的移植工作：预付费用，到期日当天在新平台上线。 */
export interface PortOrder {
  id: string
  productId: string
  platformId: string
  deviceId: string
  deviceLabel: string
  costCents: number
  days: number
  startDay: number
  readyDay: number
}

/** 已完成的移植平台版本。 */
export interface PortedPlatform {
  /** Rates fixed at port launch. Older versions retain their original rates. */
  ratesByMarket?:Record<string,number>
  platformId: string
  deviceId: string
  deviceLabel: string
  launchDay: number
  costCents: number
}

export interface PortQuote {
  platformId: string
  deviceId: string
  deviceLabel: string
  costCents: number
  days: number
  readyDay: number
  efficient: boolean
  /** 新平台版本的默认挂牌价（按目标平台参考价，不沿用原平台价格） */
  priceCents: number
}

export interface PlatformVersion extends PortedPlatform {
  ported: boolean
}

export function portEfficient(product: Pick<Product, 'technicalPlan'>): boolean {
  return product.technicalPlan?.engine.capabilities.includes('portability') ?? false
}

export function portCostCents(baseCostCents: number, target: Pick<DeviceTarget, 'adaptation'>, efficient: boolean): number {
  const base = Math.max(PORT_MIN_COST_CENTS, Math.round(baseCostCents * PORT_COST_RATIO))
  const adapted = base * (target.adaptation ?? 1) * (efficient ? 1 - PORT_ENGINE_DISCOUNT : 1)
  return Math.max(PORT_MIN_COST_CENTS, Math.round(adapted / 1000) * 1000)
}

export function portDays(baseDays: number, target: Pick<DeviceTarget, 'adaptation'>, efficient: boolean): number {
  const raw = Math.round(baseDays * PORT_DAY_RATIO * (target.adaptation ?? 1) * (efficient ? 1 - PORT_ENGINE_DISCOUNT : 1))
  return Math.max(PORT_MIN_DAYS, Math.min(PORT_MAX_DAYS, raw))
}

/** 从原作项目反推移植估算的基数（开发费与工期）；旧档缺项目记录时给保守缺省。 */
export function portBase(
  product: Pick<Product, 'launchDay'>,
  project?: { budgetTotalCapCents?: number; createdAt?: number; developmentPlan?: { estimatedDays?: number } },
): { costCents: number; days: number } {
  const costCents = project?.budgetTotalCapCents && project.budgetTotalCapCents > 0 ? project.budgetTotalCapCents : PORT_FALLBACK_COST_CENTS
  const planned = project?.developmentPlan?.estimatedDays ?? 0
  const origin = project?.createdAt
  const span = origin !== undefined && product.launchDay > origin ? product.launchDay - origin : 0
  const days = planned > 0 ? planned : span > 0 ? span : PORT_FALLBACK_DAYS
  return {costCents, days}
}

export function portQuote(params: {
  product: Pick<Product, 'technicalPlan' | 'genreId' | 'audienceSegmentIds'>
  target: DeviceTarget
  day: number
  baseCostCents: number
  baseDays: number
}): PortQuote {
  const efficient = portEfficient(params.product)
  const days = portDays(params.baseDays, params.target, efficient)
  return {
    platformId: params.target.bucket,
    deviceId: params.target.id,
    deviceLabel: params.target.label,
    costCents: portCostCents(params.baseCostCents, params.target, efficient),
    days,
    readyDay: params.day + days,
    efficient,
    priceCents: referencePriceCents(params.product.genreId, params.target.bucket, params.product.audienceSegmentIds[0] ?? ''),
  }
}

/** 可移植的目标平台：每个平台桶只保留本地可用、当下仍在运营的第一台设备。 */
export function portTargets(
  product: Pick<Product, 'status' | 'lifecycleStage' | 'supportedPlatformIds' | 'technicalPlan'>,
  devices: DeviceTarget[],
  day: number,
): DeviceTarget[] {
  if (product.status !== 'active' || product.lifecycleStage === 'retired') return []
  if (product.technicalPlan?.consoleOwner) return []
  const seen = new Set<string>(product.supportedPlatformIds)
  const targets: DeviceTarget[] = []
  for (const device of devices) {
    if (device.access === 'cooperation' || seen.has(device.bucket)) continue
    if (platformAvailability(device.bucket, day) <= 0) continue
    seen.add(device.bucket)
    targets.push(device)
  }
  return targets
}

/** 作品已上市的平台版本：首发平台 + 已完成移植的平台。 */
export function portedPlatformsOf(product: Pick<Product, 'launchDay' | 'supportedPlatformIds' | 'technicalPlan' | 'portedPlatforms'>): PlatformVersion[] {
  const ported = product.portedPlatforms ?? []
  return product.supportedPlatformIds.map((platformId) => {
    const found = ported.find((entry) => entry.platformId === platformId)
    if (found) return {...found, ported: true}
    return {
      platformId,
      deviceId: product.technicalPlan?.deviceId ?? '',
      deviceLabel: product.technicalPlan?.deviceLabel ?? '',
      launchDay: product.launchDay,
      costCents: 0,
      ported: false,
    }
  })
}
