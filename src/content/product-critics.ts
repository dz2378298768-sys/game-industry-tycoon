import {recentOriginals} from './series-history'
import {sceneFit,board,challengeFor} from './storyboard'
import type {Product} from '@domain/entities/product'
import {getConsumerSegment,yearOfDay} from './queries'
import {discovery} from './company-research'
import {appeal,pairs} from './creative-direction'
import {RELEASE_DESIGNS,DESIGN_SLOTS} from './release-design'
import {referencePriceCents} from './c1-content'

const bound=(v:number)=>Math.max(0,Math.min(100,Math.round(v)))
const dimensions=['玩法','设计','创新','内容','技术','时代'] as const
const editors=[
 {name:'街角游戏报',since:1970,weights:[4,3,2,1,2,1]},
 {name:'娱乐机械志',since:1970,weights:[1,1,1,2,5,4]},
 {name:'玩家手册',since:1972,weights:[2,3,1,5,1,2]},
 {name:'新游实验室',since:1980,weights:[2,1,6,1,1,3]},
]
export type PressArchive={values:number[];peerCount:number;bar:number;reviews:{paper:string;score:number;line:string}[]}
export function labelsFor(genre:string,options:readonly string[]=[]){
 const design=RELEASE_DESIGNS[genre]
 return DESIGN_SLOTS.map((slot,i)=>design?.[slot][options[i]?.endsWith('advanced')?1:0]??'基础玩法')
}
export function judge(g:Product,products:Product[]):PressArchive{
 const q=g.qualityProfile
 const choices=g.designOptionIds??[]
 const [core,structure,focus,extra]=labelsFor(g.genreId,choices)
 const tech=discovery(g.techId)
 const peers=products.filter(p=>p.launchDay<g.launchDay && g.launchDay-p.launchDay<=730 && p.genreId===g.genreId)
 const grade=(p:Product)=>(p.qualityProfile.gameplay+p.qualityProfile.content+p.qualityProfile.art+p.qualityProfile.technical+p.qualityProfile.innovation)/5
 const bar=Math.round((3*60+peers.reduce((s,p)=>s+grade(p),0))/(3+peers.length))
 const [prior,older]=recentOriginals(products,g.predecessorProductId,g.id,g.launchDay)
 const previousContent=prior?.genreId===g.genreId?prior?.press?.values[3]:undefined
 const copies=peers.filter(p=>p.id!==prior?.id&&p.id!==older?.id&&p.techId===g.techId && p.designOptionIds?.join()===choices.join()).length
 const novel=bound(q.innovation+(tech?6:0)-Math.min(24,copies*6))
 const design=bound(.5*(q.gameplay+q.content)+(g.reception?.fit??0)-Math.max(0,Math.abs(q.gameplay-q.content)-8)*.45)
 const techQuality=bound((q.art+q.technical+g.finalQualityScore)/3-g.defectLevel*.55)
 const era=bound(65+(grade(g)-bar)*1.65)
 const values=[bound(q.gameplay),design,novel,bound(q.content),techQuality,era]
 const lines=[
   '「'+core+'」的'+focus+'表现'+(values[0]!>=70?'相当出色。':'还有打磨空间。'),
   '「'+structure+'」与「'+core+'」'+(design>=70?'搭配得很自然。':'之间的衔接还可以更紧凑。'),
   copies?'近期已有相同的玩法组合，新鲜感有所减弱。':tech?'「'+tech.feature+'」给这类作品带来了变化。':extra!=='无'?'「'+extra+'」让玩法多了一层变化。':'没有额外机制，胜在直接，新意有限。',
   previousContent!=null?'「'+structure+'」'+(q.content>previousContent?'比上作更丰富':q.content===previousContent?'的内容丰富度与上作相当':'的内容丰富度低于上作')+(q.content>=72?'，足以支撑反复游玩。':'，长玩仍缺变化。'):'「'+structure+'」的内容'+(q.content>=72?'足够支撑反复游玩。':'变化稍少，多玩几轮就熟悉了。'),
   g.defectLevel>=12?'测试遗留的问题拖累了技术表现。':techQuality>=72?'画面和运行表现让人印象深刻。':'运行表现尚可，视听呈现还有提升空间。',
   !peers.length?'近期缺少同类作品，以基础标准评判。':grade(g)>=bar?'制作水准超过同期同类基准。':'同期已有制作更成熟的同类作品。'
 ]
 const reviews=editors.filter(e=>e.since<=yearOfDay(g.launchDay)).map(e=>{
   const total=e.weights.reduce((a,b)=>a+b,0)
   const result=values.reduce((s,v,i)=>s+v*e.weights[i]!,0)/total
   const strongest=e.weights.indexOf(Math.max(...e.weights))
   const second=values.map((v,i)=>i===strongest?-1:Math.abs(v-70)*e.weights[i]!)
   const other=second.indexOf(Math.max(...second))
   return {paper:e.name,score:bound(result+(result-67)*.55),line:lines[strongest]!+' '+lines[other]!}
 })
 return {values,peerCount:peers.length,bar,reviews}
}
export function publishReview(g:Product,all:Product[]){
 const prior=all.find(p=>p.id===g.predecessorProductId)
 if(g.sceneVersion===2&&prior){
   g.referenceScope={market:prior.launchMarketId??'',device:prior.technicalPlan?.deviceId??prior.supportedPlatformIds[0]??''}
 }
 if(g.sceneVersion===2&&prior?.sceneVersion===2&&prior.genreId===g.genreId&&prior.themeId===g.themeId&&prior.designOptionIds?.length===4)g.comparisonDesign=[...prior.designOptionIds]
 g.originalStudio=g.companyId
 g.press=judge(g,all)
 g.reviewScore=Math.round(g.press.reviews.reduce((s,x)=>s+x.score,0)/g.press.reviews.length)
 g.brandImpact=0
}
export const reviewAxes=dimensions

