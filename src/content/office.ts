import {toolkitEffect} from './house'
import {valid,lastDay} from './legacy'
import {z} from 'zod'
import type {GameWorld} from '@application/mediators/game-world'
import type {Company} from '@domain/entities/company'
import {businessSchema,departmentPeople,activeDepartments,departmentSpec,businessUnit,canOperate,type Business} from './organization'
import {discoveries,studyQuote,gameplayName} from './company-research'
import {ventures,unitCost,type Order} from './industry-network'
import {enrollment} from './platform-ecosystem'

const amount=z.number().int().min(0).max(Number.MAX_SAFE_INTEGER)
const period=z.object({day:amount,orders:amount,cost:amount,extra:amount,blocked:amount})
const rule=z.object({refill:z.boolean().optional(),blocked:z.string().optional(),periods:z.array(period).max(4).optional(),letters:z.boolean().optional(),renew:z.boolean().optional(),kind:businessSchema,wide:z.boolean(),enabled:z.boolean(),limit:amount,
 next:amount,spent:amount,start:amount,count:amount,total:amount,status:z.string()})
export const officeSchema=z.object({reserve:amount,rules:z.array(rule).max(5),log:z.array(z.object({
 day:amount,kind:businessSchema,text:z.string(),cost:amount,ok:z.boolean()
})).max(40)})
export type Office=z.infer<typeof officeSchema>
export type Plan=Office['rules'][number]
export const cadence=[14,7,5,3,2]
export function interval(c:Company,k:Business){
 const dept=activeDepartments(c).some(d=>departmentSpec(d.type)?.business===k)
 return Math.max(1,(cadence[c.organization?.stage??0]??14)-(dept?1:0)-(businessUnit(c,k)?1:0))
}
export const policies={
 game:[['打磨专长','仅研究有作品经验的玩法，优先省钱。'],['拓展品类','优先研究未做过的品类，优先工期短的方案。']],
 engine:[['维系客户','仅续签到期且不要求折价的客户，按可接受上限报价。'],['拓展客户','向所有可签客户按上限的 85% 报价，含折价客户。']],
 hardware:[['小批补货','库存不足 20 台时补 50 台。'],['铺货抢市','库存不足 80 台时补 100 台。']],
 platform:[['接收入驻','只接受免费入驻申请，优先高分作品。'],['主动招商','优先补齐阵容最少的平台，邀请近期新作，每份最多 $100。']],
 publishing:[['试玩筛选','投资项目先试玩 $180，反响热烈才花 $420 预热。'],['首发优先','投资项目先预热，再试玩。已发行作品首次追加宣传 $240。']]
} as const
type Task={unit?:string|undefined;text:string;cost:number;run:()=>{success:boolean;message?:string|undefined}}
export function propose(g:GameWorld,c:Company,k:Business,wide:boolean,letters=false):Task|string{
 const d=g.calendar.currentDayIndex
 if(letters&&c.organization&&c.organization.stage>=1){
  const i=c.legacy?.letters.findIndex(x=>x.kind===k&&!x.reply&&d<=lastDay(x)&&valid(g.world,c,x))??-1
  if(i>=0)return {cost:0,text:'免费参与 · '+c.legacy!.letters[i]!.title,run:()=>{
   const message=g.answerLetter(i,'local')
   return {success:!message,message}
  }}
 }
 const order=(o:Order,cost:number,text:string):Task=>({
  unit:ventures(c).find(v=>v.id===o.id)?.unitId,text,cost,run:()=>g.industryOrder(o)
 })
 if(k==='game'){
  if(c.research||c.engineLab?.build)return '研发中，完工后再安排'
  const q=discoveries.filter(x=>!c.technologies?.includes(x.id)).map(x=>studyQuote(c,x.id,g.world.products,g.world.employees)!)
   .filter(x=>x.eligible&&(wide||x.prior)).sort((a,b)=>wide?Number(!!a.prior)-Number(!!b.prior)||a.days-b.days:a.cost-b.cost)[0]
  if(!q)return '暂无可研究玩法，尝试新类型或招聘专业人员'
  return {text:'研究 '+gameplayName(q.id),cost:q.cost,run:()=>{
   const u=businessUnit(c,k)
   if(u&&u.spent+q.cost>u.budget)return {success:false,message:'业务单位额度不足'}
   const result=g.startResearch(q.id)
   if(result.success&&u)u.spent+=q.cost
   return result
  }}
 }
 if(k==='engine'){
  if(!c.engineLab?.releases.length)return '先发布一个引擎版本'
  const rank=(x:ReturnType<GameWorld['engineProspects']>[number])=>{
   const fit=toolkitEffect(c,g.world.companies.find(t=>t.id===x.id)?.persona==='indie',x.level,x.fit.length)
   return fit===1?x.cap:x.cap*(fit>1?3:1)*(x.project?1:2)
  }
  const p=g.engineProspects().filter(x=>!x.live&&x.release&&x.focus&&x.cap>=100&&(wide||x.previous&&!x.cautious)).sort((a,b)=>rank(b)-rank(a))[0]
  if(!p)return wide?'暂无匹配客户，检查设备与技术需求':'暂无常规续约机会'
  const fee=Math.max(100,Math.floor(p.cap*(wide?.85:1)/100)*100)
  return {text:(p.previous?'续签 ':'授权 ')+p.name+' · 收入 $'+(fee/100).toLocaleString(),cost:0,run:()=>g.engineAction({kind:'offer',id:p.id,fee})}
 }
 const rows=ventures(c).filter(v=>v.kind===k&&!v.closed)
 if(k==='hardware'){
  const v=rows.filter(x=>d>=x.ready&&(!x.console||x.console.released!==undefined&&!x.console.automatic)&&x.stock<(wide?80:20)&&x.price>=(x.console?.cost??unitCost(x.tier))).sort((a,b)=>a.stock-b.stock)[0]
  if(!v)return '无需补货。跳过未上市、售价低于成本和自带自动补货的机型'
  const batch=wide?100:50
  return order({kind:k,id:v.id,action:'produce',batch},batch*(v.console?.cost??unitCost(v.tier)),v.name+' · 补货 '+batch+' 台')
 }
 if(k==='platform'){
  const live=g.world.products.filter(p=>p.status==='active')
  const size=(id:string)=>live.filter(p=>p.technicalPlan?.store===id||p.storefront?.venture===id&&p.storefront.until>=d).length
  for(const v of rows.filter(x=>x.ready<=d&&x.community).sort((a,b)=>size(a.id)-size(b.id))){
   const free=(id:string)=>v.community!.applications.includes(id)
   const p=live.filter(p=>{
    if(p.companyId===c.id||!wide&&!free(p.id)||p.technicalPlan?.store===v.id)return false
    const offer=enrollment(v,p,d)
    return offer.eligible&&v.price<=offer.limit
   }).sort((a,b)=>wide?b.launchDay-a.launchDay:(b.reviewScore??0)-(a.reviewScore??0))[0]
   if(p)return order({kind:k,id:v.id,action:'invite',target:p.id},free(p.id)?0:10000,v.name+' · 签入《'+p.name+'》')
  }
  return '暂无匹配作品，检查兼容设备及新签抽成'
 }
 for(const v of rows){
  const m=v.mandate
  if(m&&m.launched===undefined){
   if(!m.campaign&&(wide||m.demo===2))return order({kind:k,id:v.id,action:'press'},42000,v.name+' · 发售预热')
   if(!m.demo)return order({kind:k,id:v.id,action:'demo'},18000,v.name+' · 组织试玩')
  }
 }
 if(wide)for(const v of rows){
  const p=g.world.products.find(t=>t.id===v.games[0]&&t.status==='active')
  if(v.ready<=d&&p?.publisher?.venture===v.id&&p.publisher.until>d&&p.publisher.boost<1&&!v.officePromotion)
   return order({kind:k,id:v.id,action:'promote'},24000,v.name+' · 追加宣传')
 }
 return '等待新投资或可推广合约'
}
export function assignment(g:GameWorld,c:Company,k:Business):Task|undefined{
 const d=g.calendar.currentDayIndex
 if(!c.organization||c.organization.stage<2)return
 let vacancy:Task|undefined
 for(const dept of activeDepartments(c)){
  const spec=departmentSpec(dept.type)
  if(spec?.business!==k||c.organization.tasks.some(t=>t.department===dept.id&&!t.cancelled&&(t.finished===undefined||d-t.finished<=180)))continue
  if(departmentPeople(dept).some(id=>!g.world.employees.some(e=>e.companyId===c.id&&e.status==='hired'&&e.id===id))){
   const text=spec.name+' · 人员离职，请重新安排成员'
   vacancy={text,cost:0,run:()=>({success:false,message:text})}
   continue
  }
  return {unit:c.organization.units.find(u=>u.department===dept.id&&u.closed===undefined)?.id??'',text:spec.name+' · '+spec.task,cost:spec.days*2000,run:()=>g.startDepartmentTask(dept.id)}
 }
 return vacancy
}
export function configure(c:Company,day:number,k:Business,wide:boolean,limit:number,reserve:number,enabled:boolean,letters=false,renew=false,refill=false){
 if(!c.organization||!canOperate(c,k)||c.archivedDay!==undefined||!businessSchema.safeParse(k).success||
  ![limit,reserve].every(n=>Number.isSafeInteger(n)&&n>=0)||typeof enabled!=='boolean'||typeof wide!=='boolean')return false
 if(![letters,renew,refill].every(v=>typeof v==="boolean")||refill&&c.organization.stage!==4)return false
 if(letters&&c.organization.stage<1||renew&&c.organization.stage<2)return false
 const o=c.office??(c.office={reserve,rules:[],log:[]})
 o.reserve=reserve
 const old=o.rules.find(r=>r.kind===k)
 if(old)Object.assign(old,{wide,limit,enabled,letters,renew,refill,blocked:undefined,status:enabled?'等待检查':'已暂停'})
 else o.rules.push({kind:k,wide,limit,enabled,letters,renew,refill,next:day+1,start:day+1,spent:0,count:0,total:0,status:enabled?'等待检查':'已暂停'})
 c.version++
 return true
}
// Only a successful delegated order may draw unassigned company funds.
export function allowance(c:Company,k:Business,task:Task){
 if(task.unit==='')return
 return c.organization?.units.find(u=>u.id===task.unit&&u.closed===undefined)??businessUnit(c,k)
}
export function freeCapital(c:Company,cash:number){
 return Math.max(0,cash-(c.organization?.units.reduce((sum,u)=>sum+(u.closed===undefined?Math.max(0,u.budget-u.spent):0),0)??0))
}
export function quarter(r:Plan|undefined,day:number){
 const start=day-day%30
 return (r?.periods??[]).filter(x=>x.day>=start-60&&x.day<=start).reduce((a,x)=>({
  orders:a.orders+x.orders,cost:a.cost+x.cost,extra:a.extra+x.extra,blocked:a.blocked+x.blocked
 }),{orders:0,cost:0,extra:0,blocked:0})
}
export function runOffice(g:GameWorld,c:Company,day:number){
 const office=c.office
 if(!office||!c.isPlayer||!c.organization||c.archivedDay!==undefined)return
 for(const r of office.rules){
  if(day>=r.start+30){r.start+=30*Math.floor((day-r.start)/30);r.spent=0}
  if(!r.enabled||day<r.next)continue
  r.next=day+interval(c,r.kind)
  const periods=r.periods??(r.periods=[])
  const stamp=day-day%30
  if(periods[0]?.day!==stamp){periods.unshift({day:stamp,orders:0,cost:0,extra:0,blocked:0});periods.length=Math.min(4,periods.length)}
  const ledger=periods[0]!
  r.blocked=undefined
  const report=(text:string,ok=false,cost=0)=>{
   if(ok||r.status!==text)office.log=[{kind:r.kind,day,text,ok,cost},...office.log].slice(0,40)
   r.status=text
  }
  const block=(msg:string)=>{ledger.blocked++;r.blocked=msg;report(msg)}
  if(c.status!=='active'||!canOperate(c,r.kind)){block('经营受限，暂停执行');continue}
  const normal=propose(g,c,r.kind,r.wide,r.letters)
  const task=typeof normal==='string'&&r.renew?assignment(g,c,r.kind)??normal:normal
  if(typeof task==='string'){report(task);continue}
  if(task.cost>0&&task.cost+r.spent>r.limit){block('本期额度不足 · '+task.text);continue}
  const cash=task.cost?g.getFinancialOverview()?.availableCashCents??0:0
  if(task.cost>0&&cash-task.cost<office.reserve){block('保留周转金 · '+task.text);continue}
  const u=task.cost?allowance(c,r.kind,task):undefined
  const gap=u?Math.max(0,u.spent+task.cost-u.budget):0
  if(u&&gap){
   if(!r.refill||c.organization.stage!==4){block('单位经费不足 · '+task.text);continue}
   if(gap>freeCapital(c,cash)||!g.assignUnitCapital(u.id,u.budget+gap)){block('未分配资金不足 · '+task.text);continue}
  }
  const result=task.run()
  if(!result.success){
   if(u&&gap)u.budget-=gap
   block(result.message??'条件已变化');continue
  }
  ledger.orders++;ledger.cost+=task.cost;ledger.extra+=gap
  r.spent+=task.cost;r.total+=task.cost;r.count++
  report(task.text+(gap?' · 其中补拨 $'+(gap/100).toLocaleString():''),true,task.cost)
 }
}
