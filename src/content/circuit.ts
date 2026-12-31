import {z} from 'zod'
import type {Company} from '@domain/entities/company'
import type {Product} from '@domain/entities/product'
import type {WorldState} from '@simulation/services/world-state'
import {businessSchema,type Business} from './organization'
import {tradeUnit} from './audience-economy'

const count=z.number().int().nonnegative()
export const circuitSchema=z.object({
 kind:businessSchema,peer:z.string(),studio:z.string(),start:count,end:count,
 mode:z.enum(['ally','race']),mine:z.string(),other:z.string(),title:z.string(),opponent:z.string(),
 unit:z.string(),left:count,right:count,comeback:z.string().optional(),
 result:z.enum(['win','loss','tie','joint','miss','void']).optional()
})
export type Circuit=z.infer<typeof circuitSchema>
export function pipeline(w:WorldState,c:Company,id:string,k:Business){
 return w.projects.filter(p=>p.companyId===id&&p.phase!=='LAUNCHED'&&p.phase!=='CANCELLED'&&(
  k==='hardware'?p.technicalPlan?.consoleOwner===c.id:
  k==='engine'?p.technicalPlan?.engine.seller===c.id:
  k==='publishing'?c.organization?.ventures?.some(v=>v.mandate?.project===p.id&&!v.closed):false))
}
export const verdict={win:'胜出',loss:'对手胜出',tie:'平局',joint:'合作成交',miss:'未产生联合成交',void:'对决中止'}
export function linked(c:Company,p:Product,k:Business,d:number){
 const plan=p.technicalPlan
 if(k==='game')return p.companyId===c.id
 if(k==='engine')return plan?.engine.origin==='license'&&plan.engine.seller===c.id
 if(k==='hardware')return plan?.consoleOwner===c.id
 const deal=k==='platform'?p.storefront:p.publisher
 return (k==='platform'&&!!c.organization?.ventures?.some(v=>v.kind==='platform'&&!v.closed&&v.id===plan?.store))||
  (!!deal&&deal.owner===c.id&&deal.from<=d&&deal.until>=d)
}
export const unit=(p:Product)=>tradeUnit(p.supportedPlatformIds[0]??'')
export const sales=(p:Product,day:number)=>p.salesByPeriod.reduce((n,r)=>n+((!r.platformId||r.platformId===p.supportedPlatformIds[0])&&r.dayIndex>day-30&&r.dayIndex<=day?r.grossUnits:0),0)
export function field(w:WorldState,c:Company,k:Business,d:number){
 const live=w.products.filter(p=>p.status==='active'&&p.launchDay<=d)
 const peers=w.companies.filter(a=>!a.isPlayer&&a.status==='active')
 const own=live.filter(p=>linked(c,p,k,d))
 const heat=(p:Product)=>sales(p,d)/Math.min(30,Math.max(1,d-p.launchDay))
 const rivals=(p:Product)=>live.filter(q=>(d-q.launchDay<=7||heat(q)>0)&&q.companyId!==p.companyId&&q.companyId!==c.id&&q.launchMarketId===p.launchMarketId&&unit(q)===unit(p)&&!linked(c,q,k,d)&&peers.some(a=>a.id===q.companyId)).sort((a,b)=>Math.abs(heat(a)-heat(p))-Math.abs(heat(b)-heat(p)))
 return {live,peers,own,rivals}
}
export function current(c:Company|undefined,d:number){
 const x=c?.circuit?.[0]
 return x&&!x.result&&d>x.start&&d<=x.end?x:undefined
}
export function ties(c:Company,id:string){
 return (c.circuit??[]).filter(x=>x.peer===id&&x.result==='joint').length
}
export function partner(c:Company|undefined,id:string,k:Business,d:number){
 const x=current(c,d)
 return x?.mode==='ally'&&x.peer===id&&x.kind===k?1:0
}
export function enter(w:WorldState,c:Company,k:Business,day:number,id:string,mine?:string,other?:string){
 if(c.status!=='active'||c.archivedDay!==undefined||!c.organization?.businesses.includes(k)||c.circuit?.some(x=>!x.result))return false
 const f=field(w,c,k,day),a=f.peers.find(t=>t.id===id)
 if(!a)return false
 const p=f.own.find(t=>t.id===mine),q=p&&f.rivals(p).find(t=>t.id===other&&t.companyId===id)
 if((mine!==undefined||other!==undefined)&&(!p||!q))return false
 const log=c.circuit??[]
 if(p&&q&&log.some(x=>x.other===q.id&&day<x.end+60))return false
 c.circuit=[{kind:k,peer:id,studio:a.name,start:day,end:day+(p?30:90),mode:p?'race':'ally',mine:p?.id??'',other:q?.id??'',title:p?.name??'',opponent:q?.name??'',unit:p?unit(p):'笔',left:0,right:0},...log.slice(0,39)]
 return true
}
export function circuitReach(c:Company,p:Product,d:number){
 let boost=1
 for(const x of c.circuit??[]){
  if(x.result&&d>x.end&&d<=x.end+45&&((x.result==='win'&&x.mine===p.id)||(x.result==='loss'&&x.other===p.id)))boost=1.12
 }
 const x=current(c,d)
 if(!x)return boost
 if(x.mode==='race'){
  if(p.id===x.comeback)return boost*1.16
  if(p.id===x.other){
   const rematch=c.circuit?.some(t=>t.peer===x.peer&&t.result==='win')
   return boost*(rematch?1.12:1.06)
  }
  return p.id===x.mine?boost*1.06:boost
 }
 const together=linked(c,p,x.kind,d)&&(x.kind==='game'||p.companyId===x.peer)
 return boost*(together?1.1+.02*Math.min(3,ties(c,x.peer)):x.kind==='game'&&p.companyId===x.peer?1.1:1)
}
export function settleCircuit(w:WorldState,c:Company,d:number){
 const x=current(c,d)
 if(!x)return
 const today=(p:Product)=>p.salesByPeriod.reduce((n,r)=>n+((!r.platformId||r.platformId===p.supportedPlatformIds[0])&&r.dayIndex===d?r.grossUnits:0),0)
 if(x.mode==='race'){
  const a=w.products.find(p=>p.id===x.mine),b=w.products.find(p=>p.id===x.other)
  if(!a||!b||!linked(c,a,x.kind,d)||linked(c,b,x.kind,d)){
   x.result='void';x.end=d;return
  }
  x.left+=today(a);x.right+=today(b)
  if(d===x.start+15&&x.left!==x.right)x.comeback=x.left<x.right?x.mine:x.other
  if(d===x.end)x.result=x.left===x.right?'tie':x.left>x.right?'win':'loss'
 }else{
  for(const p of w.products){
   if(p.companyId===x.peer)x.right+=today(p)
   if((x.kind==='game'||p.companyId===x.peer)&&linked(c,p,x.kind,d))x.left+=today(p)
  }
  if(d===x.end)x.result=x.left&&x.right?'joint':'miss'
 }
}
