import {z} from 'zod'
import type {GameWorld} from '@application/mediators/game-world'
import type {WorldState} from '@simulation/services/world-state'
import type {Company} from '@domain/entities/company'
import type {Product} from '@domain/entities/product'
import {businessSchema,businessUnit,canOperate,type Business} from './organization'
import {ventures,sectorName} from './industry-network'
import {linked} from './circuit'
const n=z.number().int().nonnegative()
const issue=z.object({kind:businessSchema,day:n,theme:z.boolean(),detail:z.string(),choice:z.enum(['rush','steady','pass']).optional(),signed:n.optional(),end:n.optional(),units:n,paid:n})
const launch=z.object({device:z.string(),title:z.string(),start:n,due:n,delay:z.boolean(),promo:n.optional(),cost:n,
 project:z.string().optional(),product:z.string().optional(),released:n.optional(),roles:z.array(businessSchema),sales:n,gross:n,
 reason:z.string().optional(),closed:n.optional()})
const pulse=z.object({day:n,genre:z.string(),name:z.string(),market:z.string(),sales:n,arcade:z.boolean()})
export const seasonSchema=z.object({pulse:pulse.optional(),issues:z.array(issue),launches:z.array(launch)})
export type Season=z.infer<typeof seasonSchema>
export type Issue=Season['issues'][number]
export type Launch=Season['launches'][number]
export const themes={
 game:[['街机厅挑战周','短局挑战吸引了街机厅的注意。','街机作品'],['客厅游戏展','家庭玩家正寻找适合周末的游戏。','非街机作品']],
 engine:[['小团队工具节','独立团队在比较开发成本。','独立客户'],['专业开发者大会','成熟工作室在评估下一代工具。','非独立客户']],
 hardware:[['家庭换机季','渠道商想推广更容易负担的设备。','售价不超过成本 1.6 倍的机型'],['旗舰体验展','玩家想现场试用高价机型。','售价超过成本 1.6 倍的机型']],
 platform:[['新人试玩季','新用户想尝试刚上市的作品。','上市不足 30 天的游戏'],['经典回归周','老玩家想重玩错过的作品。','上市满 30 天的游戏']],
 publishing:[['首映专刊','媒体准备集中报道新作。','上市不足 30 天的代理作品'],['长销榜推荐','渠道商在寻找能持续销售的作品。','上市满 30 天的代理作品']]
} as const
export const units={game:'成交',engine:'新签及续约',hardware:'售机',platform:'本站成交',publishing:'代理成交'}
export const activePlan=(c:Company)=>c.season?.launches.find(x=>x.closed===undefined)
export const pending=(c:Company,d:number)=>c.season?.issues.find(x=>!x.choice&&d<=x.day+21)
export const activeIssue=(c:Company,d:number)=>c.season?.issues.find(x=>x.signed!==undefined&&d>x.signed&&d<=(x.end??0))
const allowed=(c:Company)=>c.isPlayer&&c.status==='active'&&c.archivedDay===undefined&&!!c.organization
function book(c:Company):Season{return c.season??(c.season={issues:[],launches:[]})}
function spend(g:GameWorld,c:Company,k:Business,cost:number,tag:string,description:string){
 const owner=businessUnit(c,k)
 if(owner&&owner.budget-owner.spent<cost)return '请先给'+sectorName[k]+'分配足够的部门经费。'
 if((g.getFinancialOverview()?.availableCashCents??0)<cost)return '可用现金不足，未扣款。'
 const key='season:'+tag
 const t=g.finance.postTransaction({companyId:c.id,idempotencyKey:key,referenceId:key,category:'marketing',day:g.calendar.currentDayIndex,amountCents:-cost,description})
 if(!t.success)return '付款失败，请检查资金。'
 g.finance.syncCash(c)
 if(owner)owner.spent+=cost
 return ''
}
export const fee=(kind:Business)=>({game:35000,engine:20000,hardware:30000,platform:20000,publishing:25000})[kind]
export function respond(g:GameWorld,c:Company,day:number,choice:'pass'|'rush'|'steady'){
 const d=g.calendar.currentDayIndex,x=pending(c,d)
 if(!allowed(c)||!x||x.day!==day||!canOperate(c,x.kind)||!['rush','steady','pass'].includes(choice))return '该邀约已不可用。'
 if(choice==='rush'){
  const error=spend(g,c,x.kind,fee(x.kind),'event:'+day,themes[x.kind][Number(x.theme)]![0])
  if(error)return error
  x.paid=fee(x.kind)
 }
 x.choice=choice
 if(choice!=='pass'){x.signed=d;x.end=d+(choice==='rush'?30:60)}
 c.version++
 return ''
}
export function eventEffect(c:Company,k:Business,d:number,second:boolean){
 const x=activeIssue(c,d)
 if(x?.kind!==k)return 1
 if(x.choice==='steady')return 1.055
 return second===x.theme?1.35:.9
}
export function createLaunch(g:GameWorld,c:Company,id:string,length:number){
 const d=g.calendar.currentDayIndex
 const v=ventures(c).find(v=>v.id===id&&v.console&&!v.closed)
 if(!allowed(c)||c.organization?.stage!==4||!['game','engine','hardware','platform','publishing'].every(k=>canOperate(c,k as Business)))return '需要集团化并开放五项业务。'
 if(!v||![180,365,730].includes(length)||activePlan(c)||c.season?.launches[0]?.start===d)return '请选原创主机，或先完成同日已建立的计划。'
 book(c).launches.unshift({device:id,title:v.name,start:d,due:d+length,delay:false,cost:0,roles:[],sales:0,gross:0})
 c.version++
 return ''
}
export function command(g:GameWorld,c:Company,action:'promo'|'delay'|'cancel'){
 const x=activePlan(c),d=g.calendar.currentDayIndex
 if(!x||x.product||!allowed(c)||d>x.due)return '当前不能调整。'
 if(action==='cancel'){x.closed=d;x.reason='主动撤回，原项目保留'}
 else if(action==='delay'&&!x.delay){x.due+=60;x.delay=true}
 else if(action==='promo'&&x.promo===undefined&&canOperate(c,'publishing')){
  const error=spend(g,c,'publishing',60000,'promo:'+x.start,x.title+' · 联合首发预热')
  if(error)return error
  x.promo=d;x.cost=60000
 }else return '已经执行过这项操作。'
 c.version++
 return ''
}
export function recordLaunch(c:Company,p:Product,d:number){
 const x=activePlan(c),plan=p.technicalPlan
 if(!x||x.product||x.due<d||p.companyId!==c.id||plan?.deviceId!==x.device||!ventures(c).some(v=>v.id===x.device&&v.console?.released!==undefined&&!v.closed))return
 x.product=p.id;if(p.sourceProjectId)x.project=p.sourceProjectId;x.released=d
 x.roles=['game','hardware']
 if(plan.engine.origin==='own'&&plan.engine.seller===c.id)x.roles.push('engine')
 if(ventures(c).some(v=>v.kind==='platform'&&!v.closed&&v.ready<=d&&v.id===plan.store))x.roles.push('platform')
 if(x.promo!==undefined&&!p.publisher)x.roles.push('publishing')
}
export function lift(x:Launch){
 if(x.released===undefined)return 1
 return 1+(x.roles.includes('engine')?.06:0)+(x.roles.includes('platform')?.08:0)+
 (x.roles.includes('publishing')?Math.min(1,(x.released-x.promo!)/30)*.12:0)+(x.roles.length===5?.08:0)
}
// A recent hit brings its genre into focus in its actual home market.
export function trend(c:Company,d:number){
 const p=c.season?.pulse
 return p&&p.day<d&&d<=p.day+60?p:undefined
}
export function hotHardware(c:Company,w:WorldState,id:string,d:number){
 const p=trend(c,d)
 if(!p)return 1
 return w.products.some(t=>t.status==='active'&&t.genreId===p.genre&&t.launchMarketId===p.market&&t.technicalPlan?.deviceId===id)?1.09:1
}
function scanHits(c:Company,w:WorldState,d:number){
 if(!c.startingMarketId||d%30!==0||d-(c.season?.pulse?.day??-365)<240)return
 const entries=w.products.filter(p=>p.companyId!==c.id&&p.launchMarketId===c.startingMarketId&&p.status==='active'&&d-p.launchDay>=7&&d-p.launchDay<=45&&(p.reviewScore??0)>=70)
 const hit=entries.map(p=>{
  const arcade=!!p.supportedPlatformIds[0]?.startsWith('arcade')
  const sales=p.salesByPeriod.reduce((n,t)=>n+(t.marketId===c.startingMarketId&&t.dayIndex>p.launchDay&&t.dayIndex<=p.launchDay+7?t.grossUnits:0),0)
  return {p,arcade,sales,weight:sales/(arcade?8000:500)}
 }).filter(t=>t.weight>=1).sort((a,b)=>b.weight-a.weight)[0]
 if(hit)book(c).pulse={day:d,genre:hit.p.genreId,name:hit.p.name,market:c.startingMarketId,sales:hit.sales,arcade:hit.arcade}
}
export function seasonReach(c:Company,p:Product,d:number,shop?:string,pub?:string){
 const x=activePlan(c),k=activeIssue(c,d)?.kind
 const joint=x?.product===p.id&&x.released!==undefined&&d>x.released&&d<=x.released+30?lift(x):1
 const match=k==='game'?p.companyId===c.id:k==='platform'?!!shop:k==='publishing'?!!pub&&p.publisher?.owner===c.id:false
 const pulse=trend(c,d)
 const wave=pulse&&p.launchMarketId===pulse.market&&p.genreId===pulse.genre?1.16:1
 return wave*joint*(match&&k?eventEffect(c,k,d,k==='game'?!p.supportedPlatformIds[0]?.startsWith('arcade'):d-p.launchDay>=30):1)
}
function issueDay(w:WorldState,c:Company,d:number){
 const age=d-c.foundingDay,turn=Math.floor(age/120)
 const roll=((w.saveSeed*16807+turn*48271)%2147483647+2147483647)%2147483647
 if(age%120!==15+roll%24)return
 const kinds=c.organization!.businesses.filter(k=>canOperate(c,k))
 if(!kinds.length)return
 const kind=kinds[(turn+Math.floor(w.saveSeed%kinds.length)+kinds.length)%kinds.length]!
 const games=w.products.filter(p=>p.status==='active'&&linked(c,p,kind,d))
 const peers=w.products.filter(p=>p.status==='active'&&p.companyId!==c.id&&d-p.launchDay<30)
 const theme=!!((Math.floor(roll/32)+peers.length+games.length)%2)
 const detail=kind==='engine'?'已发布 '+(c.engineLab?.releases.length??0)+' 版，当前有效授权 '+(c.engineLab?.deals.filter(t=>t.until>d).length??0)+' 份':
 kind==='hardware'?'可售库存 '+ventures(c).filter(v=>v.kind==='hardware'&&!v.closed&&v.ready<=d).reduce((n,v)=>n+v.stock,0)+' 台':
 '关联在售 '+games.length+' 款'+(games.length?' · '+games.at(-1)!.name:'')
 const b=book(c)
 b.issues.unshift({kind,day:d,theme,units:0,paid:0,detail:detail+'。同行近 30 天上市 '+peers.length+' 款。'})
 b.issues=b.issues.slice(0,24)
}
export function settleSeason(w:WorldState,c:Company,d:number){
 if(!allowed(c)||!c.openingScenario)return
 scanHits(c,w,d)
 if(c.season?.issues[0]?.day!==d)issueDay(w,c,d)
 if(activeIssue(c,d)?.kind==='game')for(const p of w.products)if(p.companyId===c.id){
  for(let j=p.salesByPeriod.length-1;j>=0;j--){
   const r=p.salesByPeriod[j]!
   if(r.dayIndex!==d)break
   recordUnits(c,'game',d,r.grossUnits)
  }
 }
 const x=activePlan(c)
 if(x){
  const v=ventures(c).find(v=>v.id===x.device)
  if(x.released!==undefined){
   const p=w.products.find(t=>t.id===x.product)
   if(p&&d>x.released)for(let i=p.salesByPeriod.length-1;i>=0;i--){
    const r=p.salesByPeriod[i]!
    if(r.dayIndex!==d)break
    x.sales+=r.grossUnits;x.gross+=r.grossRevenueCents
   }
   if(d>=x.released+30){x.closed=d;x.reason=x.roles.length===5?'五业联合首发':'部分业务参与首发'}
  }else if(!v||v.closed||d>x.due){x.closed=d;x.reason=!v||v.closed?'主机停产':'未赶上档期，项目继续'}
 }
}
export function recordUnits(c:Company,k:Business,d:number,amount:number){
 const x=activeIssue(c,d)
 if(x?.kind===k)x.units+=amount
}
