/**
 * P2 POPs 人口模型（BATCH-P2-001 §4）。
 *
 * 参照维多利亚 3 的 POPs：人口是**有预算、会流动**的群体，不是静态份额。
 *
 * 三阶段落地：
 * - POP-1 预算制：每个客群每月有可支配游戏预算（本文件 §1）
 * - POP-2 群体转化：街机衰落时那批人**变成**家用机玩家，不是消失（本文件 §2）
 * - POP-3 群体态度：P2 之后评估
 *
 * **工程决策（对规格 §3.5 裁定 4 的偏离，须在报告中说明）**：
 * 预算与迁移都实现为**从年份 + 内容表派生的纯函数**，不写进产品实体、
 * 不新增存档根字段、**不升 `SAVE_SCHEMA_VERSION`**。
 * 理由：两者都是「市场属性」，可随时由 (segmentId, year) 重算——存进存档只会
 * 制造迁移风险而不增加信息量。如果将来要做「玩家改变人口结构」（POP-3），
 * 届时才需要持久化 per-segment 偏移，再升版本。
 */
import consumerSegments from './consumer_segments.json'
import marketRegions from './market_regions.json'

type BudgetFrame = readonly [year: number, budgetCentsPerMonth: number]

/** 客群月预算（单位：美分/月）。按年份给关键帧，中间线性插值。 */
const SEGMENT_BUDGET_KEYFRAMES: Readonly<Record<string, readonly BudgetFrame[]>> = {
  // 街机爱好者：硬币预算，金额小但频次高
  arcade_enthusiasts: [[1970, 300], [1980, 500], [1990, 700], [2000, 900], [2026, 1200]],
  // 家用机玩家：一次性买卡带，摊到月
  home_players: [[1977, 1200], [1985, 2000], [1995, 2800], [2005, 3500], [2026, 4200]],
  // PC 玩家：软件价格高，预算最高
  pc_gamers: [[1980, 2000], [1990, 3500], [2000, 5000], [2010, 6000], [2026, 7000]],
  // 休闲玩家：单价低、频次低
  casual_players: [[1995, 800], [2000, 1000], [2010, 1500], [2026, 2000]],
  // 在线玩家：订阅 + 内购
  online_gamers: [[2001, 1500], [2010, 2500], [2020, 3200], [2026, 3600]],
  // 移动玩家：单价最低、人口最大
  mobile_gamers: [[2008, 300], [2015, 600], [2026, 900]],
}

/** 缺省月预算（未知客群 / 年份早于首帧）。单位：美分/月。 */
const DEFAULT_SEGMENT_BUDGET_CENTS = 1000

/**
 * 某客群在某年的每月可支配游戏预算（美分/月）。
 *
 * 纯函数；首帧前取首帧，末帧后取末帧。
 */
export function segmentBudgetCentsPerMonth(segmentId: string, year: number): number {
  const frames = SEGMENT_BUDGET_KEYFRAMES[segmentId]
  if (frames === undefined || frames.length === 0) return DEFAULT_SEGMENT_BUDGET_CENTS
  if (!Number.isFinite(year)) return DEFAULT_SEGMENT_BUDGET_CENTS
  return interpolateKeyframes(frames, year, 1)
}

/** 共享线性插值。旧锚点的端点和浮点运算顺序保持不变。 */
function interpolateKeyframes(frames: readonly (readonly number[])[], year: number, column: number): number {
  const first = frames[0]!
  if (year <= first[0]!) return first[column]!
  const last = frames[frames.length - 1]!
  if (year >= last[0]!) return last[column]!
  for (let i = 1; i < frames.length; i += 1) {
    const prev = frames[i - 1]!
    const next = frames[i]!
    if (year <= next[0]!) {
      const span = next[0]! - prev[0]!
      if (span <= 0) return next[column]!
      return prev[column]! + (next[column]! - prev[column]!) * ((year - prev[0]!) / span)
    }
  }
  return last[column]!
}

