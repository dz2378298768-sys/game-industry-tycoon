import { describe, expect, it } from 'vitest'
import {
  brandCarryoverForSecondGame,
  carryoverCopyKey,
  withBrandCarryoverDefaults,
} from '@application/queries/brand-carryover'
import { createGameWorld } from '@application/factories/create-game-world'
import type { BlueprintDraftInput } from '@application/mediators/game-world'
import { REC03_SEGMENT_MAP } from '@content/rec03-content'
import { makeSalesProduct, makeSalesService, makeSalesWorld } from '@simulation/__tests__/sales-fixtures'
import zhCN from '../../i18n/zh-CN.json'
import en from '../../i18n/en.json'

/**
 * TASK-BRAND-NUMERIC-001（补充规格 v1.2 §5 #2/#3/#4/#5/#6 + 备注 N3）。
 *
 * 分层（§5 说明，P2-5）：重算断言下沉 application 层；UI 层只测「显示 + 夹逼 + 不崩」。
 * 键命名空间（P0-3）：`brandMemoryBySegment` 与 `bySegment` 的键**一律是消费者客群 id**
 * （`arcade_enthusiasts` / `pc_gamers` / …），**不是**标签 id（`SEG-YOUTH`）。
 */

/** 生产写入侧同键：`market-simulation-service` 用 `segmentIds`（消费者客群 id）落记忆。 */
const PRODUCTION_SEGMENT = 'arcade_enthusiasts'

/** 立项草案：宣称 `SEG-YOUTH`（标签 id），由生产代码映射为 `arcade_enthusiasts`。 */
function draft(): Extract<BlueprintDraftInput, { kind: 'draft' }> {
  return {
    kind: 'draft', requestId: 'brand-carryover-draft', workingTitle: 'Second Game', genreId: 'simulation',
    primaryTypeId: 'SEED-MGMT_SIM', targetSegmentClaims: ['SEG-YOUTH'], platformTargets: ['PLT-ARCADE'],
    modules: [
      { templateId: 'MOD-CORE-ACTION', slotId: 'REC03-SLOT-CORE', instanceId: 'core', intensity: 3, depthSelection: 'standard', optionSelections: {}, contentPackId: null },
      { templateId: 'MOD-CONTENT-EPISODES', slotId: 'REC03-SLOT-CONTENT', instanceId: 'episodes', intensity: 3, depthSelection: 'standard', optionSelections: {}, contentPackId: 'PACK-EPISODES-P1' },
    ],
    deliveryForm: 'full', hrb: 0.45, budgetCapacityCents: 2_000_000,
  }
}

