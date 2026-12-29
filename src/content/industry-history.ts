import {gregorianToDayIndex} from '@domain/value-objects/day-index'
import type {WorldState} from '@simulation/services/world-state'
import type {Product} from '@domain/entities/product'
import {discovery} from './company-research'
import {tradeUnit} from './audience-economy'
import {unitsOf} from './theme-market'
/** D-37/D-41：带稳定 ID 的只追加年鉴事件与品类荣誉 */
export type HistoryHonor='先驱者'|'奠基者'|'引领者'|'独立品类'
export interface HistoryEvent{id:string;day:number;text:string;honor?:HistoryHonor}
export function stableHistoryId(day:number,text:string){
 let h=2166136261
 for(let i=0;i<text.length;i++){h^=text.charCodeAt(i);h=Math.imul(h,16777619)}
 return 'h'+day+'-'+(h>>>0).toString(36)
}
export function syncHistoryLog(world:WorldState):HistoryEvent[]{
 const known=world.historyLog??[]
 const seen=new Set(known.map(e=>e.id))
 const added:HistoryEvent[]=[]
 for(const s of industryTimeline(world)){
  const id=stableHistoryId(s.day,s.text)
  if(seen.has(id))continue
  const honor:HistoryHonor|undefined=s.text.includes(' · 先驱者')?'先驱者':
   s.text.includes(' · 奠基者')?'奠基者':s.text.includes(' · 引领者')?'引领者':
   s.text.includes('成为独立品类')?'独立品类':undefined
  added.push({id,day:s.day,text:s.text,...(honor?{honor}:{})})
  seen.add(id)
 }
 return [...known,...added].sort((a,b)=>b.day-a.day)
}
// Old saves: a player launch was after market close. AI launched before settlement.
export function saleStart(g:Product){
 if(g.firstSellingDay===g.launchDay||g.firstSellingDay===g.launchDay+1)return g.firstSellingDay
 return (g.audienceModel===1&&!g.salesByPeriod.some(r=>r.dayIndex===g.launchDay)?g.launchDay+1:g.launchDay)
}
export const weekEnd=(g:Product)=>saleStart(g)+6
export function openingUnits(g:Product,days=7){
 const first=saleStart(g)
 return g.salesByPeriod.reduce((a,r)=>r.dayIndex>=first&&r.dayIndex<first+days?a+r.grossUnits:a,0)
}
export const hybrids:Record<string,string>={
 'racing-action':'战斗竞速','action-racing':'惯性动作','adventure-puzzle':'解谜冒险','strategy-simulation':'经营策略',
 'shooter-strategy':'战术射击','simulation-adventure':'叙事模拟','sports-action':'对抗体育','puzzle-simulation':'资源解谜'
}
export const hybrid=(g:Product)=>hybrids[g.genreId+'-'+g.techId]
export function trendChoice(products:Product[],company:string,genre:string,techs:string[],day:number,base?:string){
 const other=products.filter(p=>p.companyId!==company && p.launchDay<day && day-p.launchDay<365 && p.genreId===genre && p.status==='active')
 const opportunities=other.flatMap(p=>{
   if(!p.techId||!hybrid(p)||!techs.includes(p.techId)||p.techId===base)return []
   const crowded=other.filter(x=>x.techId===p.techId).length
   const score=unitsOf(p)/(tradeUnit(p.supportedPlatformIds[0]??'')==='局'?20000:350)/crowded
   return score>=1?[{source:p,score}]:[]
 })
 return opportunities.sort((a,b)=>b.score-a.score)[0]?.source
}

