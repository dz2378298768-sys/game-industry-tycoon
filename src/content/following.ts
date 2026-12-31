import {z} from 'zod'
import type {Company} from '@domain/entities/company'
import type {Product} from '@domain/entities/product'
import type {WorldState} from '@simulation/services/world-state'
import type {Business} from './organization'
import {responseGroups,labelsFor,wordOfMouth} from './product-critics'
import {reversalRows} from './settlement'
import {capacity} from './platform-ecosystem'
import {tradeUnit} from './audience-economy'

const n=z.number().int().nonnegative(), str=z.string()
const business=z.enum(['game','engine','hardware','platform','publishing'])
// A fixed index, never a count of people. Each transition draws only from its source.
const cohort=z.object({root:str,scope:str,label:str,title:str,day:n,last:n,
 aware:n,trial:n,fan:n,sleep:n,lost:n,trust:z.number(),returning:n,leaving:n,periods:n})
const evaluation=z.object({id:str,name:str,kind:business,start:n,due:n,base:n,goal:n,unit:str,
 progress:z.number().int(),failure:str.optional(),signed:z.boolean(),result:z.enum(['met','miss','void']).optional()})
export const followingSchema=z.object({
 groups:z.array(cohort),snapshots:z.record(str,n),trust:z.record(str,z.number()),pledges:z.array(evaluation),
 moves:z.array(z.object({day:n,actor:str,old:str,chosen:str,why:str,project:str})),
 shortages:z.record(str,n),since:n
})
export type Following=z.infer<typeof followingSchema>
export type Group=z.infer<typeof cohort>
export type PromiseRow=z.infer<typeof evaluation>
export const book=(c:Company,d:number)=>c.following??(c.following={groups:[],snapshots:{},trust:{},pledges:[],moves:[],shortages:{},since:d})
const clamp=(a:number,v:number,b:number)=>Math.min(b,Math.max(a,v))
export function lineage(products:readonly Product[],p:Product){
 const chain=[p],seen=new Set([p.id])
 let q=p
 while(q.predecessorProductId&&!seen.has(q.predecessorProductId)){
  const parent=products.find(v=>v.id===q.predecessorProductId&&v.companyId===p.companyId)
  if(!parent)break
  seen.add(parent.id);chain.push(parent);q=parent
 }
 return chain
}
export function sequelName(products:readonly Product[],p:Product){
 const series=lineage(products,p),base=series.at(-1)!.name
 let index=series.filter(x=>!x.technicalPlan?.portFrom).length+1
 const roman=(i:number)=>['','','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII'][i]||String(i)
 const make=()=>base.slice(0,Math.max(1,30-roman(index).length)).trim()+' '+roman(index)
 while(products.some(x=>x.companyId===p.companyId&&x.name===make()))index++
 return make()
}
export function emptyGroup(root:string,scope:string,label:string,title:string,day:number):Group{
 return {root,scope,label,title,day,last:day,aware:0,trial:0,fan:0,sleep:0,lost:0,trust:0,returning:0,leaving:0,periods:0}
}
export const unknownShare=(g:Group)=>10000-g.aware-g.trial-g.fan-g.sleep-g.lost
export function observe(g:Group,day:number,transactions:number,quality:number,pressure:number,visits:boolean){
 const first=g.periods===0
 const reach=clamp(0,Math.log1p(transactions/(visits?300:25))/6,1)
 const happy=clamp(0,(quality-45)/40,1)
 const transfer=(size:number,ratio:number)=>Math.floor(size*clamp(0,ratio,1))
 const exposed=transfer(unknownShare(g),reach*.57)
 const tries=transfer(g.aware+exposed,reach*.62)
 const support=first?0:transfer(g.trial,happy*reach*.58)
 const sour=transfer(g.trial-support,(1-happy)*reach*.48)
 const quit=transfer(g.fan,(1-happy)*reach*.58)
 const drift=transfer(g.fan-quit,.018+pressure*.15)
 const wake=transfer(g.sleep,reach*happy*.5)
 const recover=transfer(g.lost,reach*Math.max(0,happy-.65)*.45)
 const fade=transfer(g.trial-support-sour,pressure*.12)
 g.aware+=exposed-tries
 g.trial+=tries+wake+recover-support-sour-fade
 g.fan+=support-quit-drift
 g.lost+=sour+quit-recover
 g.sleep+=drift+fade-wake
 g.trust=clamp(-1,g.trust*(1-reach*.55)+(quality-62)/34*reach*.55,1)
 g.day=day;g.last=day;g.periods++;g.returning=wake+recover;g.leaving=drift+fade+quit+sour
}
export function watchAudience(w:WorldState,c:Company,d:number){
 const b=book(c,d)
 if(d%30===0){
  for(const g of b.groups){
   if(d-g.last<60)continue
   const sleep=Math.floor(g.fan*.07),fade=Math.floor(g.trial*.12)
   g.sleep+=sleep+fade;g.fan-=sleep;g.trial-=fade;g.aware=Math.floor(g.aware*.94)
   g.returning=0;g.leaving=sleep+fade;g.day=d
  }
 }
 for(const p of w.products){
  if(p.companyId!==c.id||!p.press||d<=p.launchDay)continue
  const age=d-p.launchDay
  if(age!==7&&age!==30&&(age%30!==0||p.status!=='active'))continue
  const root=lineage(w.products,p).at(-1)!
  for(const row of responseGroups(p)){
   const [market,platform,segment]=row.key.split(':')
   if(!market||!platform||!segment)continue
   const token=p.id+'|'+row.key
   const before=b.snapshots[token]
   b.snapshots[token]=row.count
   if(before===undefined&&p.launchDay<b.since-1)continue
   const volume=row.count-(before??0)
   if(volume<=0)continue
   const sales=p.salesByPeriod.filter(t=>t.marketId===market&&t.platformId===platform)
   const refunds=sales.reduce((a,t)=>a+t.actualRefundUnits,0)/Math.max(1,sales.reduce((a,t)=>a+t.grossUnits,0))
   const g=b.groups.find(x=>x.root===root.id&&x.scope===row.key)??emptyGroup(root.id,row.key,row.name,root.name,d)
   if(!g.periods)b.groups.push(g)
   if(g.periods&&g.last===d){b.snapshots[token]=before??0;continue}
   const pressure=w.products.filter(x=>x.companyId!==c.id&&x.status==='active'&&x.launchMarketId===market&&x.genreId===p.genreId&&d-x.launchDay<=90&&x.supportedPlatformIds.includes(platform)).length
   observe(g,d,volume,clamp(0,row.satisfaction-100*refunds,100),Math.min(1,pressure/4),tradeUnit(platform)==='局')
  }
 }
}
export function inheritedTrust(c:Company,products:readonly Product[],prior:Product,market:string,platform:string,ids:string[],day:number){
 if(!c.following?.groups.length)return
 const root=lineage(products,prior).at(-1)!
 const matching=c.following.groups.filter(g=>{
  const [m,b,id]=g.scope.split(':')
  return g.root===root.id&&market===m&&b===platform&&ids.includes(id!)
 })
 if(!matching.length)return c.following.groups.some(g=>g.root===root.id)||prior.launchMarketId!==market||!prior.supportedPlatformIds.includes(platform)?0:undefined
 const factor=matching.reduce((a,g)=>a+(g.trust*7+g.fan/500-g.lost/750)*Math.max(.2,1-(day-g.last)/720),0)/matching.length
 return Math.round(clamp(-6,factor,10))
}

