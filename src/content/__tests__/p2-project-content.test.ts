import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { GameWorld } from '@application/mediators/game-world'
import { CONCEPT_OPTIONS, DEFAULT_CONCEPT, type StudioConcept } from '@domain/entities/studio-concept'
import genres from '../genres.json'
import { BASE_THEME_COST, localizeProjectContent, previewProjectContent, previewThemeCostOffsets } from '../p2-project-content'
import { conceptUnlockState } from '../studio-concepts'
import * as themes from '../themes'
import rawThemes from '../themes.json'

const dimensionOrder = ['loop', 'art', 'music', 'effects', 'scope', 'soundtrack'] as const
const locales = ['zh-CN', 'en'] as const
const localize = (key: string) => locales.map((locale) => localizeProjectContent(key, locale))
const sourcePath = resolve(__dirname, '../../../docs/tasks/BATCH-P2-004_内容层拼装与承诺对账.md')

// 逐项读规格的作者表比对查询结果，不从生产内容推导期望。独立字面锚点另列。
function authorRows(source: string, start: string, end: string) {
  const section = source.slice(source.indexOf(start), source.indexOf(end))
  return section.split(/\r?\n/).filter((line) => /^\| `[a-z_]+` \|/.test(line))
    .map((line) => line.split('|').slice(1, -1).map((cell) => cell.trim()))
}