describe('brandCarryoverForSecondGame（第一款口碑进入第二款数值层）', () => {
  // §5 #2：同一 brandMemoryBySegment 不同值 → 不同 carryover01，average01 ∈ [0,1]
  it('carryover changes with brand memory and stays within 0-1', () => {
    const ids = ['arcade_enthusiasts', 'pc_gamers']
    const low = brandCarryoverForSecondGame({ brandMemoryBySegment: { arcade_enthusiasts: 5, pc_gamers: 0 } }, ids)
    const high = brandCarryoverForSecondGame({ brandMemoryBySegment: { arcade_enthusiasts: 80, pc_gamers: 60 } }, ids)

    expect(low.bySegment['arcade_enthusiasts']!.carryover01).toBeCloseTo(0.05, 12)
    expect(high.bySegment['arcade_enthusiasts']!.carryover01).toBeCloseTo(0.8, 12)
    expect(high.average01).toBeCloseTo((0.8 + 0.6) / 2, 12)
    expect(high.average01).toBeGreaterThan(low.average01)
    expect(low.average01).toBeCloseTo((0.05 + 0) / 2, 12)

    for (const carryover of [low, high]) {
      expect(carryover.average01).toBeGreaterThanOrEqual(0)
      expect(carryover.average01).toBeLessThanOrEqual(1)
      for (const entry of Object.values(carryover.bySegment)) {
        expect(entry.carryover01).toBeGreaterThanOrEqual(0)
        expect(entry.carryover01).toBeLessThanOrEqual(1)
      }
    }
  })

  // §5 #3（P0-3 关键反证）：真实日结算写出的记忆（消费者 id 键）→ 玩家公司 → 立项预估注入，
  // 端到端断言 `brandCarryover01 > 0`。若注入点去掉 `REC03_SEGMENT_MAP` 映射直接传标签 id，
  // 本用例立刻变红（失败原因指向「标签 id 被当成消费者 id」），专防「测试绿、生产错位」。
  it('production segment ids from a real settlement yield non-zero carryover for claimed tags', () => {
    const dayIndex = 30
    const world = makeSalesWorld([makeSalesProduct()], { currentDayIndex: dayIndex - 1 })
    const harness = makeSalesService(world, { demandMode: true })
    const settled = harness.service.simulateDailySales(world, dayIndex)

    // 真实结算写入的记忆：键就是消费者客群 id（market-simulation-service 的 segmentIds）
    const memory = settled.companies[0]!.brandMemoryBySegment ?? {}
    expect(memory[PRODUCTION_SEGMENT]).toBeGreaterThan(0)

    // 端到端：标签宣称（SEG-YOUTH）由生产代码经 REC03_SEGMENT_MAP 映射后注入估算
    const game = createGameWorld(42)
    game.createCompany({ name: 'Carryover Studio', cityId: 'san_francisco' })
    game.getPlayerCompany()!.brandMemoryBySegment = { ...memory }
    const estimates = game.previewExecutionProject(draft()).result!.estimates!
    expect(estimates.marketFit.brandCarryover01).toBeGreaterThan(0)
    expect(Object.keys(estimates.marketFit.brandCarryoverBySegment)).toEqual([PRODUCTION_SEGMENT])
    expect(estimates.marketFit.brandCarryoverBySegment[PRODUCTION_SEGMENT]).toBeGreaterThan(0)
    // 冻结语义：口碑不进 Jaccard / cosine
    expect(estimates.marketFit.positioningFit).toBeGreaterThanOrEqual(0)
    expect(estimates.marketFit.genreFit).toBeGreaterThanOrEqual(0)

    // 纯函数层对照：直传标签（未映射）= 全部 miss，映射后才非 0 —— 即 P0-3 的失效模式本身
    expect(REC03_SEGMENT_MAP['SEG-YOUTH']).toBe(PRODUCTION_SEGMENT)
    expect(brandCarryoverForSecondGame({ brandMemoryBySegment: memory }, ['SEG-YOUTH']).average01).toBe(0)
    const mapped = brandCarryoverForSecondGame({ brandMemoryBySegment: memory }, [PRODUCTION_SEGMENT])
    expect(mapped.average01).toBeGreaterThan(0)
    expect(mapped.bySegment[PRODUCTION_SEGMENT]!.memoryPoints).toBeGreaterThan(0)
  })

  // §5 #4 / §6 #2（P1-3）：单客群照算 = 该客群值（不是 0）；hasHistory 只影响提示层
  it('single consumer segment still yields its carryover not zero', () => {
    const single = brandCarryoverForSecondGame({ brandMemoryBySegment: { arcade_enthusiasts: 42, pc_gamers: 0 } }, ['arcade_enthusiasts'])
    expect(single.average01).toBeCloseTo(0.42, 12)
    expect(single.average01).not.toBe(0)
    expect(single.bySegment['arcade_enthusiasts']!.carryover01).toBeCloseTo(0.42, 12)
    // 记忆表有两键 → hasHistory 为 true，但数值层不因单客群而变 0
    expect(single.hasHistory).toBe(true)

    // 记忆表只有一键 → hasHistory=false（仅提示层），数值层照算
    const singleKeyHistory = brandCarryoverForSecondGame({ brandMemoryBySegment: { arcade_enthusiasts: 42 } }, ['arcade_enthusiasts'])
    expect(singleKeyHistory.hasHistory).toBe(false)
    expect(singleKeyHistory.average01).toBeCloseTo(0.42, 12)
  })

  // §5 #5 / §6 #1：无历史 → average01=0、bySegment 全 0；不伪造中性评分
  it('no brand history yields zero carryover without a neutral score', () => {
    const ids = ['arcade_enthusiasts', 'pc_gamers']
    const empty = brandCarryoverForSecondGame({}, ids)
    expect(empty.average01).toBe(0)
    expect(empty.hasHistory).toBe(false)
    expect(empty.bySegment['arcade_enthusiasts']).toEqual({ memoryPoints: 0, carryover01: 0 })
    expect(empty.bySegment['pc_gamers']).toEqual({ memoryPoints: 0, carryover01: 0 })
    // 不得出现中性分（0.5 / 50 一类占位）
    expect(Object.values(empty.bySegment).map((entry) => entry.memoryPoints)).toEqual([0, 0])

    // §6 #6：目标客群为空 → average01=0、bySegment={}（除零保护）
    const noSegments = brandCarryoverForSecondGame({ brandMemoryBySegment: { arcade_enthusiasts: 90 } }, [])
    expect(noSegments.average01).toBe(0)
    expect(noSegments.bySegment).toEqual({})
  })

  // §5 #6 / §6 #3、#4：memoryPoints 夹 [0,100]；NaN/±Infinity → 0；负值 → 0；不跨客群继承
  it('memoryPoints clamps to 0-100 and non-finite to zero', () => {
    const ids = ['arcade_enthusiasts', 'pc_gamers', 'online_gamers', 'home_players']
    const carryover = brandCarryoverForSecondGame({
      brandMemoryBySegment: {
        arcade_enthusiasts: 150,
        pc_gamers: -5,
        online_gamers: Number.NaN,
        home_players: Number.POSITIVE_INFINITY,
      },
    }, ids)
    expect(carryover.bySegment['arcade_enthusiasts']).toEqual({ memoryPoints: 100, carryover01: 1 })
    expect(carryover.bySegment['pc_gamers']).toEqual({ memoryPoints: 0, carryover01: 0 })
    expect(carryover.bySegment['online_gamers']).toEqual({ memoryPoints: 0, carryover01: 0 })
    expect(carryover.bySegment['home_players']).toEqual({ memoryPoints: 0, carryover01: 0 })

    const negativeInfinity = brandCarryoverForSecondGame({ brandMemoryBySegment: { arcade_enthusiasts: Number.NEGATIVE_INFINITY } }, ['arcade_enthusiasts'])
    expect(negativeInfinity.bySegment['arcade_enthusiasts']).toEqual({ memoryPoints: 0, carryover01: 0 })

    // §6 #5：目标客群缺键 → 0，且不跨客群继承（home_players 有 80 但 arcade_enthusiasts 缺失）
    const missingKey = brandCarryoverForSecondGame({ brandMemoryBySegment: { home_players: 80 } }, ['arcade_enthusiasts'])
    expect(missingKey.bySegment['arcade_enthusiasts']).toEqual({ memoryPoints: 0, carryover01: 0 })
    expect(missingKey.average01).toBe(0)
  })

  // N3（§6 #7 的零覆盖补测）：全部标签无映射 → 空 id 列表 + 显式「无可映射客群」文案
  it('unmapped claims yield empty ids and explicit no-mapped-segment copy', () => {
    const claimedTags = ['SEG-NOT_A_SEED_TAG']
    const consumerSegmentIds = [...new Set(
      claimedTags.map((tag) => REC03_SEGMENT_MAP[tag]).filter((x): x is string => x !== undefined),
    )]
    expect(consumerSegmentIds).toEqual([])

    // 有历史记忆但目标客群无映射 → average01=0、bySegment={}（不得静默显示为「0 分」）
    const carryover = brandCarryoverForSecondGame({ brandMemoryBySegment: { arcade_enthusiasts: 77 } }, consumerSegmentIds)
    expect(carryover.average01).toBe(0)
    expect(carryover.bySegment).toEqual({})

    // UI 分支选择：claimCount>0 且 mappedSegmentCount=0 → 必须给显式文案键
    expect(carryoverCopyKey({ claimCount: claimedTags.length, mappedSegmentCount: 0 })).toBe('editor.readout.noMappedSegments')
    // 有映射时不走该分支（避免把正常 0 也写成「无可映射」）
    expect(carryoverCopyKey({ claimCount: 1, mappedSegmentCount: 1 })).toBeNull()
    expect(carryoverCopyKey({ claimCount: 0, mappedSegmentCount: 0 })).toBeNull()

    // 文案键在双语字典中都必须存在且非空（i18n parity 另有专门测试）
    const zh = zhCN as Record<string, string>
    const enDict = en as Record<string, string>
    expect((zh['editor.readout.noMappedSegments'] ?? '').length).toBeGreaterThan(0)
    expect(zh['editor.readout.noMappedSegments']).toContain('无可映射客群')
    expect((enDict['editor.readout.noMappedSegments'] ?? '').length).toBeGreaterThan(0)
  })

  // P1-5 / §6 #8：旧档读路径兜底（缺字段 → 0 / {}，不抛错），已存在字段原样返回
  it('legacy estimates without carryover fields default to zero instead of undefined', () => {
    const legacy = {
      formulaVersion: 'legacy',
      workUnits: { byDiscipline: {}, raw: {}, synergy: {}, total: 0, ranges: {}, drivers: [] },
      skillDemand: { byDiscipline: {}, total: 0, peakFraction: {} },
      techRisk: { gates: [], unsatisfied: [], rTech: 0, rSynergy: 0, rScope: 0, maxRisk: 0, riskLevel: 'LOW' },
      marketFit: { affinity: {}, positioningFit: 0, positioningFitBand: 'low', genreFit: 0, uspSupported: {}, noveltyNote: '', contentVolumeBand: 'low' },
    } as unknown as Parameters<typeof withBrandCarryoverDefaults>[0]
    const normalized = withBrandCarryoverDefaults(legacy)
    expect(normalized.marketFit.brandCarryover01).toBe(0)
    expect(normalized.marketFit.brandCarryoverBySegment).toEqual({})
    // 不抛错：可直接参与展示计算
    expect(normalized.marketFit.brandCarryover01.toFixed(2)).toBe('0.00')
  })
})
