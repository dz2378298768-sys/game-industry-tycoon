import type { BlueprintDiscipline } from '@domain/entities/product-blueprint'
import type { Locale } from '@i18n'
import genres from './genres.json'
import { findTheme, type ThemeCostBias } from './themes'
import {
  CONTENT_DIMENSIONS, DEFAULT_C_COPY, GENRE_COPY, THEME_COPY,
  type BilingualCopy, type ContentDimension, type PromiseBBinding,
} from './p2-project-content-data'

interface ThemeTask {
  id: `theme:${string}`
  titleKey: string
  evidenceKey: string
  workUnits: 4 | 5 | 6
}

interface PromiseA {
  id: `a:${string}`
  copyKey: string
  binding: { dimension: 'loop'; option: 'pressure' }
}

interface PromiseB {
  id: `b:${string}`
  copyKey: string
  binding: PromiseBBinding
}

interface DefaultPromiseC {
  id: 'c:theme'
  copyKey: string
  binding: { taskId: ThemeTask['id'] }
}

export interface ProjectContentPreview {
  dimensions: { dimension: ContentDimension; labelKey: string; modifierKey: string }[]
  themeTask: ThemeTask
  promiseA: PromiseA
  promiseB: PromiseB
  promiseC: DefaultPromiseC
}

const copyByKey = new Map<string, BilingualCopy>()
function registerCopy(key: string, text: BilingualCopy): string {
  copyByKey.set(key, text)
  return key
}

function dimensionKeys(prefix: string, copy: Readonly<Record<ContentDimension, BilingualCopy>>) {
  return new Map(CONTENT_DIMENSIONS.map((dimension) => [dimension, registerCopy(`${prefix}.${dimension}`, copy[dimension])]))
}

const genreIds = new Set(genres.map(({ id }) => id))
const genreContent = new Map(Object.entries(GENRE_COPY).map(([genreId, row]) => {
  const prefix = `p2.content.genre.${genreId}`
  const promiseA: PromiseA = {
    id: `a:${genreId}`,
    copyKey: registerCopy(`${prefix}.promise`, row.promiseA),
    binding: { dimension: 'loop', option: 'pressure' },
  }
  return [genreId, { genreId, labelsByDimension: dimensionKeys(prefix, row.labels), promiseA }]
}))

const themeContent = new Map(Object.entries(THEME_COPY).map(([settingId, row]) => {
  const prefix = `p2.content.theme.${settingId}`
  const themeTask: ThemeTask = {
    id: `theme:${settingId}`,
    titleKey: registerCopy(`${prefix}.task.title`, row.task.title),
    evidenceKey: registerCopy(`${prefix}.task.evidence`, row.task.evidence),
    workUnits: row.task.workUnits,
  }
  const promiseB: PromiseB = {
    id: `b:${settingId}`,
    copyKey: registerCopy(`${prefix}.promise`, row.promiseB.copy),
    binding: row.promiseB.binding,
  }
  return [settingId, { settingId, modifiersByDimension: dimensionKeys(prefix, row.modifiers), themeTask, promiseB }]
}))

const defaultPromiseCKey = registerCopy('p2.content.theme.promiseC', DEFAULT_C_COPY)

/** S1a 的六维文案、题材专属任务和承诺模板。 */
export function previewProjectContent(genreId: string, settingId?: string): ProjectContentPreview | undefined {
  if (settingId === undefined || !genreIds.has(genreId) || !findTheme(settingId)) return undefined
  const genre = genreContent.get(genreId)
  const theme = themeContent.get(settingId)
  if (!genre || !theme) return undefined

  return {
    dimensions: CONTENT_DIMENSIONS.map((dimension) => ({
      dimension,
      labelKey: genre.labelsByDimension.get(dimension)!,
      modifierKey: theme.modifiersByDimension.get(dimension)!,
    })),
    themeTask: { ...theme.themeTask },
    promiseA: { ...genre.promiseA, binding: { ...genre.promiseA.binding } },
    promiseB: { ...theme.promiseB, binding: { ...theme.promiseB.binding } },
    promiseC: { id: 'c:theme', copyKey: defaultPromiseCKey, binding: { taskId: theme.themeTask.id } },
  }
}

export function localizeProjectContent(copyKey: string, locale: Locale): string | undefined {
  return copyByKey.get(copyKey)?.[locale === 'zh-CN' ? 0 : 1]
}

/** §5.2：1 工作量点 = 1 标准产能人日。 */
export const BASE_THEME_COST = Object.freeze({
  loop: 9, art: 3, music: 4, effects: 16, scope: 23, soundtrack: 17,
} satisfies Record<ContentDimension, number>)

const biasChannelByDimension = {
  loop: 'systems', art: 'art', music: 'audio', effects: 'art', scope: 'story', soundtrack: 'audio',
} as const satisfies Record<ContentDimension, keyof ThemeCostBias>

const disciplineSharesByDimension = {
  loop: [['code', 1]],
  art: [['art', 1]],
  music: [['audio', 1]],
  effects: [['art', 0.75], ['qa', 0.25]],
  scope: [['art', 18 / 23], ['qa', 5 / 23]],
  soundtrack: [['audio', 1]],
} as const satisfies Record<ContentDimension, readonly (readonly [BlueprintDiscipline, number])[]>

export interface ThemeCostOffsets {
  byDimension: Record<ContentDimension, number>
  byDiscipline: Record<BlueprintDiscipline, number>
}

/** S1a 数值预览。叙事浪费由调用方显式传入。 */
export function previewThemeCostOffsets(settingId: string | undefined, narrativeWaste: boolean): ThemeCostOffsets {
  const byDimension = { loop: 0, art: 0, music: 0, effects: 0, scope: 0, soundtrack: 0 }
  const byDiscipline = { code: 0, art: 0, audio: 0, qa: 0, design: 0 }
  const theme = settingId === undefined ? undefined : findTheme(settingId)
  if (!theme) return { byDimension, byDiscipline }

  for (const dimension of CONTENT_DIMENSIONS) {
    const base = BASE_THEME_COST[dimension]
    const bias = theme.costBias[biasChannelByDimension[dimension]] ?? 1
    const offset = base * (bias - 1)
    const delta = dimension === 'scope' && narrativeWaste ? (base + offset) * 1.25 - base : offset
    byDimension[dimension] = delta
    for (const [discipline, share] of disciplineSharesByDimension[dimension]) {
      byDiscipline[discipline] += delta * share
    }
  }
  return { byDimension, byDiscipline }
}
