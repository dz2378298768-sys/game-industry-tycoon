import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { createGameWorld } from '@application/factories/create-game-world'
import type { BlueprintDraftInput } from '@application/mediators/game-world'
import { localizeCrossProjectContent, previewCrossProjectContent, renderProjectPromiseC, exportProjectContentGrid } from '../p2-project-content-cross'
import { localizeProjectContent } from '../p2-project-content'

const locales = ['zh-CN', 'en'] as const
const specPath = resolve(__dirname, '../../../docs/tasks/BATCH-P2-004_内容层拼装与承诺对账.md')
const spec = readFileSync(specPath, 'utf8')

function authorRows(start: string, end: string) {
  const section = spec.slice(spec.indexOf(start), spec.indexOf(end))
  return section.split(/\r?\n/).filter((line) => /^\| `[a-z_]+` \|/.test(line))
    .map((line) => line.split('|').slice(1, -1).map((cell) => cell.trim()))
}

function parseBindingCopy(cell: string) {
  const match = /^`([^=]+)=([^`]+)`：(.+)$/.exec(cell)
  if (!match) throw new Error(`规格承诺单元格格式错误：${cell}`)
  return {
    binding: { dimension: match[1], option: match[2] },
    copy: match[3]!.split(' ／ '),
  }
}

const genrePromiseAuthors = new Map(authorRows('### 2.1 类型模块', '### 2.2 主题模块').map((row) => {
  const genreId = row[0]!.slice(1, -1)
  return [genreId, parseBindingCopy(row[7]!)]
}))
const themePromiseAuthors = new Map(authorRows('#### 2.2.2 专属任务与 B 承诺表', '### 2.3 交叉模块').map((row) => {
  const settingId = row[0]!.slice(1, -1)
  return [settingId, parseBindingCopy(row[3]!)]
}))

describe('BATCH-P2-004 S1b 交叉规则组合查询', () => {
  it('B1 导出稳定的 240 格并匹配优先级与工时包络', () => {
    const grid = exportProjectContentGrid()
    expect(grid).toHaveLength(240)
    expect(exportProjectContentGrid()).toEqual(grid)
    expect(grid.map(({ genreId, settingId }) => `${genreId}:${settingId}`)).toEqual(
      [...grid.map(({ genreId, settingId }) => `${genreId}:${settingId}`)].sort(),
    )
    expect(grid.reduce((n, cell) => n + cell.matchingRuleIds.length, 0)).toBe(58)
    expect(grid.filter(({ winningRuleId }) => winningRuleId).length).toBe(54)
    expect(grid.filter(({ matchingRuleIds }) => matchingRuleIds.length > 1).length).toBe(4)
    expect(grid.filter(({ matchingRuleIds }) => matchingRuleIds.length === 0).length).toBe(186)
    expect(Object.fromEntries(['verify_rules', 'rewrite_physics', 'carry_relations', 'reinforce_conflict'].map((ruleId) => [
      ruleId, grid.filter(({ winningRuleId }) => winningRuleId === ruleId).length,
    ]))).toEqual({ verify_rules: 15, rewrite_physics: 12, carry_relations: 13, reinforce_conflict: 14 })

    for (const cell of grid) {
      expect(cell.dimensions.map(({ dimension }) => dimension)).toEqual(['loop', 'art', 'music', 'effects', 'scope', 'soundtrack'])
      expect(cell.dimensions.map(({ labelKey }) => labelKey)).toEqual(['loop', 'art', 'music', 'effects', 'scope', 'soundtrack'].map((dimension) => `p2.content.genre.${cell.genreId}.${dimension}`))
      expect(cell.dimensions.map(({ modifierKey }) => modifierKey)).toEqual(['loop', 'art', 'music', 'effects', 'scope', 'soundtrack'].map((dimension) => `p2.content.theme.${cell.settingId}.${dimension}`))
      expect(cell.themeTask.id).toBe(`theme:${cell.settingId}`)
      const expectedA = genrePromiseAuthors.get(cell.genreId)!
      expect(cell.promiseA).toEqual({
        id: `a:${cell.genreId}`,
        copyKey: `p2.content.genre.${cell.genreId}.promise`,
        binding: expectedA.binding,
      })
      expect(locales.map((locale) => localizeProjectContent(cell.promiseA.copyKey, locale))).toEqual(expectedA.copy)
      const expectedB = themePromiseAuthors.get(cell.settingId)!
      expect(cell.promiseB).toEqual({
        id: `b:${cell.settingId}`,
        copyKey: `p2.content.theme.${cell.settingId}.promise`,
        binding: expectedB.binding,
      })
      expect(locales.map((locale) => localizeProjectContent(cell.promiseB.copyKey, locale))).toEqual(expectedB.copy)
      expect(cell.promiseC).toBeDefined()
      expect([cell.promiseA, cell.promiseB, cell.promiseC]).toHaveLength(3)
      expect(cell.matches.map(({ ruleId }) => ruleId)).toEqual(cell.matchingRuleIds)
      for (const match of cell.matches) {
        expect(match.taskId).toBe(`cross:${match.ruleId}:${cell.genreId}:${cell.settingId}`)
        expect(match.labelId).toBe(({ verify_rules: 'cross-label:verify_rules', rewrite_physics: 'cross-label:rewrite_physics', carry_relations: 'cross-label:carry_relations', reinforce_conflict: 'cross-label:reinforce_conflict' } as const)[match.ruleId])
        for (const locale of locales) {
          expect(localizeCrossProjectContent(match.titleKey, locale)).toBeTruthy()
          expect(localizeCrossProjectContent(match.evidenceKey, locale)).toBeTruthy()
          expect(localizeCrossProjectContent(match.labelKey, locale)).toBeTruthy()
          expect(localizeCrossProjectContent(match.promiseKey, locale)).toBeTruthy()
        }
      }
      if (cell.winningRuleId) {
        expect(cell.crossTask?.workUnits).toBe({ verify_rules: 5, rewrite_physics: 7, carry_relations: 6, reinforce_conflict: 8 }[cell.winningRuleId])
        expect(cell.crossTask?.id).toBe(cell.matches[0]?.taskId)
        expect(cell.promiseC).toEqual({
          id: `c:${cell.winningRuleId}`,
          copyKey: `p2.content.cross.${cell.winningRuleId}.promise`,
          binding: { taskId: cell.crossTask!.id },
        })
      } else {
        expect(cell.crossTask).toBeUndefined()
        expect(cell.labelId).toBeUndefined()
        expect(cell.promiseC).toEqual({
          id: 'c:theme',
          copyKey: 'p2.content.theme.promiseC',
          binding: { taskId: `theme:${cell.settingId}` },
        })
      }
      expect(cell.themeTask.evidenceKey).not.toBe(cell.crossTask?.evidenceKey)
    }
    const units = grid.map(({ themeTask, crossTask }) => themeTask.workUnits + (crossTask?.workUnits ?? 0))
    expect(Math.min(...units)).toBe(4)
    expect(Math.max(...units)).toBe(14)
  })

  it('查询导出不改变真实项目、存档、冻结蓝图 USP、上游模块或题材 ID', () => {
    const world = createGameWorld(73)
    world.createCompany({ name: 'S1b read-only fixture', cityId: 'san_francisco' })
    const input: BlueprintDraftInput = {
      kind: 'draft', requestId: 's1b-readonly', workingTitle: 'S1b Fixture', genreId: 'puzzle', settingId: 'horror',
      primaryTypeId: 'SEED-MGMT_SIM', targetSegmentClaims: ['SEG-YOUTH'], platformTargets: ['PLT-ARCADE'],
      modules: [
        { templateId: 'MOD-CORE-ACTION', slotId: 'REC03-SLOT-CORE', instanceId: 'core', intensity: 3, depthSelection: 'standard', optionSelections: {}, contentPackId: null },
        { templateId: 'MOD-SYSTEM-PROGRESSION', slotId: 'REC03-SLOT-SUPPORT', instanceId: 'progression', intensity: 3, depthSelection: 'standard', optionSelections: {}, contentPackId: null },
        { templateId: 'MOD-CONTENT-EPISODES', slotId: 'REC03-SLOT-CONTENT', instanceId: 'episodes', intensity: 3, depthSelection: 'standard', optionSelections: {}, contentPackId: 'PACK-EPISODES-P1' },
      ],
      deliveryForm: 'full', hrb: 0.45, budgetCapacityCents: 2_000_000,
    }
    const created = world.createExecutionProject(input)
    if (!created.success) throw new Error(JSON.stringify(created))
    const projectId = world.world.projects[0]!.id
    const execution = world.getExecutionProject(projectId)!
    const seededState = world.serialize()
    const snapshotEntry = seededState.rec03Snapshots!.find(({ key }) => key === execution.project.snapshotId)!
    const blueprint = (snapshotEntry.value as { snapshot: { frozenBlueprint: { positioning: { sellingPoints: string[]; settingIds: string[] }; instances: unknown[] } } }).snapshot.frozenBlueprint
    blueprint.positioning.sellingPoints = ['s1b-readonly-usp']
    world.restore(seededState)
    const projectBefore = structuredClone(world.world.projects)
    const saveBefore = JSON.stringify(world.serialize())
    const blueprintBefore = structuredClone(blueprint)
    const uspBefore = structuredClone(blueprint.positioning.sellingPoints)
    const modulesBefore = structuredClone(blueprint.instances)
    const settingIdsBefore = structuredClone(blueprint.positioning.settingIds)

    expect(exportProjectContentGrid()).toHaveLength(240)
    expect(previewCrossProjectContent('puzzle', 'horror')?.settingId).toBe('horror')
    expect(world.world.projects).toEqual(projectBefore)
    expect(world.world.projects.find(({ id }) => id === projectId)?.settingId).toBe('horror')
    expect(JSON.stringify(world.serialize())).toBe(saveBefore)
    const snapshotAfter = world.serialize().rec03Snapshots!.find(({ key }) => key === execution.project.snapshotId)!
    const blueprintAfter = (snapshotAfter.value as { snapshot: { frozenBlueprint: { positioning: { sellingPoints: string[]; settingIds: string[] }; instances: unknown[] } } }).snapshot.frozenBlueprint
    expect(blueprintAfter).toEqual(blueprintBefore)
    expect(blueprintAfter.positioning.sellingPoints).toEqual(uspBefore)
    expect(blueprintAfter.instances).toEqual(modulesBefore)
    expect(blueprintAfter.positioning.settingIds).toEqual(settingIdsBefore)
  })

  it.each([
    ['simulation', 'crime', ['verify_rules', 'carry_relations'], 'verify_rules'],
    ['simulation', 'mythology', ['verify_rules', 'carry_relations'], 'verify_rules'],
    ['action', 'post_apocalyptic', ['rewrite_physics', 'reinforce_conflict'], 'rewrite_physics'],
    ['shooter', 'post_apocalyptic', ['rewrite_physics', 'reinforce_conflict'], 'rewrite_physics'],
  ] as const)('B1 重叠锚点 %s × %s', (genreId, settingId, matches, winner) => {
    const result = previewCrossProjectContent(genreId, settingId)!
    expect(result.matchingRuleIds).toEqual(matches)
    expect(result.winningRuleId).toBe(winner)
    expect(result.promiseC.id).toBe(`c:${winner}`)
    expect(result.promiseC.binding.taskId).toBe(result.crossTask?.id)
  })

  it('B1 交叉 C 替换默认 C，保留 A/B 和单条交叉任务标签', () => {
    const result = previewCrossProjectContent('puzzle', 'horror')!
    expect(result.promiseA.id).toBe('a:puzzle')
    expect(result.promiseB.id).toBe('b:horror')
    expect(result.crossTask).toEqual({
      id: 'cross:verify_rules:puzzle:horror', ruleId: 'verify_rules',
      titleKey: 'p2.content.cross.verify_rules.task.title', evidenceKey: 'p2.content.cross.verify_rules.task.evidence', workUnits: 5,
    })
    expect(result.labelId).toBe('cross-label:verify_rules')
    expect(result.promiseC).toEqual({
      id: 'c:verify_rules', copyKey: 'p2.content.cross.verify_rules.promise',
      binding: { taskId: 'cross:verify_rules:puzzle:horror' },
    })
    expect(result.themeTask.workUnits + result.crossTask!.workUnits).toBe(10)
  })

  it('B2 规则级标签复用且 54 个交叉任务 ID 唯一', () => {
    const crosses = exportProjectContentGrid().filter(({ crossTask }) => crossTask)
    expect(new Set(crosses.map(({ crossTask }) => crossTask!.id)).size).toBe(54)
    expect(new Set(crosses.map(({ labelId }) => labelId)).size).toBe(4)
    expect(previewCrossProjectContent('puzzle', 'horror')?.labelId).toBe('cross-label:verify_rules')
    expect(previewCrossProjectContent('simulation', 'crime')?.labelId).toBe('cross-label:verify_rules')
    expect(previewCrossProjectContent('puzzle', 'horror')?.crossTask?.id).not.toBe(previewCrossProjectContent('simulation', 'crime')?.crossTask?.id)
  })

  it('B2 题材任务证据与交叉运行证据分别保留双语键和值', () => {
    const result = previewCrossProjectContent('puzzle', 'horror')!
    expect(result.themeTask.evidenceKey).toBe('p2.content.theme.horror.task.evidence')
    expect(result.crossTask?.evidenceKey).toBe('p2.content.cross.verify_rules.task.evidence')
    expect(result.themeTask.evidenceKey).not.toBe(result.crossTask?.evidenceKey)
    expect(locales.map((locale) => localizeCrossProjectContent(result.themeTask.evidenceKey, locale))).toEqual([
      '交付一张可查阅的设定卡，列出一种异常的触发条件、排除条件和适用边界',
      "Deliver a reference card stating one anomaly's trigger, exclusion and limits",
    ])
    expect(locales.map((locale) => localizeCrossProjectContent(result.crossTask!.evidenceKey, locale))).toEqual([
      '交付两次核心玩法运行对照，记录玩家动作、触发条件成立或不成立时各自可见的结果，并与规则预期核对',
      'Deliver two core-play runs recording the player action and visible results with and without the trigger, checked against the rule',
    ])
  })

  it('B1 无交叉仅保留题材 C，并以同语言标题插值', () => {
    const result = previewCrossProjectContent('racing', 'slice_of_life')!
    expect(result.matchingRuleIds).toEqual([])
    expect(result.winningRuleId).toBeUndefined()
    expect(result.crossTask).toBeUndefined()
    expect(result.labelId).toBeUndefined()
    expect(result.promiseC).toEqual({
      id: 'c:theme', copyKey: 'p2.content.theme.promiseC', binding: { taskId: 'theme:slice_of_life' },
    })
    expect(locales.map((locale) => renderProjectPromiseC(result, locale))).toEqual([
      '完成题材任务「日常可信度」', 'Complete the setting task “Everyday consistency”',
    ])
  })

  it('非法组合不产生内容', () => {
    expect(previewCrossProjectContent('puzzle')).toBeUndefined()
    expect(previewCrossProjectContent('unknown-genre', 'horror')).toBeUndefined()
    expect(previewCrossProjectContent('puzzle', 'unknown-setting')).toBeUndefined()
  })
})
