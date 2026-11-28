import { describe, it, expect, beforeEach, vi } from 'vitest'
import LZString from 'lz-string'

const mem = vi.hoisted(() => new Map<string, unknown>())

vi.mock('idb-keyval', () => ({
  get: vi.fn(async (key: string) => mem.get(key)),
  set: vi.fn(async (key: string, value: unknown) => { mem.set(key, value) }),
  del: vi.fn(async (key: string) => { mem.delete(key) }),
}))

import { canMigrate, migrateSave, backupKeyFor } from '@infrastructure/storage/save-migrations'
import { parseSave, SAVE_SCHEMA_VERSION } from '@infrastructure/storage/save-schema'
import { saveGame, loadGame } from '@infrastructure/storage/save-service'
import { makeFixtureWorld } from '@simulation/__tests__/m2c-fixtures'
import type { WorldState } from '@simulation/services/world-state'
import { GameWorld } from '@application/mediators/game-world'
import { createGameWorld } from '@application/factories/create-game-world'
import type { BlueprintDraftInput } from '@application/mediators/game-world'

/** 构造 v1 档：整体版本 1，产品无 M2-D 三字段（模拟线上老档） */
function v1World(): Record<string, unknown> {
  const world = structuredClone(makeFixtureWorld()) as unknown as Record<string, unknown> & {
    products: Record<string, unknown>[]
  }
  world.schemaVersion = 1
  for (const product of world.products) {
    delete product.pricePerUnitCents
    delete product.discountRatePercent
    delete product.lastPriceChangeDay
  }
  return world
}

function v2World(): WorldState {
  const world = structuredClone(makeFixtureWorld())
  world.schemaVersion = 2
  for (const product of world.products) {
    if (product.launchPriceCents !== null) product.pricePerUnitCents = product.launchPriceCents
    product.discountRatePercent = 0
    product.lastPriceChangeDay = product.launchDay
  }
  return world
}

