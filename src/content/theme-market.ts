import {tradeUnit} from './audience-economy'
import {recentOriginals} from './series-history'
import {wordOfMouth} from './product-critics'
import {advancedThemes, origin} from './company-research'
import {sceneFit} from './storyboard'
import type { Product } from '@domain/entities/product'
import { appeal } from './creative-direction'

export const themes = [
  {id:'space', name:'太空', setting:'失去联络的月球基地', match:['shooter','simulation','strategy'], hook:'在氧气耗尽前完成任务'},
  {id:'street', name:'都市', setting:'霓虹灯下的港口街区', match:['racing','sports','action'], hook:'赶在午夜封街前打破纪录'},
  {id:'ruins', name:'遗迹', setting:'每天都会改变布局的古城', match:['adventure','puzzle','strategy'], hook:'收集残缺的地图碎片'},
  {id:'ocean', name:'深海', setting:'海沟深处的沉船群', match:['simulation','adventure','racing'], hook:'借潮汐打开隐藏航道'},
  {id:'west', name:'西部', setting:'蒸汽列车穿过的小镇', match:['shooter','action','racing'], hook:'与最后一班火车赛跑'},
  {id:'animals', name:'动物', setting:'森林里的动物运动会', match:['puzzle','sports','simulation'], hook:'利用不同动物的特长过关'},
  {id:'robots', name:'机甲', setting:'废旧零件堆成的竞技场', match:['action','strategy','sports'], hook:'拼装零件改变下一轮能力'},
  {id:'mystery', name:'悬疑', setting:'停电的山间旅馆', match:['adventure','puzzle','shooter'], hook:'从每轮留下的线索找出真相'},
]
export const allThemes=[...themes,...advancedThemes]
export const themeOf=(id?:string)=>allThemes.find(t=>t.id===id)
// Keep comparable demand signals in the original edition's unit.
export const unitsOf=(p:Product)=>p.salesByPeriod.reduce((sum,r)=>sum+(!p.supportedPlatformIds?.[0]||!r.platformId||tradeUnit(r.platformId)===tradeUnit(p.supportedPlatformIds[0])?r.grossUnits:0),0)
export function reception(products:readonly Product[], market:string, day:number, genre:string, themeId:string, options:readonly string[], previousId?:string,techId?:string) {
  const theme=themeOf(themeId)
  if (!theme) return undefined
  const [previous,older]=recentOriginals(products,previousId,undefined,day)
  const comparable=(p?:Product)=>!!p?.designOptionIds?.length&&p.genreId===genre&&p.designOptionIds.length===options.length
  const local=products.filter(p=>p.launchMarketId===market && day>=p.launchDay && day-p.launchDay<180)
  const similar=local.filter(p=>p.themeId===themeId)
  // A hit attracts attention to its subject. Repeating the same formula exhausts it.
  const buzz=Math.min(10,similar.reduce((n,p)=>n+Math.min(7,Math.floor(unitsOf(p)/2000)),0))
  const fatigue=Math.min(25,similar.reduce((n,p)=>n+((p===previous||p===older)&&comparable(p)&&p.sceneVersion===2?0:p.genreId===genre?9:3),0))
  const rivals=local.filter(p=>p.genreId===genre && p.themeId!==themeId)
  const crowd=Math.min(10,rivals.length*2)
  const season=Math.floor(day/120)
  const offset=[...market].reduce((s,c)=>s+c.charCodeAt(0),0)
  const cycle=(season*3+offset+allThemes.indexOf(theme))%themes.length
  const wave=[11,6,2,0,-4,-6,-2,4][cycle]!
  const fit=(theme.match.includes(genre)?8:0)+(origin(themeId)!==themeId?3:0)
  const familiar=previous && previous.techId===techId && previous.genreId===genre && previous.themeId===themeId && previous.designOptionIds?.join()===options.join()
  const loyalty=previous ? Math.max(-5,Math.min(10,Math.floor(((wordOfMouth(previous)??55)-55)/4)+Math.min(5,Math.floor(unitsOf(previous)/4000)))) : 0
  const sameCore=previous?.genreId===genre && previous.themeId===themeId && previous.designOptionIds?.[0]===options[0]
  const pressure=(p:Product)=>{
    const a=p.designOptionIds!
    if(a[0]!==options[0])return 0
    if(a[1]!==options[1]||a[3]!==options[3])return 3
    return a[2]!==options[2]?6:12
  }
  const repeat=previous&&comparable(previous)
    ? older&&comparable(older)?Math.round((2*pressure(previous)+pressure(older))/3):pressure(previous)
    :familiar?12:sameCore?(previous.techId===techId?7:4):0
  return {fit,wave,buzz,fatigue,crowd,loyalty,repeat,points:fit+wave+buzz-fatigue-crowd+loyalty-repeat}
}
export function audienceFit(genre:string,id:string,options?:readonly string[],response?:Product['reception'],techId?:string,theme?:string) {
  const base=appeal(genre,id,options)
  const extra=!techId ? 0 : techId===genre ? .05 : .04+.3*(appeal(techId,id)-base)
  return Math.min(1,Math.max(.05,base+sceneFit(theme,id,options)+extra+(response?.points??0)/100))
}
