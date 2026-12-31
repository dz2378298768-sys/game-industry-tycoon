import {tradeUnit} from './audience-economy'
import {z} from 'zod'
import type {Company} from '@domain/entities/company'
import type {Product} from '@domain/entities/product'
import type {WorldState} from '@simulation/services/world-state'
import {businessSchema,canOperate,type Business} from './organization'
import {ventures,unitCost,type Venture} from './industry-network'

const n=z.number().int().nonnegative()
const path=n.max(2)
const promise=z.object({kind:businessSchema,choice:path})
const launch=promise.extend({key:z.string(),title:z.string(),start:n,standing:n.max(5),opened:n.optional(),buyers:z.array(z.string()).optional(),contracts:z.array(z.string()).optional(),until:n.optional(),met:z.boolean().optional(),amount:n.optional(),fit:z.boolean().optional()})
export const houseSchema=z.object({plans:z.array(promise).max(5),history:z.array(launch)})
export type House=z.infer<typeof houseSchema>
type Work=House['history'][number]
export const paths={
 game:[['探索叙事','冒险或模拟，至少两项进阶玩法','探索派'],['街机手感','动作、赛车或射击，至多一项进阶玩法','挑战派'],['系列革新','续作改变至少一项玩法，避免照搬','系列老玩家']],
 engine:[['独立工具箱','服务独立团队','独立开发者'],['深度优化','客户所需的主能力至少二级','技术团队'],['全能套件','覆盖客户至少两项需求','综合工作室']],
 hardware:[['大众普及','售价不超过成本的 1.6 倍','价格敏感玩家'],['性能旗舰','高配兼容机或任一核心部件满级的原创机，售价超过成本的 1.6 倍','性能玩家'],['世代传承','原创主机向下兼容上一代','老主机玩家']],
 platform:[['精品独占','独占期内的作品','独占玩家'],['口碑精选','媒体评分达到 7 分','口碑玩家'],['怀旧馆','上市满 90 天的老作品','怀旧玩家']],
 publishing:[['发掘新秀','独立团队开发的作品','独立游戏爱好者'],['首发制作','发售前投资并组织试玩','尝鲜玩家'],['长线发行','代理上市满 30 天的作品','长销受众']]
} as const
export const target={game:300,engine:1,hardware:25,platform:100,publishing:100}
export const measure={game:'成交',engine:'采用项目',hardware:'售出设备',platform:'本站成交',publishing:'代理成交'}
export const planFor=(c:Company,k:Business)=>c.house?.plans.find(t=>t.kind===k)?.choice
export function setPath(c:Company,k:Business,i:number|undefined){
 if(!c.isPlayer||c.archivedDay!==undefined||c.status!=='active'||!canOperate(c,k)||i!==undefined&&!path.safeParse(i).success)return false
 const book:House=c.house??(c.house={plans:[],history:[]})
 book.plans=book.plans.filter(p=>p.kind!==k)
 if(i!==undefined)book.plans.push({kind:k,choice:i})
 c.version++
 return true
}
export function reputation(c:Company,k:Business,i:number){
 let level=0
 for(const w of c.house?.history??[])if(w.kind===k&&w.choice===i&&w.met!==undefined)level=Math.max(0,Math.min(5,level+(w.met?1:-1)))
 return level
}
export function adopt(c:Company,v:Venture,d:number){
 if((v.kind!=='hardware'&&v.kind!=='platform')||!ventures(c).includes(v)||v.closed!==undefined||d<v.ready||v.console&&v.console.released===undefined||workOf(c,v.kind,v.id)||planFor(c,v.kind)===undefined||!canOperate(c,v.kind)||c.status!=='active'||c.archivedDay!==undefined)return false
 stamp(c,v.kind,v.id,v.name,d)
 workOf(c,v.kind,v.id)!.opened=d
 c.version++
 return true
}
export function stamp(c:Company,k:Business,key:string,title:string,start:number){
 const i=planFor(c,k)
 if(i===undefined||c.house!.history.some(x=>x.kind===k&&x.key===key))return
 c.house!.history.push({kind:k,key,title,start,choice:i,standing:reputation(c,k,i)})
}
export function workOf(c:Company,k:Business,key?:string){
 const list=c.house?.history
 if(list&&key)for(let j=list.length-1;j>=0;j--){
  const t=list[j]!
  if(t.kind===k&&t.key===key)return t
 }
 return undefined
}
export function effectOf(w:Work|undefined,fit:boolean){
 return !w?1:fit?1.08+.03*w.standing:.94-.01*w.standing
}
export function gameFit(p:Product,i:number,parent?:Product){
 const depth=p.designOptionIds?.filter(x=>x.endsWith('-advanced')).length??0
 return i===0?['adventure','simulation'].includes(p.genreId)&&depth>=2:i===1?['action','racing','shooter'].includes(p.genreId)&&depth<=1:
 !!parent&&p.predecessorProductId===parent.id&&!!p.designOptionIds?.some((id,j)=>id!==parent.designOptionIds?.[j])
}
export function machineFit(v:Venture,i:number){
 const x=v.console
 const expensive=v.price>1.6*(x?.cost??unitCost(v.tier))
 return i===0?!expensive:i===1?expensive&&(x?Math.max(x.cpu,x.memory,x.graphics)===2:v.tier===2):!!(x?.backward&&x.previous)
}
export function machineEffect(c:Company,v:Venture){
 const w=workOf(c,'hardware',v.id)
 return w?effectOf(w,machineFit(v,w.choice)):1
}
export function toolkitEffect(c:Company,indie:boolean,level:number,fit:number){
 const w=workOf(c,'engine',String(c.engineLab?.releases.length))
 return w?effectOf(w,w.choice===0?indie:w.choice===1?level>=2:fit>=2):1
}
function outletFit(p:Product,v:Venture,i:number,d:number,world:WorldState){
 if(v.kind==='platform')return i===0?p.storefront?.venture===v.id&&(p.storefront.exclusiveUntil??-1)>=d:i===1?(p.reviewScore??0)>=70:d-p.launchDay>=90
 return i===0?world.companies.find(t=>t.id===(v.mandate?.studio??p.originalStudio??p.companyId))?.persona==='indie':i===1?!!v.mandate?.demo:v.start-p.launchDay>=30
}
export function houseReach(c:Company,p:Product,d:number,world:WorldState,shop?:string,pub?:string){
 const game=p.companyId===c.id?workOf(c,'game',p.id):undefined
 let factor=game?effectOf(game,gameFit(p,game.choice,world.products.find(t=>t.id===p.predecessorProductId))):1
 for(const k of ['platform','publishing'] as const){
  const w=workOf(c,k,k==='platform'?shop:pub)
  if(!w)continue
  const v=ventures(c).find(t=>t.id===w.key)
  if(v)factor*=effectOf(w,outletFit(p,v,w.choice,d,world))
 }
 return Math.min(1.32,Math.max(.8,factor))
}
export function followContract(c:Company,buyer:string,id:string,start:number,until:number,fit:boolean){
 const w=workOf(c,'engine',String(c.engineLab?.releases.length))
 if(!w||w.met!==undefined||!fit||start>=w.start+90)return
 const buyers=w.buyers??(w.buyers=[])
 if(!buyers.includes(buyer))buyers.push(buyer)
 const contracts=w.contracts??(w.contracts=[])
 if(!contracts.includes(id))contracts.push(id)
 w.until=Math.max(w.until??w.start+90,until)
}
export function feedback(w:Work,c:Company,world:WorldState,d:number){
 const i=w.choice
 if(w.kind==='game'){
  const p=world.products.find(t=>t.id===w.key)
  const amount=p?.salesByPeriod.reduce((n,r)=>n+(r.dayIndex>w.start&&r.dayIndex<=d&&tradeUnit(r.platformId)===tradeUnit(p.supportedPlatformIds[0]??'')?r.grossUnits:0),0)??0
  return {amount,fit:!!p&&gameFit(p,i,world.products.find(t=>t.id===p.predecessorProductId))&&(p.reviewScore??0)>=60}
 }
 if(w.kind==='engine'){
  const projects=world.projects.filter(p=>p.phase!=='CANCELLED'&&p.createdAt>=w.start&&p.createdAt<=d&&p.technicalPlan?.engine.origin==='license'&&p.technicalPlan.engine.seller===c.id&&String(p.technicalPlan.engine.version)===w.key)
  const amount=projects.filter(p=>w.contracts?.includes(p.technicalPlan!.engine.id)).length
  return {amount,fit:amount>0}
 }
 return {amount:w.amount??0,fit:(w.amount??0)>0}
}
export function sold(c:Company,v:Venture,amount:number,p?:Product,d?:number,world?:WorldState){
 const w=workOf(c,v.kind,v.id)
 if(!w||w.met!==undefined||amount<=0)return
 if(v.kind==='hardware'?machineFit(v,w.choice):p&&world&&d!==undefined&&outletFit(p,v,w.choice,d,world))
   w.amount=(w.amount??0)+amount
}
export function assess(c:Company,world:WorldState,d:number){
 for(const w of c.house?.history??[]){
  if(w.met!==undefined){
   if((w.kind==='platform'||w.kind==='hardware')&&d===w.start+365){
    const v=ventures(c).find(t=>t.id===w.key)
    const choice=planFor(c,w.kind)??w.choice
    if(v&&v.closed===undefined)c.house!.history.push({kind:w.kind,choice,key:w.key,title:v.name,start:d,opened:d,standing:reputation(c,w.kind,choice)})
   }
   continue
  }
  if(w.kind!=='engine'&&w.kind!=='game'){
   const v=ventures(c).find(t=>t.id===w.key)
   if(!v||v.closed!==undefined){w.met=false;w.fit=false;w.amount??=0;continue}
   const start=v.mandate?v.mandate.launched:v.console?v.console.released:v.ready
   if(start===undefined)continue
   w.start=w.opened??start
  }
  if(d<(w.until??w.start+90))continue
  const {fit,amount}=feedback(w,c,world,d)
  w.amount=amount;w.fit=fit;w.met=fit&&amount>=target[w.kind]
 }
}
