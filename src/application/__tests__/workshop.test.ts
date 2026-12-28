import {expect,it} from 'vitest'
import {createGameWorld} from '@application/factories/create-game-world'
import {defaultDesignOptions,RELEASE_DESIGNS} from '@content/release-design'
import {signature} from '@content/creative-direction'
import {wordOfMouth,judge,labelsFor} from '@content/product-critics'
import {industryTimeline,trendChoice} from '@content/industry-history'
import {audienceProfile,remainingDemand} from '@content/audience-economy'
import {scopeFor} from '@content/production-scope'
import {buildDailyDemand,scopeKeyOf,type DemandProductInput} from '@simulation/services/demand-pool'
import {parseSave} from '@infrastructure/storage/save-schema'

function world(){
 const w=createGameWorld(45)
 w.createCompany({name:'测试',cityId:'san_francisco',startingMarketId:'north_america',openingScenario:'free'})
 return w
}
const base={name:'新作',genreId:'action',designOptionIds:defaultDesignOptions(),fixedDevelopmentCosts:true,hrb:.45,budgetCapacityCents:2000000,
 targetPlatformIds:['arcade_pre_1975'],audienceSegmentIds:['arcade_enthusiasts']}
function launch(genreId:string,alt:boolean,price=28){
 const w=world()
 const options=alt?signature(genreId):defaultDesignOptions()
 const r=w.createExecutionProject({...base,genreId,designOptionIds:options})
 expect(r.success).toBe(true)
 const project=w.world.projects.find(x=>x.id===r.result!.projectId)!
 w.advanceSimulation(project.developmentPlan!.estimatedDays)
 const result=w.launchProject(project.id,price)
 expect(result.success).toBe(true)
 const p=result.result!
 expect(p.press!.values).toHaveLength(6)
 expect(p.press!.reviews.length).toBeGreaterThanOrEqual(2)
 expect(wordOfMouth(p)).toBeUndefined()
 const saved=JSON.stringify(p.press)
 w.advanceSimulation(7)
 const g=w.world.products.find(x=>x.id===p.id)!
 expect(JSON.stringify(g.press)).toBe(saved)
 return {w,g,project}
}
it.each(Object.keys(RELEASE_DESIGNS))('%s 两套完整制作与发售',genre=>{
 const a=launch(genre,false),b=launch(genre,true)
 expect(a.project.developmentPlan!.estimatedDays).toBeLessThan(b.project.developmentPlan!.estimatedDays)
 expect(a.g.press!.reviews[0]!.line).toContain(labelsFor(genre)[0])
 expect(b.g.press!.reviews[0]!.line).toContain(labelsFor(genre,signature(genre))[0])
 expect(b.g.press!.reviews[0]!.line).not.toEqual(a.g.press!.reviews[0]!.line)
 expect(wordOfMouth(a.g)).toBeDefined()
 expect(wordOfMouth(b.g)).toBeDefined()
})
it('更高评分不保证成交，经验与首周品牌不因读档重复',()=>{
 const a=launch('action',true,1499),b=launch('action',false,20)
 expect(a.g.reviewScore!).toBeGreaterThan(b.g.reviewScore!)
 expect(a.g.salesByPeriod).toHaveLength(0)
 expect(wordOfMouth(a.g)).toBeUndefined()
 expect(b.g.salesByPeriod.length).toBeGreaterThan(0)
 const save=parseSave(JSON.parse(JSON.stringify(b.w.serialize())))
 if(!save.ok)throw Error(save.errorMessage)
 const restored=world()
 restored.restore(save.state)
 const brand=restored.getPlayerCompany()!.brand
 restored.advanceSimulation(1)
 expect(restored.getPlayerCompany()!.brand).toBe(brand)
 expect(restored.world.products.find(p=>p.id===b.g.id)!.press).toEqual(b.g.press)
 expect(judge({...b.g,qualityProfile:{gameplay:98,content:98,art:98,technical:98,innovation:98}},[]).reviews[0]!.score).toBeGreaterThan(90)
})
it('五档随生产力演进，独立开发不能绕过人员需求',()=>{
 const levels=[[],[0],[0,1],[0,1,2],[0,1,2,3]].map(ids=>scopeFor(1,ids,1970,[],false).size)
 expect(levels).toEqual(['微型','小型','中型','大型','超大型'])
 expect(scopeFor(1,[0,1],2020,[],false).factors[0]).toBeLessThan(scopeFor(1,[0,1],1970,[],false).factors[0]!)
 expect(world().createExecutionProject({...base,extensions:[0,1,2]}).errorCode).toBe('TEAM_CAPACITY')
})
it('同价覆盖、同覆盖价格、竞争、未发行、买断上限与投币复玩',()=>{
 const s={marketId:'north_america',platformId:'home_console_g1',segmentId:'home_players',installBaseUnits:50000,marketShare:1,segmentShare:1,activityRate:1}
 const key=scopeKeyOf(s)
 const p:DemandProductInput={productId:'a',companyId:'a',marketModel:true,modelReach:true,status:'active',launchDay:1000,launchMarketId:s.marketId,
 supportedPlatformIds:[s.platformId],audienceSegmentIds:[s.segmentId],awarenessByScope:{[key]:100},quality01:.8,brand01:.4,referencePriceCents:4000,effectivePriceCents:4000,genreAffinityBySegment:{home_players:.9}}
 const count=(input=p,n=50000,competitor=false)=>buildDailyDemand({dayIndex:1001,products:competitor?[input,{...p,companyId:'b',productId:'b'}]:[input],scopes:[{...s,installBaseUnits:n}]}).scopes[0]?.rows.find(x=>x.productId==='a')?.allocatedUnits??0
 expect(count()).toBeGreaterThan(count(p,20000))
 expect(count()).toBeGreaterThan(count({...p,effectivePriceCents:8000}))
 expect(count()).toBeGreaterThan(count(p,50000,true))
 expect(count(p,0)).toBe(0)
 expect(count({...p,launchMarketId:'japan'})).toBe(0)
 const profile=audienceProfile({...s,installBaseUnits:100},1001)
 expect(remainingDemand(profile,80)).toBe(20)
 expect(remainingDemand({...profile,visits:true},80)).toBe(100)
 let owned=80
 for(let d=0;d<30;d++)owned+=count({...p,tradedByScope:{[key]:owned}},100)
 expect(owned).toBeLessThanOrEqual(100)
})
it('同一纪录易主，先驱、奠基与跟进独立记录，退出不抹去贡献',()=>{
 const {w,g}=launch('action',true)
 const works=[1,2,3].map(i=>({...g,id:String(i),companyId:String(i),originalStudio:String(i),techId:'racing',name:'作品'+i,launchDay:i*10,
 ...(i>1?{inspirationId:'1'}:{}),salesByPeriod:[{...g.salesByPeriod[0]!,dayIndex:i*10+1,grossUnits:i*25000,netSalesRevenueCents:i===1?0:9999999}]}))
 expect(trendChoice([works[0]!],'test','action',[],12)).toBeUndefined()
 expect(trendChoice([works[0]!],'test','action',['racing'],12)?.id).toBe('1')
 const company={...w.getPlayerCompany()!,id:'1',status:'dissolved' as const}
 const stories=industryTimeline({...w.world,companies:[company],products:works,currentDayIndex:50}).map(x=>x.text)
 expect(stories.filter(x=>x.includes('刷新首周纪录'))).toHaveLength(3)
 for(const title of ['先驱者','奠基者','引领者','成为独立品类','清算退出'])expect(stories.some(x=>x.includes(title))).toBe(true)
 expect(stories.find(x=>x.includes('奠基者'))).toContain('作品2')
})

