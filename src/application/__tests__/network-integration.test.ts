import {it,expect} from 'vitest'
import {createGameWorld} from '@application/factories/create-game-world'
import {OPENING_DAY} from '@content/opening-scenarios'
import {defaultDesignOptions} from '@content/release-design'
import {deviceTargets,versionSnapshot} from '@content/platform-tech'
import {ventures,deviceOf} from '@content/industry-network'
import {parseSave} from '@infrastructure/storage/save-schema'

it('硬件起家，筹建平台与发行，内部引擎制作首作并分账',()=>{
 const g=createGameWorld(42,{startDay:OPENING_DAY,stackVersion:2})
 const owner=g.createCompany({name:'五业',cityId:'san_francisco',startingMarketId:'north_america',openingScenario:'free',founder:'hardware',organizationRules:true})
 const c=()=>g.getPlayerCompany()!
 const d=deviceTargets(OPENING_DAY,'north_america').find(x=>x.bucket.startsWith('arcade'))!
 const advance=(n:number)=>g.advanceSimulation(n)
 for(let i=0;i<2;i++){
  expect(g.industryOrder({kind:'hardware',action:'start',target:d.id,price:9900,name:'云'+i}).success).toBe(true)
  const id=ventures(c()).at(-1)!.id
  expect(g.industryOrder({kind:'hardware',action:'produce',id,batch:50}).success).toBe(false)
  advance(28)
  expect(g.industryOrder({kind:'hardware',action:'produce',id,batch:50}).success).toBe(true)
  advance(84)
 }
 expect(g.advanceOrganization()).toBe(true)
 const hire=(role:'producer'|'programmer'|'designer')=>{
  const r=g.hireEmployee({name:role+g.world.employees.length,role,skillLevel:3,salaryMonthlyCents:80000})
  expect(r.success,r.message).toBe(true)
  return r.result!.id
 }
 for(const k of ['platform','publishing','game','engine'] as const){
  const lead=hire('programmer'),member=hire('producer')
  const r=g.configureDepartment(k==='game'?'game_production':k==='engine'?'engine_research':k+'_ops',lead,member)
  expect(r.success,r.message).toBe(true)
  expect(g.unlockBusiness(k)).toBe(false)
  if(k==='platform'||k==='publishing'){
   expect(g.startDepartmentTask(c().organization!.departments.at(-1)!.id).success).toBe(true)
   advance(16)
   expect(g.unlockBusiness(k)).toBe(true)
  }
 }
 expect(g.industryOrder({kind:'platform',action:'start',name:'云店',price:10,target:d.id}).success).toBe(true)
 advance(14)
 const shop=ventures(c()).at(-1)!,hw=ventures(c())[0]!
 const peer=g.world.products.find(p=>p.status==='active'&&p.companyId!==owner.id)!
 expect(g.industryOrder({kind:'publishing',action:'start',target:peer.id}).success).toBe(true)
 expect(g.industryOrder({kind:'publishing',action:'start',target:peer.id}).success).toBe(false)
 if(!shop.devices.includes(deviceOf(peer)))expect(g.industryOrder({kind:'platform',action:'port',id:shop.id,target:deviceOf(peer)}).success).toBe(true)
 expect(g.industryOrder({kind:'platform',action:'invite',id:shop.id,target:peer.id}).success).toBe(true)
 expect(g.industryOrder({kind:'platform',action:'close',id:shop.id}).success).toBe(false)
 const r=g.engineAction({kind:'build',id:'input_mapping',deviceId:d.id})
 expect(r.success,r.message).toBe(true)
 advance(c().engineLab!.build!.finish-g.calendar.currentDayIndex)
 expect(g.engineAction({kind:'publish',id:'input_mapping'}).success).toBe(true)
 const design={name:'五业联动',genreId:'action',themeId:'robots',fixedDevelopmentCosts:true,designOptionIds:defaultDesignOptions(),founderLed:true,hrb:.45,budgetCapacityCents:2000000,audienceSegmentIds:['arcade_enthusiasts'],targetPlatformIds:[d.bucket],deviceId:d.id,engineChoiceId:versionSnapshot(c(),d.id)!.id,machine:hw.id,store:shop.id}
 expect(g.createExecutionProject({...design,machine:'invalid'}).success).toBe(false)
 const res=g.createExecutionProject(design)
 expect(res.success,res.message).toBe(true)
 const project=g.world.projects.find(x=>x.id===res.result!.projectId)!
 advance(project.developmentPlan!.estimatedDays+2)
 expect(g.unlockBusiness('game')).toBe(true)
 const provider=g.distributionPartners()[0]!
 const forecast=g.estimateOpeningSales('action',d.bucket,['arcade_enthusiasts'],{releaseDay:g.calendar.currentDayIndex,priceCents:28,projectedQuality:70,publisherId:provider.id,network:project.technicalPlan!})
 expect(forecast!.netUnit).toBeCloseTo(28*(1-.16-d.channelRate))
 const release=g.launchProject(project.id,28,d.bucket,undefined,provider.id)
 expect(release.success,release.message).toBe(true)
 expect(g.unlockBusiness('engine')).toBe(true)
 expect(c().organization!.businesses.length).toBe(5)
 advance(30)
 const p=g.world.products.find(x=>x.id===release.result!.id)!
 expect(p.technicalPlan?.networkLabel).toContain('云店')
 expect(p.publisher?.owner).toBe(provider.id)
 const income=g.finance.getTransactionsByCompany(provider.id).filter(t=>t.referenceId===p.id).reduce((s,t)=>s+t.amountCents,0)
 expect(income).toBeGreaterThan(0)
 const grossCommission=p.salesByPeriod.reduce((s,row)=>s+Math.floor(row.grossRevenueCents*.16),0)
 const returns=p.salesByPeriod.reduce((s,row)=>s+Math.floor(Math.floor(row.grossRevenueCents*.16)*row.actualRefundUnits/row.grossUnits),0)
 expect(g.finance.getTransactionsByCompany(provider.id).filter(t=>t.referenceId===p.id&&t.amountCents>0).reduce((s,t)=>s+t.amountCents,0)).toBe(grossCommission)
 expect(income).toEqual(grossCommission-returns)
 const saved=parseSave(JSON.parse(JSON.stringify(g.serialize())))
 if(!saved.ok)throw Error(saved.errorMessage)
 const loaded=createGameWorld(42);loaded.restore(saved.state)
 expect(loaded.world.products.find(x=>x.id===p.id)?.publisher).toEqual(p.publisher)
 expect(loaded.advanceSimulation(1).totalDays).toBe(1)
},60000)
