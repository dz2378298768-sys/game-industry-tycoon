import { describe, expect, it } from 'vitest'
import { segmentAffinityForecast } from '@application/queries/segment-affinity-forecast'
import { AFFINITY_BANDS, affinityBandRank } from '@domain/value-objects/affinity-band'

const ALL_SEGMENTS = [
  'arcade_enthusiasts',
  'home_players',
  'pc_gamers',
  'casual_players',
  'online_gamers',
  'mobile_gamers',
] as const

function forecastFor(overrides: Partial<Parameters<typeof segmentAffinityForecast>[0]> = {}) {
  return segmentAffinityForecast({
    genreId: 'action',
    platformId: 'arcade_pre_1975',
    year: 1970,
    segmentIds: ALL_SEGMENTS,
    targetedSegmentIds: ['arcade_enthusiasts'],
    ...overrides,
  })
}

describe('立项市场预判（BATCH-P2-001 §1.3.1）', () => {
  it('只返回档位词，绝不泄露原始亲和数值', () => {
    for (const row of forecastFor()) {
      expect(AFFINITY_BANDS).toContain(row.band)
      if (row.crossoverBand !== undefined) expect(AFFINITY_BANDS).toContain(row.crossoverBand)
      // 行里唯一的数字是整数字段（攒钱月数）。出现小数即说明有人把原始亲和塞回来了。
      for (const [key, value] of Object.entries(row)) {
        if (typeof value !== 'number') continue
        expect(Number.isInteger(value), `${key} 引入了非整数数值，疑似原始亲和泄漏`).toBe(true)
      }
      // 防的是「以后有人偷偷加个 affinity: 0.68 字段」
      expect(row).not.toHaveProperty('affinity')
      expect(row).not.toHaveProperty('score')
    }
  })

  it('目标客群排在最前，其余按档位从高到低', () => {
    const rows = forecastFor()
    expect(rows[0]!.segmentId).toBe('arcade_enthusiasts')
    expect(rows[0]!.targeted).toBe(true)
    const rest = rows.slice(1)
    expect(rest.every((row) => !row.targeted)).toBe(true)
    for (let i = 1; i < rest.length; i += 1) {
      expect(affinityBandRank(rest[i - 1]!.band)).toBeLessThanOrEqual(affinityBandRank(rest[i]!.band))
    }
  })

  it('目标客群不给出圈档位（自己不该「出圈」到自己）', () => {
    const target = forecastFor().find((row) => row.targeted)!
    expect(target.crossoverBand).toBeUndefined()
  })

  it('出圈档位恒不高于原档位（折扣只会削弱亲和）', () => {
    for (const row of forecastFor().filter((item) => !item.targeted)) {
      if (row.crossoverBand === undefined) continue
      expect(affinityBandRank(row.crossoverBand)).toBeGreaterThanOrEqual(affinityBandRank(row.band))
    }
  })

  it('定价体检：畸形高价标记为超出承受范围，参考价不标记', () => {
    const cheap = forecastFor({ priceCents: 28, year: 1970 })
    expect(cheap.every((row) => !row.unaffordable)).toBe(true)

    const absurd = forecastFor({ priceCents: 5_000_000, year: 1970 })
    expect(absurd.every((row) => row.unaffordable)).toBe(true)
    expect(absurd.every((row) => row.monthsToAfford > 0)).toBe(true)
  })

  it('客群集合为空时不抛错，返回空表', () => {
    expect(forecastFor({ segmentIds: [] })).toEqual([])
  })
})
