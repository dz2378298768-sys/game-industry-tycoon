import {mandateSchema} from './publishing'
import {communitySchema} from './platform-ecosystem'
import {consoleSchema,type Blueprint} from './console-design'
import {z} from 'zod'
import type {Company} from '@domain/entities/company'
import type {Product} from '@domain/entities/product'
export const sectors=['publishing','platform','hardware'] as const
export type Sector=typeof sectors[number]
export const sectorName={publishing:'游戏发行',platform:'平台运营',hardware:'硬件开发',game:'游戏开发',engine:'引擎开发'}
export const teamName={publishing:'发行签约部',platform:'平台运营部',hardware:'硬件工程部'}
export const isSector=(id?:string):id is Sector=>sectors.some(s=>s===id)
export const ventureSchema=z.object({
 officePromotion:z.boolean().optional(),
 mandate:mandateSchema.optional(),community:communitySchema.optional(),console:consoleSchema.optional(),id:z.string(),kind:z.enum(sectors),name:z.string(),start:z.number(),ready:z.number(),devices:z.array(z.string()),region:z.string(),
 agencyThreshold:z.number().int().positive().optional(),cost:z.number(),income:z.number(),price:z.number(),tier:z.number(),stock:z.number(),units:z.number(),users:z.number(),games:z.array(z.string()),closed:z.number().optional(),
 unitId:z.string().optional(),last:z.string(),lastDay:z.number()
})
export type Venture=z.infer<typeof ventureSchema>
export const dealSchema=z.object({exclusiveUntil:z.number().optional(),owner:z.string(),venture:z.string(),name:z.string(),rate:z.number(),boost:z.number(),from:z.number(),until:z.number()})
export type Deal=z.infer<typeof dealSchema>
export type Order={kind:Sector;design?:Blueprint;region?:string;slot?:number;channel?:number;origin?:string;action:'invest'|'schedule'|'demo'|'press'|'rights'|'partnership'|'community'|'friends'|'badges'|'capacity'|'membership'|'festival'|'outreach'|'exclusive'|'support'|'rate'|'automatic'|'start'|'produce'|'price'|'invite'|'port'|'promote'|'close';id?:string;target?:string;name?:string;tier?:number;price?:number;batch?:number}
export const ventures=(c?:Company|null)=>c?.organization?.ventures??[]
export const delivered=(c:Company,k:string)=>ventures(c).filter(v=>v.kind===k&&v.income>v.cost)
export const qualificationsCount=(c:Company,k:string)=>k==='platform'?Math.max(delivered(c,k).length,...delivered(c,k).map(v=>v.community?.profitable??0)):delivered(c,k).length
export const live=(v:Venture,day:number)=>!v.closed&&day>=v.ready
export const supply=(c:Company,k:Sector,id:string,day:number)=>ventures(c).filter(v=>!v.console&&v.kind===k&&live(v,day)&&v.devices.includes(id)&&(k!=='hardware'||v.units>0))
export const availableDeal=(d:Deal|undefined,day:number)=>d&&d.from<=day&&d.until>=day?d:undefined
export const deviceOf=(p:Product)=>p.technicalPlan?.deviceId??'model:'+p.supportedPlatformIds[0]
export const unitCost=(tier:number)=>[6000,9500,14500][tier]!
export const plans=['入门','标准','旗舰']
export const investment=(k:Sector,t:number)=>({hardware:[95000,240000,480000],platform:[65000,160000,350000],publishing:[30000,85000,180000]})[k][t]!
export const launchDays=(k:Sector,t:number)=>({hardware:28,platform:14,publishing:2})[k]+t*(k==='publishing'?2:7)
export const commission=(tier:number)=>[.16,.23,.3][tier]!
export const dealBoost=(tier:number)=>[.24,.48,.78][tier]!
export function completedTeam(c:Company,k:Sector){
 const d=c.organization?.departments.find(d=>!d.closed&&d.type===k+'_ops')
 return !!d&&!!c.organization?.tasks.some(t=>t.department===d.id&&t.finished!==undefined&&!t.cancelled)
}
export function goal(k:Sector,scenario:string){
 const first={hardware:'研发原创主机或兼容机，量产并销售',platform:'签下兼容游戏，吸引用户并获得本站佣金',publishing:'投资在研项目或代理在售游戏，赚取发行分成'}[k]
 if(k==='platform'&&scenario==='competition')return first+'。累计两期盈利并收回投入。'
 return first+({free:'。自由经营。',competition:'。让两个项目收回投入。',rescue:'。恢复到 $6,000 可用现金。',founder:'。让一个项目收回投入。'}[scenario]??'')
}
