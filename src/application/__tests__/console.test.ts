import {expect,it} from 'vitest'
import {createGameWorld} from '@application/factories/create-game-world'
import {OPENING_DAY} from '@content/opening-scenarios'
import {standard,consoles,compatible,quoteConsole,audience} from '@content/console-design'
import {ventures,type Order} from '@content/industry-network'
import {deviceTargets} from '@content/platform-tech'
import {parseSave} from '@infrastructure/storage/save-schema'
function setup(){
 const g=createGameWorld(42,{startDay:OPENING_DAY,stackVersion:2})
 g.createCompany({name:'天穹',cityId:'san_francisco',startingMarketId:'north_america',openingScenario:'free',founder:'hardware',organizationRules:true})
 return g
}
it('原创主机十年经营与真实第三方作品',()=>{
 let g=setup()
 const c=()=>g.getPlayerCompany()!
 const act=(o:Omit<Order,'kind'>)=>{
  const r=g.industryOrder({...o,kind:'hardware'})
  expect(r.success,r.message).toBe(true)
 }
 const create=(name:string,previous?:string)=>{
  const design=previous?{...standard,previous,backward:true,cpu:2,rate:9}:standard
  act({action:'start',name,design,price:quoteConsole(g.calendar.currentDayIndex,design).price})
  const v=ventures(c()).at(-1)!
  expect(deviceTargets(g.calendar.currentDayIndex,c().startingMarketId,c()).some(d=>d.id===v.id)).toBe(false)
  g.advanceSimulation(v.ready-g.calendar.currentDayIndex)
  act({action:'produce',id:v.id,batch:100})
  act({action:'automatic',id:v.id})
  act({action:'support',id:v.id})
  return v.id
 }
 const first=create('天穹一代')
 for(let year=1;year<=10;year++){
  if(year===6)create('天穹二代',first)
  g.advanceSimulation(OPENING_DAY+Math.floor(year*365.3)-g.calendar.currentDayIndex)
  const all=consoles(c())
  for(const v of all){
   const projects=g.world.projects.filter(p=>p.technicalPlan?.deviceId===v.id)
   const games=g.world.products.filter(p=>p.technicalPlan?.deviceId===v.id)
   console.log('CONSOLE',year,v.name,v.units,projects.length,games.length,v.console!.copies,v.console!.fees,v.income-v.cost,Math.round(g.finance.getCashBalance(c().id)/100))
   expect(games.every(p=>p.companyId!==c().id&&projects.some(q=>q.id===p.sourceProjectId))).toBe(true)
   expect(games.every(p=>p.salesByPeriod.reduce((s,r)=>s+r.grossUnits,0)<=audience(all,v.id))).toBe(true)
   const tx=g.finance.getTransactionsByCompany(c().id).filter(t=>t.referenceId===v.id)
   expect(tx.reduce((s,t)=>s+t.amountCents,0)).toBe(v.income-v.cost)
  }
  if(year===1)expect(all[0]!.console!.fees).toBeGreaterThan(0)
  if(year===1||year===6){
   const saved=parseSave(JSON.parse(JSON.stringify(g.serialize())))
   if(!saved.ok)throw Error(saved.errorMessage)
   const loaded=createGameWorld(42)
   loaded.restore(saved.state)
   expect(consoles(loaded.getPlayerCompany())).toEqual(all)
   g=loaded
  }
 }
 const all=consoles(c())
 expect(all.length).toBe(2)
 expect(compatible(all[1]!,first,all)).toBe(true)
 for(const v of all){
  expect(v.games.length).toBeGreaterThan(0)
  expect(v.console!.fees).toBeGreaterThan(0)
 }
 expect(c().status).toBe('active')
},300000)