function authorBinding(cell: string) {
  const match = /^`([^=]+)=([^`]+)`：(.*)$/.exec(cell)
  if (!match) throw new Error(`无效的规格承诺单元格：${cell}`)
  return { binding: { dimension: match[1], option: match[2] }, copy: match[3]!.split(' ／ ') }
}

describe('BATCH-P2-004 S1a 静态内容', () => {
  it('A1 校验目录覆盖与双语作者表', () => {
    const source = readFileSync(sourcePath, 'utf8')
    const genreRows = authorRows(source, '### 2.1 类型模块', '### 2.2 主题模块')
    const modifierRows = authorRows(source, '#### 2.2.1 六维修饰表', '#### 2.2.2 专属任务')
    const taskRows = authorRows(source, '#### 2.2.2 专属任务', '### 2.3 交叉模块')
    expect(genreRows).toHaveLength(12)
    expect(modifierRows).toHaveLength(20)
    expect(taskRows).toHaveLength(20)
    const ids = (rows: string[][]) => rows.map(([id]) => id!.slice(1, -1)).sort()
    expect(ids(genreRows)).toEqual(genres.map(({ id }) => id).sort())
    expect(ids(modifierRows)).toEqual(themes.THEMES.map(({ id }) => id).sort())
    expect(ids(taskRows)).toEqual(ids(modifierRows))
    expect(Object.keys(CONCEPT_OPTIONS)).toEqual(dimensionOrder)

    for (const [id, ...cells] of genreRows) {
      const genreId = id!.slice(1, -1)
      const content = previewProjectContent(genreId, 'horror')!
      const prefix = `p2.content.genre.${genreId}`
      const expectedA = authorBinding(cells[6]!)
      expect(content.dimensions.map(({ dimension }) => dimension)).toEqual(dimensionOrder)
      for (const [index, dimension] of dimensionOrder.entries()) {
        const key = content.dimensions[index]!.labelKey
        expect(key).toBe(`${prefix}.${dimension}`)
        expect(localize(key)).toEqual(cells[index]!.split(' ／ '))
      }
      expect(content.promiseA).toEqual({ id: `a:${genreId}`, copyKey: `${prefix}.promise`, binding: expectedA.binding })
      expect(localize(content.promiseA.copyKey)).toEqual(expectedA.copy)
      expect(content.promiseA.binding).toEqual({ dimension: 'loop', option: CONCEPT_OPTIONS.loop[1] })
    }

    for (const [id, ...cells] of modifierRows) {
      const settingId = id!.slice(1, -1)
      const content = previewProjectContent('puzzle', settingId)!
      expect(content.dimensions.map(({ dimension }) => dimension)).toEqual(dimensionOrder)
      for (const [index, dimension] of dimensionOrder.entries()) {
        const key = content.dimensions[index]!.modifierKey
        expect(key).toBe(`p2.content.theme.${settingId}.${dimension}`)
        expect(localize(key)).toEqual(cells[index]!.split(' ／ '))
      }
    }

    const taskIds = new Set<string>()
    for (const [id, taskCopy, workUnits, promiseCopy] of taskRows) {
      const settingId = id!.slice(1, -1)
      const { themeTask, promiseB, promiseC } = previewProjectContent('puzzle', settingId)!
      const prefix = `p2.content.theme.${settingId}`
      const [title, evidence] = taskCopy!.split('；')
      const expectedB = authorBinding(promiseCopy!)
      expect(themeTask).toEqual({
        id: `theme:${settingId}`, titleKey: `${prefix}.task.title`, evidenceKey: `${prefix}.task.evidence`, workUnits: Number(workUnits),
      })
      expect(Number.isInteger(themeTask.workUnits)).toBe(true)
      expect(themeTask.workUnits).toBeGreaterThanOrEqual(4)
      expect(themeTask.workUnits).toBeLessThanOrEqual(6)
      expect(localize(themeTask.titleKey)).toEqual(title!.split(' ／ '))
      expect(localize(themeTask.evidenceKey)).toEqual(evidence!.split(' ／ '))
      expect(promiseB).toEqual({ id: `b:${settingId}`, copyKey: `${prefix}.promise`, binding: expectedB.binding })
      expect(localize(promiseB.copyKey)).toEqual(expectedB.copy)
      expect(promiseB.binding.option).toBe(DEFAULT_CONCEPT[promiseB.binding.dimension])
      expect(promiseC).toEqual({ id: 'c:theme', copyKey: 'p2.content.theme.promiseC', binding: { taskId: themeTask.id } })
      taskIds.add(themeTask.id)
    }
    expect(taskIds.size).toBe(20)
    expect(localize('p2.content.theme.promiseC')).toEqual(['完成题材任务「{taskTitle}」', 'Complete the setting task “{taskTitle}”'])
    expect(localize('p2.content.unknown')).toEqual([undefined, undefined])
  })

  it.each([
    {
      genreId: 'racing', settingId: 'slice_of_life', workUnits: 4,
      label: ['赛道规则与手感', 'Track rules and handling'], modifier: ['日常关系网', 'Everyday relationships'],
      title: ['日常可信度', 'Everyday consistency'],
      evidence: ['核对两个人物的一日安排是否能在同一地点相遇', "Check that two characters' schedules let them meet at one location"],
      copyA: ['竞速循环采用压迫档', 'Use the Pressure preset for the racing loop'],
      bindingB: { dimension: 'soundtrack', option: 'loop' },
      copyB: ['日常场景采用循环配乐档', 'Use the Loop soundtrack preset for everyday scenes'],
    },
    {
      genreId: 'puzzle', settingId: 'horror', workUnits: 5,
      label: ['谜题体系', 'Puzzle rules'], modifier: ['超自然规则', 'Supernatural rules'],
      title: ['超自然规则卡', 'Supernatural rule card'],
      evidence: ['交付一张可查阅的设定卡，列出一种异常的触发条件、排除条件和适用边界', "Deliver a reference card stating one anomaly's trigger, exclusion and limits"],
      copyA: ['谜题循环采用压迫档', 'Use the Pressure preset for the puzzle loop'],
      bindingB: { dimension: 'art', option: 'pixel' },
      copyB: ['阴冷色调采用像素美术档', 'Use the Pixel art preset for the cold palette'],
    },
    {
      genreId: 'puzzle', settingId: 'historical', workUnits: 6,
      label: ['谜题体系', 'Puzzle rules'], modifier: ['年代行为逻辑', 'Period constraints'],
      title: ['史实考据', 'Period reference check'],
      evidence: ['给两件道具或陈设保留参考和年代核对记录', 'Record references and period checks for two props or set pieces'],
      copyA: ['谜题循环采用压迫档', 'Use the Pressure preset for the puzzle loop'],
      bindingB: { dimension: 'music', option: 'pulse' },
      copyB: ['年代音乐采用脉冲档', 'Use the Pulse music preset for the period motif'],
    },
    {
      genreId: 'puzzle', settingId: 'extreme_sports', workUnits: 5,
      label: ['谜题体系', 'Puzzle rules'], modifier: ['路线与节奏', 'Lines and rhythm'],
      title: ['场地路线卡', 'Route card'],
      evidence: ['标注一条路线的起点、判断点和结束点', "Mark a route's start, decision point and finish"],
      copyA: ['谜题循环采用压迫档', 'Use the Pressure preset for the puzzle loop'],
      bindingB: { dimension: 'effects', option: 'clean' },
      copyB: ['动作反馈采用简洁特效档', 'Use the Clean effects preset for trick feedback'],
    },
  ])('A1 独立双语作者锚点 $genreId × $settingId', ({ genreId, settingId, workUnits, label, modifier, title, evidence, copyA, bindingB, copyB }) => {
    const { dimensions, themeTask, promiseA, promiseB } = previewProjectContent(genreId, settingId)!
    expect(themeTask.workUnits).toBe(workUnits)
    expect(localize(dimensions[0]!.labelKey)).toEqual(label)
    expect(localize(dimensions[0]!.modifierKey)).toEqual(modifier)
    expect(localize(themeTask.titleKey)).toEqual(title)
    expect(localize(themeTask.evidenceKey)).toEqual(evidence)
    expect(promiseA.binding).toEqual({ dimension: 'loop', option: 'pressure' })
    expect(localize(promiseA.copyKey)).toEqual(copyA)
    expect(promiseB.binding).toEqual(bindingB)
    expect(localize(promiseB.copyKey)).toEqual(copyB)
  })

  it('A1 首作和工具研发解锁后的赛车承诺均可达三条', () => {
    const firstContext = {
      researchCompletionDays: {}, products: [], companyId: 'studio', currentDayIndex: 100, platform: 'arcade_pre_1975',
    }
    const unlockedContext = {
      ...firstContext, researchCompletionDays: { spriteTools: 90 },
      products: [{ companyId: 'studio', status: 'active' as const }],
    }
    const firstConcept = { ...DEFAULT_CONCEPT, loop: 'pressure', scope: 'shared', soundtrack: 'loop' } satisfies StudioConcept
    const unlockedConcept = { ...firstConcept, scope: 'bespoke' } satisfies StudioConcept
    expect(conceptUnlockState(unlockedConcept, firstContext)).toEqual({
      canFinalize: false, conditions: ['editor.requires.sprite', 'editor.requires.product'],
    })
    const { themeTask, promiseA, promiseB, promiseC } = previewProjectContent('racing', 'slice_of_life')!
    for (const [concept, ctx] of [[firstConcept, firstContext], [unlockedConcept, unlockedContext]] as const) {
      expect(conceptUnlockState(concept, ctx)).toEqual({ canFinalize: true, conditions: [] })
      const completedTaskId = 'theme:slice_of_life' // §6.1 的纸面输入
      const fulfilled = [
        concept[promiseA.binding.dimension] === promiseA.binding.option,
        concept[promiseB.binding.dimension] === promiseB.binding.option,
        completedTaskId === promiseC.binding.taskId,
      ]
      expect(fulfilled.filter(Boolean)).toHaveLength(3)
    }
    expect(promiseC.binding.taskId).toBe(themeTask.id)
    expect(locales.map((locale) => localizeProjectContent(promiseC.copyKey, locale)!
      .replace('{taskTitle}', localizeProjectContent(themeTask.titleKey, locale)!)))
      .toEqual(['完成题材任务「日常可信度」', 'Complete the setting task “Everyday consistency”'])
  })
})

const noDimensionOffset = { loop: 0, art: 0, music: 0, effects: 0, scope: 0, soundtrack: 0 }
const noDisciplineOffset = { code: 0, art: 0, audio: 0, qa: 0, design: 0 }

describe('BATCH-P2-004 S1a 工作量偏移', () => {
  it('A2 六维共享基值逐键匹配', () => {
    expect(BASE_THEME_COST).toEqual({ loop: 9, art: 3, music: 4, effects: 16, scope: 23, soundtrack: 17 })
    expect(Object.values(BASE_THEME_COST).reduce((sum, cost) => sum + cost, 0)).toBe(72)
  })

  it.each([
    ['post_apocalyptic', false, { art: 1.2, effects: 6.4 }, { art: 6, qa: 1.6 }],
    ['horror', false, { music: 1.6, soundtrack: 6.8 }, { audio: 8.4 }],
    ['historical', false, { loop: 1.8, scope: 6.9 }, { code: 1.8, art: 5.4, qa: 1.5 }],
    ['historical', true, { loop: 1.8, scope: 14.375 }, { code: 1.8, art: 11.25, qa: 3.125 }],
    ['fairy_tale', false, { loop: -0.9, art: 1.2, effects: 6.4, scope: -2.3, music: -0.4, soundtrack: -1.7 }, { code: -0.9, art: 4.2, audio: -2.1, qa: 1.1 }],
  ] as const)('A2 六维与五学科有符号偏移 %s，叙事浪费=%s', (settingId, narrativeWaste, dimensions, disciplines) => {
    const { byDimension, byDiscipline } = previewThemeCostOffsets(settingId, narrativeWaste)
    expect(Object.keys(byDimension)).toEqual(Object.keys(noDimensionOffset))
    expect(Object.keys(byDiscipline)).toEqual(Object.keys(noDisciplineOffset))
    for (const [key, value] of Object.entries({ ...noDimensionOffset, ...dimensions })) {
      expect(Math.abs(byDimension[key as keyof typeof byDimension] - value)).toBeLessThanOrEqual(1e-6)
    }
    for (const [key, value] of Object.entries({ ...noDisciplineOffset, ...disciplines })) {
      expect(Math.abs(byDiscipline[key as keyof typeof byDiscipline] - value)).toBeLessThanOrEqual(1e-6)
    }
  })

  it.each([false, true])('A2 合法中性目录记录，叙事浪费=%s', (narrativeWaste) => {
    const findTheme = vi.spyOn(themes, 'findTheme').mockReturnValueOnce({
      ...themes.THEMES[0]!, id: 'neutral_theme_fixture', costBias: {},
    })
    try {
      expect(previewThemeCostOffsets('neutral_theme_fixture', narrativeWaste)).toEqual({
        byDimension: { ...noDimensionOffset, scope: narrativeWaste ? 5.75 : 0 },
        byDiscipline: { ...noDisciplineOffset, art: narrativeWaste ? 4.5 : 0, qa: narrativeWaste ? 1.25 : 0 },
      })
      expect(findTheme).toHaveBeenCalledWith('neutral_theme_fixture')
    } finally {
      findTheme.mockRestore()
    }
  })

  it.each([undefined, 'unknown-setting'])('A2 缺省或未知 %s 即使开启浪费也逐键为零', (settingId) => {
    expect(previewThemeCostOffsets(settingId, true)).toEqual({ byDimension: noDimensionOffset, byDiscipline: noDisciplineOffset })
  })
})

describe('BATCH-P2-004 S1a 上游复用', () => {
  it('A3 逐项消费已验收的上游题材目录', () => {
    // 上游正式实现复审 §3 的 themes.json blob 指纹。统一换行，兼容 Git 的 CRLF checkout。
    const bytes = Buffer.from(readFileSync(resolve(__dirname, '../themes.json'), 'utf8').replace(/\r\n/g, '\n'))
    const digest = createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex')
    expect(digest).toBe('0b9e012d602897ee40f40a43b79e71ee78d399d4')
    for (const row of rawThemes) {
      const theme = themes.findTheme(row.id)
      expect(theme).toEqual(row)
      expect(previewProjectContent('puzzle', row.id)?.themeTask.id).toBe(`theme:${row.id}`)
      for (const segment of row.strongAffinity) expect(themes.themeSegmentAffinity(row.id, segment)).toBe(1.25)
      for (const segment of row.aversion) expect(themes.themeSegmentAffinity(row.id, segment)).toBe(0.8)
    }
  })

  it('A3 缺省或未知题材和未知品类没有内容，查询前后存档逐位相同', () => {
    const world = new GameWorld(73)
    world.createCompany({ name: 'S1a Fixture', cityId: 'san_francisco' })
    const known = world.createProject({
      name: 'Known theme', genreId: 'puzzle', settingId: 'horror',
      budgetTotalCapCents: 2_000_000, plannedLaunchDay: 365, targetPlatformIds: ['arcade_pre_1975'],
    })
    expect(known.result?.settingId).toBe('horror')
    const before = JSON.stringify(world.serialize())
    const content = previewProjectContent(known.result!.genreId, known.result!.settingId)!
    expect(content.themeTask.id).toBe('theme:horror')
    expect(previewProjectContent(known.result!.genreId)).toBeUndefined()
    expect(previewProjectContent('puzzle', 'unknown-setting')).toBeUndefined()
    expect(previewProjectContent('unknown-genre', 'horror')).toBeUndefined()
    expect(previewProjectContent('constructor', 'horror')).toBeUndefined()
    expect(previewThemeCostOffsets(known.result!.settingId, false).byDiscipline.audio).toBeCloseTo(8.4, 6)
    content.themeTask.workUnits = 4
    content.dimensions[0]!.labelKey = 'changed'
    expect(previewProjectContent('puzzle', 'horror')?.themeTask.workUnits).toBe(5)
    expect(previewProjectContent('puzzle', 'horror')?.dimensions[0]?.labelKey).toBe('p2.content.genre.puzzle.loop')
    expect(JSON.stringify(world.serialize())).toBe(before)
  })
})