export function industryTimeline(world:WorldState){
 const stories:{day:number;text:string}[]=[]
 const add=(day:number,text:string)=>stories.push({day,text})
 for(const c of world.companies){
   for(const n of c.legacy?.reports??[])add(n.day,n.text)
   for(const a of c.legacy?.reviews??[])if(a.won)add(gregorianToDayIndex(a.year,12,31),c.name+' · 年度获奖　'+a.detail)
 }
 const firms=new Map(world.companies.map(c=>[c.id,c.name]))
 for(const c of world.companies)for(const row of c.innovations??[]){
   add(row.start,c.name+' 启动「'+row.name+'」 · '+row.title)
 }
 const projects=new Map(world.projects.map(p=>[p.id,p]))
 const games=[...world.products].sort((a,b)=>a.launchDay-b.launchDay)
 const byId=new Map(games.map(g=>[g.id,g]))
 const creator=(g:Product)=>g.originalStudio??projects.get(g.sourceProjectId)?.companyId??g.companyId
 const title=(g:Product)=>(firms.get(creator(g))??'已退出的工作室')+'《'+g.name+'》'
 const techs=new Set<string>()
 const debuts=new Set<string>()
 const records=new Map<string,number>()
 const firsts=new Map<string,number>()
 const breakthroughs=new Map<string,{g:Product;day:number}[]>()
 const adopters=new Map<string,Map<string,number>>()
 const weekEntries:{g:Product;total:number;day:number}[]=[]
 for(const g of games){
  const studio=creator(g)
  const plan=projects.get(g.sourceProjectId)
  for(const c of world.companies){
   if(!c.isPlayer||!c.innovations?.length||studio===c.id)continue
   for(const x of c.innovations){
    if(g.launchDay<x.ready&&x.business!=='platform')continue
    const tech=g.technicalPlan
    if(x.business==='game'&&x.path===1&&g.inspirationId===x.target&&plan&&plan.createdAt>=x.ready)
      add(g.launchDay,title(g)+' 借鉴了「'+x.name+'」的玩法')
    if(x.business==='engine'&&tech?.engine.origin==='license'&&c.engineLab?.deals.some(d=>d.snapshot?.id===tech.engine.id&&d.start>=x.ready&&tech.deviceId+'|'+d.focus===x.target))
      add(g.launchDay,title(g)+' 使用「'+x.name+'」引擎工艺上市')
    if(x.business==='hardware'&&tech?.deviceId===x.target&&plan&&plan.createdAt>=x.ready)
      add(g.launchDay,title(g)+' 登上了 '+x.title+' · 「'+x.name+'」推出后立项')
    if(x.business==='publishing'&&g.publisher?.venture===x.target)
      add(g.launchDay,title(g)+' 由 '+c.name+' 发行 · 「'+x.name+'」')
    if(x.business==='platform'){
      const first=g.salesByPeriod.find(r=>r.dayIndex>=x.ready&&r.channel?.id===x.target&&r.channel.units>0)
      if(first)add(first.dayIndex,x.title+' 的「'+x.name+'」上线后首次售出 '+title(g))
    }
   }
  }
  if(!debuts.has(studio)){add(g.launchDay,title(g)+' · 首次发行');debuts.add(studio)}
  if(g.techId&&!techs.has(g.techId)){techs.add(g.techId);add(g.launchDay,title(g)+' 首次应用「'+discovery(g.techId)?.tech+'」')}
  const kind=hybrid(g)
  if(kind){
    if(!firsts.has(kind))firsts.set(kind,g.launchDay)
    if(firsts.get(kind)===g.launchDay)add(g.launchDay,kind+' · 先驱者　'+title(g))
    const cost=projects.get(g.sourceProjectId)?.budgetSpentCents
    if(cost){
      let collected=0
      const reached=g.salesByPeriod.find(r=>{collected+=r.netSalesRevenueCents;return collected>=cost})
      if(reached)breakthroughs.set(kind,[...(breakthroughs.get(kind)??[]),{g,day:reached.dayIndex}])
    }
    const source=byId.get(g.inspirationId??'')
    if(source && hybrid(source)===kind && creator(source)!==studio){
      add(g.launchDay,title(g)+' 跟进了 '+title(source)+' 的'+kind+'路线')
      const followers=adopters.get(source.id)??new Map<string,number>()
      if(!followers.has(studio))followers.set(studio,g.launchDay)
      adopters.set(source.id,followers)
    }
  }
  const total=openingUnits(g)
  if(g.press&&total>0&&weekEnd(g)<=world.currentDayIndex)weekEntries.push({g,total,day:weekEnd(g)})
 }
 for(const {g,total,day} of weekEntries){
   const u=tradeUnit(g.supportedPlatformIds[0]??'')
   if(total>(records.get(u)??0)){add(day,title(g)+' 刷新首周纪录 · '+total.toLocaleString()+' '+u);records.set(u,total)}
 }
 for(const [kind,entries] of breakthroughs){
   const first=entries.sort((a,b)=>a.day-b.day)[0]!
   for(const e of entries.filter(e=>e.day===first.day))add(e.day,kind+' · 奠基者　'+title(e.g)+' 首次以渠道后收入覆盖直接开发费（退款前）')
   const makers=new Set<string>()
   for(const e of entries){
     makers.add(creator(e.g))
     if(makers.size===2){add(e.day,kind+' 成为独立品类 · 两家工作室验证了商业潜力');break}
   }
 }
 for(const [id,followers] of adopters){
   const leader=byId.get(id)!
   if(followers.size>=2)add([...followers.values()][1]!,hybrid(leader)+' · 引领者　'+title(leader)+' 已带动两家同行跟进')
 }
 for(const c of world.companies)if(c.status==='dissolved')add(c.updatedAt,c.name+' 清算退出，历史作品保留')
 return stories.sort((a,b)=>b.day-a.day)
}
