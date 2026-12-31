import {productMarketIds} from './distribution'
import {z} from 'zod'
import {dayIndexToGregorian} from '@domain/value-objects/day-index'
import type {Product} from '@domain/entities/product'
import type {Venture,Order} from './industry-network'
import type {SalesRecord} from '@domain/entities/sales-record'
import {MARKET_PROFILE} from './market-inputs'

export const festivalPool=60000
const count=z.number().int().nonnegative()
const population=z.object({accounts:count,active:count,paid:count})
const period=z.object({day:count,joined:count,returned:count,lost:count,orders:count,fees:count,subscriptions:count,expenses:count,active:count,paid:count})
const empty=()=>({day:0,joined:0,returned:0,lost:0,orders:0,fees:0,subscriptions:0,expenses:0,active:0,paid:0})
export const communitySchema=z.object({
 regions:z.record(z.string(),population),friends:z.boolean(),badges:z.boolean(),forum:count,servers:count,monthly:count,
 campaignUntil:count,campaignBudget:count,recruitedUntil:count,fees:count,subscriptions:count,rebates:count,
 qualifiedPeriods:count.optional(),history:z.array(period),current:period,profitable:count,baseline:z.number(),start:count,peak:count,
 applications:z.array(z.string()),notifications:z.array(z.string())
})
export type Community=z.infer<typeof communitySchema>
export const channelSchema=z.object({id:z.string(),units:count,fee:count,rebate:count,exclusive:z.boolean()})
export function openCommunity(v:Venture,day:number):Community{
 const users=Math.max(0,Math.floor(v.users))
 return {regions:{[v.region]:{accounts:users,active:users,paid:0}},friends:false,badges:false,forum:0,servers:v.tier,monthly:0,
 campaignUntil:0,campaignBudget:0,recruitedUntil:0,fees:0,subscriptions:0,rebates:0,history:[],current:empty(),profitable:0,
 baseline:v.income-v.cost,start:day,peak:users,applications:[],notifications:[]}
}
export function totals(e:Community){
 return Object.values(e.regions).reduce((a,r)=>({accounts:a.accounts+r.accounts,active:a.active+r.active,paid:a.paid+r.paid}),{accounts:0,active:0,paid:0})
}
export const online=(day:number)=>dayIndexToGregorian(day).year>=1995
export const capacity=(e:Community)=>1200*2**e.servers
export const uptime=(e:Community)=>Math.min(1,capacity(e)/Math.max(1,totals(e).active))
export const upkeep=(e:Community)=>totals(e).paid*75+2500+1500*2**e.servers+e.forum*1200+(e.friends?1200:0)+(e.badges?800:0)
export const serviceCost=(e:Community)=>45000*2**e.servers
export const communityCost=(e:Community)=>30000*(1+e.forum)
export function announce(e:Community,text:string){e.notifications=[text,...e.notifications].slice(0,16)}
export function enrollment(v:Venture,p:Product,day:number){
 const e=v.community
 const seller=p.storefront
 const devices=v.devices.includes(p.technicalPlan?.deviceId??'model:'+p.supportedPlatformIds[0])
 const free=!seller||seller.until<day
 const limit=Math.min(25,12+v.tier*4+Math.min(6,Math.floor(v.users/180))+(e?.forum??0))
 const turnover=p.salesByPeriod.filter(r=>r.dayIndex>day-14).reduce((n,r)=>n+r.grossRevenueCents,0)
 const bid=Math.round((35000+turnover*.16)*(1+v.price/100))
 return {devices,free,limit,bid,turnover,eligible:p.status==='active'&&devices&&free}
}
// A store agreement follows a title only onto machines supported by that store.
export function storeCovers(v:Venture,p:Product,platform:string){
 const port=p.portedPlatforms?.find(t=>t.platformId===platform)
 return port?v.devices.includes(port.deviceId):p.technicalPlan?.store===v.id||v.devices.includes(p.technicalPlan?.deviceId??'model:'+platform)
}
export function traffic(v:Venture,p:Product,day:number,market=p.launchMarketId??v.region){
 const e=v.community
 const local=e?.regions[market]?.active??0
 const exclusive=(p.storefront?.exclusiveUntil??-1)>=day||p.technicalPlan?.store===v.id
 const promo=!!e&&day<=e.campaignUntil&&e.campaignBudget>0
 const service=e?uptime(e):1
 const pull=.25+.07*v.tier+.045*(e?.forum??0)+Math.min(.38,Math.log1p(local)*.047)
 const share=exclusive?1:Math.min(.96,(pull+(promo?.18:0))*service)
 const boost=(.06+.045*v.tier+Math.min(.30,local/4000)+(promo?.47:0)+(e?.badges?.05:0)+(e?.friends?.06:0))*service
 return {exclusive,promo,share,reach:exclusive?Math.max(.15,Math.min(1.1,pull*1.65)*service)+boost:1+boost}
}
export function sliceOrders(v:Venture,p:Product,day:number,n:number,price:number,budget:number,market?:string){
 const t=traffic(v,p,day,market)
 const units=Math.round(n*t.share)
 const fee=p.technicalPlan?.store===v.id?0:Math.floor(units*price*(p.storefront?.rate??0))
 const rebate=t.promo?Math.min(budget,Math.floor(units*price*.2)):0
 return {units,id:v.id,fee,rebate,exclusive:t.exclusive}
}
export function platformDecision(o:Order,e:Community,day:number){
 switch(o.action){
  case 'community':if(e.forum<3)return {cost:communityCost(e),message:'社区升级，降低流失并提高开发商接受度。',apply:()=>{e.forum++}};break
  case 'friends':if(e.forum&&!e.friends)return {cost:45000,message:'好友邀请已开启，活跃用户可带来新用户。',apply:()=>{e.friends=true}};break
  case 'badges':if(!e.badges)return {cost:38000,message:'成就收藏已开启，提升回访和留存。',apply:()=>{e.badges=true}};break
  case 'capacity':if(e.servers<7)return {cost:serviceCost(e),message:'服务容量翻倍，维护费将在下个结算日调整。',apply:()=>{e.servers++}};break
  case 'membership':if([0,199,499,999].includes(o.price??-1)&&o.price!==e.monthly)return {cost:0,message:'新定价于下次月结生效，会员可优先获得社区活动和推荐。',apply:()=>{e.monthly=o.price!}};break
  case 'festival':if(day>e.campaignUntil)return {cost:75000,message:'开启 14 天促销，$600 用于补贴，另付 $150 宣传费。',apply:()=>{e.campaignUntil=day+14;e.campaignBudget=festivalPool}};break
  case 'outreach':if(day>e.recruitedUntil)return {cost:25000,message:'推广持续 30 天，目标是吸引本地用户注册。',apply:()=>{e.recruitedUntil=day+30}};break
 }
 return undefined
}
export function tickPlatform(v:Venture,day:number,products:Product[],owner:string,post:(amount:number,reason:string)=>void,tech?:0|1,recordSale?:(p:Product,units:number)=>void){
 const e=v.community??(v.community=openCommunity(v,day))
 const current=e.current
 const content=new Map<string,{titles:number;orders:number;hits:number;genres:Set<string>;quality:number}>()
 const region=(id:string)=>{
  const row=content.get(id)??{titles:0,orders:0,hits:0,genres:new Set<string>(),quality:0}
  content.set(id,row)
  return row
 }
 region(v.region)
 for(const key of Object.keys(e.regions))region(key)
 let orders=0,fees=0
 for(const id of new Set(v.games)){
  const p=products.find(g=>g.id===id)
  if(!p)continue
  const listing=p.storefront
  if(p.status==='active'&&(p.technicalPlan?.store===v.id||listing?.venture===v.id&&listing.until>=day)){
   for(const key of new Set(productMarketIds(p)??[v.region])){
   const local=region(key)
   local.titles++
   local.genres.add(p.genreId)
   local.quality+=Math.max(.2,Math.min(1.25,((p.reviewScore??p.finalQualityScore)-25)/45))
   if((listing?.exclusiveUntil??0)>=day||p.reviewScore&&p.reviewScore>=80)local.hits++
   }
   if(listing?.until===day)announce(e,'《'+p.name+'》合作期满，可重新签约。')
  }
  for(let i=p.salesByPeriod.length-1;i>=0;i--){
   const record:SalesRecord=p.salesByPeriod[i]!
   if(record.dayIndex!==day)break
   const channel=record.channel
   if(channel?.id!==v.id)continue
   recordSale?.(p,channel.units)
   orders+=channel.units;fees+=channel.fee
   region(record.marketId).orders+=channel.units/(record.platformId.startsWith('arcade')?8:1)
   e.campaignBudget-=channel.rebate;e.rebates+=channel.rebate;current.expenses+=channel.rebate
  }
 }
 v.units+=orders;v.income+=fees;e.fees+=fees;current.fees+=fees;current.orders+=orders
 if(orders){v.last='本站成交 '+orders+' 笔，佣金 $'+(fees/100).toFixed(2);v.lastDay=day}
 const quality=uptime(e)
 for(const [market,row] of content){
  const group=e.regions[market]??(e.regions[market]={active:0,accounts:0,paid:0})
  const ceiling=Math.floor((MARKET_PROFILE[market]?.populationMillions??1)*1000000*.02)
  const catalog=Math.sqrt(row.quality)*(.7+.3*row.genres.size/Math.max(1,row.titles))+row.hits*.32
  const campaign=(market===v.region&&e.recruitedUntil>=day?15:0)+(e.campaignUntil>=day&&row.titles&&e.campaignBudget?7:0)
  const referral=e.friends&&row.titles?Math.min(45,group.active*.003):0
  const newUsers=Math.min(Math.max(0,ceiling-group.accounts),Math.floor((campaign+catalog*(1+v.tier*.35)+referral+Math.sqrt(row.orders)*1.7)*quality))
  const dormant=group.accounts-group.active
  const returned=Math.min(dormant,Math.floor(dormant*(tech===0&&row.titles?1.5:1)*Math.min(.045,.003*catalog+(e.badges&&row.titles?.006:0)+(campaign?.012:0))*quality))
  const saturation=1-row.genres.size/Math.max(1,row.titles)
  const churn=(row.titles?.015+saturation*.006:.052)+(1-quality)*.055-e.forum*.002-(e.badges?.002:0)-(e.friends?.001:0)
  const lost=Math.min(group.active,Math.ceil(Math.max(0,group.active-group.paid*.35)*churn*(tech===1&&row.titles?.75:1)))
  group.accounts+=newUsers;group.active+=newUsers+returned-lost
  group.paid=Math.min(group.paid,group.active)
  current.joined+=newUsers;current.returned+=returned;current.lost+=lost
 }
 v.users=totals(e).active;e.peak=Math.max(e.peak,v.users)
 if(day===e.campaignUntil){
  if(e.campaignBudget){post(e.campaignBudget,'未使用促销补贴退回');v.cost-=e.campaignBudget}
  announce(e,'促销结束，实际补贴 $'+((festivalPool-e.campaignBudget)/100).toFixed(2));e.campaignBudget=0
 }
 if((day-e.start+1)%30===0){
  let paid=0
  for(const [market,group] of Object.entries(e.regions)){
   const row=content.get(market)!
   const breadth=Math.min(1,row.genres.size/4)
   const appeal=Math.min(1,row.quality/Math.max(1,row.titles))
   const value=(.018+.007*e.forum+(e.friends?.006:0)+(e.badges?.006:0)+.032*breadth)*appeal
   const elasticity=1.55-Math.min(.68,.08*row.genres.size+.04*row.hits+.03*e.forum)
   group.paid=e.monthly&&row.titles?Math.floor(group.active*quality*value*(199/e.monthly)**elasticity):0
   paid+=group.paid
  }
  const subs=paid*e.monthly,cost=upkeep(e)
  if(subs)post(subs,'会员订阅 · '+paid+' 人')
  post(-cost,'平台服务维护')
  e.subscriptions+=subs;v.income+=subs;v.cost+=cost;current.expenses+=cost
  current.day=day;current.active=v.users;current.paid=paid;current.subscriptions=subs
  if(v.income-v.cost+e.campaignBudget>e.baseline&&current.orders>0)e.profitable++
  e.baseline=v.income-v.cost+e.campaignBudget
  e.qualifiedPeriods=(e.qualifiedPeriods??e.history.filter(h=>h.active>=500&&h.orders>0).length)+(current.active>=500&&current.orders>0?1:0)
  e.history=[{...current},...e.history].slice(0,24);e.current=empty()
  if(quality<.85)announce(e,'服务拥堵，部分用户流失。可提升服务容量。')
 }
 if((day-e.start)%14===0){
  const prospects=products.filter(p=>p.companyId!==owner&&p.status==='active'&&(!p.storefront||p.storefront.until<day)&&v.devices.includes(p.technicalPlan?.deviceId??'model:'+p.supportedPlatformIds[0]))
  const before=e.applications
  e.applications=prospects.filter(p=>v.users>=80&&v.price<=enrollment(v,p,day).limit).slice(-4).map(p=>p.id)
  if(e.applications.some(id=>!before.includes(id)))announce(e,'有开发商主动申请入驻，请在招商页查看。')
 }
}