const BASIS_POINTS = 10_000
const POP_SEGMENT_IDS = [
  'arcade_enthusiasts', 'home_players', 'pc_gamers', 'casual_players', 'online_gamers', 'mobile_gamers',
] as const
const POP_MARKET_IDS = [
  'north_america', 'western_europe', 'japan', 'east_asia', 'south_america', 'rest_of_world',
] as const
const REGION_FRAME_YEARS = [1970, 1985, 2000, 2026] as const

type PopLocation = { segmentId: string | null; marketId: string | null; year: number | null }
type RegionFrame = readonly [year: number, incomeIndexBp: number, gameCultureBp: number]
type PopSegment = { occupationKey: string; gameBudgetShareBp: number; gameSensitivityBp: number }

export class PopContentInvalidError extends Error {
  readonly code = 'POP_CONTENT_INVALID'

  constructor(readonly location: PopLocation, readonly field: string) {
    const { segmentId, marketId, year } = location
    super(`POP_CONTENT_INVALID: segmentId=${segmentId ?? '*'}, marketId=${marketId ?? '*'}, year=${year ?? '*'}, field=${field}`)
    this.name = 'PopContentInvalidError'
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isPositiveFinite(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
}

function isShareBp(value: unknown): value is number {
  return isPositiveFinite(value) && Number.isInteger(value) && value <= BASIS_POINTS
}

function indexPopRows(
  rows: unknown,
  expectedIds: readonly string[],
  key: 'segmentId' | 'marketId',
): ReadonlyMap<string, Record<string, unknown>> {
  const location: PopLocation = { segmentId: null, marketId: null, year: null }
  if (!Array.isArray(rows)) throw new PopContentInvalidError(location, key)
  const indexed = new Map<string, Record<string, unknown>>()
  for (const row of rows) {
    if (!isRecord(row) || typeof row.id !== 'string') throw new PopContentInvalidError(location, key)
    if (!expectedIds.includes(row.id) || indexed.has(row.id)) {
      throw new PopContentInvalidError({ ...location, [key]: row.id }, key)
    }
    indexed.set(row.id, row)
  }
  for (const id of expectedIds) {
    if (!indexed.has(id)) throw new PopContentInvalidError({ ...location, [key]: id }, key)
  }
  return indexed
}

/** 验证并加载不可由调用者修改的 POP 内容快照。 */
export function loadPopContent({ segments, markets, budgetKeyframes }: {
  segments: unknown
  markets: unknown
  budgetKeyframes: unknown
}) {
  const segmentRows = indexPopRows(segments, POP_SEGMENT_IDS, 'segmentId')
  const marketRows = indexPopRows(markets, POP_MARKET_IDS, 'marketId')
  const segmentContent = new Map<string, PopSegment & { frames: readonly BudgetFrame[] }>()
  const regionContent = new Map<string, readonly RegionFrame[]>()

  if (!isRecord(budgetKeyframes)) {
    throw new PopContentInvalidError({ segmentId: null, marketId: null, year: null }, 'budgetKeyframes')
  }
  const segmentIds: readonly string[] = POP_SEGMENT_IDS
  for (const segmentId of Object.keys(budgetKeyframes)) {
    if (!segmentIds.includes(segmentId)) {
      throw new PopContentInvalidError({ segmentId, marketId: null, year: null }, 'budgetKeyframes')
    }
  }
  for (const [segmentId, row] of segmentRows) {
    const location = { segmentId, marketId: null, year: null }
    const { occupationKey, gameBudgetShareBp, gameSensitivityBp } = row
    if (typeof occupationKey !== 'string' || occupationKey.trim().length === 0) {
      throw new PopContentInvalidError(location, 'occupationKey')
    }
    if (!isShareBp(gameBudgetShareBp)) throw new PopContentInvalidError(location, 'gameBudgetShareBp')
    if (!isShareBp(gameSensitivityBp)) throw new PopContentInvalidError(location, 'gameSensitivityBp')
    const raw = budgetKeyframes[segmentId]
    if (!Object.hasOwn(budgetKeyframes, segmentId) || !Array.isArray(raw) || raw.length === 0) {
      throw new PopContentInvalidError(location, 'budgetKeyframes')
    }
    const frames: BudgetFrame[] = []
    let previousYear = -Infinity
    for (const frame of raw) {
      if (!Array.isArray(frame) || frame.length !== 2) throw new PopContentInvalidError(location, 'budgetKeyframes')
      const [year, budget] = frame
      const frameLocation = { ...location, year: typeof year === 'number' ? year : null }
      if (typeof year !== 'number' || !Number.isFinite(year) || year <= previousYear) {
        throw new PopContentInvalidError(frameLocation, 'budgetKeyframes.year')
      }
      if (!isPositiveFinite(budget)) throw new PopContentInvalidError(frameLocation, 'budgetCentsPerMonth')
      frames.push([year, budget])
      previousYear = year
    }
    segmentContent.set(segmentId, { occupationKey, gameBudgetShareBp, gameSensitivityBp, frames })
  }

  for (const [marketId, row] of marketRows) {
    const location = { segmentId: null, marketId, year: null }
    const raw = row.popKeyframes
    if (!Array.isArray(raw) || raw.length !== REGION_FRAME_YEARS.length) {
      throw new PopContentInvalidError(location, 'popKeyframes')
    }
    const frames = REGION_FRAME_YEARS.map((expectedYear, i): RegionFrame => {
      const frameLocation = { ...location, year: expectedYear }
      const frame = raw[i]
      if (!Array.isArray(frame) || frame.length !== 3) throw new PopContentInvalidError(frameLocation, 'popKeyframes')
      const [year, regionIncomeIndexBp, regionGameCultureBp] = frame
      if (year !== expectedYear) {
        throw new PopContentInvalidError({ ...frameLocation, year: typeof year === 'number' ? year : null }, 'popKeyframes.year')
      }
      const isNorthAmerica = marketId === 'north_america'
      if (!isPositiveFinite(regionIncomeIndexBp) || (isNorthAmerica && regionIncomeIndexBp !== BASIS_POINTS)) {
        throw new PopContentInvalidError(frameLocation, 'regionIncomeIndexBp')
      }
      if (!isPositiveFinite(regionGameCultureBp) || (isNorthAmerica && regionGameCultureBp !== BASIS_POINTS)) {
        throw new PopContentInvalidError(frameLocation, 'regionGameCultureBp')
      }
      return [year, regionIncomeIndexBp, regionGameCultureBp]
    })
    regionContent.set(marketId, frames)
  }

  function resolve(segmentId: string, marketId: string, year: number) {
    const location = { segmentId, marketId, year }
    const segment = segmentContent.get(segmentId)
    const regionFrames = regionContent.get(marketId)
    if (segment === undefined) throw new PopContentInvalidError(location, 'segmentId')
    if (regionFrames === undefined) throw new PopContentInvalidError(location, 'marketId')
    if (!Number.isFinite(year)) throw new PopContentInvalidError(location, 'year')

    const regionIncomeIndexBp = interpolateKeyframes(regionFrames, year, 1)
    const regionGameCultureBp = interpolateKeyframes(regionFrames, year, 2)
    const culture = regionGameCultureBp / BASIS_POINTS
    const baseBudget = interpolateKeyframes(segment.frames, year, 1)
    const budgetCentsPerMonth = baseBudget * (regionIncomeIndexBp / BASIS_POINTS) * culture
    if (!isPositiveFinite(budgetCentsPerMonth)) throw new PopContentInvalidError(location, 'budgetCentsPerMonth')
    return { segment, regionIncomeIndexBp, regionGameCultureBp, culture, budgetCentsPerMonth }
  }

  return {
    /** 代表人游戏支出，美分/人/月。 */
    segmentPopBudgetCentsPerMonth(segmentId: string, marketId: string, year: number): number {
      return resolve(segmentId, marketId, year).budgetCentsPerMonth
    },
    /** 客群 × 地区 × 年份的四属性及派生值。 */
    segmentPopProfile(segmentId: string, marketId: string, year: number) {
      const { segment, regionIncomeIndexBp, regionGameCultureBp, culture, budgetCentsPerMonth } = resolve(segmentId, marketId, year)
      const { occupationKey, gameBudgetShareBp, gameSensitivityBp } = segment
      const participation = Math.max(0, Math.min(1, (gameSensitivityBp / BASIS_POINTS) * culture))
      const disposableIncomeCents = budgetCentsPerMonth / ((gameBudgetShareBp / BASIS_POINTS) * participation)
      if (!isPositiveFinite(disposableIncomeCents)) {
        throw new PopContentInvalidError({ segmentId, marketId, year }, 'disposableIncomeCents')
      }
      return { regionIncomeIndexBp, regionGameCultureBp, occupationKey, gameBudgetShareBp, gameSensitivityBp, participation, disposableIncomeCents }
    },
  }
}

export const { segmentPopBudgetCentsPerMonth, segmentPopProfile } = loadPopContent({
  segments: consumerSegments,
  markets: marketRegions,
  budgetKeyframes: SEGMENT_BUDGET_KEYFRAMES,
})

/** 代表人可支配金额，美分/人/月。 */
export function segmentDisposableIncomeCents(segmentId: string, marketId: string, year: number): number {
  return segmentPopProfile(segmentId, marketId, year).disposableIncomeCents
}

export type ParticipationBand = 'most' | 'about_half' | 'few'
export type PurchasingPowerBand = 'comfortable' | 'average' | 'tight'
export type PriceCheckBand = 'affordable' | 'strained' | 'unaffordable'

export function popParticipationBand(participation: number): ParticipationBand {
  if (participation >= 0.67) return 'most'
  if (participation >= 0.33) return 'about_half'
  return 'few'
}

/** 两个预算均为美分/人/日。 */
export function popPurchasingPowerBand(poolPerHead: number, northAmericaPoolPerHead: number): PurchasingPowerBand {
  const ratio = poolPerHead / northAmericaPoolPerHead
  if (ratio >= 1) return 'comfortable'
  if (ratio >= 0.60) return 'average'
  return 'tight'
}

/** 入参为美分/人/日与美分/份。 */
export function popPriceCheckBand(poolPerHead: number, priceCents: number): PriceCheckBand {
  const copiesPerHead = poolPerHead / priceCents
  if (copiesPerHead >= 0.20) return 'affordable'
  if (copiesPerHead >= 0.05) return 'strained'
  return 'unaffordable'
}

/**
 * POP-1 支付能力的天花板参数。所有数值仅此处定义，可整体替换调平衡。
 *
 * **为什么不写成 `price ≤ 月预算` 就买不起**：一次性买断（$40 卡带）本来就不是
 * 一个月的生活开销，玩家会攒钱。所以判据是「攒几个月能买」而不是「这个月够不够」。
 * 用 `savingMonths` 把月预算换算成「一次性可承受上限」：
 *
 * `ceiling = budget × savingMonths`
 *
 * 参考价必须落在 `comfortable` 之内（否则既有销量基准整体漂移，
 * 玩家只会看到「所有游戏都卖不动了」而不是「我定价太高」），
 * 只有相对该客群明显畸形的定价才会掉量。
 */
export const AFFORDABILITY_TUNING = {
  /** 可承受上限 = 月预算 × 此月数（半年攒一份） */
  savingMonths: 6,
  /** 价格 ≤ ceiling × 此值 → 完全买得起（倍率 1） */
  comfortableRatio: 0.5,
  /** 价格 ≥ ceiling × 此值 → 完全买不起（倍率 0） */
  unaffordableRatio: 1.5,
} as const

export interface AffordabilityDetail {
  /** 0–1 的件数倍率；1 = 不设限 */
  multiplier: number
  /** 该客群当年月预算（美分/月） */
  budgetCentsPerMonth: number
  /** 一次性可承受上限（美分） */
  ceilingCents: number
  /** 按当前定价需要攒几个月才买得起；0 表示当月就买得起 */
  monthsToAfford: number
}

/**
 * 支付能力明细（POP-1）。
 *
 * `price ≤ ceiling × comfortableRatio` → 1；
 * `price ≥ ceiling × unaffordableRatio` → 0；
 * 之间线性衰减。返回 0–1，**不改变购买意向本身**，只做「这个客群买得起几件」的天花板。
 */
export function affordabilityDetail(params: {
  priceCents: number
  segmentId: string
  year: number
}): AffordabilityDetail {
  const { priceCents, segmentId, year } = params
  const budget = segmentBudgetCentsPerMonth(segmentId, year)
  const ceiling = budget * AFFORDABILITY_TUNING.savingMonths
  const fallback: AffordabilityDetail = {
    multiplier: 1,
    budgetCentsPerMonth: budget,
    ceilingCents: ceiling,
    monthsToAfford: 0,
  }
  if (!Number.isFinite(priceCents) || priceCents <= 0) return fallback
  if (!Number.isFinite(budget) || budget <= 0) return fallback
  if (!Number.isFinite(ceiling) || ceiling <= 0) return fallback

  const comfortable = ceiling * AFFORDABILITY_TUNING.comfortableRatio
  const unaffordable = ceiling * AFFORDABILITY_TUNING.unaffordableRatio
  // 「要攒几个月」：当月买得起记 0；超出一个月预算才开始计数。
  const monthsToAfford = budget > 0 ? Math.max(0, Math.ceil(priceCents / budget) - 1) : 0

  if (priceCents <= comfortable) return { ...fallback, monthsToAfford }
  if (priceCents >= unaffordable) return { ...fallback, multiplier: 0, monthsToAfford }
  const span = unaffordable - comfortable
  const multiplier = span > 0 ? 1 - (priceCents - comfortable) / span : 0
  return { ...fallback, multiplier: Math.max(0, Math.min(1, multiplier)), monthsToAfford }
}

/** 支付能力倍率（0–1）。`affordabilityDetail` 的纯数值视图。 */
export function computeAffordability(params: {
  priceCents: number
  segmentId: string
  year: number
}): number {
  return affordabilityDetail(params).multiplier
}

/**
 * 立项/定价页可直接展示的一句话（BATCH-P2-001 §4.5 裁定 1 的「必须做 UI 提示」）。
 *
 * 只在**攒钱月数超过一年**时才提示，避免每款游戏都弹一次噪音。
 */
export function affordabilityWarningMonths(monthsToAfford: number): number | null {
  return monthsToAfford >= 12 ? monthsToAfford : null
}

/**
 * 群体迁移（POP-2）：某客群在某年的「来源」与「去向」。
 *
 * 混合方案（规格 §4.5 裁定 3）：
 * - 结构性迁移：由史实覆盖表显式给出（下面 3 条）
 * - 不做自动推导：推导会把 PC 玩家错迁到主机（现实里他们留在 PC 或转在线）
 *
 * `rate` 表示「该年从这个客群流出到 target 的比例」。迁移后：
 * 源客群份额 ×(1−rate)，目标客群份额 ×(1+rate×sourceWeight/targetWeight)。
 * 人口守恒由调用方归一化保证。
 */
export interface SegmentMigration {
  from: string
  to: string
  /** 迁移开始的年份；此后按 years 线性完成 */
  startYear: number
  /** 完成迁移的年份（含） */
  endYear: number
  /** 最终迁出比例（0–1） */
  rate: number
}

/** 史实覆盖表（3 条，规格 §4.5 裁定 3）。 */
export const SEGMENT_MIGRATIONS: readonly SegmentMigration[] = [
  // 1988–1995：街机衰落，那批人变成家用机玩家（不是消失）
  { from: 'arcade_enthusiasts', to: 'home_players', startYear: 1988, endYear: 1995, rate: 0.5 },
  // 2003–2010：PC 单机玩家转向在线
  { from: 'pc_gamers', to: 'online_gamers', startYear: 2003, endYear: 2010, rate: 0.3 },
  // 2010–2020：家用机玩家部分转向移动
  { from: 'home_players', to: 'mobile_gamers', startYear: 2010, endYear: 2020, rate: 0.2 },
]

/** 某条迁移在某年已完成的比例（0–1）。 */
export function migrationProgress(migration: SegmentMigration, year: number): number {
  if (!Number.isFinite(year)) return 0
  if (year <= migration.startYear) return 0
  if (year >= migration.endYear) return migration.rate
  const span = migration.endYear - migration.startYear
  if (span <= 0) return migration.rate
  return migration.rate * ((year - migration.startYear) / span)
}

/**
 * 某客群在某年的净迁移乘子（>1 表示净流入，<1 表示净流出）。
 *
 * 未参与迁移的客群返回 1（**缺省零行为变化**）。
 */
export function segmentMigrationMultiplier(segmentId: string, year: number): number {
  let multiplier = 1
  for (const migration of SEGMENT_MIGRATIONS) {
    if (migration.from === segmentId) multiplier -= migrationProgress(migration, year)
    if (migration.to === segmentId) multiplier += migrationProgress(migration, year)
  }
  return Math.max(0, multiplier)
}

/**
 * 归一化迁移权重：给定一批客群与年份，返回彼此比例守恒的权重（总和 = 1）。
 *
 * 这是「人口不膨胀」的保证：迁移只改变**分布**，不改变总量。
 * 输入为空或权重和为 0 时返回空对象（调用方保持原份额）。
 */
export function normalizedMigrationWeights(
  segmentIds: readonly string[],
  year: number,
): Record<string, number> {
  const raw: Record<string, number> = {}
  let sum = 0
  for (const segmentId of segmentIds) {
    const value = segmentMigrationMultiplier(segmentId, year)
    raw[segmentId] = value
    sum += value
  }
  if (!Number.isFinite(sum) || sum <= 0) return {}
  const result: Record<string, number> = {}
  for (const [segmentId, value] of Object.entries(raw)) result[segmentId] = value / sum
  return result
}

/** 该年是否存在生效中的迁移。用于让「无迁移年份」走完全不变的快路径。 */
export function hasActiveMigration(year: number): boolean {
  if (!Number.isFinite(year)) return false
  return SEGMENT_MIGRATIONS.some((migration) => migrationProgress(migration, year) > 0)
}

/**
 * 群体迁移的**份额再分配**（POP-2 落地点）。
 *
 * 输入一组客群在某平台×市场的份额，返回迁移后的份额：
 *
 * ```
 * 迁出量 = shares[from] × progress        （绝对量，不是比例）
 * 迁入量 = Σ(shares[m.from] × progress)
 * new[i] = max(0, shares[i] − 迁出量[i] + 迁入量[i])
 * ```
 *
 * **总量严格守恒**：每次转移都被减一次、加一次，Σnew === Σshares。
 * 这一点由构造保证，不依赖归一化——所以可以逐 scope 调用而不产生人口膨胀。
 *
 * 三条零行为保证：
 * 1. 无迁移配置 → 逐位返回输入值（不是「近似相等」）
 * 2. 目标客群不在 `shares` 里（该年代尚未诞生）→ 该条迁移**整条丢弃**，
 *    否则会凭空给不存在的客群造人
 * 3. 源客群不在 `shares` 里 → 该条迁移同样丢弃
 */
export function redistributeSegmentShares(params: {
  shares: Readonly<Record<string, number>>
  year: number
}): Record<string, number> {
  const { shares, year } = params
  const result: Record<string, number> = {}
  for (const [segmentId, share] of Object.entries(shares)) {
    result[segmentId] = Number.isFinite(share) && share > 0 ? share : 0
  }
  if (!Number.isFinite(year)) return result

  const transferred: Record<string, number> = {}
  for (const migration of SEGMENT_MIGRATIONS) {
    const source = result[migration.from]
    const target = result[migration.to]
    // 两端都必须存在于此 scope，否则这条迁移在本 scope 无人口可搬
    if (source === undefined || target === undefined) continue
    const progress = migrationProgress(migration, year)
    if (!(progress > 0)) continue
    const amount = source * progress
    if (!(amount > 0)) continue
    transferred[migration.from] = (transferred[migration.from] ?? 0) + amount
    transferred[migration.to] = (transferred[migration.to] ?? 0) - amount
  }

  for (const [segmentId, delta] of Object.entries(transferred)) {
    const next = result[segmentId]! - delta
    result[segmentId] = next > 0 ? next : 0
  }
  return result
}
