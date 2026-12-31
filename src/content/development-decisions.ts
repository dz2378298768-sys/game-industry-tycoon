import {getConsumerSegment} from './queries'
import type {Project} from '@domain/entities/project'
import type {Company} from '@domain/entities/company'

/** D-42：开发中关键决策事件。选择会改变成品质量、工期与投入，并进入复盘回放。 */
export type DecisionFamily = 'technology' | 'gameplay' | 'team'
export type DecisionQuality = 'gameplay' | 'content' | 'art' | 'technical' | 'innovation'

export interface DecisionOption {
  id: 'a' | 'b'
  label: string
  consequence: string
  extraDays: number
  costCents: number
  quality: Partial<Record<DecisionQuality, number>>
  segmentBias?: string
  nextQuestion?: string
}

export interface DecisionTemplate {
  id: string
  family: DecisionFamily
  title: string
  situation: string
  options: [DecisionOption, DecisionOption]
}

export interface DecisionRecord {
  id: string
  family: DecisionFamily
  title: string
  situation: string
  choice: string
  consequence: string
  outcome: string
  day: number
}

export interface DevelopmentDecision extends DecisionRecord {
  options: [DecisionOption, DecisionOption]
  chosen?: 'a' | 'b' | 'keep'
  prepaid?: number
  chosenDay?: number
}

const familyName: Record<DecisionFamily, string> = {
  technology: '技术妥协',
  gameplay: '玩法意外',
  team: '团队分歧',
}

export const DECISIONS: readonly DecisionTemplate[] = [
  {
    id: 'render-drop',
    family: 'technology',
    title: '目标机开始掉帧',
    situation: '试玩版在指定设备上跑满画面时掉帧。程序提出重写渲染，美术担心改动会影响已经画好的场景。',
    options: [
      {
        id: 'a', label: '削减特效，按期交付',
        consequence: '画面更朴素，但不会拖慢档期。',
        extraDays: 0, costCents: 0, quality: { art: -5, technical: -2 },
      },
      {
        id: 'b', label: '重写渲染管线',
        consequence: '多花 8 天与 $450，画面和运行表现都能保住。',
        extraDays: 8, costCents: 45000, quality: { technical: 6, art: 3 },
        nextQuestion: '这次为画面付出的工期，下一作还愿意再付一次吗？',
      },
    ],
  },
  {
    id: 'memory-ceiling',
    family: 'technology',
    title: '内存逼近上限',
    situation: '关卡装进目标机后只剩很小的余量。要么压缩素材，要么砍掉一段分支内容。',
    options: [
      {
        id: 'a', label: '压缩贴图与音效',
        consequence: '内容都留下，画面与声音略打折。',
        extraDays: 2, costCents: 12000, quality: { art: -3, technical: 2 },
      },
      {
        id: 'b', label: '删掉最耗资源的分支',
        consequence: '工期提前，技术更稳，但内容变薄。',
        extraDays: -3, costCents: 0, quality: { content: -5, technical: 4 },
      },
    ],
  },
  {
    id: 'emergent-play',
    family: 'gameplay',
    title: '测试员玩出了设计外的打法',
    situation: '内部测试里有人反复用一处边缘机制通关，速度比常规打法快得多。测试组把它标成漏洞，主创却觉得好玩。',
    options: [
      {
        id: 'a', label: '封住漏洞，保留原设计',
        consequence: '体验更可控，少了一点惊喜。',
        extraDays: 1, costCents: 0, quality: { gameplay: 1, innovation: -3 },
      },
      {
        id: 'b', label: '把它写成正式机制',
        consequence: '多花 5 天与 $300，作品更有新意，也给下一作留下一条线索。',
        extraDays: 5, costCents: 30000, quality: { gameplay: 4, innovation: 7 },
        nextQuestion: '这次意外形成的机制，能不能变成下一作的招牌？',
      },
    ],
  },
  {
    id: 'difficulty-spike',
    family: 'gameplay',
    title: '中段难度突然抬头',
    situation: '试玩者普遍卡在同一关，前半段流畅、后半段劝退。有人希望加引导，也有人认为硬核才值得反复挑战。',
    options: [
      {
        id: 'a', label: '增加引导与中途存档',
        consequence: '多花 3 天与 $180，门槛降低，内容更完整。',
        extraDays: 3, costCents: 18000, quality: { content: 3, gameplay: 1 },
        segmentBias: 'home_players',
      },
      {
        id: 'b', label: '保留硬核曲线',
        consequence: '不加引导，节奏更利落，更适合短局挑战。',
        extraDays: 0, costCents: 0, quality: { gameplay: 2, innovation: 2 },
        segmentBias: 'arcade_enthusiasts',
      },
    ],
  },
  {
    id: 'story-vs-pace',
    family: 'team',
    title: '主创和市场争起来了',
    situation: '主创想加一段交代动机的过场，市场同事担心开局变慢、街机玩家不愿意投币。',
    options: [
      {
        id: 'a', label: '听主创，把故事讲完',
        consequence: '多花 6 天与 $360，内容分上升，节奏变慢。',
        extraDays: 6, costCents: 36000, quality: { content: 6, gameplay: -2 },
        segmentBias: 'pc_gamers',
        nextQuestion: '更完整的叙事，下一作要继续加码吗？',
      },
      {
        id: 'b', label: '听市场，保持短局',
        consequence: '提前 2 天完工，内容略薄，上手更快。',
        extraDays: -2, costCents: 0, quality: { content: -2, gameplay: 2 },
        segmentBias: 'arcade_enthusiasts',
      },
    ],
  },
  {
    id: 'art-vs-bugfix',
    family: 'team',
    title: '美术和程序抢人手',
    situation: '封面和过场还没定稿，同时还有几处偶发死机。两边都希望优先排到自己的工时。',
    options: [
      {
        id: 'a', label: '先修死机',
        consequence: '多花 2 天，发行时故障更少，观感普通。',
        extraDays: 2, costCents: 0, quality: { technical: 6, art: -2 },
      },
      {
        id: 'b', label: '先打磨封面与过场',
        consequence: '多花 4 天与 $220，第一眼更亮眼，稳定性留下隐患。',
        extraDays: 4, costCents: 22000, quality: { art: 7, technical: -3 },
      },
    ],
  },
]

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n))