describe('存档迁移 v1→v2 (M2-E)', () => {
  beforeEach(() => { mem.clear() })

  // ---- 版本判据 M01–M04 ----
  it('M01 canMigrate(1,2) 为真', () => { expect(canMigrate(1, 2)).toBe(true) })
  it('M02 canMigrate(2,2) 为真（同版本视为已就绪）', () => { expect(canMigrate(2, 2)).toBe(true) })
  it('M03 canMigrate(1,3) 为真（v1→v2→v3 分步路径）', () => { expect(canMigrate(1, 3)).toBe(true) })
  it('M04 canMigrate(2,1) 为假（不支持回退）', () => { expect(canMigrate(2, 1)).toBe(false) })

  // ---- 纯函数 M05–M10b ----
  it('M05 迁移把 schemaVersion 改为 3', () => {
    const r = migrateSave(v1World())
    expect(r.ok).toBe(true)
    if (r.ok) expect(r.state.schemaVersion).toBe(3)
  })

  it('M06 已定价产品补 pricePerUnitCents = launchPriceCents', () => {
    const r = migrateSave(v1World())
    if (!r.ok) throw new Error('migration failed')
    expect(r.state.products[0]?.pricePerUnitCents).toBe(2000)
  })

  it('M07 未定价产品（launchPriceCents=null）不补价格', () => {
    const world = v1World()
    ;(world.products as Record<string, unknown>[])[0]!.launchPriceCents = null
    const r = migrateSave(world)
    if (!r.ok) throw new Error('migration failed')
    expect(r.state.products[0]?.pricePerUnitCents).toBeUndefined()
    expect(r.state.products[0]?.discountRatePercent).toBeUndefined()
  })

  it('M08 折扣率补 0、改价日补 0', () => {
    const r = migrateSave(v1World())
    if (!r.ok) throw new Error('migration failed')
    expect(r.state.products[0]?.discountRatePercent).toBe(0)
    expect(r.state.products[0]?.lastPriceChangeDay).toBe(0)
  })

  it('M09 不重算历史：销售记录与流水逐字段不变', () => {
    const world = v1World()
    const before = structuredClone(world)
    const r = migrateSave(world)
    if (!r.ok) throw new Error('migration failed')
    expect(r.state.events).toEqual(before.events)
    expect((r.state.products[0] as { salesByPeriod: unknown }).salesByPeriod).toEqual(
      (before.products as Record<string, unknown>[])[0]!.salesByPeriod,
    )
    expect(r.state.transactions).toEqual(before.transactions)
  })

  it('M10 迁移不修改入参（纯函数）', () => {
    const world = v1World()
    const before = structuredClone(world)
    migrateSave(world)
    expect(world).toEqual(before)
  })

  it('M10b 迁移档 lastPriceChangeDay=0 而非 currentDayIndex（不给冷却特权）', () => {
    const world = v1World()
    world.currentDayIndex = 137
    const r = migrateSave(world)
    if (!r.ok) throw new Error('migration failed')
    expect(r.state.products[0]?.lastPriceChangeDay).toBe(0)
    expect(r.state.products[0]?.lastPriceChangeDay).not.toBe(137)
  })

  // ---- 幂等 M11–M12 ----
  it('M11 migrateSave(v2) 只升版本，历史交易与事件不变', () => {
    const v2 = v2World()
    const r = migrateSave(v2)
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.state.transactions).toEqual(v2.transactions)
      expect(r.state.events).toEqual(v2.events)
      expect(r.state.schemaVersion).toBe(3)
    }
  })

  it('M12 连续两次迁移结果一致（含价格字段不重复叠加）', () => {
    const once = migrateSave(v1World())
    if (!once.ok) throw new Error('migration failed')
    const twice = migrateSave(once.state)
    if (!twice.ok) throw new Error('second migration failed')
    expect(twice.state.products).toEqual(once.state.products)
  })

  // ---- parseSave M13–M18 ----
  it('M13 v1 档 parseSave 成功并标记 migratedFrom=1、版本 3', () => {
    const r = parseSave(v1World())
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.migratedFrom).toBe(1)
      expect(r.state.schemaVersion).toBe(3)
      expect(r.state.products[0]?.pricePerUnitCents).toBe(2000)
    }
  })

  /**
   * TASK-BRAND-NUMERIC-001 §5 #9 / §6 #8（P1-5）：旧快照 `estimates` 非空但
   * `marketFit.brandCarryover01 / BySegment` 缺字段 → 读路径 `?? 0` 兜底：
   * 显示 0、不抛 TypeError；**不升 `SAVE_SCHEMA_VERSION`、不新增顶层存档字段**。
   *
   * 反证点：去掉读路径兜底后，`estimates.marketFit.brandCarryover01` 会是 `undefined`
   * → 本用例的 `toBe(0)` 与 `.toFixed()` 变红（失败原因指向旧档读路径，不是环境问题）。
   */
  it('legacy estimates snapshot without brandCarryover01 renders zero without throwing', () => {
    const legacyDraft: Extract<BlueprintDraftInput, { kind: 'draft' }> = {
      kind: 'draft', requestId: 'legacy-estimates-draft', workingTitle: 'Legacy Game', genreId: 'simulation',
      primaryTypeId: 'SEED-MGMT_SIM', targetSegmentClaims: ['SEG-YOUTH'], platformTargets: ['PLT-ARCADE'],
      modules: [
        { templateId: 'MOD-CORE-ACTION', slotId: 'REC03-SLOT-CORE', instanceId: 'core', intensity: 3, depthSelection: 'standard', optionSelections: {}, contentPackId: null },
        { templateId: 'MOD-CONTENT-EPISODES', slotId: 'REC03-SLOT-CONTENT', instanceId: 'episodes', intensity: 3, depthSelection: 'standard', optionSelections: {}, contentPackId: 'PACK-EPISODES-P1' },
      ],
      deliveryForm: 'full', hrb: 0.3, budgetCapacityCents: 1_000_000,
    }
    const game = createGameWorld(42)
    game.createCompany({ name: 'Legacy Studio', cityId: 'san_francisco' })
    const created = game.createExecutionProject(legacyDraft)
    expect(created.success).toBe(true)

    type LegacyEntry = {
      snapshot: { versionId: string; estimates: { marketFit: Record<string, unknown> } | null }
      name: string
      genreId: string
      plannedLaunchDay: number
      projectId?: string
    }
    const raw = structuredClone(game.serialize()) as unknown as Record<string, unknown> & {
      schemaVersion: number
      rec03Snapshots: Array<{ key: string; value: LegacyEntry }>
    }
    // 旧档形态：estimates 存在（lockVersion 传入），但 marketFit 没有新字段
    const snapshotEntry = raw.rec03Snapshots[0]!
    const snapshotId = snapshotEntry.key
    const entry = snapshotEntry.value
    expect(entry.snapshot.estimates).not.toBeNull()
    delete entry.snapshot.estimates!.marketFit['brandCarryover01']
    delete entry.snapshot.estimates!.marketFit['brandCarryoverBySegment']
    raw.schemaVersion = SAVE_SCHEMA_VERSION
    expect(raw.schemaVersion).toBe(3)

    const parsed = parseSave(raw)
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    expect(parsed.state.schemaVersion).toBe(3)

    const restored = new GameWorld(42)
    restored.restore(parsed.state)
    expect(restored.getPlayerCompany()).toBeDefined()

    const outcome = restored.previewExecutionProject({
      kind: 'snapshotRef', requestId: 'legacy-estimates-read', snapshotId,
      versionId: entry.snapshot.versionId, workingTitle: entry.name, genreId: entry.genreId,
      plannedLaunchDay: entry.plannedLaunchDay, hrb: 0.1, budgetCapacityCents: 100_000,
    })
    expect(outcome.success).toBe(true)
    if (!outcome.success || outcome.result === undefined) return
    const estimates = outcome.result.estimates!
    // 读路径兜底：0 而不是 undefined（否则 UI `.toFixed()` 会 TypeError）
    expect(estimates.marketFit.brandCarryover01).toBe(0)
    expect(estimates.marketFit.brandCarryoverBySegment).toEqual({})
    expect(estimates.marketFit.brandCarryover01.toFixed(2)).toBe('0.00')
    expect(outcome.result.snapshot?.estimates?.marketFit.brandCarryover01).toBe(0)
  })

  it('M14 v2 档 parseSave 标记 migratedFrom=2', () => {
    const r = parseSave(v2World())
    expect(r.ok).toBe(true)
    if (r.ok) expect(r.migratedFrom).toBe(2)
  })

  it('M15 版本 4 仍拒绝（迁移不放宽版本闸门）', () => {
    const world = structuredClone(v1World())
    world.schemaVersion = 4
    const r = parseSave(world)
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.errorCode).toBe('SAVE_VERSION_UNSUPPORTED')
  })

  it('M15b 迁移层自身拒绝版本 4（双层闸门的第一层可独立生效）', () => {
    const r = migrateSave({ schemaVersion: 4 })
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.errorCode).toBe('SAVE_VERSION_UNSUPPORTED')
  })

  it('M16 迁移路径仍校验现金一致', () => {
    const world = v1World()
    ;((world.companies as Record<string, unknown>[])[0]!).cashBalanceCents = 1
    const r = parseSave(world)
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.errorCode).toBe('SAVE_CASH_MISMATCH')
  })

  it('M17 迁移路径仍校验引用完整性', () => {
    const world = v1World()
    world.employees = []
    ;(world.projects as Record<string, unknown>[])[0]!.teamAssignments = [
      { employeeId: 'ghost', projectId: 'prj-001', allocationRatio: 1, roleOnProject: 'generalist' },
    ]
    const r = parseSave(world)
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.errorCode).toBe('SAVE_BROKEN_REF')
  })

  it('M18 迁移档销售记录逐字段与 v1 一致', () => {
    const world = v1World()
    const r = parseSave(world)
    if (!r.ok) throw new Error('parse failed')
    const original = (world.products as Record<string, unknown>[])[0]!.salesByPeriod
    expect(r.state.products[0]?.salesByPeriod).toEqual(original)
    expect(r.state.transactions).toEqual(world.transactions)
  })

  // ---- 存储 M19–M23 ----
  function seedV1Save(): Record<string, unknown> {
    const world = v1World()
    mem.set('git_save_v1', LZString.compressToUTF16(JSON.stringify(world)))
    return world
  }

  it('M19 v1 档读档成功并写 seed 备份', async () => {
    seedV1Save()
    const r = await loadGame()
    expect(r.status).toBe('ok')
    if (r.status !== 'ok') return
    expect(r.migratedFrom).toBe(1)
    expect(r.backupWritten).toBe(true)
    expect(mem.has(backupKeyFor(r.state.saveSeed))).toBe(true)
  })

  it('M20 同 seed 二次读档不覆盖备份（保留最原始 v1 档）', async () => {
    seedV1Save()
    const first = await loadGame()
    if (first.status !== 'ok') throw new Error('load failed')
    const key = backupKeyFor(first.state.saveSeed)
    const backupBefore = mem.get(key)

    const second = await loadGame()
    if (second.status !== 'ok') throw new Error('load failed')
    expect(second.backupWritten).toBe(false)
    expect(mem.get(key)).toBe(backupBefore)
  })

  it('M21 不同 seed 各留一份备份', async () => {
    seedV1Save()
    const a = await loadGame()
    if (a.status !== 'ok') throw new Error('load failed')
    const worldB = v1World()
    worldB.saveSeed = 424242
    mem.set('git_save_v1', LZString.compressToUTF16(JSON.stringify(worldB)))
    const b = await loadGame()
    if (b.status !== 'ok') throw new Error('load failed')
    expect(b.backupWritten).toBe(true)
    expect(mem.has(backupKeyFor(a.state.saveSeed))).toBe(true)
    expect(mem.has(backupKeyFor(424242))).toBe(true)
  })

  it('M22 迁移/校验失败不写任何键', async () => {
    const broken = v1World()
    delete (broken as Record<string, unknown>).companies
    mem.set('git_save_v1', LZString.compressToUTF16(JSON.stringify(broken)))
    const r = await loadGame()
    expect(r.status).toBe('invalid')
    expect([...mem.keys()]).toEqual(['git_save_v1'])
  })

  it('M23 saveGame 写出 v3 档', async () => {
    await saveGame(v2World())
    const compressed = mem.get('git_save_v1') as string
    const json = JSON.parse(LZString.decompressFromUTF16(compressed) as string) as { schemaVersion: number }
    expect(json.schemaVersion).toBe(SAVE_SCHEMA_VERSION)
    expect(SAVE_SCHEMA_VERSION).toBe(3)
  })

  // ---- 回归 M24 ----
  it('M24 迁移档 GameWorld.restore 后可运行且价格字段生效', async () => {
    seedV1Save()
    const r = await loadGame()
    if (r.status !== 'ok') throw new Error('load failed')
    const gw = new GameWorld(9)
    gw.restore(r.state)
    expect(gw.calendar.currentDayIndex).toBe(r.state.currentDayIndex)
    expect(gw.world.products[0]?.pricePerUnitCents).toBe(2000)
  })
})
