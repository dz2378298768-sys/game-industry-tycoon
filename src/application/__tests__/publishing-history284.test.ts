import {it,expect} from 'vitest'
import {createGameWorld} from '@application/factories/create-game-world'
import {OPENING_DAY} from '@content/opening-scenarios'
import {gregorianToDayIndex} from '@domain/value-objects/day-index'
import {ventures,type Order} from '@content/industry-network'
import {scouting,offer} from '@content/publishing'
import {parseSave} from '@infrastructure/storage/save-schema'
function setup(start=OPENING_DAY){
 let g=createGameWorld(42,{startDay:start,stackVersion:2})
 g.createCompany({name:'星海',cityId:'san_francisco',openingScenario:'founder',startingMarketId:'north_america',founder:'publishing',organizationRules:true})
 const c=()=>g.getPlayerCompany()!
 const all=()=>ventures(c())
 const day=()=>g.calendar.currentDayIndex
 const go=(n:number)=>g.advanceSimulation(n)
 const act=(o:Omit<Order,'kind'>,success=true)=>{
  const r=g.industryOrder({...o,kind:'publishing'})
  expect(r.success,r.message).toBe(success)
 }
 const projects=()=>scouting(all(),g.world.projects,g.world.companies)
 function reload(){
  const saved=parseSave(JSON.parse(JSON.stringify(g.serialize())))
  if(!saved.ok)throw Error(saved.errorMessage)
  const next=createGameWorld(42)
  next.restore(saved.state)
  expect(ventures(next.getPlayerCompany())).toEqual(all())
  g=next
 }
 function check(){
  const tx=g.finance.getTransactionsByCompany(c().id)
  for(const v of all()){
   expect(tx.filter(t=>t.referenceId===v.id).reduce((n,t)=>n+t.amountCents,0)).toBe(v.income-v.cost)
   if(v.mandate?.launched!==undefined){
    const p=g.world.products.find(x=>x.id===v.games[0])!
    expect(p.launchMarketId).toBe(v.region)
    expect(p.launchDay).toBeGreaterThanOrEqual(v.mandate.slot)
    expect(p.salesByPeriod.filter(r=>r.dayIndex<=p.launchDay+179).reduce((s,r)=>s+Math.floor(r.grossRevenueCents*(v.price/100)),0)).toBe(v.income)
   }
  }
 }
 return {game:()=>g,c,all,day,go,act,projects,reload,check}
}
it('发行经营跨年代观察',()=>{
 const {game,c,all,projects,act,go,check,reload}=setup()
 const start=gregorianToDayIndex(1980,1,1)
 for(let y=1980;y<=2026;y++){
  for(let month=1;month<=12;month++){
   const to=month===12?gregorianToDayIndex(y+1,1,1):gregorianToDayIndex(y,month+1,1)
   go(to-gregorianToDayIndex(y,month,1))
   for(const p of projects()){
    if(all().filter(x=>!x.closed).length>=2)break
    const tier=0
    if((game().getFinancialOverview()?.availableCashCents??0)<offer(all(),p,tier,to).advance+2000000)continue
    act({action:'invest',target:p.id,tier})
    const id=all().at(-1)!.id
    act({action:'press',id});act({action:'demo',id})
   }
  }
  expect(c().status).toBe('active')
  if(y===1989){expect(game().advanceOrganization()).toBe(true);reload()}
  if([1980,1995,2010,2026].includes(y))reload()
  if(y%5===0||y===2026)check()
  console.log('HISTORY',y,all().length,all().filter(v=>v.games.length).length,all().filter(v=>v.income>v.cost).length,game().finance.getCashBalance(c().id))
 }
 expect(game().archiveCareer(true)).toBe(true)
 expect(game().advanceSimulation(1).totalDays).toBe(0)
 expect(game().archiveCareer(false)).toBe(true)
},900000)
