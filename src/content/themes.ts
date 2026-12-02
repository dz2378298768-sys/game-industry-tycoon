/**
 * BATCH-P2-003 S1：题材数据层（品类与题材设计规格 V0.2 §5 / §8.3 / §8.4）。
 *
 * 三块内容，全部是纯函数 / 纯数据，不碰 demand-pool（那是 S2 的范围）：
 * - 20 题材四维向量（P/M/N/S）+ 年代元数据 + 成本偏向（themes.json）
 * - 受众偏移 60 格：每题材 2 个强亲和 ×1.25、1 个强排斥 ×0.80，未标 1.00
 * - settingIds 接通：给 createProject / delivery-gate 的 PositioningProfile 提供真实题材
 */
import themesRaw from './themes.json'
import consumerSegments from './consumer_segments.json'

/** 规格V0.2 §5.1：题材四维向量（P=节奏 / M=门槛 / N=戏剧 / S=社交） */
export interface ThemeVector {
  P: number
  M: number
  N: number
  S: number
}

/**
 * 成本偏向（规格V0.2 §8.3）。键是通道名（art/story/systems/audio），
 * 注意这不是 Discipline——映射到工作量通道是 S4 的事，本层只存原值。
 */
export type ThemeCostBias = Partial<Record<'art' | 'story' | 'systems' | 'audio', number>>

export interface ThemeSpec {
  id: string
  displayName: string
  displayNameZh: string
  vector: ThemeVector
  /** 年代起点（规格V0.2 §5.1，设计初值未校准，校准前不进对外文案） */
  earliestYear: number
  costBias: ThemeCostBias
  /** 强亲和客群 ×1.25（每题材恰好 2 个） */
  strongAffinity: string[]
  /** 强排斥客群 ×0.80（每题材恰好 1 个） */
  aversion: string[]
}

export const THEMES: readonly ThemeSpec[] = themesRaw as ThemeSpec[]

const themesById = new Map(THEMES.map((theme) => [theme.id, theme]))

/** 强亲和 / 强排斥系数（规格V0.2 §8.4 表） */
export const THEME_AFFINITY_STRONG = 1.25
export const THEME_AFFINITY_AVERSION = 0.8
export const THEME_AFFINITY_NEUTRAL = 1.0

export function findTheme(themeId: string): ThemeSpec | undefined {
  return themesById.get(themeId)
}

/**
 * 题材 × 客群 偏移系数（规格V0.2 §8.4）：
 * 强亲和 1.25 / 强排斥 0.80 / 未标 1.00。
 * 未知名题材或未知名客群一律 1.00（fail-open：偏移是乘法修饰，缺数据不归零）。
 */
export function themeSegmentAffinity(themeId: string, segmentId: string): number {
  const theme = themesById.get(themeId)
  if (theme === undefined || !consumerSegments.some((segment) => segment.id === segmentId)) return THEME_AFFINITY_NEUTRAL
  if (theme.strongAffinity.includes(segmentId)) return THEME_AFFINITY_STRONG
  if (theme.aversion.includes(segmentId)) return THEME_AFFINITY_AVERSION
  return THEME_AFFINITY_NEUTRAL
}

/** 数据完整性自检：20 条、id 唯一、每题材恰 2 亲和 + 1 排斥、向量在 (0,1] */
export function validateThemesCatalog(): void {
  if (THEMES.length !== 20) {
    throw new Error(`themes catalog must have 20 entries, got ${THEMES.length}`)
  }
  const seen = new Set<string>()
  for (const theme of THEMES) {
    if (seen.has(theme.id)) throw new Error(`duplicate theme id: ${theme.id}`)
    seen.add(theme.id)
    if (theme.strongAffinity.length !== 2) {
      throw new Error(`theme ${theme.id} must have exactly 2 strongAffinity segments`)
    }
    if (theme.aversion.length !== 1) {
      throw new Error(`theme ${theme.id} must have exactly 1 aversion segment`)
    }
    if (new Set(theme.strongAffinity).size !== theme.strongAffinity.length || new Set(theme.aversion).size !== theme.aversion.length) {
      throw new Error(`theme ${theme.id} contains duplicate affinity segments`)
    }
    const invalidSegments = [...theme.strongAffinity, ...theme.aversion]
      .filter((segmentId) => !consumerSegments.some((segment) => segment.id === segmentId))
    if (invalidSegments.length > 0) {
      throw new Error(`theme ${theme.id} contains unknown affinity segments: ${invalidSegments.join(',')}`)
    }
    const overlap = theme.strongAffinity.filter((s) => theme.aversion.includes(s))
    if (overlap.length > 0) {
      throw new Error(`theme ${theme.id} marks ${overlap.join(',')} as both strong and averse`)
    }
    for (const value of [theme.vector.P, theme.vector.M, theme.vector.N, theme.vector.S]) {
      if (!Number.isFinite(value) || value <= 0 || value > 1) {
        throw new Error(`theme ${theme.id} vector out of (0,1]: ${value}`)
      }
    }
    for (const [channel, factor] of Object.entries(theme.costBias)) {
      if (!Number.isFinite(factor) || factor <= 0 || factor > 2) {
        throw new Error(`theme ${theme.id} costBias.${channel} out of (0,2]: ${factor}`)
      }
    }
  }
}
