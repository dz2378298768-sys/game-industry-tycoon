import type { Company } from '@domain/entities/company'
import type { Product } from '@domain/entities/product'
import type { Employee } from '@domain/entities/employee'

export const discoveries = [
  {id:'action',name:'动作',tech:'碰撞检测',feature:'撞击连锁',role:'programmer',cost:60000,days:12},
  {id:'shooter',name:'射击',tech:'弹道计算',feature:'预判瞄准',role:'programmer',cost:80000,days:16},
  {id:'adventure',name:'冒险',tech:'剧情状态记录',feature:'分支结局',role:'designer',cost:70000,days:14},
  {id:'strategy',name:'策略',tech:'对手决策模拟',feature:'战术对抗',role:'designer',cost:90000,days:18},
  {id:'simulation',name:'模拟',tech:'资源流转模拟',feature:'生产与交易',role:'programmer',cost:90000,days:18},
  {id:'racing',name:'赛车',tech:'惯性计算',feature:'漂移过弯',role:'programmer',cost:65000,days:13},
  {id:'sports',name:'体育',tech:'动作帧衔接',feature:'组合动作',role:'artist',cost:70000,days:14},
  {id:'puzzle',name:'益智',tech:'关卡求解',feature:'随机谜题',role:'designer',cost:75000,days:15},
]
export const gameplayName=(id?:string)=>({action:'联动规则设计',shooter:'预判射击设计',adventure:'分支剧情设计',strategy:'战术对抗设计',simulation:'生产与交易设计',racing:'驾驶挑战设计',sports:'组合动作设计',puzzle:'谜题生成设计'} as Record<string,string>)[id??'']??id
export const discovery=(id?:string)=>discoveries.find(x=>x.id===id)
export const advancedThemes=[
  {base:'robots',id:'scrap',name:'废土机甲',setting:'被流沙吞没的机械都市',hook:'用残骸修复最后一台机甲',match:['action','racing','simulation']},
  {base:'street',id:'cyber',name:'赛博都市',setting:'昼夜不停的空中街市',hook:'穿过重重路障运送秘密货物',match:['racing','adventure','shooter']},
  {base:'space',id:'orbit',name:'星际殖民',setting:'即将脱离轨道的太空港',hook:'为新的家园争取生存空间',match:['simulation','strategy','adventure']},
  {base:'animals',id:'wild',name:'荒野求生',setting:'洪水围困的森林',hook:'带领动物们渡过雨季',match:['strategy','simulation','sports']},
  {base:'mystery',id:'clock',name:'时间循环',setting:'每天清晨都会复原的小镇',hook:'在下一次重置前解开谜团',match:['adventure','puzzle','action']},
  {base:'ocean',id:'abyss',name:'海底文明',setting:'巨鲸背上的古代城邦',hook:'重建失落的海底航线',match:['simulation','adventure','strategy']},
  {base:'ruins',id:'myth',name:'神话遗迹',setting:'沉睡巨人的石头迷宫',hook:'依次点亮古老的星图',match:['puzzle','action','adventure']},
  {base:'west',id:'steam',name:'蒸汽西部',setting:'蒸汽驱动的移动要塞',hook:'保护穿越峡谷的运煤列车',match:['shooter','racing','strategy']},
]
export const advancedFor=(id?:string)=>advancedThemes.find(x=>x.base===id)
export const origin=(id:string)=>advancedThemes.find(x=>x.id===id)?.base??id
export function hasTheme(id:string,companyId:string,products:readonly Product[]){
  const base=origin(id)
  return base===id || products.some(p=>p.companyId===companyId && p.themeId===base)
}
export function studyQuote(c:Company,id:string,products:readonly Product[],employees:readonly Employee[]){
  const tech=discovery(id)
  if(!tech)return
  const prior=products.find(p=>p.companyId===c.id && p.genreId===id)
  const expert=employees.find(e=>e.companyId===c.id && e.status==='hired' && e.role===tech.role && e.skillLevel>=3)
  const saved=Math.max(0,Math.min(4,Math.floor((c.technologyCapacity-10)/10)))
  return {...tech,prior,expert,saved,eligible:!!(prior||expert),days:Math.max(1,tech.days-(expert?4:0)-saved)}
}
export function researchScale(genre:string,tech?:string){
  return !tech?1:genre===tech?1.08:1.16
}
export function researchQuality(genre:string,tech?:string){
  return {gameplay:tech?6:0,innovation:tech && tech!==genre?9:0}
}
