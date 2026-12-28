import {z} from 'zod'
import type {Company} from '@domain/entities/company'
import type {GameWorld} from '@application/mediators/game-world'
import type {Product} from '@domain/entities/product'
import {businessSchema,type Business} from './organization'
import {sectorName,ventures} from './industry-network'
import {linked} from './circuit'
import {freeCapital} from './office'

const money=z.number().int().safe(),n=money.nonnegative()
const mode=z.enum(['scale','focus','chain'])
export type Policy=z.infer<typeof mode>
const row=z.object({kind:businessSchema,peer:businessSchema.optional(),mode,start:n,end:n,base:money,opening:money,paid:n,fee:n,amount:money,delta:money,through:n,rounds:n.max(4),reason:z.string().optional()})
export const capitalSchema=z.array(row).max(60)
export type Capital=z.infer<typeof row>
export const titles={scale:'扩大市场',focus:'高端突破',chain:'集团联动'}
export const sectors=['game','engine','hardware','platform','publishing'] as const
export function flows(g:GameWorld,c:Company,from:number,to:number){
 const totals={game:0,engine:0,hardware:0,platform:0,publishing:0}
 const ids=new Map(ventures(c).map(v=>[v.id,v.kind]))
 for(const t of g.finance.getTransactionsByCompany(c.id,{fromDay:from,toDay:to})){
  const id=t.idempotencyKey
  const business=ids.get(t.referenceId??'')
  if(id.startsWith('engine-license:')&&t.amountCents>0)totals.engine+=t.amountCents
  else if(business&&(t.category==='contract_payment'||t.category==='sales_revenue'||id.startsWith('return-share:')||id.startsWith('platform:')))totals[business]+=t.amountCents
  else if(t.category==='sales_revenue'||t.category==='platform_fee'||t.category==='customer_refund')totals.game+=t.amountCents
 }
 return totals
}
export function room(g:GameWorld,c:Company){
 const cash=g.getFinancialOverview()?.availableCashCents??0
 return Math.max(0,freeCapital(c,cash)-(c.office?.reserve??0))
}
export function terms(base:number,mode:Policy){
 const rate=mode==='chain'?.12:mode==='focus'?.085:.055
 return Math.ceil(Math.max(mode==='chain'?1500000:mode==='focus'?350000:125000,base*rate)/400)*100
}
export function live(c:Company|undefined,d:number){
 const x=c?.capital?.[0]
 return x&&!x.reason&&x.start<d&&d<=x.end?x:undefined
}
function charge(g:GameWorld,c:Company,x:Capital,d:number){
 if(room(g,c)<x.fee)return false
 const id='capital:'+c.id+':'+x.start
 const tx=g.finance.postTransaction({companyId:c.id,day:d,category:'marketing',referenceId:id,idempotencyKey:id+':'+x.rounds,amountCents:-x.fee,description:sectorName[x.kind]+' · '+titles[x.mode]+' 第'+(x.rounds+1)+'期'})
 if(!tx.success)return false
 g.finance.syncCash(c)
 x.paid+=x.fee;x.rounds++
 return true
}
export function invest(g:GameWorld,c:Company,kind:Business,plan:Policy,peer?:Business){
 const d=g.calendar.currentDayIndex,org=c.organization
 if(c.status!=='active'||c.archivedDay!==undefined||!org?.businesses.includes(kind)||!mode.safeParse(plan).success||c.capital?.some(x=>!x.reason||x.start===d||x.reason==="主动止损"&&x.through===d))return false
 if(plan==='chain'&&(org.stage!==4||!peer||peer===kind||!org.businesses.includes(peer)))return false
 if(plan==='chain'&&[kind,peer].includes('game')&&[kind,peer].includes('publishing'))return false
 const other=plan==='chain'?peer:undefined
 const totals=flows(g,c,d-359,d),base=totals[kind]+(other?totals[other]:0)
 const x:Capital={start:d,end:d+360,kind,...(other?{peer:other}:{}),base,mode:plan,fee:terms(base,plan),paid:0,opening:g.finance.getCashBalance(c.id),amount:0,delta:0,through:d,rounds:0}
 if(!charge(g,c,x,d))return false
 x.delta=-x.paid
 c.capital=[x,...(c.capital??[]).slice(0,59)]
 return true
}
export function audit(g:GameWorld,c:Company,d:number,exit=false){
 const x=c.capital?.[0]
 if(!x||x.reason||(!exit&&(d<=x.through||(d-x.start)%30!==0)))return false
 const t=flows(g,c,x.start+1,d)
 x.amount=t[x.kind]+(x.peer?t[x.peer]:0)
 x.through=d
 if(exit)x.reason='主动止损'
 else if(d>=x.end)x.reason='完成年度计划'
 else if(d===x.start+90*x.rounds&&!charge(g,c,x,d))x.reason='可投资资金不足，停止续投'
 x.delta=g.finance.getCashBalance(c.id)-x.opening
 return true
}
export function effect(c:Company|undefined,k:Business,d:number,premium:boolean){
 const x=live(c,d)
 if(!x||x.kind!==k&&x.peer!==k)return 1
 return x.mode==='chain'?1.13:x.mode==='scale'?1.22:premium?1.48:.82
}
export function capitalReach(c:Company,p:Product,d:number){
 const x=live(c,d)
 if(!x)return 1
 const matches=(k:Business)=>linked(c,p,k,d)||(k==='engine'&&p.companyId===c.id&&p.technicalPlan?.engine.origin==='own')
 const a=matches(x.kind)
 if(x.peer){
  const b=matches(x.peer)
  return a&&b?1.72:a||b?.86:1
 }
 if(!a||x.kind==='engine'||x.kind==='hardware')return 1
 const premium=x.kind==='game'?(p.designOptionIds?.filter(id=>id.endsWith('-advanced')).length??0)>=2:
 d-p.launchDay<30
 return effect(c,x.kind,d,premium)
}

