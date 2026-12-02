// BATCH-P2-004 V0.3 §2.1–2.2。每个双语值按 [中文, 英文] 存放。
import type { StudioConcept } from '@domain/entities/studio-concept'

export const CONTENT_DIMENSIONS = ['loop', 'art', 'music', 'effects', 'scope', 'soundtrack'] as const satisfies readonly (keyof StudioConcept)[]
export type ContentDimension = typeof CONTENT_DIMENSIONS[number]
export type BilingualCopy = readonly [zh: string, en: string]

type DimensionCopy = Readonly<Record<ContentDimension, BilingualCopy>>
type GenreAuthorRow = { labels: DimensionCopy; promiseA: BilingualCopy }

export type PromiseBBinding =
  | { dimension: 'art'; option: 'pixel' }
  | { dimension: 'music'; option: 'pulse' }
  | { dimension: 'effects'; option: 'clean' }
  | { dimension: 'soundtrack'; option: 'loop' }

type ThemeAuthorRow = {
  modifiers: DimensionCopy
  task: { title: BilingualCopy; evidence: BilingualCopy; workUnits: 4 | 5 | 6 }
  promiseB: { binding: PromiseBBinding; copy: BilingualCopy }
}

export const GENRE_COPY = {
  arcade: {
    labels: {
      loop: ['高分循环', 'High-score loop'], art: ['目标辨识', 'Target visibility'],
      music: ['开局节拍', 'Opening beat'], effects: ['连续得分反馈', 'Streak feedback'],
      scope: ['局内挑战规格', 'Run challenge format'], soundtrack: ['单局铺底', 'Run soundtrack'],
    },
    promiseA: ['高分循环采用压迫档', 'Use the Pressure preset for the high-score loop'],
  },
  puzzle: {
    labels: {
      loop: ['谜题体系', 'Puzzle rules'], art: ['线索辨识度', 'Clue visibility'],
      music: ['解谜动机', 'Puzzle motif'], effects: ['解答反馈', 'Solution feedback'],
      scope: ['谜题变式规格', 'Puzzle variant format'], soundtrack: ['解谜氛围', 'Puzzle ambience'],
    },
    promiseA: ['谜题循环采用压迫档', 'Use the Pressure preset for the puzzle loop'],
  },
  platformer: {
    labels: {
      loop: ['位移与落脚', 'Movement and landing'], art: ['路面轮廓', 'Terrain readability'],
      music: ['跳跃节拍', 'Jump rhythm'], effects: ['落地反馈', 'Landing feedback'],
      scope: ['跳跃关卡规格', 'Stage layout format'], soundtrack: ['关卡配乐', 'Stage soundtrack'],
    },
    promiseA: ['位移与落脚循环采用压迫档', 'Use the Pressure preset for the movement and landing loop'],
  },
  fighting: {
    labels: {
      loop: ['读招与反应', 'Reads and reactions'], art: ['招式轮廓', 'Move silhouettes'],
      music: ['对局节拍', 'Bout rhythm'], effects: ['命中反馈', 'Hit feedback'],
      scope: ['擂台规格', 'Arena format'], soundtrack: ['对局配乐', 'Bout soundtrack'],
    },
    promiseA: ['读招与反应循环采用压迫档', 'Use the Pressure preset for the reads and reactions loop'],
  },
  sports: {
    labels: {
      loop: ['对局攻防', 'Match offense and defense'], art: ['球员与边线辨识', 'Player and boundary visibility'],
      music: ['赛场节拍', 'Match rhythm'], effects: ['得分反馈', 'Scoring feedback'],
      scope: ['赛制规格', 'Competition format'], soundtrack: ['赛场配乐', 'Venue soundtrack'],
    },
    promiseA: ['对局攻防循环采用压迫档', 'Use the Pressure preset for the offense and defense loop'],
  },
  racing: {
    labels: {
      loop: ['赛道规则与手感', 'Track rules and handling'], art: ['车辆设计', 'Vehicle design'],
      music: ['比赛节奏动机', 'Race motif'], effects: ['速度反馈', 'Speed feedback'],
      scope: ['赛道规格', 'Track format'], soundtrack: ['赛段配乐', 'Race-stage soundtrack'],
    },
    promiseA: ['竞速循环采用压迫档', 'Use the Pressure preset for the racing loop'],
  },
  adventure: {
    labels: {
      loop: ['探索与发现', 'Exploration and discovery'], art: ['路标与陈设', 'Landmarks and set dressing'],
      music: ['发现动机', 'Discovery motif'], effects: ['互动反馈', 'Interaction feedback'],
      scope: ['地点与章节规格', 'Location and chapter format'], soundtrack: ['行旅配乐', 'Exploration soundtrack'],
    },
    promiseA: ['探索与发现循环采用压迫档', 'Use the Pressure preset for the exploration and discovery loop'],
  },
  action: {
    labels: {
      loop: ['打击与连段', 'Strikes and combos'], art: ['动作辨识度', 'Action readability'],
      music: ['战斗节奏', 'Combat rhythm'], effects: ['打击反馈', 'Impact feedback'],
      scope: ['关卡与敌人规格', 'Level and enemy format'], soundtrack: ['关卡配乐', 'Stage soundtrack'],
    },
    promiseA: ['打击与连段循环采用压迫档', 'Use the Pressure preset for the strikes and combos loop'],
  },
  shooter: {
    labels: {
      loop: ['瞄准与走位', 'Aiming and movement'], art: ['目标与掩体辨识', 'Target and cover visibility'],
      music: ['交锋动机', 'Encounter motif'], effects: ['命中与危险反馈', 'Hit and danger feedback'],
      scope: ['交锋地图规格', 'Encounter map format'], soundtrack: ['交锋配乐', 'Encounter soundtrack'],
    },
    promiseA: ['瞄准与走位循环采用压迫档', 'Use the Pressure preset for the aiming and movement loop'],
  },
  simulation: {
    labels: {
      loop: ['系统与经营', 'Systems and management'], art: ['状态图示', 'State icons'],
      music: ['经营节拍', 'Management motif'], effects: ['状态变更反馈', 'State-change feedback'],
      scope: ['经营场景规格', 'Management scenario format'], soundtrack: ['工作场景配乐', 'Workplace soundtrack'],
    },
    promiseA: ['系统与经营循环采用压迫档', 'Use the Pressure preset for the systems and management loop'],
  },
  strategy: {
    labels: {
      loop: ['资源与决策', 'Resources and decisions'], art: ['地图与单位辨识', 'Map and unit readability'],
      music: ['决策动机', 'Decision motif'], effects: ['决策结果反馈', 'Decision feedback'],
      scope: ['战局规格', 'Scenario format'], soundtrack: ['回合配乐', 'Turn soundtrack'],
    },
    promiseA: ['资源与决策循环采用压迫档', 'Use the Pressure preset for the resource and decision loop'],
  },
  rpg: {
    labels: {
      loop: ['成长与战斗循环', 'Progression and combat loop'], art: ['角色设计', 'Character design'],
      music: ['角色主题曲', 'Character theme'], effects: ['技能表现', 'Skill feedback'],
      scope: ['世界与支线规格', 'World and quest format'], soundtrack: ['场景配乐', 'Location soundtrack'],
    },
    promiseA: ['成长与战斗循环采用压迫档', 'Use the Pressure preset for the progression and combat loop'],
  },
} as const satisfies Readonly<Record<string, GenreAuthorRow>>