export function competition(products:readonly Product[],p:Product,d:number){
 return products.filter(x=>x.companyId!==p.companyId&&x.status==='active'&&x.launchMarketId===p.launchMarketId&&x.genreId===p.genreId&&x.supportedPlatformIds[0]===p.supportedPlatformIds[0]&&d-x.launchDay<=90&&d>=x.launchDay)
}
export function experiment(products:readonly Product[],p:Product,d:number){
 const old=p.designOptionIds
 if(!old?.length)return
 const recent=lineage(products,p).slice(0,3)
 const others=competition(products,p,d)
 const choices=old.map((v,i)=>{
  const changed=old.map((t,j)=>j!==i?t:v.endsWith('advanced')?v.replace('advanced','basic'):v.replace('basic','advanced'))
  const seen=recent.filter(x=>x.designOptionIds?.join()===changed.join()).length
  const common=others.filter(x=>x.designOptionIds?.[i]===v).length
  const different=others.filter(x=>x.designOptionIds?.[i]===changed[i]).length
  return {i,changed,seen,common,weight:(common-different)*2-seen*20+(i===1?1:0),label:labelsFor(p.genreId,changed)[i]}
 })
 return choices.filter(a=>a.changed[a.i]!==old[a.i]).sort((a,b)=>b.weight-a.weight)[0]
}

