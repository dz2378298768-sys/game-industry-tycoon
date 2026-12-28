import {asDevice,consoles} from './console-design'
import {industry, industryEntity, periodKnownBy} from './industry-reference'
import {availablePlatforms} from './queries'
import {platformAvailability} from './c1-content'
import {dayIndexToGregorian} from '@domain/value-objects/day-index'
import type {Company} from '@domain/entities/company'
import {z} from 'zod'

export const STACK_VERSION=2 as const
export interface Capability {
 id:string; tech:string; feature:string; cost:number; days:number;
 hardware:string; genres:string[]; quality:'gameplay'|'technical'|'art'|'content'|'innovation'
}
export const capabilities:Capability[]=[
 {id:'render_raster',tech:'像素绘制',feature:'丰富的二维画面',cost:85000,days:14,hardware:'raster',genres:['action','shooter','racing','sports','puzzle'],quality:'art'},
 {id:'render_vector',tech:'矢量绘制',feature:'清晰的线框图形',cost:105000,days:16,hardware:'vector',genres:['shooter','simulation','racing'],quality:'art'},
 {id:'sprite_animation',tech:'精灵与动画',feature:'更多角色动作',cost:110000,days:18,hardware:'sprites',genres:['action','sports','fighting','rpg'],quality:'art'},
 {id:'collision_physics',tech:'碰撞与运动',feature:'稳定的物体互动',cost:95000,days:15,hardware:'compute',genres:['action','shooter','racing','sports'],quality:'gameplay'},
 {id:'audio_synthesis',tech:'声音播放',feature:'音乐和音效反馈',cost:75000,days:12,hardware:'audio',genres:['action','adventure','sports','rpg'],quality:'art'},
 {id:'input_mapping',tech:'输入适配',feature:'更灵活的操作',cost:65000,days:11,hardware:'compute',genres:['racing','action','sports','shooter'],quality:'gameplay'},
 {id:'memory_tools',tech:'资源管理',feature:'更稳定的资源载入',cost:100000,days:16,hardware:'compute',genres:['strategy','rpg','simulation','adventure'],quality:'technical'},
 {id:'script_runtime',tech:'内容解释器',feature:'可复用事件与关卡',cost:115000,days:18,hardware:'script',genres:['adventure','strategy','puzzle','rpg','simulation'],quality:'content'},
 {id:'portability',tech:'移植工具链',feature:'复用设备适配工作',cost:125000,days:20,hardware:'computer',genres:['action','strategy','adventure','simulation'],quality:'technical'},
 {id:'render_3d',tech:'实时三维绘制',feature:'三维场景与视角',cost:320000,days:36,hardware:'3d',genres:['action','simulation','racing','shooter'],quality:'innovation'},
 {id:'network_sync',tech:'网络同步',feature:'多人互动状态同步',cost:280000,days:32,hardware:'network',genres:['sports','rpg','shooter','strategy'],quality:'innovation'},
]
export const capability=(id?:string)=>capabilities.find(x=>x.id===id)
const openingEvidence:Record<string,string>={render_vector:'vector',script_runtime:'adventure',portability:'ports',memory_tools:'ports'}
export function capabilityEvidence(id:string){
 const key=openingEvidence[id];if(key)return industry.opening.tech.find(t=>t.id===key)?.label
 if(id==='render_3d')return 'R03 · System 22 三维街机应用参照'
 return undefined
}
export type DeviceTarget={id:string;ref:string;label:string;bucket:string;region:string|null;access:string;hardware:string[];adaptation:number;channelRate:number;channelId:string;channelLabel:string;maker?:string}
const regionKeys:Record<string,string[]>={north_america:['美国','美国市场','US'],japan:['日本','JP'],western_europe:['欧洲','英国','EU','UK'],east_asia:['KR','CN']}
const platformKind=(bucket:string)=>bucket.startsWith('arcade')?'arcade':bucket.startsWith('home_console')||bucket==='handheld_dedicated'?'console':bucket.startsWith('mobile')?'mobile':'computer'

