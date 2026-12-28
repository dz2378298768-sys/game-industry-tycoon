import { z } from 'zod'
import type { Company } from '@domain/entities/company'
import {capability,engineSnapshotSchema,STACK_VERSION} from './platform-tech'
import { discoveries, discovery } from './company-research'

const day = z.number().int().nonnegative()
const component = z.string().refine(id => !!discovery(id)||!!capability(id))
const strategySchema=z.enum(['balanced','premium','accessible','portability'])
const version = z.object({ module:component, deviceId:z.string().optional(), started:day, finish:day, cost:day, strategy:strategySchema.optional(),unitId:z.string().optional() })
export const engineSchema = z.object({
  improvementCost:day.optional(),founder:z.boolean(), name:z.string().min(1).max(32),
  releases:z.array(version.extend({published:day})),
  build:version.optional(),
  deals:z.array(z.object({buyer:z.string(), integration:z.boolean().optional(), name:z.string(), start:day, until:day, version:day, fee:day, focus:component, snapshot:engineSnapshotSchema.optional(),unitId:z.string().optional()})),
  purchased:z.array(z.object({seller:z.string(),name:z.string(),start:day,until:day,fee:day,focus:component,snapshot:engineSnapshotSchema.optional()})),
  feedback:z.string(),
  strategy:strategySchema.optional(),
  decisions:z.array(z.object({buyer:z.string(),day,reason:z.string(),fee:day})).optional()
})
export type EngineLab = z.infer<typeof engineSchema>
export const newLab=(company:string,founder=false):EngineLab=>({
  founder,name:company.slice(0,20)+' Core',releases:[],deals:[],purchased:[],feedback:''
})
export const term=120
export type EngineStrategy=NonNullable<EngineLab['strategy']>
export const engineStrategies=[
  {id:'balanced',name:'均衡经营',description:'维持标准研发投入与授权价值。',cost:1,days:1,value:1},
  {id:'premium',name:'技术领先',description:'投入更多验证与优化，高等级能力的授权价值更高。',cost:1.22,days:1.15,value:1.15},
  {id:'accessible',name:'普及工具',description:'压缩交付周期，以更低报价覆盖更多中小团队。',cost:.85,days:.85,value:.82},
  {id:'portability',name:'兼容与移植',description:'集中复用已掌握的技术，第二种设备的研发更快。',cost:1,days:1,value:1}
] as const
export const engineStrategy=(lab?:EngineLab)=>engineStrategies.find(s=>s.id===lab?.strategy)??engineStrategies[0]
export function engineResearchStaff(lab:EngineLab|undefined,staff:number,day:number){
  const occupied=lab?.deals.filter(d=>d.integration&&d.until>day).length??0
  return Math.max(0,staff-occupied/3)
}
// Offer is in whole dollars. A zero offer means there is no affordable contract.
export const suggestedOffer=(cap:number)=>Math.min(Math.floor(cap/100),Math.max(1,Math.floor(cap*0.85/100)))
export const ownModules=(lab?:EngineLab,v=lab?.releases.length??0)=>[...new Set(lab?.releases.slice(0,v).map(x=>x.module)??[])]
export const engineTools=(c:Company,day:number)=>c.stackVersion===STACK_VERSION?[...(c.technologies??[])]:[...new Set([...(c.technologies??[]),...ownModules(c.engineLab),
  ...(c.engineLab?.purchased.filter(x=>day<x.until).map(x=>x.focus)??[])])]
export function engineering(c:Company,id:string,staff:number,deviceId?:string){
  const d=(capability(id)??discovery(id))!
  const level=(c.engineLab?.releases.filter(x=>x.module===id&&(!deviceId||x.deviceId===deviceId)).length??0)+1
  const known=c.technicalKnowledge?.includes(id)||c.technologies?.includes(id)||c.engineLab?.releases.some(r=>r.module===id)
  const strategy=engineStrategy(c.engineLab)
  const reuse=strategy.id==='portability'&&known&&level===1?.75:1
  const cost=Math.round((d.cost*(known?0.55:1)+15000)*(1+0.18*(level-1))*strategy.cost*reuse)
  const days=Math.max(4,Math.ceil((d.days+(level-1)*2)*(known?0.7:1)*strategy.days*reuse/(1+Math.min(5,staff)*0.12)))
  return {cost,days,level}
}
export const marketTool=(c:Company)=>c.technologies?.at(-1)??(c.persona==='indie'?'puzzle':c.persona==='genre_specialist'?'racing':'action')
export const marketRate=(id:string)=>Math.round((capability(id)??discovery(id))!.cost*0.65)
export function buyerProfile(c:Company,lab:EngineLab,day:number,genre?:string){
  const previous=lab.deals.filter(x=>x.buyer===c.id).at(-1)
  const live=previous&&day<previous.until?previous:undefined
  const key=c.persona==='indie'?0:c.persona==='genre_specialist'?1:2
  const base=['action','shooter','adventure'][key]!
  const round=Math.floor((day-c.foundingDay)/term)
  const target=discovery(genre)?.id??base
  const alt=discoveries[(key+3+round)%discoveries.length]!.id
  const needs=[...new Set([target,base,alt])]
  const provided=ownModules(lab)
  const fit=needs.filter(x=>provided.includes(x))
  const focus=fit.find(x=>!c.technologies?.includes(x))??fit[0]
  const level=lab.releases.filter(x=>x.module===focus).length
  // A studio licenses the whole release. Secondary tools add less value than the primary one.
  const secondaryUpgrades=fit.filter(x=>x!==focus).reduce((sum,x)=>
    sum+Math.max(0,lab.releases.filter(r=>r.module===x).length-1),0)
  const cap=focus?Math.round(([105000,160000,220000][key]!+(focus===target?45000:0)+
    (fit.length-1)*75000+Math.min(5,level-1)*80000+secondaryUpgrades*30000)*(c.technologies?.includes(focus)?0.6:1)):0
  return {live,previous,needs,focus,cap,fit,level,target}
}
export function labTotals(lab:EngineLab){
  const earned=lab.deals.reduce((s,d)=>s+d.fee,0)
  const spent=(lab.improvementCost??0)+lab.releases.reduce((s,d)=>s+d.cost,lab.build?.cost??0)
  return {earned,spent,net:earned-spent}
}