export function stand(c:Company,k:Business){
 return c.following?.trust[k]??0
}
export function backing(c:Company,k:Business,id:string,d:number){
 const b=c.following
 if(!b)return 1
 const x=b.pledges.find(x=>x.kind===k&&x.id===id&&!x.result&&d>x.start&&d<=x.due)
 if(!x)return 1
 // Only a product explicitly carrying the company name borrows its reputation.
 const credit=Object.values(b.trust).reduce((a,v)=>a+v,0)
 return 1+clamp(-.08,.04+credit*.008,.12)
}
export function target(w:WorldState,c:Company,k:Business,id:string,d:number){
 if(k==='game'){
  const p=w.products.find(x=>x.id===id&&x.companyId===c.id)
  if(!p||p.status!=='active'||p.launchDay>d)return
  const arcade=tradeUnit(p.supportedPlatformIds[0]??'')==='局'
  return {name:p.name,total:Math.max(0,p.salesByPeriod.reduce((a,t)=>a+(tradeUnit(t.platformId)===tradeUnit(p.supportedPlatformIds[0]??'')?t.grossUnits-t.actualRefundUnits:0),0)),goal:arcade?6000:150,unit:arcade?'局':'份'}
 }
 if(k==='engine'){
  const lab=c.engineLab
  if(!lab?.releases.some(r=>r.deviceId===id))return
  const users=w.projects.filter(p=>p.companyId!==c.id&&p.phase!=='CANCELLED'&&p.technicalPlan?.engine.origin==='license'&&p.technicalPlan.engine.seller===c.id&&p.technicalPlan.deviceId===id)
  return {name:lab.name,total:users.length,goal:1,unit:'项采用'}
 }
 const v=c.organization?.ventures?.find(x=>x.id===id&&x.kind===k&&!x.closed&&x.ready<=d)
 if(!v)return
 if(k==='platform')return {name:v.name,total:v.users,goal:40,unit:'活跃净增'}
 if(k==='publishing')return {name:v.name,total:Math.floor(v.income/100),goal:Math.max(100,Math.ceil((v.cost-v.income)/100)),unit:'美元分成'}
 if(v.console&&v.console.released===undefined)return
 return {name:v.name,total:v.units,goal:50,unit:'台'}
}
export function pledge(w:WorldState,c:Company,k:Business,id:string,d:number){
 const t=target(w,c,k,id,d)
 if(!t||!c.organization?.businesses.includes(k)||c.archivedDay!==undefined||c.status!=='active')return false
 const b=book(c,d)
 if(b.pledges.some(x=>x.kind===k&&!x.result||x.id===id&&x.kind===k&&d<x.due+90))return false
 b.pledges.unshift({name:t.name,id,kind:k,unit:t.unit,goal:t.goal,start:d,base:t.total,progress:0,due:d+90,signed:true})
 c.version++
 return true
}
export function settleBacking(w:WorldState,c:Company,d:number){
 const b=c.following
 if(!b)return
 for(const x of b.pledges){
  if(x.result)continue
  const t=target(w,c,x.kind,x.id,d)
  if(t)x.progress=t.total-x.base
  const v=c.organization?.ventures?.find(v=>v.id===x.id)
  if(x.kind==='hardware'&&scarcity(c,x.id,d)>=42)x.failure='连续六周缺货'
  if(x.kind==='publishing'&&v?.mandate&&v.mandate.slot>=x.start&&d>v.mandate.slot&&v.mandate.launched===undefined)x.failure='未按约定档期上市'
  if(t&&d<x.due)continue
  if(x.kind==='game'){
    const product=w.products.find(p=>p.id===x.id)
    if(product&&(wordOfMouth(product)??60)<60)x.failure='买家口碑未到 60'
  }
  if(x.kind==='platform'&&v?.community&&v.users>capacity(v.community))x.failure='期末活跃用户超出服务容量'
  x.result=x.progress>=x.goal&&!x.failure?'met':'miss'
  b.trust[x.kind]=clamp(-3,stand(c,x.kind)+(x.result==='met'?1:-1),3)
 }
}
export function scarcity(c:Company,id:string,d:number){
 const first=c.following?.shortages[id]
 return first===undefined?0:Math.max(0,d-first)
}
export function watchSupply(c:Company,d:number){
 const b=book(c,d)
 for(const v of c.organization?.ventures??[]){
  if(!v.console||v.console.released===undefined)continue
  if(v.stock||v.closed)delete b.shortages[v.id]
  else b.shortages[v.id]??=d
 }
}
// Only observable, recent demand can divert an uncommitted project.
export function opportunity(w:WorldState,c:Company,ai:Company,d:number,base:string,platform:string){
 if(!c.following||!ai.startingMarketId||c.stackVersion!==2||!platform)return
 const rows=w.products.filter(p=>p.launchMarketId===ai.startingMarketId&&p.status==='active'&&d-p.launchDay>=7&&d-p.launchDay<=120)
 const local=rows.filter(p=>p.supportedPlatformIds.includes(platform))
 // Compare demand relative to the source format, never raw arcade plays with copies.
 const strength=(p:Product)=>p.salesByPeriod.reduce((a,t)=>a+(t.marketId===ai.startingMarketId&&t.dayIndex<=d&&t.dayIndex>d-30?t.grossUnits/(tradeUnit(t.platformId)==='局'?5000:300):0),0)
 const assets=new Set(c.organization?.ventures?.map(v=>v.id))
 const linked=(p:Product)=>p.companyId===c.id||p.technicalPlan?.engine.seller===c.id||
  [p.technicalPlan?.deviceId,p.storefront?.venture,p.publisher?.venture].some(k=>k&&assets.has(k))
 const samples=rows.filter(p=>p.companyId!==ai.id&&linked(p)&&p.genreId!==base&&(p.reviewScore??0)>=60&&strength(p)>=(local.includes(p)?1:4))
 const hit=samples.sort((a,b)=>strength(b)-strength(a))[0]
 if(!hit)return
 const rivals=local.filter(x=>x.genreId===hit.genreId&&x.companyId!==c.id)
 const crowded=local.some(x=>x.genreId===base&&strength(x)>strength(hit))
 const choice=[...ai.name].reduce((a,s)=>a*31%1009+s.charCodeAt(0),w.saveSeed%1009+Math.floor(d/90))%5
 if(choice>1||rivals.length>=2||crowded)return
 return {chosen:hit.genreId,why:'《'+hit.name+'》'+(local.includes(hit)?'打开需求':'在其他平台热销')+'，目标平台同类对手 '+new Set(rivals.map(p=>p.companyId)).size+' 家',name:hit.name}
}

// Reconcile player studio proceeds and third-party fees against each original order once.
export function proceeds(products:readonly Product[],owner:string,end:number,days=30){
 let studio=0,partner=0,orders=0
 for(const p of products){
  for(const r of p.salesByPeriod){
   if(r.dayIndex<=end-days||r.dayIndex>end)continue
   const own=p.companyId===owner
   if(!own&&!r.allocations?.some(a=>a.owner===owner))continue
   const back=reversalRows(r,0,r.actualRefundUnits)
   const returned=back.reduce((s,a)=>s+a.amount,0)
   if(own)studio+=r.netSalesRevenueCents-r.actualRefundUnits*r.unitPriceAtSaleCents+returned
   else partner+=(r.allocations??[]).reduce((s,a)=>s+(a.owner===owner?a.amount:0),0)-back.reduce((s,a)=>s+(a.owner===owner?a.amount:0),0)
   orders+=r.grossRevenueCents-r.actualRefundUnits*r.unitPriceAtSaleCents
  }
 }
 return {studio,partner,orders}
}
