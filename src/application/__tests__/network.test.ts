import {it,expect} from 'vitest'
import {createGameWorld} from '@application/factories/create-game-world'
import {OPENING_DAY} from '@content/opening-scenarios'
import {sectors,ventures,deviceOf,delivered,type Sector} from '@content/industry-network'
import {deviceTargets} from '@content/platform-tech'
import {parseSave} from '@infrastructure/storage/save-schema'
function setup(founder:Sector){
 const g=createGameWorld(42,{startDay:OPENING_DAY,stackVersion:2})
 g.createCompany({name:'云帆',cityId:'san_francisco',startingMarketId:'north_america',openingScenario:'founder',founder,organizationRules:true})
 return g
}
// Compare the same entry model with a late move into the mid-range.
for(const kind of sectors)run(kind,false)
run('hardware',true)
function run(kind:Sector,upgrade:boolean){
it('独立经营十年 '+kind+(upgrade?' 升级产品线':''),()=>{
 let g=setup(kind)
 const c=()=>g.getPlayerCompany()!
 const rows=()=>ventures(c())
 const ledger=()=>g.getFinancialOverview()!.availableCashCents
 expect(g.industryOrder({kind:kind==='hardware'?'platform':'hardware',action:'start'}).success).toBe(false)
 for(let round=0;round<120;round++){
  const midrange=upgrade&&round>=96
  const day=g.calendar.currentDayIndex
  const devices=deviceTargets(day,c().startingMarketId)
  const games=g.world.products.filter(p=>p.status==='active'&&p.companyId!==c().id&&!p.publisher&&!p.storefront).sort((a,b)=>b.launchDay-a.launchDay)
  const best=games.find(p=>devices.some(d=>d.id===deviceOf(p)))
  const target=best?deviceOf(best):devices[0]!.id
  const active=rows().filter(x=>!x.closed)
  if(kind==='publishing'){
   if(best&&day-best.launchDay<100)g.industryOrder({kind,action:'start',target:best.id,tier:1})
  }else{
   for(const v of active){
    if(kind==='hardware'){
     if(day-v.ready>145&&!v.stock)g.industryOrder({kind,id:v.id,action:'close'})
     else if(midrange?v.stock<25&&day-v.ready<=145:!v.stock)g.industryOrder({kind,id:v.id,action:'produce',batch:50})
    }else{
     if(best&&!v.devices.includes(target))g.industryOrder({kind,id:v.id,action:'port',target})
     for(const p of games.filter(p=>v.devices.includes(deviceOf(p))).slice(0,4))g.industryOrder({kind,id:v.id,action:'invite',target:p.id})
     if(day-v.ready>240)g.industryOrder({kind,id:v.id,action:'close'})
    }
   }
   if(!rows().some(x=>!x.closed&&day-x.start<180))g.industryOrder({kind,action:'start',target,price:kind==='hardware'?(midrange?16000:10000):12,tier:midrange?1:0,name:'云帆 '+round})
  }
  g.advanceSimulation(Math.floor((round+1)*3653/120)-Math.floor(round*3653/120))
  if(round===10||round===59||round===119)console.log('ROUTE',kind,round+1,rows().length,delivered(c(),kind).length,ledger(),rows().reduce((s,v)=>s+v.income,0),rows().reduce((s,v)=>s+v.cost,0),games.length)
  if(round===10){
   const save=parseSave(JSON.parse(JSON.stringify(g.serialize())))
   if(!save.ok)throw Error(save.errorMessage)
   const next=createGameWorld(42);next.restore(save.state)
   expect(ventures(next.getPlayerCompany())).toEqual(rows());g=next
  }
 }
 expect(c().status).toBe('active')
 expect(g.canEstablishStudio()).toBe(true)
 expect(delivered(c(),kind).length).toBeGreaterThan(2)
 expect(g.getOpeningTutorialProgress()?.ready).toBe(true)
 expect(g.archiveCareer(true)).toBe(true)
 expect(g.advanceSimulation(1).totalDays).toBe(0)
 expect(g.archiveCareer(false)).toBe(true)
 const tx=g.finance.getTransactionsByCompany(c().id)
 for(const v of rows())expect(tx.filter(t=>t.referenceId===v.id).reduce((s,x)=>s+x.amountCents,0)).toBe(v.income-v.cost)
 // Verify the same single-business company can mature without a second industry.
 expect(g.advanceOrganization()).toBe(true)
 const ids=[1,2].map(i=>{
  const result=g.hireEmployee({name:'骨干'+i,role:kind==='publishing'?'producer':'programmer',skillLevel:3,salaryMonthlyCents:80000})
  expect(result.success,result.message).toBe(true)
  return result.result!.id
 })
 const team=g.configureDepartment(kind+'_ops',ids[0]!,ids[1]!)
 expect(team.success,team.message).toBe(true)
 for(let i=0;i<2;i++){
  const order=g.startDepartmentTask(c().organization!.departments[0]!.id)
  expect(order.success,order.message).toBe(true)
  g.advanceSimulation(20)
 }
 if(kind==='hardware'&&!upgrade){
  // A hit can now leave the entry line slightly profitable after hiring.
  // Pay for another batch to exercise the cash-flow gate with real expenses.
  const v=rows().filter(t=>!t.closed).at(-1)!
  const restock=g.industryOrder({kind,id:v.id,action:'produce',batch:50})
  expect(restock.success,restock.message).toBe(true)
  expect(ledger()).toBeGreaterThan(0)
  expect(g.organizationProgress()!.cashYear).toBeLessThanOrEqual(0)
  expect(g.advanceOrganization()).toBe(false)
  expect(c().organization!.stage).toBe(2)
  return
 }
 expect(g.organizationProgress()!.cashYear).toBeGreaterThan(0)
 expect(g.advanceOrganization(),JSON.stringify(g.organizationProgress()?.checks)).toBe(true)
 expect(c().organization!.businesses).toEqual([kind])
 expect(c().organization!.stage).toBe(3)
 expect(g.archiveCareer(true)).toBe(true)
 const save=parseSave(JSON.parse(JSON.stringify(g.serialize())))
 if(!save.ok)throw Error(save.errorMessage)
 const next=createGameWorld(42);next.restore(save.state)
 expect(next.advanceSimulation(1).totalDays).toBe(0)
 expect(next.archiveCareer(false)).toBe(true)
 expect(next.advanceSimulation(1).totalDays).toBe(1)
},600000)

}
