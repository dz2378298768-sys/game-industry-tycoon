/**
 * TASK-BRAND-NUMERIC-001（补充规格 v1.2 §2.2）：品牌延续度派生值对象的**类型契约**。
 *
 * 契约落在领域层的原因：`EstimationInput.brandCarryover`（`product-blueprint-estimation.ts`）
 * 属于 domain，而 domain 不得反向依赖 application；派生实现按规格放在
 * `src/application/queries/brand-carryover.ts`，由该文件 re-export 本文件的类型，
 * 因此 `import type { BrandCarryover } from '@application/queries/brand-carryover'` 同样可用。
 *
 * 键命名空间（P0-3，写死）：`bySegment` 的键**一律是消费者客群 id**
 * （`arcade_enthusiasts` / `pc_gamers` / `online_gamers` / `home_players`），
 * **不是**标签 id（`SEG-YOUTH` / `SEG-HARDCORE` 等）。标签 → 消费者的映射由调用方经
 * `REC03_SEGMENT_MAP` 完成，本契约与派生函数都不做标签解析。
 *
 * 红线：这是「记忆信号」，不是评分、不是销量预测、不参与 Jaccard / cosine / brand01 公式本体。
 */
export interface BrandCarryoverSegment {
  /** `clamp(M[cid], 0, 100)`：该客群的累计记忆强度（无量纲信号，不是分数）。 */
  memoryPoints: number
  /** `memoryPoints / 100`，恒 ∈ [0,1]：品牌延续程度（0 = 无延续、1 = 满延续）。 */
  carryover01: number
}

export interface BrandCarryover {
  /** 键 = 消费者客群 id。 */
  bySegment: Record<string, BrandCarryoverSegment>
  /** `consumerSegmentIds` 上 `carryover01` 的算术均值；空数组 → 0；单客群 → 该客群值（非 0，P1-3）。 */
  average01: number
  /** 记忆表键数 ≥ 2；**仅提示层**使用（是否显示方向性提示），不影响数值层。 */
  hasHistory: boolean
}