function hash(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return Math.abs(h)
}

/** 开发中 20%–65% 进度触发一次；模板由项目与类型确定性决定，读档不漂移。 */
export function pendingDecision(project: Project): DevelopmentDecision | undefined {
  const event = project.decisionEvent
  return event && !event.chosen && (project.phase==='PRODUCTION'||project.phase==='QA') ? event : undefined
}

export function triggerDecision(project: Project, day: number): DevelopmentDecision | undefined {
  if (pendingDecision(project) || project.decisionEvent || !project.developmentPlan) return undefined
  if (project.phase !== 'PRODUCTION') return undefined
  const total = project.developmentPlan.productionCostCents + project.developmentPlan.testingCostCents
  const progress = total > 0 ? project.budgetSpentCents / total : 0
  if (progress < 0.2 || progress > 0.65) return undefined
  const tpl = DECISIONS[hash(project.id + '|' + project.genreId + '|' + (project.themeId ?? '')) % DECISIONS.length]!
  return {
    id: tpl.id,
    family: tpl.family,
    title: tpl.title,
    situation: tpl.situation,
    choice: '',
    consequence: '',
    outcome: '',
    day,
    options: [{...tpl.options[0]},{...tpl.options[1]}],
  }
}

export function decisionLabel(family: DecisionFamily): string {
  return familyName[family]
}

export function applyDecision(
  project: Project,
  company: Company,
  optionId: 'a' | 'b' | 'keep',
  day: number,
): { project: Project; outcome: string; question: string; evidence: string } | undefined {
  const event = pendingDecision(project)
  if (!event) return undefined
  const option:DecisionOption | undefined = optionId==='keep'?{id:'a',label:'沿用原方案',consequence:'保持原定制作计划',costCents:0,extraDays:0,quality:{}}:event.options.find(o => o.id === optionId)
  if (!option) return undefined

  const plan = project.developmentPlan!
  const quality = { ...project.qualityEstimate }
  const targets = { ...project.qualityTargets }
  const changes: string[] = []
  for (const key of Object.keys(option.quality) as DecisionQuality[]) {
    const delta = option.quality[key]!
    quality[key] = clamp(quality[key] + delta, 0, 100)
    targets[key] = clamp(targets[key] + delta, 0, 100)
    changes.push((delta > 0 ? '+' : '') + delta + ' ' + ({gameplay:'玩法',technical:'技术',content:'内容',art:'美术',innovation:'创新'})[key])
  }

  const extraDays = option.extraDays
  const ratio = clamp(1 + Math.min(0,extraDays) / Math.max(10, plan.estimatedDays), 0.5, 2)
  const workTotal = { ...project.workTotalByDiscipline }
  const workRemaining = { ...project.workRemainingByDiscipline }
  for (const d of ['design', 'programming', 'art'] as const) {
    workTotal[d] = Math.round(workTotal[d] * ratio * 10) / 10
    workRemaining[d] = Math.round(workRemaining[d] * ratio * 10) / 10
  }
  const estimatedDays = Math.max(1, plan.estimatedDays + extraDays)
  const plannedLaunchDay = Math.max(day, project.plannedLaunchDay + extraDays)
  if (extraDays) changes.push((extraDays > 0 ? '+' : '') + extraDays + ' 天')
  if (option.costCents) changes.push('+$' + (option.costCents / 100).toFixed(0))
  if (!changes.length) changes.push('费用和预计工期不变')

  const outcome = '你选了「' + option.label + '」：' + option.consequence + '（' + changes.join(' · ') + '）'
  const updated: Project = {
    ...project,
    qualityEstimate: quality,
    qualityTargets: targets,
    workTotalByDiscipline: workTotal,
    workRemainingByDiscipline: workRemaining,
    plannedLaunchDay,
    budgetSpentCents: project.budgetSpentCents+option.costCents,
    budgetTotalCapCents: project.budgetTotalCapCents + Math.max(0, option.costCents),
    ...(project.developmentBudgetCents === undefined ? {} : {
      developmentBudgetCents: project.developmentBudgetCents + Math.max(0, option.costCents),
    }),
    developmentPlan: {
      ...plan,
      estimatedDays,
      productionCostCents: plan.productionCostCents + Math.max(0, option.costCents),
    },
    decisionEvent: {
      ...event,
      choice: option.label,
      consequence: option.consequence,
      outcome,
      chosen: optionId,
      prepaid: option.costCents,
      chosenDay: day,
    },
  }
  const question = option.nextQuestion ?? ('当时在「' + event.title + '」上，你选了「' + option.label + '」。下一作要换个方向吗？')
  const evidence = company.name + ' · ' + decisionLabel(event.family) + ' · ' + event.title + ' → ' + option.label + (option.segmentBias ? '（偏向' + (getConsumerSegment(option.segmentBias)?.displayNameZh??'目标受众') + '）' : '')
  return { project: updated, outcome, question, evidence }
}
