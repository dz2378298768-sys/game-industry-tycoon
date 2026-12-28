import {it,expect} from 'vitest'
import {createGameWorld} from '@application/factories/create-game-world'
import {gregorianToDayIndex} from '@domain/value-objects/day-index'
import {standard,eraParts,quoteConsole,compatible,asDevice,considerConsole} from '@content/console-design'
import {ventures} from '@content/industry-network'
import {deviceTargets} from '@content/platform-tech'
import {defaultDesignOptions} from '@content/release-design'
function setup(year=1980){
 const g=createGameWorld(42,{startDay:gregorianToDayIndex(year,1,1),stackVersion:2})
 g.createCompany({name:'九州',cityId:'san_francisco',startingMarketId:'north_america',openingScenario:'free',founder:'hardware',organizationRules:true})
 return g
}
it('验证年代、上市门槛、分成锁定与玩家实际适配',()=>{
 const g=setup()
 const c=()=>g.getPlayerCompany()!
 const act=g.industryOrder.bind(g)
 expect(act({kind:'hardware',action:'start',design:{...standard,media:2},name:'无效',price:10000}).success).toBe(false)
 expect(act({kind:'hardware',action:'start',design:standard,name:'星辰',price:99999}).success).toBe(true)
 const v=ventures(c())[0]!
 const id=v.id
 expect(act({kind:'hardware',action:'produce',id,batch:50}).success).toBe(false)
 g.advanceSimulation(70)
 expect(act({kind:'hardware',action:'produce',id,batch:50}).success).toBe(true)
 expect(deviceTargets(g.calendar.currentDayIndex,c().startingMarketId,c()).some(d=>d.id===id)).toBe(true)
 g.advanceSimulation(115)
 expect(ventures(c())[0]!.units).toBe(0)
 expect(g.world.projects.some(p=>p.technicalPlan?.deviceId===id)).toBe(false)
 expect(act({kind:'hardware',action:'price',id,price:12500}).success).toBe(true)
 expect(act({kind:'hardware',action:'automatic',id}).success).toBe(true)
 expect(act({kind:'hardware',action:'support',id}).success).toBe(true)
 g.advanceSimulation(210)
 const own=ventures(c())[0]!
 expect(own.units).toBeGreaterThan(0)
 const old=g.world.projects.filter(p=>p.technicalPlan?.deviceId===id)
 expect(old.length).toBeGreaterThan(0)
 const d=asDevice(own,g.calendar.currentDayIndex)
 const score=()=>considerConsole(own,g.calendar.currentDayIndex,c(),0,[own]).score
 const before=score()
 expect(act({kind:'hardware',action:'rate',id,price:0}).success).toBe(true)
 expect(score()).toBeGreaterThan(before)
 expect(old.every(p=>p.technicalPlan?.channelRate===.12)).toBe(true)
 // Isolate first-party project routing from department setup, covered in network-integration.
 c().organization!.businesses.push('game')
 const res=g.createExecutionProject({name:'晴空',genreId:'action',themeId:'robots',fixedDevelopmentCosts:true,designOptionIds:defaultDesignOptions(),founderLed:true,hrb:.45,budgetCapacityCents:2000000,audienceSegmentIds:['home_players'],targetPlatformIds:[d.bucket],deviceId:id})
 expect(res.success,res.message).toBe(true)
 const project=g.world.projects.find(p=>p.id===res.result!.projectId)!
 expect(project.technicalPlan?.consoleOwner).toBe(c().id)
 expect(act({kind:'hardware',action:'close',id}).success).toBe(false)
 g.advanceSimulation(project.developmentPlan!.estimatedDays+2)
 const result=g.launchProject(project.id,2995,d.bucket)
 expect(result.success,result.message).toBe(true)
 g.advanceSimulation(30)
 const p=g.world.products.find(p=>p.id===result.result!.id)!
 expect(p.salesByPeriod.length).toBeGreaterThan(0)
 expect(p.salesByPeriod.every(r=>!r.platformFeeCents)).toBe(true)
},90000)
for(const year of [1980,1993,2037])it('架构硬件与世代 '+year,()=>{
 const g=setup(year)
 const day=g.calendar.currentDayIndex
 const design={...standard,cpu:2,graphics:2,memory:2,media:eraParts(day).media.length-1}
 const q=quoteConsole(day,design)
 expect(q.days).toBeGreaterThan(quoteConsole(day,standard).days)
 expect(g.industryOrder({kind:'hardware',action:'start',name:'第一代',design,price:q.price}).success).toBe(true)
 g.advanceSimulation(q.days)
 const v=ventures(g.getPlayerCompany())[0]!
 expect(asDevice(v,day).hardware.includes('3d')).toBe(year>=1989)
 expect(g.industryOrder({kind:'hardware',action:'produce',id:v.id,batch:200}).success).toBe(true)
 g.advanceSimulation(28)
 expect(ventures(g.getPlayerCompany())[0]!.units).toBeGreaterThan(0)
 expect(g.industryOrder({kind:'hardware',action:'start',name:'二代',design:{...standard,previous:v.id},price:12900}).success).toBe(true)
 const rows=ventures(g.getPlayerCompany())
 expect(compatible(rows[1]!,v.id,rows)).toBe(false)
},60000)

for(const market of ['north_america','western_europe','japan','rest_of_world'])it('主机开局市场 '+market,()=>{
 const g=createGameWorld(42,{startDay:gregorianToDayIndex(1980,1,1),stackVersion:2})
 g.createCompany({name:'地区测试',cityId:'san_francisco',startingMarketId:market,openingScenario:'free',founder:'hardware',organizationRules:true})
 const c=()=>g.getPlayerCompany()!
 expect(g.industryOrder({kind:'hardware',action:'start',design:standard,name:'家用机',price:13100}).success).toBe(true)
 g.advanceSimulation(58)
 const id=ventures(c())[0]!.id
 expect(g.industryOrder({kind:'hardware',action:'produce',id,batch:50}).success).toBe(true)
 expect(g.industryOrder({kind:'hardware',action:'automatic',id}).success).toBe(true)
 g.advanceSimulation(460)
 const v=ventures(c())[0]!
 console.log('REGION',market,v.units,v.games.length,v.console!.copies,v.console!.fees)
 expect(v.units).toBeGreaterThan(0)
 expect(v.games.length).toBeGreaterThan(0)
 expect(v.console!.fees).toBeGreaterThan(0)
},60000)
