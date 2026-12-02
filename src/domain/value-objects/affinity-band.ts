/**
 * P2 亲和档位（BATCH-P2-001 §1.3.1）。
 *
 * Owner 裁定 2026-11-28：**不向玩家展示逐客群亲和数值，只给文本档位**。
 *
 * 三条硬约束（违反即视为实现缺陷）：
 * 1. 阈值是**内部值**——不进 i18n，不出现在任何玩家可读文本里。
 * 2. 存储存数值（`segmentAffinityForecast`），展示只给词（本模块派生）。
 * 3. 对账靠「词对词」——立项与上市后用同一套五档标实际档位。
 *
 * 为什么不给数值：一旦给出 0.68 这种数，玩家能反推公式并做出 240 格查表，
 * 设计决策退化成算术题（规格 §1.3.1 与 §10 同一条红线）。
 */

/** 五档亲和。顺序从高到低，供排序与比较。 */
export const AFFINITY_BANDS = ['devoted', 'keen', 'interested', 'lukewarm', 'cold'] as const

export type AffinityBand = (typeof AFFINITY_BANDS)[number]

/**
 * 档位阈值（内部值，**禁止渲染**）。
 * 上界开区间、下界闭区间：`[0.70, 1]` 为 devoted，`[0.50, 0.70)` 为 keen，依此类推。
 */
export const AFFINITY_BAND_THRESHOLDS = {
  /** ≥ 此值 → devoted（挚爱） */
  devoted: 0.7,
  /** ≥ 此值 → keen（热爱） */
  keen: 0.5,
  /** ≥ 此值 → interested（感兴趣） */
  interested: 0.3,
  /** ≥ 此值 → lukewarm（一般）；低于此值 → cold（冷淡） */
  lukewarm: 0.15,
} as const

/**
 * 把 0–1 的亲和值转成档位。
 *
 * 边界处理：`NaN` / `undefined` / 非有限值一律归入 `cold`，
 * 避免 UI 出现「无档位」的空洞（旧档缺字段时的读路径兜底）。
 */
export function affinityBandOf(value: number | null | undefined): AffinityBand {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 'cold'
  if (value >= AFFINITY_BAND_THRESHOLDS.devoted) return 'devoted'
  if (value >= AFFINITY_BAND_THRESHOLDS.keen) return 'keen'
  if (value >= AFFINITY_BAND_THRESHOLDS.interested) return 'interested'
  if (value >= AFFINITY_BAND_THRESHOLDS.lukewarm) return 'lukewarm'
  return 'cold'
}

/** 逐客群派生档位；键集合与输入一致。 */
export function affinityBandsOf(
  forecast: Readonly<Record<string, number | null | undefined>>,
): Record<string, AffinityBand> {
  const result: Record<string, AffinityBand> = {}
  for (const [segmentId, value] of Object.entries(forecast)) {
    result[segmentId] = affinityBandOf(value)
  }
  return result
}

/** 档位排序权重（0 = 最高）。用于「核心受众」按亲和从高到低展示。 */
export function affinityBandRank(band: AffinityBand): number {
  return AFFINITY_BANDS.indexOf(band)
}

/** 是否为「值得作为核心受众展示」的档位（generally interested 及以上）。 */
export function isStrongAffinityBand(band: AffinityBand): boolean {
  return band === 'devoted' || band === 'keen' || band === 'interested'
}

/**
 * i18n 键名（五个词本身的文案在 `zh-CN.json` / `en.json`）。
 * 阈值不在此处，也不在 i18n 里——这是**文案键**，不是数值。
 */
export function affinityBandCopyKey(band: AffinityBand): string {
  return `affinity.band.${band}`
}