export const centers=z.object({since:n,lines:z.array(z.object({kind:businessSchema,level:n.max(3),paid:n,saved:n,last:n,created:n,lastPaid:n,volume:money,pending:n.max(3).optional()})).max(5)})
export type Centers=z.infer<typeof centers>
export const facility={game:'发行支持中心',engine:'开发者服务中心',hardware:'仓储物流中心',platform:'用户服务中心',publishing:'推广制作中心'}
export const volumeStep={game:1500000,engine:400000,hardware:2000000,platform:1500000,publishing:2000000}
export const capacity=(k:Business,level:number)=>volumeStep[k]*2**level
export const buildCost=(k:Business,level:number)=>capacity(k,level)*4
export const serviceCost=(k:Business,level:number,amount:number)=>Math.floor(Math.max(0,amount-capacity(k,level))*.16)
function init(c:Company,d:number){
 const book=c.centers??(c.centers={since:d,lines:[]})
 for(const kind of c.organization?.businesses??[])if(!book.lines.some(t=>t.kind===kind))
  book.lines.push({kind,level:0,paid:0,saved:0,last:0,created:d,lastPaid:0,volume:0})
 return book
}
export function buildCenter(g:GameWorld,c:Company,k:Business){
 const d=g.calendar.currentDayIndex
 if(!c.organization?.businesses.includes(k)||c.archivedDay!==undefined||c.status!=='active')return false
 const line=init(c,d).lines.find(t=>t.kind===k)!
 if(line.level>=3||line.pending)return false
 const cost=buildCost(k,line.level)
 if(room(g,c)<cost)return false
 const id='facility:'+c.id+':'+k+':'+line.level
 const tx=g.finance.postTransaction({idempotencyKey:id,companyId:c.id,day:d,category:'project_expense',amountCents:-cost,referenceId:id,description:facility[k]+' · 扩建至 '+(line.level+1)+' 级'})
 if(!tx.success)return false
 g.finance.syncCash(c)
 line.pending=line.level+1
 line.paid+=cost
 return true
}
export function operations(g:GameWorld,c:Company,d:number){
 if(!c.organization||c.status!=='active'||c.archivedDay!==undefined)return
 const book=init(c,d)
 if(d<=book.since||(d-book.since)%30!==0)return
 const receipts=flows(g,c,d-29,d)
 for(const line of book.lines){
  if(line.last>=d)continue
  const k=line.kind,v=receipts[k],fee=serviceCost(k,line.level,v)
  if(fee){
   const key='service:'+c.id+':'+k+':'+d
   const tx=g.finance.postTransaction({idempotencyKey:key,companyId:c.id,day:d,category:'project_expense',amountCents:-fee,referenceId:key,description:sectorName[k]+' · 超额业务外包'},{allowNegativeBalance:true})
   if(!tx.success)throw Error('外包结算失败')
   g.finance.syncCash(c)
  }
  line.saved+=serviceCost(k,0,v)-fee
  line.volume=v;line.last=d;line.lastPaid=fee
  if(line.pending){line.level=line.pending;delete line.pending}
 }
}
