import { expect, it } from 'vitest'
import { createGameWorld } from '@application/factories/create-game-world'
import { OPENING_DAY, OPENING_SCENARIOS } from '@content/opening-scenarios'
import { defaultDesignOptions } from '@content/release-design'
import { platformAvailability } from '@content/c1-content'
import { parseSave } from '@infrastructure/storage/save-schema'

it.each(OPENING_SCENARIOS)('1980 开局 %s 采用同一日期和在售目录', scenario => {
  const game = createGameWorld(42, { startDay: OPENING_DAY })
  const company = game.createCompany({ name:'新工作室', cityId:'san_francisco', startingMarketId:'north_america', openingScenario:scenario })
  expect(company.foundingDay).toBe(OPENING_DAY)
  expect(company.industryVersion).toBe('R03')
  expect(game.calendar.currentDayIndex).toBe(OPENING_DAY)
  expect(game.world.companies.filter(c => !c.isPlayer)).toHaveLength(10)
  // 在售目录指同期竞品；救援开局额外自带玩家自己的上一作《失控机库》
  const catalog = game.world.products.filter(p => p.companyId !== company.id)
  expect(catalog).toHaveLength(scenario==='competition'?13:12)
  expect(catalog.every(p=>p.supportedPlatformIds.every(id=>platformAvailability(id,OPENING_DAY)>0))).toBe(true)
  expect(catalog.every(p=>p.salesByPeriod.length===0)).toBe(true)
  expect(catalog.every(p=>!!p.industryRef)).toBe(true)
  expect(game.world.companies.filter(c=>!c.isPlayer).every(c=>!!c.industryRef&&!!c.startingMarketId)).toBe(true)
  const saved = parseSave(JSON.parse(JSON.stringify(game.serialize())))
  if(!saved.ok)throw Error(saved.errorMessage)
  const loaded=createGameWorld(42)
  loaded.restore(saved.state)
  expect(loaded.calendar.currentDayIndex).toBe(OPENING_DAY)
  expect(loaded.getPlayerCompany()!.foundingDay).toBe(OPENING_DAY)
  expect(loaded.getPlayerCompany()!.industryVersion).toBe('R03')
  expect(loaded.world.products.filter(p=>p.companyId!==company.id).every(p=>!!p.industryRef)).toBe(true)
  loaded.advanceSimulation(1)
  expect(loaded.calendar.currentDayIndex).toBe(OPENING_DAY+1)
})

it('1980 开局的两个经营闭环均可运转',()=>{
 const dev=createGameWorld(45,{startDay:OPENING_DAY})
 const owner=dev.createCompany({name:'新星',cityId:'san_francisco',startingMarketId:'north_america',openingScenario:'free'})
 const base={name:'钢铁回旋',genreId:'action',themeId:'robots',fixedDevelopmentCosts:true,designOptionIds:defaultDesignOptions(),founderLed:true,hrb:.45,budgetCapacityCents:2000000,audienceSegmentIds:['arcade_enthusiasts']}
 expect(dev.createExecutionProject({...base,targetPlatformIds:['pinball']}).success).toBe(false)
 expect(dev.createExecutionProject({...base,targetPlatformIds:['arcade_classic']}).success).toBe(true)
 const p=dev.world.projects.find(p=>p.companyId===owner.id)!
 dev.advanceSimulation(p.developmentPlan!.estimatedDays)
 expect(dev.launchProject(p.id,28).success).toBe(true)
 dev.advanceSimulation(30)
 expect(dev.finance.getTransactionsByCompany(owner.id).some(tx=>tx.category==='sales_revenue')).toBe(true)
 const tech=createGameWorld(45,{startDay:OPENING_DAY})
 const engine=tech.createCompany({name:'新星引擎',cityId:'san_francisco',startingMarketId:'north_america',openingScenario:'free',engineFounder:true})
 expect(tech.engineProspects()).toHaveLength(10)
 expect(tech.engineAction({kind:'build',id:'action'}).success).toBe(true)
 tech.advanceSimulation(12)
 expect(tech.engineAction({kind:'publish',id:'action'}).success).toBe(true)
 const prospect=tech.engineProspects().find(p=>p.cap>100)!
 expect(tech.engineAction({kind:'offer',id:prospect.id,fee:Math.floor(prospect.cap*.85/100)*100}).success).toBe(true)
 expect(tech.finance.getTransactionsByCompany(engine.id).some(tx=>tx.category==='contract_payment'&&tx.amountCents>0)).toBe(true)
})

it.each([false,true])('1980 新开局运行 360 天，纯引擎=%s', engineFounder => {
 const game=createGameWorld(42,{startDay:OPENING_DAY})
 const owner=game.createCompany({name:'晨光',cityId:'san_francisco',openingScenario:'free',engineFounder,startingMarketId:'north_america'})
 const initialCash=game.finance.getCashBalance(owner.id)
 const advance=(elapsed:number)=>game.advanceSimulation(OPENING_DAY+elapsed-game.calendar.currentDayIndex)
 if(engineFounder){
  for(const id of ['action','shooter','adventure']){
   expect(game.engineAction({kind:'build',id}).success).toBe(true)
   game.advanceSimulation(owner.engineLab!.build!.finish-game.calendar.currentDayIndex)
   expect(game.engineAction({kind:'publish',id}).success).toBe(true)
  }
  for(const elapsed of [48,168,288]){
   advance(elapsed)
   for(const p of game.engineProspects())if(!p.live&&p.cap>=200)expect(game.engineAction({kind:'offer',id:p.id,fee:Math.floor(p.cap*.85/100)*100}).success).toBe(true)
  }
 }else{
  for(const elapsed of [0,60,120,180,240,300]){
   advance(elapsed)
   const r=game.createExecutionProject({name:'新作'+elapsed,genreId:'action',themeId:'robots',designOptionIds:defaultDesignOptions(),fixedDevelopmentCosts:true,founderLed:true,hrb:.45,budgetCapacityCents:2000000,targetPlatformIds:['arcade_classic'],audienceSegmentIds:['arcade_enthusiasts']})
   expect(r.success).toBe(true)
   const p=game.world.projects.find(p=>p.id===r.result!.projectId)!
   advance(elapsed+p.developmentPlan!.estimatedDays)
   expect(game.launchProject(p.id,28).success).toBe(true)
  }
 }
 advance(360)
 expect(game.getPlayerCompany()?.status).toBe('active')
 expect(game.finance.getCashBalance(owner.id)).toBeGreaterThan(0)
 console.log('OPEN1980_YEAR',engineFounder,Math.round((game.finance.getCashBalance(owner.id)-initialCash)/100),game.getPlayerCompany()?.engineLab?.deals.length)
})
