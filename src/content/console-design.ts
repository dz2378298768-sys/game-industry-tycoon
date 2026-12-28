import {z} from 'zod'
import {dayIndexToGregorian} from '@domain/value-objects/day-index'
import type {Company} from '@domain/entities/company'
import type {Product} from '@domain/entities/product'
import type {Venture} from './industry-network'
import type {DeviceTarget} from './platform-tech'
import {availablePlatforms} from './queries'
import {defaultMarketShare,platformAvailability,platformInstallBaseUnits,platformMarketShare} from './c1-content'

const level=z.number().int().min(0).max(2)
export const blueprint=z.object({cpu:level,memory:level,graphics:level,media:level,previous:z.string().optional(),backward:z.boolean(),rate:z.number().int().min(0).max(30)})
export type Blueprint=z.infer<typeof blueprint>
export const consoleSchema=blueprint.extend({
 bucket:z.string(),generation:z.number(),performance:z.number(),cost:z.number(),support:z.number(),released:z.number().optional(),automatic:z.boolean(),
 fees:z.number(),copies:z.number(),feedback:z.array(z.object({day:z.number(),company:z.string(),reason:z.string(),accepted:z.boolean()}))
})
export const standard:Blueprint={cpu:1,memory:1,graphics:1,media:0,backward:false,rate:12}
export const medium=['卡带','光盘','高速固态']
export function eraParts(day:number){
 const y=dayIndexToGregorian(day).year
 const n=y<1986?0:y<1993?1:y<2000?2:y<2006?3:y<2013?4:y<2020?5:6
 return {
  cpu:[['8 位','增强 8 位','16 位'],['增强 8 位','16 位','32 位'],['16 位','32 位','64 位'],['32 位','64 位','双核'],['单核','双核','四核'],['四核','八核','高频八核'],['八核','高频八核','异构多核']][n]!,
  memory:[['2 KB','8 KB','32 KB'],['16 KB','64 KB','256 KB'],['512 KB','2 MB','8 MB'],['8 MB','32 MB','128 MB'],['128 MB','512 MB','2 GB'],['2 GB','8 GB','16 GB'],['8 GB','16 GB','32 GB']][n]!,
  graphics:y<1989?['基础像素','精灵图层','多层卷轴']:y<1995?['精灵图层','多层卷轴','早期 3D']:['基础 3D','增强 3D','高性能 3D'],
  media:medium.slice(0,y<1985?1:y<2008?2:3)
 }
}
export function quoteConsole(day:number,b:Blueprint){
 const power=b.cpu+b.memory+b.graphics+b.media
 const lead=[b.cpu,b.memory,b.graphics].filter(x=>x===2).length
 const investment=125000+power*53000+lead*115000+(b.backward?130000:0)
 const cost=4800+power*1150+lead*950+(b.backward?800:0)
 return {investment,cost,days:40+power*6+lead*19+(b.backward?21:0),performance:power+Math.min(b.cpu,b.memory,b.graphics),price:Math.ceil(cost*1.58/100)*100}
}
export function family(day:number){
 return availablePlatforms(day).filter(p=>p.id.startsWith('home_console')&&platformAvailability(p.id,day)>0).sort((a,b)=>b.earliestAvailabilityYear-a.earliestAvailabilityYear)[0]?.id
}
export function consoles(owner:Company|undefined){
 return (owner?.organization?.ventures??[]).filter(v=>v.console&&v.console.released!==undefined)
}
export function asDevice(v:Venture,day:number):DeviceTarget{
 const x=v.console!,year=dayIndexToGregorian(v.start).year
 const flags=['compute','raster','audio',...(x.graphics||x.memory?['sprites']:[]),...(year>=1995||year>=1989&&x.graphics===2&&x.cpu>0&&x.memory>0?['3d']:[]),...(year>=2000&&x.memory?['network']:[])]
 return {id:v.id,ref:v.id,label:v.name+' · 原创主机',bucket:platformAvailability(x.bucket,day)?x.bucket:family(day)??x.bucket,region:v.region,hardware:flags,access:'model',channelId:'console:'+v.id,channelLabel:'主机授权',channelRate:x.rate/100,adaptation:1.18-x.support*.06}
}
export function compatible(v:Venture,device:string,all:Venture[]){
 let cursor:Venture|undefined=v
 for(let i=0;cursor&&i<=all.length;i++){
  if(cursor.id===device)return true
  const prior:string|undefined=cursor.console?.backward?cursor.console.previous:undefined
  cursor=prior?all.find(x=>x.id===prior):undefined
 }
 return false
}
export function audience(all:Venture[],device:string){
 return all.reduce((n,x)=>n+(compatible(x,device,all)?x.users:0),0)
}
export function consoleDemand(v:Venture,day:number,all:Venture[],games:Product[],pipeline=0,upgrade?:import('./innovation').Innovation,exhibit=1,brandFactor=1){
 const x=v.console!,age=Math.max(0,day-(x.released??day))
 const library=games.filter(p=>p.status==='active'&&p.technicalPlan&&compatible(v,p.technicalPlan.deviceId,all))
 const market=asDevice(v,day).bucket
 // No incumbent share in an open region: model a small pioneer market, never a free installed base.
 const share=platformMarketShare(market,v.region,day)||defaultMarketShare(v.region)*.10
 const cap=Math.floor(platformInstallBaseUnits(market,day)*share)
 const other=all.filter(row=>row.region===v.region&&row.id!==v.id&&!row.closed)
 const remaining=Math.max(0,cap-v.users-other.reduce((s,t)=>s+t.users,0))
 const value=(8100+x.performance*2400)*(upgrade?.prototype?.choice===0&&upgrade.prototype.passed!==undefined&&upgrade.prototype.passed<day?1.18:1)/v.price
 const rivals=new Set(games.filter(p=>p.status==='active'&&p.launchMarketId===v.region&&p.supportedPlatformIds.includes(market)&&!p.technicalPlan?.consoleOwner&&day-p.launchDay<=365).map(p=>p.technicalPlan?.deviceId??p.companyId)).size
 const pressure=1+Math.min(6,rivals)*.08/(1+x.support*.2+library.length*.1)
 const catalog=library.reduce((n,p)=>n+Math.max(.2,Math.min(1.6,((p.reviewScore??p.finalQualityScore)-35)/35))*
  (p.launchMarketId===v.region?1:.5)*(.45+.55*Math.pow(.5,Math.max(0,day-p.launchDay)/365)),0)
 const variety=new Set(library.map(p=>p.genreId)).size
 // Early adopters bridge the first developer's minimum installed base. Announcements cannot sustain a machine alone.
 const curiosity=Math.pow(.5,age/34)
 const content=Math.min(1,catalog*.37+variety*.09)
 const anticipation=Math.min(1,pipeline/3)*Math.max(0,1-age/240)
 const pull=Math.min(1,.035+.965*curiosity+.22*anticipation+content)
 const weekly=((12+x.performance*4)*pull+Math.min(70,catalog*8+variety*2))*Math.min(2,Math.max(0,value-.22))*
  Math.max(.09,1-age/1900)/(1+other.length*.3)*Math.min(1.6,.7+Math.sqrt(cap/3000000))
 const demo=upgrade?.path===1&&day>=upgrade.ready&&day-upgrade.ready<180?1+.4*content:1
 const orders=Math.min(remaining,Math.floor(weekly*brandFactor*demo*(1+(exhibit-1)*content)/pressure))
 return {orders,rivals,pipeline,pull,sold:Math.min(v.stock,orders),library:library.length}
}
export function considerConsole(v:Venture,day:number,studio:Company,open:number,all:Venture[],samples=false,bonus=0){
 const x=v.console!
 const roll=Array.from(studio.name).reduce((n,ch)=>(n*31+ch.charCodeAt(0))%997,Math.floor(day/28))%100
 const users=audience(all,v.id)
 const age=day-(x.released??day)
 const score=bonus+(samples?16:0)+Math.min(52,Math.sqrt(users)*1.9)+x.performance*3+10*x.support+12-x.rate*1.7-open*9-Math.max(0,age-900)/30+(studio.startingMarketId===v.region?7:0)
 const accepted=(samples||users>=20)&&roll<Math.min(85,score)
 const reason=accepted?'看好装机与开发条件':!samples&&users<80?'等待更多主机售出':x.rate>18?'授权抽成偏高':open>1?'同期新作竞争激烈':age>1000?'等待换代':'其他设备更符合本作预期'
 return {score,accepted,reason}
}