it.each([true,false])('自建渠道 %s · 发行范围、分成与读档',own=>{
 const {w}=launch('action',false)
 w.advanceSimulation(28)
 expect(w.establishStudio()).toBe(true)
 expect(w.buildDistribution('east_asia')).toBe(false)
 if(own){
   expect(w.buildDistribution('japan')).toBe(true)
   expect(w.buildDistribution('japan')).toBe(false)
 }
 const id=w.createExecutionProject({...base,name:'远行'}).result!.projectId
 w.advanceSimulation(50)
 const save=parseSave(JSON.parse(JSON.stringify(w.serialize())))
 if(!save.ok)throw Error(save.errorMessage)
 const loaded=world()
 loaded.restore(save.state)
 expect(loaded.launchProject(id,28,'arcade_pre_1975','east_asia').success).toBe(false)
 const p=loaded.launchProject(id,28,'arcade_pre_1975','japan').result!
 expect(p.partnerRate??0).toBe(own?0:.15)
 loaded.advanceSimulation(3)
 const g=loaded.world.products.find(x=>x.id===p.id)!
 expect(g.salesByPeriod.length).toBeGreaterThan(0)
 for(const row of g.salesByPeriod){
  expect(row.marketId).toBe('japan')
  expect(Math.abs(row.grossRevenueCents*(own ? .3 : .45)-row.platformFeeCents)).toBeLessThan(1)
 }
})
