import type { Locale } from '@i18n'
import genres from './genres.json'
import { localizeProjectContent, previewProjectContent } from './p2-project-content'
import themes from './themes.json'
import type { BilingualCopy } from './p2-project-content-data'

export type CrossRuleId = 'verify_rules' | 'rewrite_physics' | 'carry_relations' | 'reinforce_conflict'

interface CrossRule {
  ruleId: CrossRuleId
  themeIds: readonly string[]
  genreIds: readonly string[]
  title: BilingualCopy
  evidence: BilingualCopy
  workUnits: 5 | 6 | 7 | 8
  labelId: `cross-label:${CrossRuleId}`
  label: BilingualCopy
  promise: BilingualCopy
}

export interface CrossTask {
  id: `cross:${CrossRuleId}:${string}:${string}`
  ruleId: CrossRuleId
  titleKey: string
  evidenceKey: string
  workUnits: CrossRule['workUnits']
}

export interface CrossRuleMatch {
  ruleId: CrossRuleId
  taskId: `cross:${CrossRuleId}:${string}:${string}`
  workUnits: CrossRule['workUnits']
  titleKey: string
  evidenceKey: string
  labelId: CrossRule['labelId']
  labelKey: string
  promiseKey: string
}

export interface CrossProjectContentPreview {
  genreId: string
  settingId: string
  dimensions: NonNullable<ReturnType<typeof previewProjectContent>>['dimensions']
  themeTask: NonNullable<ReturnType<typeof previewProjectContent>>['themeTask']
  promiseA: NonNullable<ReturnType<typeof previewProjectContent>>['promiseA']
  promiseB: NonNullable<ReturnType<typeof previewProjectContent>>['promiseB']
  promiseC: { id: string; copyKey: string; binding: { taskId: string } }
  matchingRuleIds: CrossRuleId[]
  matches: CrossRuleMatch[]
  winningRuleId?: CrossRuleId
  crossTask?: CrossTask
  labelId?: string
  labelKey?: string
}

const rules: readonly CrossRule[] = [
  {
    ruleId: 'verify_rules', themeIds: ['horror', 'sci_fi', 'fantasy', 'mythology', 'crime'], genreIds: ['puzzle', 'strategy', 'simulation'],
    title: ['题材规则复验', 'Setting rule verification'],
    evidence: ['交付两次核心玩法运行对照，记录玩家动作、触发条件成立或不成立时各自可见的结果，并与规则预期核对', 'Deliver two core-play runs recording the player action and visible results with and without the trigger, checked against the rule'],
    workUnits: 5, labelId: 'cross-label:verify_rules', label: ['规则可复验', 'Verifiable rules'],
    promise: ['核心玩法允许玩家对照验证一条题材规则', 'Let players verify one setting rule through a core-play comparison'],
  },
  {
    ruleId: 'rewrite_physics', themeIds: ['sci_fi', 'post_apocalyptic', 'fantasy'], genreIds: ['racing', 'action', 'shooter', 'platformer'],
    title: ['双条件动作对照', 'Two-condition movement check'],
    evidence: ['针对一条虚构物理规则，记录玩法中的一次开启和一次关闭对照', 'Compare the same gameplay action with one fictional physics rule enabled and disabled'],
    workUnits: 7, labelId: 'cross-label:rewrite_physics', label: ['世界会改变操作', 'World-driven handling'],
    promise: ['一条题材物理规则能改变同一操作的结果', 'Let one setting physics rule change the outcome of the same action'],
  },
  {
    ruleId: 'carry_relations', themeIds: ['slice_of_life', 'crime', 'historical', 'fairy_tale', 'mythology'], genreIds: ['rpg', 'adventure', 'simulation'],
    title: ['关系传导验收', 'Relationship consequence check'],
    evidence: ['让同一选择在两个关系状态下产生可辨别结果', 'Make one choice produce distinguishable outcomes under two relationship states'],
    workUnits: 6, labelId: 'cross-label:carry_relations', label: ['关系改变后续', 'Relationships with consequences'],
    promise: ['让不同关系状态改变同一玩法选择的结果', 'Let relationship state change the outcome of one gameplay choice'],
  },
  {
    ruleId: 'reinforce_conflict', themeIds: ['military', 'crime', 'mythology', 'post_apocalyptic'], genreIds: ['action', 'shooter', 'fighting', 'sports'],
    title: ['双目标对抗验证', 'Competing objectives check'],
    evidence: ['记录一个带两项相互牵制目标的虚构对局，并验证取舍可见', 'Record a fictional contest with two competing objectives and verify the trade-off is visible'],
    workUnits: 8, labelId: 'cross-label:reinforce_conflict', label: ['对抗目标有取舍', 'Competing objectives'],
    promise: ['在一个对抗场景里让玩家看见两个目标的取舍', 'Show the trade-off between two objectives in one contested scenario'],
  },
]

