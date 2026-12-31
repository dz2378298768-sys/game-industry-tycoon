import {describe,it,expect} from 'vitest'
import {createGameWorld} from '@application/factories/create-game-world'
import {OPENING_DAY} from '@content/opening-scenarios'
import {deviceTargets} from '@content/platform-tech'
import {defaultDesignOptions} from '@content/release-design'
import {pendingDecision} from '@content/development-decisions'
import {parseSave} from '@infrastructure/storage/save-schema'

function setup(){
 const g=createGameWorld(42,{startDay:OPENING_DAY,stackVersion:2})
 const id=g.createCompany({name:'决策测试',cityId:'san_francisco',startingMarketId:'north_america',openingScenario:'free',founder:'game',organizationRules:true})
 const c=g.getPlayerCompany()!
 const device=deviceTargets(g.calendar.currentDayIndex,c.startingMarketId)[0]!
 const created=g.createExecutionProject({name:'关键决定',genreId:'action',themeId:'robots',fixedDevelopmentCosts:true,designOptionIds:defaultDesignOptions(),founderLed:true,hrb:.45,budgetCapacityCents:2000000,audienceSegmentIds:['arcade_enthusiasts'],targetPlatformIds:[device.bucket],deviceId:device.id})
 if(!created.success)throw Error(JSON.stringify(created))
 const p=g.world.projects.find(x=>x.id===created.result!.projectId)!
 return {g,id,p}
}

describe('开发决定与成本',()=>{
 it('待发售、已发售和已取消不再提示或扣款',()=>{
  const {g,p}=setup()
  g.startDevelopment(p.id)
  g.advanceSimulation(p.developmentPlan!.estimatedDays+10)
  const done=g.world.projects.find(x=>x.id===p.id)!
  expect(done.decisionEvent).toBeTruthy()
  for(const phase of ['READY_TO_LAUNCH','LAUNCHED','CANCELLED'] as const) expect(pendingDecision({...done,phase})).toBeUndefined()
  expect(g.resolveDevelopmentDecision(p.id,'a').success).toBe(false)
 })
 it('付费决定只收一次，完成后实付等于原计划加选择费用',()=>{
  const {g,p}=setup()
  g.startDevelopment(p.id)
  const current=()=>g.world.projects.find(x=>x.id===p.id)!
  for(let i=0;i<40&&!pendingDecision(current());i++)g.advanceSimulation(1)
  const option=current().decisionEvent!.options[1]
  option.costCents=30000
  const original=current().developmentPlan!
  const expected=original.productionCostCents+original.testingCostCents+option.costCents
  expect(g.resolveDevelopmentDecision(p.id,option.id).success).toBe(true)
  const saved=parseSave(JSON.parse(JSON.stringify(g.serialize())))
  if(!saved.ok)throw Error('读档失败')
  g.restore(saved.state)
  g.advanceSimulation(original.estimatedDays+14)
  expect(current().budgetSpentCents).toBe(expected)
  const paid=g.finance.getTransactionsByCompany(p.companyId).filter(x=>x.referenceId===p.id&&x.category==='project_expense').reduce((n,x)=>n-x.amountCents,0)
  expect(paid).toBe(expected)
 })
})

import {responseGroups} from '@content/product-critics'
import {tradeCounts,tradeText,portExpenses,received} from '@content/edition-ledger'
import {marketRateFor} from '@content/distribution'
import {unitsOf} from '@content/theme-market'
it.each([true,false])('跨市场移植、读档、费用和退款（自建 %s）',own=>{
 const {g,p}=setup()
 const c=g.world.companies.find(x=>x.isPlayer)!
 c.studioEstablished=true
 if(own) expect(g.buildDistribution('japan')).toBe(true)
 g.advanceSimulation(p.developmentPlan!.estimatedDays+2)
 const sale=g.launchProject(p.id,28,'arcade_classic','north_america',undefined,['north_america','japan'])
 expect(sale.success).toBe(true)
 const game=()=>g.world.products.find(x=>x.id===sale.result!.id)!
 g.advanceSimulation(14)
 const before=g.finance.getCashBalance(c.id)
 const job=g.portProduct(game().id,'home_console_g2').result!
 expect(before-g.finance.getCashBalance(c.id)).toBe(job.costCents)
 expect(portExpenses(game(),g.getPlayerCompany()!.ports)).toBe(job.costCents)
 const restore=()=>{
   const save=parseSave(JSON.parse(JSON.stringify(g.serialize())))
   if(!save.ok)throw Error('save')
   g.restore(save.state)
 }
 restore()
 g.advanceSimulation(job.days+8)
 restore()
 const product=game()
 expect(portExpenses(product,g.getPlayerCompany()!.ports)).toBe(job.costCents)
 const portKey='home_console_g2'
 const byDevice=(price:number)=>responseGroups({...product,launchPriceCents:price}).filter(x=>x.key.split(':')[1]===portKey)
 expect(byDevice(28).length).toBeGreaterThan(0)
 expect(byDevice(28)).toEqual(byDevice(50000))
 const rows=product.salesByPeriod
 expect(new Set(rows.map(r=>r.marketId+r.platformId)).size).toBe(4)
 const counts=tradeCounts(rows)
 expect(counts.局).toBeGreaterThan(0)
 expect(counts.份).toBeGreaterThan(0)
 expect(unitsOf(product)).toBe(counts.局)
 expect(tradeText(rows,'局')).toContain('局 / ')
 const ledger=g.finance.getTransactionsByCompany(c.id).filter(t=>t.referenceId===product.id&&t.category!=='project_expense')
 expect(received(rows)).toBe(ledger.reduce((n,t)=>n+t.amountCents,0))
 for(const r of rows){
  const rate=marketRateFor(product,r.marketId,r.platformId)!
  if(own||r.marketId==='north_america')expect(rate).toBe(0)
  expect(Math.abs(r.platformFeeCents-r.grossRevenueCents*(rate+0.30))).toBeLessThan(2)
 }
})
