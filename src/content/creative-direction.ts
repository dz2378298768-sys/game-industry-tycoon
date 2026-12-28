import { genreSegmentAffinity } from './c1-content'
import { DESIGN_SLOTS, resolveReleaseDesign } from './release-design'

// Each pitch picks two mechanics. Players can freely mix them afterwards.
export const pitches: Record<string, [string, string, number, number]> = {
  action: ['极限追分', '连续闪过障碍，挑战街机厅的最高纪录。', 0, 3],
  shooter: ['突围战', '在密集火力中移动，撑过一波又一波进攻。', 0, 1],
  adventure: ['失踪的旅人', '沿不同线索追查失踪案，让选择改变结局。', 1, 3],
  strategy: ['群岛争夺', '调度稀缺资源，利用各阵营的独特优势夺岛。', 0, 3],
  simulation: ['繁忙车站', '在连续的调度任务中缩短乘客等待时间。', 0, 1],
  racing: ['弯道之王', '在最后一个弯道超车，争夺冠军。', 0, 2],
  sports: ['冠军赛季', '带领整支队伍打完一个联赛赛季。', 0, 1],
  puzzle: ['限步方阵', '在步数耗尽前把不同形状拼成方阵。', 0, 3],
}
export function signature(id: string) {
  const [, , a, b] = pitches[id]!
  return DESIGN_SLOTS.map((s,i) => s + (i === a || i === b ? '-advanced' : '-basic'))
}

// Positive and negative responses apply to both actual demand and previews.
const tastes: Record<string, number[]> = {
  arcade_enthusiasts: [9,-10,6,7], home_players: [2,12,3,5],
  casual_players: [-8,4,-9,6], pc_gamers: [4,9,10,3],
  mobile_gamers: [-5,-7,3,12], online_gamers: [8,2,8,6],
}
// Directional trade-offs for pairs of mechanics, in the same units as tastes.
export const pairs:Record<string,[number,number,number,string,string]>={
 action:[0,3,5,'冲刺串起连分','失误更难挽回'],
 shooter:[1,2,5,'连续火力带来生存压力','难以从容瞄准'],
 adventure:[1,3,-5,'岔路通向不同结局','一次难以看完故事'],
 strategy:[0,1,-6,'补给影响后续战役','要记住更多资源'],
 simulation:[0,3,-5,'调度能应付突发任务','固定流程更难掌握'],
 racing:[0,1,5,'逐段追赶对手','一局需要更久'],
 sports:[0,2,-4,'团队配合能改变比分','上手要理解战术'],
 puzzle:[2,3,-5,'有限步数下提前规划','自由试错的空间更少']
}
export function appeal(genre: string, segment: string, options?: readonly string[]) {
  const base = genreSegmentAffinity(genre, segment)
  if (!options || !resolveReleaseDesign(genre,options)) return base
  // Rapid reactions and long-form decisions suit different settings.
  const depth=['strategy','simulation','adventure'].includes(genre)
  const quick=['action','shooter','racing'].includes(genre)
  const shortSession=['arcade_enthusiasts','mobile_gamers'].includes(segment)
  const shift=depth?(shortSession?[-12,-7,-6,-8]:[4,6,5,4]):quick?[3,genre==='shooter'?13:2,3,2]:
    genre==='puzzle'?[2,4,segment==='casual_players'?-5:4,-9]:[-3,-4,5,-2]
  const delta = options.reduce((s,o,i) => s + (o.endsWith('-advanced') ? (tastes[segment]?.[i] ?? 0)+shift[i]! : 0),0)
  const pair=pairs[genre]
  const pressure=segment==='arcade_enthusiasts'||segment==='online_gamers'
  const joint=pair&&options[pair[0]]?.endsWith('advanced')&&options[pair[1]]?.endsWith('advanced')
    ? (pressure?pair[2]:segment==='casual_players'?-6:segment==='mobile_gamers'?-3:-pair[2]) : 0
  return Math.max(.05,Math.min(1,base + (delta+joint) / 100))
}
