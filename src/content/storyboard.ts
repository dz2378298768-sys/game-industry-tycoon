import {z} from 'zod'
import {getReleaseDesignLabels,DESIGN_SLOTS} from './release-design'
import type {Product} from '@domain/entities/product'

export const notebookSchema=z.object({
 mark:z.object({title:z.string(),genre:z.string(),core:z.string(),source:z.string()}).optional(),
 entries:z.record(z.string(),z.object({question:z.string(),evidence:z.string(),day:z.number(),reference:z.string().optional()})),
 draft:z.object({title:z.string(),theme:z.string(),genre:z.string(),options:z.array(z.string()).length(4),prior:z.string().optional(),tech:z.string().optional()}).optional()
})
export type Notebook=z.infer<typeof notebookSchema>
type Pair=[string,string]
type Scene={problem:string;actions:Pair;goals:Pair;cost:Pair;motif:string}
export const scenes:Record<string,Scene>={
 action:{problem:'炮弹迎面飞来，怎样突破封锁？',actions:['举盾调整角度，把炮弹弹回去。站稳就能反击。','擦过弹幕撞毁炮台，冲刺后短暂无防备。'],goals:['守住一间机库，挑战最高分','护送同伴闯过数道闸门，失误要重跑'],cost:['练反应，错过时机就受损','用方向控制落点，上手更费力'],motif:'护盾'},
 shooter:{problem:'防线出现缺口，怎么挡下追兵？',actions:['留在炮位，提前瞄准狭窄的入口。','穿过交叉火力追击，移动时难以瞄准。'],goals:['打一轮靶，按命中结算','守住多波攻势，留弹药给最后一波'],cost:['打准弱点得分','活到最后，允许漏过目标'],motif:'准星'},
 adventure:{problem:'同伴失踪，下一条线索在哪里？',actions:['重排目击证词，找出说谎的人。','在岔口留下记号，冒险走进未知区域。'],goals:['跟随一条路线揭开真相','选一条线索追查，错过另一段故事'],cost:['把人物动机讲清楚','把秘密藏在容易错过的角落'],motif:'足迹'},
 strategy:{problem:'最后一个据点快失守了，先保什么？',actions:['抢占相邻地块，切断对手的退路。','把补给送到前线，后方会失去储备。'],goals:['一局决胜，所有资源都能用光','带着损耗进入下一战'],cost:['提前安排每一步','根据对手的行动临时换招'],motif:'据点'},
 simulation:{problem:'设备即将停摆，怎样完成订单？',actions:['亲手校准阀门，盯紧每次读数。','调派备用机，抢救急单会拖慢别的订单。'],goals:['一次任务结束后重置设备','连续交付，保留剩余库存'],cost:['按流程完成即可','更少材料换更多成品'],motif:'齿轮'},
 racing:{problem:'终点前出现岔路，怎样赢下比赛？',actions:['独自计时，赌一条更短的弯道。','贴着对手抢内线，碰撞就损失速度。'],goals:['反复练习一条赛道','跨越多个赛段，保住累计优势'],cost:['记住每一个刹车点','临场争位置，失误更难补救'],motif:'车轮'},
 sports:{problem:'只剩最后一球，谁来决定胜负？',actions:['一对一假动作，骗对手先出手。','传球拉开防线，失误就被抢断。'],goals:['打一场友谊赛，随时再来','按联赛积分排位，输球要追分'],cost:['抢到第一拍','让队员按战术接应'],motif:'皮球'},
 puzzle:{problem:'最后一格被堵住，怎样打开通道？',actions:['找到相同图案，成对消除障碍。','旋转零件接通线路，留意末端空隙。'],goals:['独立解开每一张图','旧规则逐关叠加，后期更难入门'],cost:['不限时慢慢试','先推演再动手'],motif:'拼块'}
}
// Each setting carries a constraint. Choice 4 sets how the player handles it.
type Setting=[string,string,string,number]
const settings:Record<string,Setting>={
 robots:['机甲过热','退回掩体散热，放弃追击','连续行动累积热量，过热前结算连分',0],
 space:['氧气不足','靠补给站续氧，绕路更安全','节省氧气换奖励，耗尽就失去奖励',1],
 street:['午夜封路','沿路标绕开封锁区','赶在封路前穿过捷径，超时重来',2],
 ruins:['石门移位','每次开门留下标记','门会轮换位置，记住次序得额外奖励',3],
 ocean:['潮汐逆转','等退潮再行动','乘浪抢先，失手会被带回起点',2],
 west:['末班车将离站','逐站补充物资','跳过补给追赶火车，连续成功加分',1],
 animals:['幼兽掉队','停下来等同伴','带全队一起通过才能保住奖励',3],
 mystery:['灯光熄灭','点灯查看附近线索','摸黑行动保留线索，走错会损失线索',2],
 scrap:['残骸只能用一次','拆件修复一次失误，放弃本轮连分','放弃维修保住连击，失误清空连分',4],
 cyber:['货物即将被截获','分段藏货，逐批取回','携货穿过路障，被拦截就失去货物',4],
 orbit:['太空港偏离轨道','消耗燃料稳定位置','保留燃料换物资，下一轮目标会移动',5],
 wild:['洪水正在上涨','先把同伴送上高地','多带一份口粮，撤离路线会缩短',4],
 clock:['清晨一切重置','每轮留下一条记忆','牺牲记忆延长本轮时间',6],
 abyss:['航标熄灭','逐个点亮航标','借暗流跳过航标，错过出口重新出发',5],
 myth:['星图残缺','按已知次序点亮星图','倒序点亮隐藏路线，出错全部熄灭',4],
 steam:['列车燃料不足','烧煤保住当前速度','封存煤炭换奖励，减速后更难追赶',5]
}
// In each setting the same control trades a safety net for a constraint.
const situation:Record<string,Pair>={
 robots:['停下来散热后再行动','过热会中断当前动作'],
 space:['沿补氧点分段前进','氧气耗尽前必须完成目标'],
 street:['绕行未封锁的街区','封街前必须抵达路口'],
 ruins:['标记已走过的石门','每过一门就重排出口'],
 ocean:['等退潮再通过','涨潮时会被推回上一处'],
 west:['逐站补给再出发','错过末班车就失去补给'],
 animals:['原地等待掉队幼兽','全队到齐才算过关'],
 mystery:['开灯寻找隐藏线索','灯灭后只能凭记忆行动'],
 scrap:['拆旧件可再修复一次','零件用完无法重试'],
 cyber:['分批将货物藏好','失手会丢掉未藏好的货物'],
 orbit:['用燃料稳定位置','下一轮目标随轨道移动'],
 wild:['先把同伴送到高处','水位升高会封住低地'],
 clock:['每轮保存一条记忆','天亮时局面重置'],
 abyss:['跟随亮起的航标','暗流会把目标带离航标'],
 myth:['按星图标记行动','走错顺序会熄灭星图'],
 steam:['中途停车补煤','每次加速都要消耗煤炭']
}
export function board(genre:string,theme:string,options:readonly string[]){
 const scene=scenes[genre]??scenes.action!
 const [danger,safe,risk]=settings[theme]??settings.robots!
 const ruleBook:Record<string,Pair>={
 action:['每次得分单独结算','连续得分有加成，失误断连'],
 shooter:['每次命中独立计分','连续命中奖励翻倍，漏靶断连'],
 adventure:['不同选择通向同一个真相','关键线索决定结局，可能错过真相'],
 strategy:['双方起点与规则一致','各阵营有独门优势，也有弱点'],
 simulation:['按固定条件完成订单','临时变更任务，原计划可能失效'],
 racing:['统一用车，靠路线取胜','轻车抢时间，重车更能承受碰撞'],
 sports:['使用固定赛制','自选赛制，纪录难以直接比较'],
 puzzle:['不限步，允许反复尝试','步数用尽重来，先规划再动手']
 }
 const base=ruleBook[genre]??[safe,risk]
 const constraint=situation[theme]??situation.robots!
 const pair:Pair=theme==='street'&&genre==='racing'?['统一车型，沿主路绕行','轻车赶在封路前抄近道，重车走主路']:
 theme==='scrap'&&genre==='action'?[safe,risk]:theme==='scrap'&&genre==='racing'?['统一耐久履带，入站维修','轻车拆甲提速，重车保留护甲']:theme==='scrap'&&genre==='simulation'?['固定订单，保留备用机','临时急单，拆掉备用机赶工']:theme==='scrap'&&genre==='puzzle'?['不限步，反复拼接备用件','保住备用件，用有限步数旋转残骸']:[base[0]+'，'+constraint[0],base[1]+'，'+constraint[1]]
 const flags=options.map(x=>x.endsWith('-advanced')?1:0)
 const core=flags[0]??0,structure=flags[1]??0,focus=flags[2]??0,risky=flags[3]??0
 const challenge=challengeFor(theme,options)
 if(challenge)pair[1]+=' · '+challenge[1]
 return {scene,core,structure,risky,danger,pair,move:scene.actions[core]!,goal:scene.goals[structure]!,focus:scene.cost[focus]!,rule:pair[risky]!}
}
// Different constraints stress different parts of the design. Only the matching
// optional combination incurs this extra work and preference adjustment.
const challenge:Record<string,[number,string,string]>={
 robots:[0,'爆发操作更容易过热','arcade_enthusiasts'],space:[1,'跨段需要管理氧气','pc_gamers'],
 street:[0,'封路前抢先行动','arcade_enthusiasts'],ruins:[1,'跨段记住石门次序','home_players'],
 ocean:[2,'配合潮汐把握时机','arcade_enthusiasts'],west:[1,'连续赶车要安排补给','pc_gamers'],
 animals:[0,'同时照看掉队同伴','home_players'],mystery:[2,'靠记忆还原暗处线索','pc_gamers'],
 scrap:[2,'分配有限零件','pc_gamers'],cyber:[0,'带货穿越路障','arcade_enthusiasts'],
 orbit:[1,'跨段追踪移动目标','pc_gamers'],wild:[0,'抢在水位上涨前撤离','arcade_enthusiasts'],
 clock:[1,'跨轮保留记忆','home_players'],abyss:[2,'预判暗流方向','pc_gamers'],
 myth:[2,'记住星图顺序','home_players'],steam:[0,'加速时控制煤耗','pc_gamers']
}
export function challengeFor(theme:string|undefined,options?:readonly string[]){
 const row=theme&&challenge[theme]
 return row&&options?.[3]==='innovation-advanced'&&options[row[0]]?.endsWith('advanced')?row:undefined
}
export function sceneWork(theme?:string,opts?:readonly string[]){
 const setting=theme&&settings[theme]
 return setting?1+(setting[3]+(challengeFor(theme,opts)?3:0)+(opts?.[3]==='innovation-advanced'?Math.min(4,setting[3]):0))/100:1
}
export function sceneFit(theme:string|undefined,segment:string,opts?:readonly string[]){
 if(!theme||!settings[theme])return 0
 const risk=opts?.[3]==='innovation-advanced'
 const pressure=segment==='arcade_enthusiasts'||segment==='online_gamers'
 const complexity=segment==='pc_gamers'||segment==='home_players'
 const puzzle=['clock','myth','ruins','orbit','mystery'].includes(theme)
 const match=puzzle?complexity:pressure
 const extra=challengeFor(theme,opts)
 return (risk?1:-1)*(match?.045:-.035)+(extra?(extra[2]===segment?.04:segment==='casual_players'?-.035:-.01):0)
}
export function names(genre:string,options:readonly string[]){
 const labels=getReleaseDesignLabels(genre,'zh-CN')
 return DESIGN_SLOTS.map((slot,i)=>labels?.[slot][options[i]?.endsWith('advanced')?1:0]??'')
}
export function question(genre:string,theme:string,options:readonly string[],parent?:Product){
 const chosen=names(genre,options)
 if(!parent)return '谁喜欢「'+chosen[0]+'」？首周能收回多少投入？'
 const diff=options.flatMap((o,i)=>parent.designOptionIds?.[i]===o?[]:[i])
 if(parent.genreId!==genre||parent.themeId!==theme||diff.length>1)return '换了整套方向，首周能收回多少投入？'
 if(!diff.length)return '沿用原有玩法，首周成交还能保持吗？'
 const i=diff[0]!
 if(i===3)return '换成「'+board(genre,theme,options).rule+'」，买家更喜欢哪种？'
 return '把「'+names(genre,parent.designOptionIds??[])[i]+'」换成「'+chosen[i]+'」，买家更喜欢哪种？'
}