/** Hardware labels are historical references; feature profiles are simulation approximations. */
export function deviceTargets(day:number,market?:string,owner?:Company):DeviceTarget[]{
 const year=dayIndexToGregorian(day).year
 const targets:DeviceTarget[]=[]
 for(const d of industry.devices){
  if(!d.bucket||d.bucket==='pinball'||!periodKnownBy(d.fromDate,day)||platformAvailability(d.bucket,day)<=0||['fixed','kit','trial','other'].includes(d.access))continue
  const kind=platformKind(d.bucket)
  const local=!market||!d.region||(regionKeys[market]??[]).includes(d.region)
  const access=local?d.access:'cooperation'
  const generation=industryEntity(d.ref)?.source_year??(d.localId?1980:year)
  const limitedComputer=['trs80','pet','pc8001'].includes(d.localId??'')
  const flags=['compute','raster',...(!limitedComputer?['audio','sprites']:[]),...(kind==='computer'?['computer','script']:[]),...(generation>=1993&&kind!=='computer' || generation>=1995&&kind==='computer'?['3d']:[]),...(generation>=1996&&kind==='computer'||generation>=2000&&kind!=='arcade'?['network']:[])]
  const service=d.ref==='pl_steam'||d.ref==='pl_appstore'
  targets.push({id:service?'model:device:'+d.ref:d.ref,ref:service?'model:'+d.bucket:d.ref,label:service?(d.ref==='pl_steam'?'兼容个人电脑 · Steam 渠道':'移动设备 · App Store 渠道'):d.label,bucket:d.bucket,region:d.region,access,hardware:flags,adaptation:kind==='arcade'?1:kind==='console'?1.12:d.localId==='trs80'?1.05:d.localId==='pet'?1.18:d.localId==='apple_ii'?1.10:1.08,channelRate:kind==='console'?.08:access==='cooperation'?.06:0,channelId:'channel:'+d.ref+':'+(market??'local'),channelLabel:kind==='console'?'卡带合作发行':access==='cooperation'?'跨区合作渠道':kind==='arcade'?'机台经销与试放':'软件渠道'})
  if(d.localId==='us_arc')targets.push({id:d.ref+':vector',ref:d.ref,label:'美国矢量街机机台',bucket:d.bucket,region:d.region,access,hardware:['compute','vector','audio'],adaptation:1.12,channelRate:access==='cooperation'?.06:0,channelId:'channel:'+d.ref+':vector:'+(market??'local'),channelLabel:'矢量机台经销'})
 }
 // Model later generic equipment as its own explicit simulated target when no
 // researched device remains attached to an active market family.
 for(const p of availablePlatforms(day)){
  if(p.platformType==='pinball'||platformAvailability(p.id,day)<=0||targets.some(t=>t.bucket===p.id))continue
  const kind=platformKind(p.id)
  targets.push({id:'model:'+p.id,ref:'model:'+p.id,label:p.displayNameZh+' · 模拟设备',bucket:p.id,region:null,access:'model',hardware:['compute','raster','audio','sprites',...(kind==='computer'?['computer','script']:[]),...(year>=1993?['3d']:[]),...(year>=1996?['network']:[])],adaptation:1.1,channelRate:0,channelId:'channel:model:'+p.id,channelLabel:'模拟发行渠道'})
 }
 // A verified prototype can be used by the owner's teams before retail shipment.
 if(owner?.season)for(const v of owner.organization?.ventures??[]){
  if(v.console&&v.console.released===undefined&&v.ready<=day&&!v.closed&&owner.season.launches.some(x=>x.device===v.id)){
   const kit=asDevice(v,day)
   targets.push({...kit,label:kit.label+'（内部样机）',maker:owner.id})
  }
 }
 if(owner)for(const v of consoles(owner))if(!v.closed)targets.push({...asDevice(v,day),maker:owner.id})
 return targets.sort((a,b)=>Number(b.access!=='cooperation')-Number(a.access!=='cooperation'))
}
export const targetDevice=(id:string,day:number,market?:string,owner?:Company)=>deviceTargets(day,market,owner).find(x=>x.id===id)
export const defaultDevice=(bucket:string|undefined,day:number,market?:string)=>deviceTargets(day,market).find(x=>x.bucket===bucket)??deviceTargets(day,market)[0]
export const supportedCapabilities=(device:DeviceTarget)=>capabilities.filter(c=>device.hardware.includes(c.hardware))
export const deviceAccessLabel=(d:DeviceTarget)=>d.maker?'自有架构':({software:'软件发行',negotiated:'设备/渠道合作',uncertain:'模拟洽谈渠道',cooperation:'模拟跨区渠道合作',reference:'历史设备渠道',model:'模拟设备渠道'}[d.access]??d.access)