const copies = new Map<string, BilingualCopy>()
for (const rule of rules) {
  const prefix = `p2.content.cross.${rule.ruleId}`
  copies.set(`${prefix}.task.title`, rule.title)
  copies.set(`${prefix}.task.evidence`, rule.evidence)
  copies.set(`${prefix}.label`, rule.label)
  copies.set(`${prefix}.promise`, rule.promise)
}

function matchingRules(genreId: string, settingId: string): CrossRule[] {
  return rules.filter((rule) => rule.genreIds.includes(genreId) && rule.themeIds.includes(settingId))
}

export function previewCrossProjectContent(genreId: string, settingId?: string): CrossProjectContentPreview | undefined {
  if (settingId === undefined) return undefined
  const base = previewProjectContent(genreId, settingId)
  if (!base) return undefined
  const matches = matchingRules(genreId, settingId)
  const winner = matches[0]
  if (!winner) {
    return {
      genreId, settingId, ...base,
      promiseC: {
        id: base.promiseC.id,
        copyKey: base.promiseC.copyKey,
        binding: { taskId: base.promiseC.binding.taskId },
      },
      matchingRuleIds: [],
      matches: [],
    }
  }
  const prefix = `p2.content.cross.${winner.ruleId}`
  const crossTask: CrossTask = {
    id: `cross:${winner.ruleId}:${genreId}:${settingId}`,
    ruleId: winner.ruleId,
    titleKey: `${prefix}.task.title`,
    evidenceKey: `${prefix}.task.evidence`,
    workUnits: winner.workUnits,
  }
  return {
    genreId, settingId, ...base,
    promiseC: { id: `c:${winner.ruleId}`, copyKey: `${prefix}.promise`, binding: { taskId: crossTask.id } },
    matchingRuleIds: matches.map(({ ruleId }) => ruleId),
    matches: matches.map((rule) => {
      const matchPrefix = `p2.content.cross.${rule.ruleId}`
      return {
        ruleId: rule.ruleId,
        taskId: `cross:${rule.ruleId}:${genreId}:${settingId}`,
        workUnits: rule.workUnits,
        titleKey: `${matchPrefix}.task.title`,
        evidenceKey: `${matchPrefix}.task.evidence`,
        labelId: rule.labelId,
        labelKey: `${matchPrefix}.label`,
        promiseKey: `${matchPrefix}.promise`,
      }
    }),
    winningRuleId: winner.ruleId,
    crossTask,
    labelId: winner.labelId,
    labelKey: `${prefix}.label`,
  }
}

export function localizeCrossProjectContent(copyKey: string, locale: Locale): string | undefined {
  const copy = copies.get(copyKey)
  return copy?.[locale === 'zh-CN' ? 0 : 1] ?? localizeProjectContent(copyKey, locale)
}

export function renderProjectPromiseC(preview: CrossProjectContentPreview, locale: Locale): string | undefined {
  const template = localizeCrossProjectContent(preview.promiseC.copyKey, locale)
  if (template === undefined) return undefined
  if (preview.winningRuleId) return template
  const title = localizeProjectContent(preview.themeTask.titleKey, locale)
  return title === undefined ? undefined : template.replace('{taskTitle}', title)
}

/** 稳定顺序为 genreId → settingId 的 ASCII 升序。 */
export function exportProjectContentGrid(): CrossProjectContentPreview[] {
  const genreIds = genres.map(({ id }) => id).sort()
  const settingIds = themes.map(({ id }) => id).sort()
  return genreIds.flatMap((genreId) => settingIds.map((settingId) => previewCrossProjectContent(genreId, settingId)!))
}

export const CROSS_RULE_IDS: readonly CrossRuleId[] = rules.map(({ ruleId }) => ruleId)
