import type {Company} from '@domain/entities/company'
import type {Business} from '@content/organization'
import type {WorldState} from '@simulation/services/world-state'
import {prototypeChoice} from '@content/production-scope'
export type Dest=Business|'finance'|'organization'
export type Appointment={day:number;kind:Dest;text:string;id?:string;optional?:boolean}
export type BreakInfo={at?:number;why:string;kind:Dest;id?:string}
export function calendar(w:WorldState,c:Company,d:number){
 const rows:Appointment[]=[]
 const put=(kind:Dest,day:number|undefined,text:string,optional=false,id?:string)=>{
  if(day!==undefined&&day>=d)rows.push({kind,day,text,optional,...(id?{id}:{})})
 }
 for(const p of w.projects){
  if(p.companyId!==c.id||['LAUNCHED','CANCELLED'].includes(p.phase))continue
  const wait=prototypeChoice(p)
  put('game',wait?d:Math.max(d,p.plannedLaunchDay),p.name+(wait?' · 需要玩法决策':p.phase==='READY_TO_LAUNCH'?' · 等待发售':' · 预计发售'),false,p.id)
 }
 for(const p of w.products){
  if(p.companyId!==c.id||p.status!=='active')continue
  for(const [offset,label] of [[1,'首日成绩'],[7,'首周回顾'],[30,'首月回顾']] as const){
   if(p.launchDay+offset>d)put('game',p.launchDay+offset,p.name+' · '+label,false,p.sourceProjectId)
  }
 }
 const lab=c.engineLab
 if(lab?.build)put('engine',Math.max(d,lab.build.finish),'引擎研发 · '+(lab.build.finish<=d?'可发布':'预计完成'))
 const expiry=new Map<number,number>()
 for(const a of [...lab?.deals??[],...lab?.purchased??[]])if(a.until>d)expiry.set(a.until,(expiry.get(a.until)??0)+1)
 for(const [date,n] of expiry)put('engine',date,n+' 份授权到期',c.organization?.businesses.length!==1)
 for(const v of c.organization?.ventures??[]){
  if(v.closed!==undefined)continue
  if(v.kind==='publishing'&&v.mandate&&!v.mandate.launched){
   put('publishing',Math.max(v.mandate.slot,d),v.name+(v.mandate.slot<d?' · 已延期，等待完工':' · 计划首发'))
  }else if(v.ready>d)put(v.kind,v.ready,v.name+(v.kind==='hardware'?' · 样机完成':v.kind==='platform'?' · 平台开放':' · 代理生效'))
  else if(v.kind==='hardware'&&!v.stock&&!v.console?.automatic)put(v.kind,d,v.name+(v.console&&!v.console.released?' · 等待首批投产':' · 可补货'))
  if(v.ready<=d&&v.kind==='hardware'&&v.stock>0)put('hardware',d+7-d%7,v.name+' · 每周销售结算')
  if(v.kind==='platform'&&v.community)put('platform',d+30-((d-v.community.start+1)%30),v.name+' · 会员与维护结算')
  if(v.kind==='publishing'&&v.ready<=d&&(!v.mandate||v.mandate.launched)){
   const deal=w.products.find(p=>p.publisher?.venture===v.id)?.publisher
   if(deal)put('publishing',deal.until,v.name+' · 发行分账结束')
  }
  if(v.mandate?.launched&&!v.mandate.rights)put('publishing',v.ready+180,v.name+' · 续作权窗口结束')
 }
 for(const p of w.products){
  const t=p.storefront
  if(t?.owner!==c.id||p.status!=='active')continue
  put('platform',t.exclusiveUntil,p.name+' · 独占到期',true)
  put('platform',t.until,p.name+' · 入驻到期',true)
 }
 for(const p of c.loan?.installments??[])if(p.paidDay===undefined)put('finance',Math.max(p.dueDay,d),p.dueDay<d?'贷款已逾期':'贷款还款日')
 const x=c.rivalry?.log[0]
 if(x&&!x.verdict)put(x.kind,x.end,x.name+' · 商业博弈结算')
 for(const l of c.imprints?.lines??[]){
  const current=l.items.filter(t=>t.closed===undefined&&t.start+90>d).sort((a,b)=>a.start-b.start)[0]
  if(current)put(l.kind,current.start+90,l.name+' · 品牌考核')
 }
 const cap=c.capital?.[0]
 if(cap&&!cap.reason)put('organization',cap.start+90*cap.rounds,cap.rounds===4?'年度计划结算':'年度计划续投')
 return rows.sort((a,b)=>a.day-b.day||Number(a.optional)-Number(b.optional))
}
export function score(v:number|null|undefined){return v==null?'暂无':(v/10).toFixed(1)+' / 10'}
