export const DESIGN_SLOTS = ['core', 'structure', 'focus', 'innovation'] as const
type DesignSlot = (typeof DESIGN_SLOTS)[number]
type OptionLabels = readonly [string, string]
type GenreDesign = Record<DesignSlot, OptionLabels>

export const RELEASE_DESIGNS: Readonly<Record<string, GenreDesign>> = {
  action: { core: ['挡板反弹', '闪避冲刺'], structure: ['单屏挑战', '分段闯关'], focus: ['反应', '操作技巧'], innovation: ['无', '连续得分'] },
  shooter: { core: ['定点射击', '移动射击'], structure: ['单轮靶场', '波次进攻'], focus: ['精准瞄准', '生存压力'], innovation: ['无', '连击奖励'] },
  adventure: { core: ['搜集线索', '探索迷宫'], structure: ['线性旅程', '分岔路线'], focus: ['故事', '发现秘密'], innovation: ['无', '可选结局'] },
  strategy: { core: ['占领棋盘', '资源调度'], structure: ['单局对抗', '连续战役'], focus: ['规划', '随机应变'], innovation: ['无', '非对称阵营'] },
  simulation: { core: ['设备操作', '设施调度'], structure: ['单项任务', '连续任务'], focus: ['掌握流程', '效率优化'], innovation: ['无', '变化条件'] },
  racing: { core: ['计时竞速', '车手对抗'], structure: ['单条赛道', '多赛段'], focus: ['赛道记忆', '争夺名次'], innovation: ['无', '可选车型'] },
  sports: { core: ['一对一比赛', '队伍对抗'], structure: ['友谊赛', '联赛'], focus: ['反应速度', '战术配合'], innovation: ['无', '可调比赛规则'] },
  puzzle: { core: ['配对消除', '空间拼接'], structure: ['独立谜题', '递进关卡'], focus: ['放松', '逻辑推演'], innovation: ['无', '限步挑战'] },
}

const ENGLISH_DESIGNS: Readonly<Record<string, GenreDesign>> = {
  action: { core: ['Paddle bounce', 'Dodge and dash'], structure: ['Single-screen challenge', 'Stages'], focus: ['Reflexes', 'Precision control'], innovation: ['None', 'Scoring streaks'] },
  shooter: { core: ['Fixed shooting', 'Run and shoot'], structure: ['Target range', 'Enemy waves'], focus: ['Accuracy', 'Survival'], innovation: ['None', 'Combo rewards'] },
  adventure: { core: ['Clue gathering', 'Maze exploration'], structure: ['Linear journey', 'Branching routes'], focus: ['Story', 'Secrets'], innovation: ['None', 'Alternate endings'] },
  strategy: { core: ['Territory control', 'Resource management'], structure: ['Quick match', 'Campaign'], focus: ['Planning', 'Adaptation'], innovation: ['None', 'Asymmetric factions'] },
  simulation: { core: ['Equipment operation', 'Facility management'], structure: ['Single task', 'Task sequence'], focus: ['Learning the process', 'Optimization'], innovation: ['None', 'Changing conditions'] },
  racing: { core: ['Time trial', 'Head-to-head racing'], structure: ['One track', 'Multiple stages'], focus: ['Learning the course', 'Race position'], innovation: ['None', 'Multiple vehicles'] },
  sports: { core: ['One-on-one', 'Team competition'], structure: ['Exhibition match', 'League'], focus: ['Reflexes', 'Team tactics'], innovation: ['None', 'Custom match rules'] },
  puzzle: { core: ['Matching tiles', 'Spatial fitting'], structure: ['Standalone puzzles', 'Progressive levels'], focus: ['Relaxation', 'Logical reasoning'], innovation: ['None', 'Move limits'] },
}

export function getReleaseDesignLabels(genreId: string, locale: 'zh-CN' | 'en'): GenreDesign | undefined {
  return (locale === 'en' ? ENGLISH_DESIGNS : RELEASE_DESIGNS)[genreId]
}

export function defaultDesignOptions(): string[] {
  return DESIGN_SLOTS.map(slot => `${slot}-basic`)
}

export function resolveReleaseDesign(genreId: string, options: readonly string[]) {
  if (!Object.hasOwn(RELEASE_DESIGNS, genreId) || options.length !== DESIGN_SLOTS.length) return null
  if (options.some((option, index) => option !== `${DESIGN_SLOTS[index]}-basic` && option !== `${DESIGN_SLOTS[index]}-advanced`)) return null
  const costs:Record<string,number[]>={shooter:[22,12,9,16],adventure:[12,32,11,22],strategy:[23,31,10,24],simulation:[21,18,14,19],racing:[18,27,9,17],sports:[27,18,12,13],puzzle:[9,14,7,11]}
  const extra = options.reduce((sum,o,i) => sum + (o.endsWith('-advanced') ? (costs[genreId]??[14,22,8,16])[i]! : 0),0)
  return {
    workloadMultiplier: (100 + extra) / 100,
    gameplayBonus: options[0] === 'core-advanced' ? 4 : 0,
    contentBonus: options[1] === 'structure-advanced' ? 4 : 0,
    artBonus: options[2] === 'focus-advanced' ? 4 : 0,
    innovationBonus: options[3] === 'innovation-advanced' ? 8 : 0,
  }
}

export function defaultDesignQuality(design: ReturnType<typeof resolveReleaseDesign> | undefined) {
  return {
    gameplay: 60 + (design?.gameplayBonus ?? 0),
    technical: 60,
    content: 60 + (design?.contentBonus ?? 0),
    art: 60 + (design?.artBonus ?? 0),
    innovation: 60 + (design?.innovationBonus ?? 0),
  }
}