export function preference(g:Product,id:string,slot?:number){
 const active=g.designOptionIds??[]
 const other=g.comparisonDesign
 const changed=other?active.flatMap((v,i)=>v!==other[i]?[i]:[]):[]
 const single=slot??(changed.length===1?changed[0]:undefined)
 const index=single??0
 const alt=active.map((v,i)=>i!==index?v:v.replace(/(basic|advanced)$/,v.endsWith('basic')?'advanced':'basic'))
 const before=slot!=null?alt:other??alt
 const topic=labelsFor(g.genreId,active)
 const old=labelsFor(g.genreId,before)
 const label=(v:string[],i:number)=>v[i]==='无'?'关闭'+RELEASE_DESIGNS[g.genreId]?.innovation[1]:v[i]
 const score=(a:string[])=>appeal(g.genreId,id,a)+sceneFit(g.themeId,id,a)
 const delta=score(active)-score(before)
 const direction=delta>=.029999?1:delta<=-.029999?-1:0
 const current=changed.length>1&&slot==null?'「'+changed.map(i=>label(topic,i)).join('＋')+'」组合':'「'+label(topic,index)+'」'
 const previous=changed.length>1&&slot==null?'原组合':'「'+label(old,index)+'」'
 const pair=pairs[g.genreId]
 const combo=pair&&active[pair[0]]?.endsWith('advanced')&&active[pair[1]]?.endsWith('advanced')&&
   (slot!=null?[slot]:changed.length?changed:[0]).some(i=>i===pair[0]||i===pair[1])
 const message=slot==null&&other&&!changed.length?'沿用上作玩法，没有新改动可比较。':
   !other&&g.predecessorProductId&&slot==null?'前作缺少同题材的可比记录，仅看本作口碑。':
   !direction?current+'与'+previous+'的偏好接近。':
   (direction>0?'更喜欢'+current:'更偏爱'+previous+'，'+current+'吸引力较弱')+(combo?'，'+(direction>0?pair[3]:pair[4]):'')+'。'
 const ref=g.referenceScope
 const moved=ref&&(ref.market!==g.launchMarketId||ref.device!==(g.technicalPlan?.deviceId??g.supportedPlatformIds[0]))
 const extra=challengeFor(g.themeId,active)
 const challenge=extra&&slot==null&&(!other||changed.some(i=>i===3||i===extra[0]))?' 本作要'+extra[1]+'。':''
 const context=moved?'市场或设备已变，仅推演本次买家偏好。':g.predecessorProductId&&!ref?'仅按本作买家偏好推演。':''
 return {direction,message:context+message+challenge,changed}
}
export function launchView(g:Product,day:number){
 const period=day-g.launchDay>=7?7:1
 const sample=g.launchSamples?.[period]
 if(g.sceneVersion!==2)return g
 return {...g,tradedByScope:sample??{}}
}

/** Only realized paid transactions contribute to the simulated audience sample. */
export function responseGroups(g:Product){
 if(!g.press)return []
 return Object.entries(g.tradedByScope??{}).flatMap(([key,count])=>{
   if(count<=0)return []
   const [,platform='',id='']=key.split(':')
   const effect=sceneFit(g.sceneVersion?g.themeId:undefined,id,g.designOptionIds)
   const fit=appeal(g.genreId,id,g.designOptionIds)+effect
   const premium=(g.platformPricesCents?.[platform]??g.launchPriceCents??0)/Math.max(1,referencePriceCents(g.genreId,platform,id))-1
   const experience=g.press!.values
   const satisfaction=bound(.32*experience[0]!+.2*experience[1]!+.18*experience[3]!+.15*experience[4]!+.15*experience[2]!+
     48*(fit-.5)-Math.max(-5,premium*20)-(g.sceneVersion===2?0:g.reception?.repeat??0)-g.defectLevel*.4)
   const name=getConsumerSegment(id)?.displayNameZh??'其他受众'
   const options=g.designOptionIds??[]
   if(g.sceneVersion===2){
     const view=preference(g,id)
     const comment=(count<30?'样本少，暂不判断玩法偏好。':view.message)+(premium>.3?' 价格偏高，买家对内容要求更高。':'')
     return [{key,name,id,count,satisfaction,comment}]
   }
   const basic=options.map(x=>x.replace('advanced','basic'))
   const parts=options.map((v,i)=>fit-effect-appeal(g.genreId,id,options.map((x,j)=>i===j?basic[j]!:x)))
   const best=parts.map(Math.abs).indexOf(Math.max(...parts.map(Math.abs)))
   const topic=labelsFor(g.genreId,options)[best]
   const comment=premium>.3?'定价偏高，购买者对内容要求更高。':Math.abs(parts[best]??0)>.01?'「'+topic+'」'+(parts[best]!>0?'符合这群玩家的喜好。':'与这群玩家的偏好有些冲突。'):fit>=.6?'类型符合这群玩家的口味。':'类型本身对这群玩家的吸引力有限。'
   const rule=effect?board(g.genreId,g.themeId!,options).rule:''
   return [{key,name,id,count,satisfaction,comment:comment+(rule?' 「'+rule+'」'+(effect>0?'合这群玩家的口味。':'让部分玩家犹豫。'):'')}]
 })
}
export function wordOfMouth(g:Product){
 const groups=responseGroups(g)
 const n=groups.reduce((s,x)=>s+x.count,0)
 return n?Math.round(groups.reduce((s,x)=>s+x.satisfaction*x.count,0)/n):undefined
}