export const engineSnapshotSchema=z.object({
 id:z.string(),label:z.string(),seller:z.string(),version:z.number().int().nonnegative(),
 deviceId:z.string(),capabilities:z.array(z.string()),levels:z.record(z.string(),z.number().int().positive()),
 origin:z.enum(['base','own','license','ai']),licenseId:z.string().optional(),validated:z.array(z.string()).optional()
})
export type EngineSnapshot=z.infer<typeof engineSnapshotSchema>
export const technicalPlanSchema=z.object({
 consoleOwner:z.string().optional(),machineTier:z.number().optional(),serviceTier:z.number().optional(),machine:z.string().optional(),store:z.string().optional(),networkLabel:z.string().optional(),deviceId:z.string(),deviceLabel:z.string(),bucket:z.string(),channelRate:z.number().nonnegative(),presentation:z.enum(['2d','vector','3d']).optional(),ecosystemId:z.string().optional(),adaptation:z.number().positive().optional(),channelId:z.string().optional(),channelLabel:z.string().optional(),
 engine:engineSnapshotSchema,portFrom:z.string().optional()
})
export type TechnicalPlan=z.infer<typeof technicalPlanSchema>
type Release={module:string;deviceId?:string;published:number;strategy?:string}
export function versionSnapshot(c:Company,deviceId:string,revision=c.engineLab?.releases.length??0,origin:'own'|'ai'='own'):EngineSnapshot|undefined{
 if(!revision||!c.engineLab)return undefined
 const levels:Record<string,number>={}
 const validated=new Set<string>()
 for(const release of c.engineLab.releases.slice(0,revision) as Release[]){
  if(release.deviceId===deviceId&&capability(release.module)){
   levels[release.module]=(levels[release.module]??0)+1
   if(release.strategy==='premium')validated.add(release.module)
  }
 }
 if(!Object.keys(levels).length)return undefined
 return {id:c.id+':v'+revision+':'+deviceId,label:c.engineLab.name+' v'+revision,seller:c.id,version:revision,deviceId,capabilities:Object.keys(levels),levels,origin,...(validated.size?{validated:[...validated]}:{})}
}
export function baseSnapshot(c:Company,device:DeviceTarget):EngineSnapshot{
 return {id:'base:'+device.id,label:'项目内基础运行方案',seller:c.id,version:0,deviceId:device.id,capabilities:[],levels:{},origin:'base'}
}
export function engineChoices(c:Company,device:DeviceTarget,day:number):EngineSnapshot[]{
 const own=versionSnapshot(c,device.id)
 const licensed=(c.engineLab?.purchased??[]).filter(x=>x.until>day&&x.snapshot?.deviceId===device.id).flatMap(x=>x.snapshot?[x.snapshot]:[])
 return [baseSnapshot(c,device),...(own?[own]:[]),...licensed]
}
export type Presentation='2d'|'vector'|'3d'
export function presentationChoices(device:DeviceTarget,engine:EngineSnapshot):Presentation[]{
 return [...(device.hardware.includes('raster')?['2d' as const]:[]),...(device.hardware.includes('vector')?['vector' as const]:[]),...(device.hardware.includes('3d')&&engine.capabilities.includes('render_3d')?['3d' as const]:[])]
}
export function technicalPlan(c:Company,device:DeviceTarget,engine:EngineSnapshot,portFrom?:string,presentation?:Presentation):TechnicalPlan{
 return {...(device.maker?{consoleOwner:device.maker}:{}),deviceId:device.id,deviceLabel:device.label,bucket:device.bucket,presentation:presentation??presentationChoices(device,engine)[0]??'2d',ecosystemId:'runtime:'+device.id,channelRate:device.maker===c.id?0:device.channelRate,adaptation:device.adaptation,channelId:device.channelId,channelLabel:device.channelLabel,engine:{...engine,capabilities:[...engine.capabilities],levels:{...engine.levels}},...(portFrom?{portFrom}:{})}
}
export function stackWork(genre:string,plan?:TechnicalPlan):number{
 if(!plan)return 1
 const deviceCost=(plan.adaptation??1)*(1-(plan.serviceTier??0)*.035)
 const relevant=plan.engine.capabilities.filter(id=>capability(id)?.genres.includes(genre)&& (id!=='render_3d'||plan.presentation==='3d'))
 const level=relevant.reduce((n,id)=>n+(plan.engine.levels[id]??1),0)
 const reuse=Math.min(.30,level*.045+(plan.engine.capabilities.includes('portability')?.08:0))
 return Math.max(.65,deviceCost*(1-reuse)*(plan.portFrom ? .67 : 1)*(plan.presentation==='3d'?1.38:1))
}
export function stackQuality(genre:string,plan?:TechnicalPlan):Record<'gameplay'|'technical'|'art'|'content'|'innovation',number>{
 const q={gameplay:0,technical:0,art:0,content:0,innovation:0}
 if(!plan)return q
 q.technical=(plan.machineTier??0)*2
 for(const id of plan.engine.capabilities){
  const cap=capability(id)
  if(cap&&cap.genres.includes(genre)&&(id!=='render_3d'||plan.presentation==='3d'))q[cap.quality]=Math.min(12,q[cap.quality]+3+Math.min(4,plan.engine.levels[id]??1)+(plan.engine.validated?.includes(id)?1:0))
 }
 return q
}
export function requestedCapabilities(genre:string,device:DeviceTarget){
 const supported=supportedCapabilities(device)
 const preferred=supported.filter(c=>c.genres.includes(genre))
 const common=supported.filter(c=>['input_mapping','memory_tools','collision_physics','script_runtime'].includes(c.id))
 return [...new Set([...preferred,...common].map(c=>c.id))]
}

// Model the limited share of active demand reached through early sales channels.
export function stackDistributionReach(day:number,platformId?:string){
 const elapsed=Math.max(0,dayIndexToGregorian(day).year-1980)
 const kind=platformKind(platformId??'arcade_classic')
 const initial=kind==='console'?.085:kind==='computer'?.18:.42
 const growth=kind==='console'||kind==='computer'?.018:.01
 return Math.min(.82,initial+elapsed*growth)
}
