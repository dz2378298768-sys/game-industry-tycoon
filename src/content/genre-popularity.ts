/**
 * P2 品类热度曲线（BATCH-P2-001 §2.3 M1）。
 *
 * 解决的问题：品类在需求侧原本**没有任何年份维**——1985 年做格斗和 1995 年做格斗，
 * 市场反应完全相同。玩家因此没有「什么时候做」这个决策维度。
 *
 * 设计约束：
 * 1. 只改「有多少人可能买」（poolUnits），**不碰** `fit` 与购买意向结构。
 *    混入意向会让玩家无法区分「时机不对」与「设计不对」，归因直接崩掉（§2.5 #2）。
 * 2. 只给档位和趋势方向，**不给乘子数值**（§2.3 M2 边界）。数值 = 查表。
 * 3. 缺省 1.0：旧档、表缺失、未知品类一律不改变行为。
 *
 * 数值来源：设计初值，未经史实校准（规格 V0.2 §11 同性质）。
 * 校准方法：按各地区真实市场史实逐品类核对峰谷年份。
 */

/** 品类热度的展示档位。 */
export const POPULARITY_BANDS = ['hot', 'steady', 'fading'] as const
export type PopularityBand = (typeof POPULARITY_BANDS)[number]

/** 档位阈值（内部值，禁止渲染）。 */
export const POPULARITY_BAND_THRESHOLDS = {
  /** ≥ 此值 → hot（正当红） */
  hot: 1.15,
  /** ≥ 此值 → steady（平稳）；低于 → fading（退潮） */
  steady: 0.9,
} as const

/**
 * 稀疏关键帧：只写拐点，中间线性插值。
 * 值为**乘子**（1.0 = 该品类的常态需求）。
 */
const GENRE_POPULARITY_KEYFRAMES: Readonly<Record<string, ReadonlyArray<readonly [number, number]>>> = {
  // 街机：1970s 末–1980s 中期黄金期，1988 后塌陷
  arcade: [[1970, 1.0], [1978, 1.4], [1983, 1.4], [1988, 1.0], [1992, 0.7], [2000, 0.6], [2026, 0.6]],
  // 动作：随主机成长，长期高位
  action: [[1970, 1.0], [1985, 1.2], [1995, 1.25], [2005, 1.2], [2026, 1.1]],
  // 平台跳跃：1985–1993 高峰
  platformer: [[1970, 1.0], [1985, 1.35], [1992, 1.3], [2000, 0.9], [2026, 0.8]],
  // 格斗：1991–1997 爆发
  fighting: [[1970, 1.0], [1988, 0.9], [1992, 1.4], [1998, 1.2], [2010, 0.95], [2026, 0.9]],
  // 射击：2000s 起主导
  shooter: [[1970, 1.0], [1985, 0.9], [1995, 1.05], [2003, 1.4], [2012, 1.3], [2026, 1.2]],
  // RPG：1990s 中期到 2000s 初
  rpg: [[1970, 1.0], [1988, 1.0], [1996, 1.35], [2004, 1.25], [2026, 1.05]],
  // 冒险：叙事驱动的长尾
  adventure: [[1970, 1.0], [1986, 1.1], [1994, 1.3], [2002, 1.1], [2026, 0.95]],
  // 策略：PC 侧稳定，2000s 抬升
  strategy: [[1970, 1.0], [1990, 1.0], [2000, 1.2], [2010, 1.15], [2026, 1.05]],
  // 模拟：长期低位，2000s 起成长
  simulation: [[1970, 1.0], [1990, 0.95], [2002, 1.25], [2012, 1.3], [2026, 1.2]],
  // 赛车：平台附生
  racing: [[1970, 1.0], [1985, 1.1], [1995, 1.2], [2005, 1.05], [2026, 0.95]],
  // 体育：年度化，长期平稳偏强
  sports: [[1970, 1.0], [1985, 1.1], [1995, 1.15], [2005, 1.1], [2026, 1.0]],
  // 益智：移动兴起后的第二春
  puzzle: [[1970, 1.0], [1985, 1.05], [1995, 0.95], [2008, 1.25], [2026, 1.1]],
}

/** 缺省乘子：未知品类或被查询年份早于首帧时使用。 */
const DEFAULT_POPULARITY = 1

/**
 * 某品类在某年的热度乘子（0.6–1.6 区间内的设计值）。
 *
 * 纯函数；不做 I/O。首帧之前取首帧值，末帧之后取末帧值。
 */
export function genrePopularityMultiplier(genreId: string | undefined, year: number): number {
  if (genreId === undefined) return DEFAULT_POPULARITY
  const frames = GENRE_POPULARITY_KEYFRAMES[genreId]
  if (frames === undefined || frames.length === 0) return DEFAULT_POPULARITY
  if (!Number.isFinite(year)) return DEFAULT_POPULARITY

  const first = frames[0]!
  if (year <= first[0]) return first[1]
  const last = frames[frames.length - 1]!
  if (year >= last[0]) return last[1]

  for (let i = 1; i < frames.length; i += 1) {
    const prev = frames[i - 1]!
    const next = frames[i]!
    if (year <= next[0]) {
      const span = next[0] - prev[0]
      if (span <= 0) return next[1]
      const t = (year - prev[0]) / span
      return prev[1] + (next[1] - prev[1]) * t
    }
  }
  return last[1]
}

/** 热度档位（只给玩家看「正当红 / 平稳 / 退潮」，不给乘子）。 */
export function popularityBandOf(multiplier: number | null | undefined): PopularityBand {
  if (typeof multiplier !== 'number' || !Number.isFinite(multiplier)) return 'steady'
  if (multiplier >= POPULARITY_BAND_THRESHOLDS.hot) return 'hot'
  if (multiplier >= POPULARITY_BAND_THRESHOLDS.steady) return 'steady'
  return 'fading'
}

/**
 * 趋势方向：对比一年后的热度。
 * - `up` 正在升温、`flat` 平稳、`down` 正在退潮。
 */
export function popularityTrendOf(genreId: string | undefined, year: number): 'up' | 'flat' | 'down' {
  const current = genrePopularityMultiplier(genreId, year)
  const next = genrePopularityMultiplier(genreId, year + 1)
  const delta = next - current
  if (delta > 0.02) return 'up'
  if (delta < -0.02) return 'down'
  return 'flat'
}
