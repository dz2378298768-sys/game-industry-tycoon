/**
 * P2 口径版本（BATCH-P2-001 §1.7，Owner 裁定列入规划）。
 *
 * 解决的问题：调阈值后，旧存档的复盘解释会**静默失真**——玩家记得「这款当时是
 * 天作之合 1.30」，改版后重看却按新规则显示成 1.05，且无从解释。
 *
 * 做法：把「这一局按第几版规则算的」写进产品实体。改阈值时只改 `CALIBER_CURRENT`，
 * 旧档保留自己的版本号，复盘可标注「本局按 v1 规则结算」。
 *
 * 类比：体检报告底下写着「参考值依据 2024 版标准」。
 */

/**
 * 当前公式版本。
 *
 * 版本历史：
 * - `p1`：本批次之前（无类别热度、无出圈、无题材契合）
 * - `p2-2026.11`：品类热度 + 出圈 + 亲和档位（BATCH-P2-001 首次落地的口径）
 *
 * 规则：**任何改变数值结果的阈值调整都必须升这个常量**，否则旧档复盘无法自证。
 */
export const CALIBER_CURRENT = 'p2-2026.11' as const

/** 缺失口径版本时的兜底值（旧档 / 本批次之前上市的存档）。 */
export const CALIBER_LEGACY = 'p1' as const

/** 规范化口径版本：非空字符串原样返回，其余一律视为 legacy。 */
export function normalizeCaliberVersion(value: string | null | undefined): string {
  if (typeof value !== 'string') return CALIBER_LEGACY
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : CALIBER_LEGACY
}

/** 是否为当前口径（用于复盘页决定是否提示「按旧规则结算」）。 */
export function isCurrentCaliber(value: string | null | undefined): boolean {
  return normalizeCaliberVersion(value) === CALIBER_CURRENT
}

/** 复盘页的提示键；当前口径返回 null（无需提示）。 */
export function caliberNoticeKey(value: string | null | undefined): string | null {
  return isCurrentCaliber(value) ? null : 'caliber.legacyNotice'
}
