import {chronicleSchema} from './chronicle'
import {z} from 'zod'
import type {Company} from '@domain/entities/company'
import type {WorldState} from '@simulation/services/world-state'
import {dayIndexToGregorian,gregorianToDayIndex} from '@domain/value-objects/day-index'
import {businessSchema,type Business} from './organization'
import {ventures} from './industry-network'
import {openingUnits} from './industry-history'
import {unitsOf} from './theme-market'

const integer=z.number().int().nonnegative()
const story=z.object({
 kind:businessSchema,target:z.string(),title:z.string(),hook:z.string(),day:integer,variant:integer,
 reply:z.enum(['local','tour','pass']).optional(),answered:integer.optional(),base:integer.optional(),result:integer.optional()
})
const prize=z.object({kind:businessSchema,year:integer,won:z.boolean(),detail:z.string(),peak:integer.optional()})
export const legacySchema=z.object({
 chronicle:chronicleSchema.optional(),since:integer,letters:z.array(story),reviews:z.array(prize),
 records:z.array(z.object({kind:businessSchema,step:integer,day:integer})),
 reports:z.array(z.object({day:integer,kind:businessSchema,text:z.string()})).optional(),
 pin:z.string().optional(),seen:integer.optional()
})
export type Legacy=z.infer<typeof legacySchema>
export type Letter=z.infer<typeof story>
export const newLegacy=(since:number):Legacy=>({since,letters:[],reviews:[],records:[]})
export const honors={
 game:['年度佳作奖','本年有成交的新作中，至少两家同场，评分达到 7 分并列最高或独占第一。'],
 engine:['幕后技术奖','本年至少两款第三方游戏使用你的授权引擎上市。'],
 hardware:['主机阵容奖','本年至少两家不同的外部工作室为你的原创机发售游戏。'],
 platform:['社群运营奖','同一平台至少两个月既有成交，又达到活跃门槛。卫冕需达到上次获奖峰值的 110%，落选后每年回调一成，门槛在 500 至 76,000 人之间。'],
 publishing:['发行慧眼奖','本年上线的投资或代理项目里，至少两款在年末已收回直接投入。']
} as const
export const ambitions={
 game:['口碑作品','已成交且媒体评分达到 7 分的自制游戏',[1,5,15]],
 engine:['技术足迹','真正使用授权版本发售的第三方作品',[1,6,20]],
 hardware:['主机生态','为原创机发售过游戏的不同外部工作室',[1,4,8]],
 platform:['常青社区','各平台累计达到 500 活跃且有成交的月结次数',[1,12,60]],
 publishing:['金牌发行','收回直接投入的投资与代理项目峰值',[1,8,30]]
} as const
export const themes={
 game:['读者票选特别刊','玩家社团发来挑战书','编辑部紧急征稿'],
 engine:['工作室想看现场演示','工具专栏征集案例','同行邀请技术交流'],
 hardware:['经销商索要展台','社区筹办主机体验日','商店愿意开放橱窗'],
 platform:['玩家发起交流会','俱乐部发起推荐周','老用户想办回访日'],
 publishing:['店主想做联合展销','玩家来信征集试玩','零售渠道邀请路演']
}
export const effects={
 game:['作品曝光','新增成交',360],
 engine:['授权采购估值','新签授权数（含续约）',550],
 hardware:['有游戏支撑的售机需求','新增售机台数',650],
 platform:['本站游戏曝光','新增本站订单',400],
 publishing:['合约作品曝光','新增发行成交',300]
} as const
export const challenge={game:300,engine:1,hardware:150,platform:500,publishing:200}
export const activeDays=60
export const replyDays=120
export const lastDay=(x:Letter)=>x.day+replyDays-1
export function spotlight(c:Company|undefined,k:Business,target:string|undefined,day:number){
 if(!target||!c?.legacy)return 1
 const list=c.legacy.letters
 for(let i=list.length-1;i>=0;i--){
  const x=list[i]!
  if(day-x.day>replyDays+activeDays)break
  if(x.target!==target||x.kind!==k||x.answered===undefined||x.reply==='pass'||day<=x.answered)continue
  if(day<=x.answered+activeDays)return x.reply==='tour'?(x.variant===2&&day-x.answered<=14?1.7:x.variant===2?1.17:1.32):1.10
 }
 return 1
}
const own=(w:WorldState,c:Company)=>w.products.filter(p=>(p.originalStudio??p.companyId)===c.id)
const external=(w:WorldState,c:Company)=>w.products.filter(p=>(p.originalStudio??p.companyId)!==c.id)
const qualified=(a:{active:number;orders:number})=>a.active>=500&&a.orders>0
export function score(w:WorldState,c:Company,k:Business){
 if(k==='game')return own(w,c).filter(p=>(p.reviewScore??0)>=70&&p.salesByPeriod.some(r=>r.grossUnits>0)).length
 if(k==='engine')return external(w,c).filter(p=>p.technicalPlan?.engine.origin==='license'&&p.technicalPlan.engine.seller===c.id).length
 if(k==='hardware')return new Set(external(w,c).filter(p=>p.technicalPlan?.consoleOwner===c.id).map(p=>p.originalStudio??p.companyId)).size
 if(k==='platform')return ventures(c).reduce((a,v)=>a+(v.community?.qualifiedPeriods??v.community?.history.filter(qualified).length??0),0)
 return ventures(c).filter(v=>v.kind==='publishing'&&v.games.length&&v.income>=v.cost).length
}
export function annual(w:WorldState,c:Company,kind:Business,year:number){
 const first=gregorianToDayIndex(year,1,1),next=gregorianToDayIndex(year+1,1,1)
 const during=(day:number)=>day>=first&&day<next
 let won=false,detail=''
 const rows=ventures(c).filter(v=>v.kind===kind)
 if(kind==='game'){
  const entries=w.products.filter(p=>during(p.launchDay)&&p.reviewScore!=null&&p.salesByPeriod.some(r=>during(r.dayIndex)&&r.grossUnits>0)).sort((a,b)=>b.reviewScore!-a.reviewScore!)
  const winner=entries[0],mine=entries.find(p=>(p.originalStudio??p.companyId)===c.id)
  const count=new Set(entries.map(p=>p.originalStudio??p.companyId)).size
  won=!!mine&&count>=2&&mine.reviewScore!>=70&&mine.reviewScore===winner?.reviewScore
  detail=(mine?'《'+mine.name+'》 '+mine.reviewScore!/10+' 分':'无参评新作')+' · '+count+' 家参评'+(winner?' · 最高《'+winner.name+'》 '+winner.reviewScore!/10+' 分':'')
 }else if(kind==='engine'||kind==='hardware'){
  const games=external(w,c).filter(p=>during(p.launchDay)&&(kind==='engine'?p.technicalPlan?.engine.seller===c.id&&p.technicalPlan.engine.origin==='license':p.technicalPlan?.consoleOwner===c.id))
  const studios=new Set(games.map(p=>p.originalStudio??p.companyId))
  won=(kind==='engine'?games.length:studios.size)>=2
  detail=studios.size+' 家外部工作室 · '+games.length+' 款上市'+games.slice(0,2).map(p=>'《'+p.name+'》').join('')
 }else if(kind==='platform'){
  const last=(c.legacy?.reviews??[]).filter(r=>r.kind===kind&&r.year<year&&r.won).at(-1)
  const prior=last?(last.peak??0)*Math.pow(.9,year-last.year-1):0
  const bar=Math.max(500,Math.min(76000,Math.ceil(prior*11/10)))
  const best=rows.map(v=>{
    const periods=v.community?.history.filter(r=>during(r.day)&&r.orders>0)??[]
    return {name:v.name,count:periods.filter(r=>r.active>=bar).length,peak:Math.max(0,...periods.map(r=>r.active))}
  }).sort((a,b)=>b.count-a.count||b.peak-a.peak)[0]
  won=(best?.count??0)>=2
  detail='本届门槛 '+bar+' 人 · '+(best?best.name+' · '+best.count+' 期达标，最高 '+best.peak+' 人':'暂无平台')
  return {kind,year,detail,won,peak:best?.peak??0}
 }else{
  const deals=rows.filter(v=>during(v.ready)&&v.games.length&&v.income>=v.cost)
  won=deals.length>=2
  detail=deals.length+' 款回本 · '+(deals.slice(0,2).map(v=>v.name).join('、')||'尚无达标作品')
 }
 return {kind,year,detail,won}
}
export function measure(w:WorldState,c:Company,x:Letter){
 if(x.kind==='engine')return c.engineLab?.deals.filter(d=>d.snapshot?.deviceId===x.target).length??0
 if(x.kind==='game'){
  const p=w.products.find(p=>p.id===x.target)
  return p?unitsOf(p):0
 }
 return ventures(c).find(v=>v.id===x.target)?.units??0
}
export function valid(w:WorldState,c:Company,x:Letter){
 if(x.kind==='game')return w.products.some(p=>p.id===x.target&&p.companyId===c.id&&p.status==='active')
 if(x.kind==='engine')return !!c.engineLab?.releases.some(r=>r.deviceId===x.target)
 return ventures(c).some(v=>v.id===x.target&&!v.closed)
}
function prospects(w:WorldState,c:Company,k:Business){
 if(k==='game')return own(w,c).filter(p=>p.companyId===c.id&&p.status==='active'&&p.salesByPeriod.some(r=>r.grossUnits)).map(p=>({target:p.id,title:p.name,hook:'作品已经迎来首批付费玩家。'}))
 if(k==='engine')return (c.engineLab?.deals??[]).flatMap(d=>d.snapshot?[{target:d.snapshot.deviceId,title:d.snapshot.label,hook:d.name+' 已签过这个设备的授权，同行开始打听工具的表现。'}]:[])
 return ventures(c).filter(v=>v.kind===k&&!v.closed&&v.units>0&&(k!=='hardware'||v.console)).map(v=>({target:v.id,title:v.name,hook:k==='hardware'?'已有 '+v.units+' 台进入市场。没有在售游戏时，展示不会增加销量。':k==='platform'?'平台已有 '+v.users+' 名活跃用户。空货架无法带来订单。':'代理或投资的作品已有 '+v.units+' 笔成交。合同提前结束时曝光也会停止。'}))
}
// Newspaper stories require evidence. Keep a snapshot even after a contract ends or a store rolls its history.
function headlines(w:WorldState,c:Company,k:Business,day:number){
 const games=w.products.filter(p=>p.launchDay<=day&&p.launchDay>=day-90)
 const firm=(id:string)=>w.companies.find(a=>a.id===id)?.name??'一家同行'
 if(k==='game'){
  const hit=games.find(p=>p.companyId===c.id&&p.openingForecast&&openingUnits(p,1)>p.openingForecast.high)
  if(hit)return '意外热卖 · 《'+hit.name+'》首日成交 '+openingUnits(hit,1)+'，冲破预计上限 '+hit.openingForecast!.high+'。'
  const imitator=games.find(p=>p.companyId!==c.id&&p.inspirationId&&w.products.some(q=>q.id===p.inspirationId&&q.companyId===c.id))
  if(imitator)return '同行跟进 · '+firm(imitator.companyId)+' 把你的设计带进了《'+imitator.name+'》。'
 }
 if(k==='engine'||k==='hardware'){
  const feature=games.find(p=>p.companyId!==c.id&&(p.reviewScore??0)>=75&&(k==='engine'?p.technicalPlan?.engine.origin==='license'&&p.technicalPlan.engine.seller===c.id:p.technicalPlan?.consoleOwner===c.id))
  if(feature)return '口碑突围 · '+firm(feature.companyId)+' 的《'+feature.name+'》拿下 '+feature.reviewScore!/10+' 分，'+(k==='engine'?'背后用的是你的引擎。':'这款游戏登上了你的原创主机。')
 }
 if(k==='platform'){
  for(const v of ventures(c)){
   const [now,previous]=v.community?.history??[]
   if(now&&previous&&now.day>=day-7&&previous.lost>0&&now.returned>now.joined&&now.returned>=50)
     return '老玩家回流 · '+v.name+' 本月有 '+now.returned+' 人重返平台，超过 '+now.joined+' 名新用户。'
  }
 }
 if(k==='publishing'){
  const v=ventures(c).find(x=>x.kind===k&&x.ready<=day&&day-x.ready<90&&x.cost>0&&x.income>=x.cost*3&&x.games.length)
  if(v)return '一匹黑马 · 《'+v.name+'》上线不到 90 天，累计回款已达到直接投入的三倍。'
 }
 return undefined
}
export function settleLegacy(w:WorldState,c:Company,day:number){
 if(!c.organization||c.status!=='active')return
 const log=c.legacy??(c.legacy=newLegacy(day))
 const date=dayIndexToGregorian(day)
 for(const x of log.letters){
  if(x.answered!==undefined&&x.reply!=='pass'&&x.base!==undefined&&x.result===undefined&&day>=x.answered+activeDays)
    {
      x.result=Math.max(0,measure(w,c,x)-x.base)
      if(x.variant===1&&x.result>=challenge[x.kind])c.trust=Math.min(100,(c.trust??50)+1)
    }
 }
 const end=date.month===12&&date.day===31
 if(day%7!==0&&!end)return
 for(const k of c.organization.businesses){
  if(end&&!log.reviews.some(a=>a.year===date.year&&a.kind===k))log.reviews.push(annual(w,c,k,date.year))
  const lastNews=log.reports?.filter(n=>n.kind===k).at(-1)
  if(!lastNews||day-lastNews.day>=91){
   const text=headlines(w,c,k,day)
   if(text)(log.reports??=[]).push({day,kind:k,text})
  }
  const count=score(w,c,k)
  ambitions[k][2].forEach((mark,step)=>{
    if(count>=mark&&!log.records.some(r=>r.kind===k&&r.step===step))log.records.push({kind:k,step,day})
  })
  const previous=log.letters.filter(x=>x.kind===k)
  const last=previous.at(-1)
  if(last&&day-last.day<180)continue
  const items=prospects(w,c,k)
  if(!items.length)continue
  const roll=Math.abs(Math.imul(w.saveSeed^Math.floor(day/7),2654435761)>>>0)
  if(last&&roll%7!==0)continue
  const item=items[(roll>>>8)%items.length]!
  log.letters.push({...item,kind:k,variant:last?(last.variant+1+(roll%2))%3:roll%3,day})
 }
}
