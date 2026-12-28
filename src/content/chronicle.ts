import {z} from 'zod'
import type {Company} from '@domain/entities/company'
import type {Product} from '@domain/entities/product'
import type {WorldState} from '@simulation/services/world-state'
import {dayIndexToGregorian,gregorianToDayIndex} from '@domain/value-objects/day-index'
import {businessSchema,canOperate,type Business} from './organization'
import {ventures} from './industry-network'
import {deviceTargets,type DeviceTarget} from './platform-tech'
import {RELEASE_DESIGNS} from './release-design'

const number=z.number().int().nonnegative()
const rank=z.object({id:z.string(),name:z.string(),gross:number,titles:number,star:z.string(),best:number})
const issue=z.object({participants:z.array(z.object({id:z.string(),name:z.string(),state:z.string()})).optional(),
 chains:z.array(z.object({title:z.string(),roles:z.array(businessSchema)})).optional(),ports:z.array(z.string()).optional(),start:number,end:number,total:number,firms:z.array(rank),devices:z.array(rank),genres:z.array(rank),
 links:z.array(rank),overlap:number,followers:z.array(z.string()),policy:z.string().optional(),subject:z.string().optional(),hits:number,misses:number})
export const chronicleSchema=z.object({issues:z.array(issue),since:number,focus:z.object({
 kind:businessSchema,side:z.enum(['lead','other']),from:number,until:number,genre:z.string()
}).optional(),moves:z.array(z.string()),ports:z.array(z.string()).optional()})
export type Issue=z.infer<typeof issue>
type Row=z.infer<typeof rank>
export const labels:Record<string,string>={platformer:'平台跳跃',arcade:'街机',fighting:'格斗',casual:'休闲',music:'音乐',rhythm:'节奏',horror:'恐怖',sandbox:'沙盒',visual_novel:'视觉小说',card:'卡牌',action:'动作',racing:'竞速',shooter:'射击',puzzle:'益智',simulation:'模拟',sports:'体育',strategy:'策略',adventure:'冒险',rpg:'角色扮演'}
export function season(day:number){
 const {year,month}=dayIndexToGregorian(day),q=Math.floor((month-1)/3)
 return {label:year+' 年 · 第'+(q+1)+'季',start:gregorianToDayIndex(year,q*3+1,1),end:gregorianToDayIndex(year+(q===3?1:0),q===3?1:q*3+4,1)-1}
}
export function survey(w:WorldState,c:Company,start:number,end:number):Issue{
 const firms=new Map<string,Row>(),devices=new Map<string,Row>(),genres=new Map<string,Row>(),links=new Map<string,Row>()
 const names=new Map(w.companies.map(x=>[x.id,x.name]))
 const own=new Set(ventures(c).map(v=>v.id))
 const chains:NonNullable<Issue['chains']>=[]
 let total=0,overlap=0,hits=0,misses=0
 const focus=c.legacy?.chronicle?.focus
 for(const p of w.products){
  if(p.launchDay>end)continue
  const t=p.technicalPlan
  let gross=0,shop=0,pub=0
  for(const r of p.salesByPeriod){
   if(r.dayIndex<start||r.dayIndex>end)continue
   gross+=r.grossRevenueCents
   if(focus&&r.dayIndex>=focus.from&&r.dayIndex<=focus.until){
    const linked=focus.kind==='game'?p.companyId===c.id:focus.kind==='engine'?t?.engine.seller===c.id&&t.engine.origin==='license':
      focus.kind==='hardware'?t?.consoleOwner===c.id||!!t?.machine&&own.has(t.machine):
      focus.kind==='platform'?t?.store&&own.has(t.store)||r.channel&&own.has(r.channel.id):r.allocations?.some(a=>a.owner===c.id&&a.kind==='发行')
    const value=focus.kind==='platform'&&r.channel?Math.round(r.grossRevenueCents*r.channel.units/r.grossUnits):r.grossRevenueCents
    if(linked){if((focus.genre===p.genreId)===(focus.side==='lead'))hits+=value;else misses+=value}
   }
   if(t?.store&&own.has(t.store))shop+=r.grossRevenueCents
   else if(r.channel&&own.has(r.channel.id))shop+=Math.round(r.grossRevenueCents*r.channel.units/r.grossUnits)
   if(r.allocations?.some(a=>a.owner===c.id&&a.kind==='发行'))pub+=r.grossRevenueCents
  }
  if(!gross)continue
  total+=gross
  function add(map:Map<string,Row>,id:string,name:string,value=gross){
   if(!value)return
   const item=map.get(id)??{id,name,gross:0,titles:0,star:'',best:0}
   item.gross+=value;item.titles++
   if(value>item.best){item.best=value;item.star=p.name}
   map.set(id,item)
  }
  const maker=p.originalStudio??p.companyId
  add(firms,maker,names.get(maker)??'已退出工作室')
  add(devices,t?.deviceId??p.supportedPlatformIds[0]??'other',t?.deviceLabel??'其他设备')
  add(genres,p.genreId,labels[p.genreId]??p.genreId)
  const amounts={game:maker===c.id?gross:0,engine:t?.engine.seller===c.id&&t.engine.origin==='license'?gross:0,
   hardware:t?.consoleOwner===c.id||t?.machine&&own.has(t.machine)?gross:0,platform:shop,publishing:pub}
  const roles=(Object.keys(amounts) as Business[]).filter(k=>amounts[k]>0)
  if(roles.length>=2){overlap++;chains.push({title:p.name,roles})}
  for(const [k,value] of Object.entries(amounts))add(links,k,k,value)
 }
 const list=(m:Map<string,Row>)=>[...m.values()].sort((a,b)=>b.gross-a.gross||a.name.localeCompare(b.name))
 const log=c.legacy?.chronicle
 const participants=w.companies.filter(x=>x.foundingDay<=end&&x.status!=='dissolved').map(x=>({id:x.id,name:x.name,state:x.status}))
 return {participants,chains,ports:log?.ports?.slice()??[],start,end,total,firms:list(firms),devices:list(devices),genres:list(genres),links:list(links),overlap,
 followers:log?.moves.slice()??[],hits,misses,
 subject:focus&&focus.from<=end&&focus.until>=start?focus.genre:undefined,policy:log?.focus&&log.focus.from<=end&&log.focus.until>=start?log.focus.kind+'|'+log.focus.side:undefined}
}
export function settleHistory(w:WorldState,c:Company,d:number){
 if(!c.legacy||!c.organization||c.status!=='active')return
 const log=c.legacy.chronicle??(c.legacy.chronicle={since:d,issues:[],moves:[]})
 if(dayIndexToGregorian(d+1).day!==1)return
 const q=season(d)
 if(q.end!==d||log.issues[0]?.end===d)return
 const row=survey(w,c,Math.max(log.since,q.start),d)
 log.issues.unshift(row);log.moves=[];log.ports=[]
}
// A hit attracts new buyers, but once the shelf fills, competing titles lose visibility.
export function momentum(prev:Issue|undefined,genre:string){
 if(!prev?.total)return 1
 const row=prev.genres.find(r=>r.id===genre)
 const supply=prev.genres.reduce((n,r)=>n+r.titles,0)
 if(supply<3)return 1
 if(!row)return 1.04
 return 1+Math.max(-.09,Math.min(.09,(row.gross/prev.total-row.titles/supply)*.35))
}
// Contracted devices and accepted console proposals always take priority.
export function migration(c:Company|undefined,studio:Company,base:DeviceTarget|undefined,day:number){
 const prev=c?.legacy?.chronicle?.issues[0]
 if(!prev||!base||prev.end>=day||prev.devices.length<2)return base
 const devices=deviceTargets(day,studio.startingMarketId)
 const roll=[...studio.name].reduce((n,a)=>n+a.charCodeAt(0),prev.end)
 const lead=prev.devices[0]!
 const family=devices.filter(t=>t.bucket===base.bucket)
 if(lead.id===base.id&&lead.titles>=2&&lead.gross>=prev.total*.4&&roll%3===0){
  // A crowded leader leaves room to try an under-served compatible machine.
  const volume=(t:DeviceTarget)=>prev.devices.find(x=>x.id===t.id)?.gross??0
  const alternative=family.filter(t=>t.id!==base.id&&volume(t)<lead.gross/2).sort((a,b)=>volume(a)-volume(b))[0]
  if(alternative)return alternative
 }
 const best=prev.devices.find(row=>family.some(t=>t.id===row.id))
 if(best&&best.id!==base.id&&best.gross>=prev.total*.1&&roll%2===0)return family.find(t=>t.id===best.id)??base
 if(lead.id!==base.id&&lead.titles>=2&&lead.gross>=prev.total*.35&&roll%5===0)return devices.find(t=>t.id===lead.id)??base
 return base
}
export function pitch(c:Company|undefined,studio:Company,genre:string,day:number){
 const log=c?.legacy?.chronicle,prev=log?.issues[0],hit=prev?.genres[0]
 if(!log||!prev||!hit||hit.id===genre||!Object.hasOwn(RELEASE_DESIGNS,hit.id)||prev.firms.length<2||prev.end>=day)return genre
 const roll=[...studio.name].reduce((v,a)=>v+a.charCodeAt(0),prev.end)%3
 if(roll!==0||log.moves.length>=2||momentum(prev,hit.id)<.97||log.moves.some(x=>x.startsWith(studio.name+' · ')))return genre
 return hit.id
}
export function target(c:Company,k:Business,day:number,side:'lead'|'other'){
 const log=c.legacy?.chronicle,top=log?.issues[0]?.genres[0]
 if(!log||!top||!c.organization||!businessSchema.safeParse(k).success||!['lead','other'].includes(side)||!canOperate(c,k)||c.status!=='active'||c.archivedDay!==undefined||log.focus&&log.focus.until>day)return false
 const from=day+1
 log.focus={kind:k,side,genre:top.id,from,until:season(from).end}
 c.version++
 return true
}
export function coverage(c:Company,p:Product,day:number,shop?:string,pub?:string){
 const log=c.legacy?.chronicle,focus=log?.focus,t=p.technicalPlan
 if(!focus||!canOperate(c,focus.kind)||day<focus.from||day>focus.until)return 1
 const linked=focus.kind==='game'?p.companyId===c.id:focus.kind==='engine'?t?.engine.seller===c.id&&t.engine.origin==='license':
 focus.kind==='hardware'?t?.consoleOwner===c.id||!!t?.machine&&ventures(c).some(v=>v.id===t.machine):
 ventures(c).some(v=>v.kind===focus.kind&&v.id===(focus.kind==='platform'?shop:pub))
 if(!linked)return 1
 return (focus.genre===p.genreId)===(focus.side==='lead')?1.08:.95
}