export const THEME_COPY = {
  sci_fi: {
    modifiers: {
      loop: ['科技设定自洽', 'Consistent technology'], art: ['界面与机械', 'Interfaces and machines'],
      music: ['合成器动机', 'Synth motif'], effects: ['装置反馈', 'Device feedback'],
      scope: ['技术规格边界', 'Technology limits'], soundtrack: ['设备空间氛围', 'Machine-space ambience'],
    },
    task: {
      title: ['技术设定说明', 'Technology brief'], workUnits: 5,
      evidence: ['说明一种装置的用途与限制，并标注一个使用点', "Describe one device's purpose and limit and mark one use"],
    },
    promiseB: {
      binding: { dimension: 'effects', option: 'clean' },
      copy: ['装置反馈采用简洁特效档', 'Use the Clean effects preset for device feedback'],
    },
  },
  fantasy: {
    modifiers: {
      loop: ['魔法条件', 'Rules of magic'], art: ['奇异材质', 'Otherworldly materials'],
      music: ['远征主题', 'Quest theme'], effects: ['施术反馈', 'Spell feedback'],
      scope: ['世界与遗迹', 'Worlds and ruins'], soundtrack: ['奇境配乐', 'Wonder soundscape'],
    },
    task: {
      title: ['魔法规则卡', 'Magic rule card'], workUnits: 5,
      evidence: ['列一条施术条件，并标注生效与失效各一例', 'List one spell condition with one working and one failing case'],
    },
    promiseB: {
      binding: { dimension: 'art', option: 'pixel' },
      copy: ['奇异材质采用像素美术档', 'Use the Pixel art preset for otherworldly materials'],
    },
  },
  horror: {
    modifiers: {
      loop: ['超自然规则', 'Supernatural rules'], art: ['阴冷色调', 'Cold palette'],
      music: ['不安动机', 'Unease motif'], effects: ['异常反馈', 'Anomaly feedback'],
      scope: ['空间与遮蔽', 'Spaces and concealment'], soundtrack: ['压迫氛围', 'Ominous ambience'],
    },
    task: {
      title: ['超自然规则卡', 'Supernatural rule card'], workUnits: 5,
      evidence: [
        '交付一张可查阅的设定卡，列出一种异常的触发条件、排除条件和适用边界',
        "Deliver a reference card stating one anomaly's trigger, exclusion and limits",
      ],
    },
    promiseB: {
      binding: { dimension: 'art', option: 'pixel' },
      copy: ['阴冷色调采用像素美术档', 'Use the Pixel art preset for the cold palette'],
    },
  },
  historical: {
    modifiers: {
      loop: ['年代行为逻辑', 'Period constraints'], art: ['年代服饰与陈设', 'Period attire and sets'],
      music: ['年代器乐动机', 'Period instrument motif'], effects: ['器物反馈', 'Period prop feedback'],
      scope: ['年代与地点边界', 'Period and place limits'], soundtrack: ['场景器乐', 'Period scene score'],
    },
    task: {
      title: ['史实考据', 'Period reference check'], workUnits: 6,
      evidence: ['给两件道具或陈设保留参考和年代核对记录', 'Record references and period checks for two props or set pieces'],
    },
    promiseB: {
      binding: { dimension: 'music', option: 'pulse' },
      copy: ['年代音乐采用脉冲档', 'Use the Pulse music preset for the period motif'],
    },
  },
  crime: {
    modifiers: {
      loop: ['证据与后果', 'Evidence and consequences'], art: ['现场痕迹', 'Scene traces'],
      music: ['紧张动机', 'Tension motif'], effects: ['线索显现', 'Clue reveal'],
      scope: ['案件与人物', 'Cases and characters'], soundtrack: ['城市夜景配乐', 'City-at-night soundtrack'],
    },
    task: {
      title: ['证据因果表', 'Evidence chain sheet'], workUnits: 5,
      evidence: ['标注一条线索的来源、观察和能支持的结论', "Record a clue's source, observation and supported conclusion"],
    },
    promiseB: {
      binding: { dimension: 'effects', option: 'clean' },
      copy: ['线索显现采用简洁特效档', 'Use the Clean effects preset for clue reveals'],
    },
  },
  military: {
    modifiers: {
      loop: ['协同与限制', 'Coordination and constraints'], art: ['装备标识', 'Equipment markings'],
      music: ['队列节拍', 'Formation rhythm'], effects: ['调度反馈', 'Coordination feedback'],
      scope: ['场景与行动目标', 'Scenarios and objectives'], soundtrack: ['环境张力', 'Operational ambience'],
    },
    task: {
      title: ['协同用语表', 'Coordination glossary'], workUnits: 5,
      evidence: ['核对两个虚构单位的术语和一个目标提示', 'Check terminology for two fictional units and one objective cue'],
    },
    promiseB: {
      binding: { dimension: 'effects', option: 'clean' },
      copy: ['调度反馈采用简洁特效档', 'Use the Clean effects preset for coordination feedback'],
    },
  },
  slice_of_life: {
    modifiers: {
      loop: ['日常关系网', 'Everyday relationships'], art: ['明亮生活感', 'Everyday warmth'],
      music: ['日常旋律', 'Everyday melody'], effects: ['交流反馈', 'Social feedback'],
      scope: ['一日安排与地点', 'Daily routines and places'], soundtrack: ['校园配乐', 'Campus soundtrack'],
    },
    task: {
      title: ['日常可信度', 'Everyday consistency'], workUnits: 4,
      evidence: ['核对两个人物的一日安排是否能在同一地点相遇', "Check that two characters' schedules let them meet at one location"],
    },
    promiseB: {
      binding: { dimension: 'soundtrack', option: 'loop' },
      copy: ['日常场景采用循环配乐档', 'Use the Loop soundtrack preset for everyday scenes'],
    },
  },
  post_apocalyptic: {
    modifiers: {
      loop: ['稀缺与重建', 'Scarcity and rebuilding'], art: ['废墟与拼装', 'Ruins and salvage'],
      music: ['残缺动机', 'Fragmented motif'], effects: ['损耗反馈', 'Wear feedback'],
      scope: ['废土与聚落', 'Wastelands and settlements'], soundtrack: ['荒野环境配乐', 'Wasteland soundtrack'],
    },
    task: {
      title: ['废土资源记录', 'Salvage register'], workUnits: 5,
      evidence: ['列一项稀缺资源、一个来源和一次消耗', 'Trace one scarce resource to a source and a use'],
    },
    promiseB: {
      binding: { dimension: 'art', option: 'pixel' },
      copy: ['废墟与拼装采用像素美术档', 'Use the Pixel art preset for ruins and salvage'],
    },
  },
  mythology: {
    modifiers: {
      loop: ['传说与誓约', 'Legends and vows'], art: ['图腾与器物', 'Emblems and artifacts'],
      music: ['传说主题', 'Legend theme'], effects: ['誓约反馈', 'Vow feedback'],
      scope: ['门派与地域', 'Schools and regions'], soundtrack: ['行旅器乐', 'Journey score'],
    },
    task: {
      title: ['传说传承表', 'Legend lineage sheet'], workUnits: 6,
      evidence: ['记录一项传说及其在两个人物或地点的回响', 'Trace one legend through two characters or places'],
    },
    promiseB: {
      binding: { dimension: 'soundtrack', option: 'loop' },
      copy: ['行旅配乐采用循环档', 'Use the Loop soundtrack preset for the journey score'],
    },
  },
  fairy_tale: {
    modifiers: {
      loop: ['寓言规则', 'Fable rules'], art: ['绘本材质', 'Storybook textures'],
      music: ['童谣动机', 'Nursery-rhyme motif'], effects: ['童话反馈', 'Fairy-tale feedback'],
      scope: ['故事地点', 'Story locations'], soundtrack: ['绘本配乐', 'Storybook soundtrack'],
    },
    task: {
      title: ['寓言因果卡', 'Fable consequence card'], workUnits: 4,
      evidence: ['记录一个选择、一个后果和一条回看线索', 'Record a choice, a consequence and a clue that connects them'],
    },
    promiseB: {
      binding: { dimension: 'art', option: 'pixel' },
      copy: ['绘本材质采用像素美术档', 'Use the Pixel art preset for storybook textures'],
    },
  },
  sports_drama: {
    modifiers: {
      loop: ['训练与胜负', 'Training and outcomes'], art: ['队服与赛场', 'Kits and venues'],
      music: ['赛场节拍', 'Venue rhythm'], effects: ['关键回合反馈', 'Turning-point feedback'],
      scope: ['赛季与人物', 'Seasons and players'], soundtrack: ['赛场配乐', 'Venue soundtrack'],
    },
    task: {
      title: ['赛季路径卡', 'Season path card'], workUnits: 5,
      evidence: ['对齐一次训练、一次比赛和对应个人目标', 'Connect a training session and a match to a personal goal'],
    },
    promiseB: {
      binding: { dimension: 'music', option: 'pulse' },
      copy: ['赛场音乐采用脉冲档', 'Use the Pulse music preset for the venue rhythm'],
    },
  },
  urban: {
    modifiers: {
      loop: ['城市日程', 'Urban routines'], art: ['街区轮廓', 'Neighborhood silhouettes'],
      music: ['街区动机', 'Neighborhood motif'], effects: ['日程变化反馈', 'Schedule-change feedback'],
      scope: ['社区与职场', 'Communities and workplaces'], soundtrack: ['都市配乐', 'Urban soundtrack'],
    },
    task: {
      title: ['城市日程图', 'Urban schedule map'], workUnits: 4,
      evidence: ['核对两处场景之间的活动时间与动线', 'Check activity times and travel links between two locations'],
    },
    promiseB: {
      binding: { dimension: 'soundtrack', option: 'loop' },
      copy: ['都市配乐采用循环档', 'Use the Loop soundtrack preset for the urban soundtrack'],
    },
  },
  extreme_sports: {
    modifiers: {
      loop: ['路线与节奏', 'Lines and rhythm'], art: ['地形辨识', 'Terrain readability'],
      music: ['加速动机', 'Acceleration motif'], effects: ['动作反馈', 'Trick feedback'],
      scope: ['场地规格', 'Venue format'], soundtrack: ['场地配乐', 'Venue soundtrack'],
    },
    task: {
      title: ['场地路线卡', 'Route card'], workUnits: 5,
      evidence: ['标注一条路线的起点、判断点和结束点', "Mark a route's start, decision point and finish"],
    },
    promiseB: {
      binding: { dimension: 'effects', option: 'clean' },
      copy: ['动作反馈采用简洁特效档', 'Use the Clean effects preset for trick feedback'],
    },
  },
  comedy: {
    modifiers: {
      loop: ['预期与反转', 'Setup and reversal'], art: ['道具轮廓', 'Prop silhouettes'],
      music: ['喜剧节拍', 'Comic rhythm'], effects: ['笑点反馈', 'Punchline feedback'],
      scope: ['笑料与场景', 'Gags and settings'], soundtrack: ['喜剧铺底', 'Comic underscore'],
    },
    task: {
      title: ['笑点节拍表', 'Comic timing sheet'], workUnits: 4,
      evidence: ['对齐一个铺垫、一个反转及两段间隔', 'Align a setup and a reversal with their timing'],
    },
    promiseB: {
      binding: { dimension: 'music', option: 'pulse' },
      copy: ['喜剧音乐采用脉冲档', 'Use the Pulse music preset for comic rhythm'],
    },
  },
  fighting_culture: {
    modifiers: {
      loop: ['读招与礼仪', 'Reads and etiquette'], art: ['流派标识', 'Style markings'],
      music: ['出场动机', 'Entrance motif'], effects: ['对招反馈', 'Exchange feedback'],
      scope: ['擂台与流派', 'Arenas and schools'], soundtrack: ['擂台配乐', 'Arena soundtrack'],
    },
    task: {
      title: ['流派辨识卡', 'Style recognition card'], workUnits: 4,
      evidence: ['列两套虚构流派各一条辨识线索', 'Give each of two fictional schools a distinguishing cue'],
    },
    promiseB: {
      binding: { dimension: 'art', option: 'pixel' },
      copy: ['流派标识采用像素美术档', 'Use the Pixel art preset for style markings'],
    },
  },
  mecha: {
    modifiers: {
      loop: ['驾驶与限制', 'Piloting and constraints'], art: ['装甲与座舱', 'Armor and cockpit'],
      music: ['机械节拍', 'Mechanical rhythm'], effects: ['操控反馈', 'Control feedback'],
      scope: ['机体与场景规格', 'Chassis and scene formats'], soundtrack: ['机械氛围', 'Machine ambience'],
    },
    task: {
      title: ['座舱状态说明', 'Cockpit state brief'], workUnits: 6,
      evidence: ['记录一种机体的两种状态及其提示', 'Record two chassis states and their cockpit cues'],
    },
    promiseB: {
      binding: { dimension: 'effects', option: 'clean' },
      copy: ['座舱状态反馈采用简洁特效档', 'Use the Clean effects preset for cockpit feedback'],
    },
  },
  frontier: {
    modifiers: {
      loop: ['资源与安顿', 'Resources and settlement'], art: ['工具与地貌', 'Tools and landscapes'],
      music: ['拓荒动机', 'Settlement motif'], effects: ['环境变化反馈', 'Environmental feedback'],
      scope: ['聚落与地带', 'Settlements and regions'], soundtrack: ['地貌配乐', 'Landscape soundtrack'],
    },
    task: {
      title: ['聚落资源图', 'Settlement resource map'], workUnits: 5,
      evidence: ['列一处聚落的来源、消耗与补充点', "Map a settlement's source, use and replenishment point"],
    },
    promiseB: {
      binding: { dimension: 'soundtrack', option: 'loop' },
      copy: ['地貌配乐采用循环档', 'Use the Loop soundtrack preset for the landscape score'],
    },
  },
  medical: {
    modifiers: {
      loop: ['判断与排程', 'Judgment and scheduling'], art: ['区域与状态辨识', 'Area and status readability'],
      music: ['值班动机', 'Shift motif'], effects: ['状态提示', 'Status feedback'],
      scope: ['科室与虚构情境', 'Units and fictional scenarios'], soundtrack: ['值班配乐', 'Shift soundtrack'],
    },
    task: {
      title: ['虚构值班流程图', 'Fictional shift flowchart'], workUnits: 6,
      evidence: ['用两个虚构场景核对排程先后，不写真实诊疗步骤', 'Check scheduling order in two fictional scenes without real clinical steps'],
    },
    promiseB: {
      binding: { dimension: 'effects', option: 'clean' },
      copy: ['场景状态提示采用简洁特效档', 'Use the Clean effects preset for scenario feedback'],
    },
  },
  space_opera: {
    modifiers: {
      loop: ['舰队与远航', 'Fleets and voyages'], art: ['舰船与星图', 'Ships and star charts'],
      music: ['星海主题', 'Space theme'], effects: ['航行反馈', 'Voyage feedback'],
      scope: ['航线与星区', 'Routes and sectors'], soundtrack: ['星空配乐', 'Stellar soundtrack'],
    },
    task: {
      title: ['星区航线说明', 'Route and sector brief'], workUnits: 6,
      evidence: ['标注两个星区间的一条路线与一个约束', 'Mark a route between two sectors and one constraint'],
    },
    promiseB: {
      binding: { dimension: 'soundtrack', option: 'loop' },
      copy: ['星空配乐采用循环档', 'Use the Loop soundtrack preset for the stellar soundtrack'],
    },
  },
  variety: {
    modifiers: {
      loop: ['轮换与变式', 'Rotation and variants'], art: ['页卡与道具', 'Cards and props'],
      music: ['开场节拍', 'Opening rhythm'], effects: ['回合反馈', 'Round feedback'],
      scope: ['节目与玩法清单', 'Show and activity lineup'], soundtrack: ['节目铺底', 'Show soundtrack'],
    },
    task: {
      title: ['轮换流程图', 'Rotation flowchart'], workUnits: 4,
      evidence: ['核对两项小游戏之间的交接、提示和结束', 'Check the transition, cue and ending across two minigames'],
    },
    promiseB: {
      binding: { dimension: 'music', option: 'pulse' },
      copy: ['轮换音乐采用脉冲档', 'Use the Pulse music preset for the rotation motif'],
    },
  },
} as const satisfies Readonly<Record<string, ThemeAuthorRow>>

export const DEFAULT_C_COPY = ['完成题材任务「{taskTitle}」', 'Complete the setting task “{taskTitle}”'] as const satisfies BilingualCopy
