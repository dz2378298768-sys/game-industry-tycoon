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
it('工作室收款、预热与档期、代理并行、回款与版权',()=>{
 const {game,act,all,day,projects,go,reload,check}=setup()
 go(31)
 const p=projects()[1]!
 const before=game().finance.getCashBalance(p.companyId)
 const terms=offer(all(),p,1,day())
 act({action:'invest',tier:1,target:p.id,price:terms.limit+1},false)
 act({action:'invest',tier:1,target:p.id})
 act({action:'invest',target:p.id},false)
 expect(game().finance.getCashBalance(p.companyId)).toBe(before+terms.advance)
 const id=all()[0]!.id,slot=p.plannedLaunchDay+21
 act({action:'schedule',id,region:'east_asia',slot},false)
 act({action:'schedule',id,region:'japan',slot,channel:1})
 act({action:'demo',id});act({action:'demo',id},false)
 act({action:'press',id});act({action:'schedule',id,region:'north_america',slot},false)
 act({action:'start',target:game().world.products.find(t=>t.status==='active'&&!t.publisher)!.id})
 go(slot-day()-1);reload()
 expect(all()[0]!.games.length).toBe(0)
 go(14)
 const v=all()[0]!
 expect(v.mandate!.launched).toBe(slot)
 act({action:'partnership',id});act({action:'rights',id});act({action:'rights',id},false)
 reload();go(200);check()
 expect(all().every(x=>!!x.closed)).toBe(true)
 expect(v.mandate!.buzz).toBeGreaterThan(0)
},60000)
it('两年协议、续作授权和跨档继承',()=>{
 const {game,act,all,day,projects,go,reload,check}=setup()
 go(31)
 const p=projects()[1]!
 act({action:'invest',target:p.id,tier:0,price:15})
 const id=all()[0]!.id
 go(135)
 act({action:'partnership',id})
 act({action:'rights',id})
 reload()
 for(let i=0;i<12&&!projects().some(t=>t.companyId===p.companyId);i++)go(30)
 const next=projects().find(t=>t.companyId===p.companyId)!
 expect(next).toBeDefined()
 const other=projects().find(t=>t.companyId!==p.companyId)!
 act({action:'invest',target:other.id,origin:id},false)
 // 控制品类，验证同工作室同品类时续作权从合约传到上市产品。
 next.genreId=p.genreId
 const terms=offer(all(),next,0,day())
 expect(terms.advance).toBeLessThan(offer([],next,0,day()).advance)
 act({action:'invest',target:next.id,origin:id})
 reload()
 expect(all()[1]!.mandate!.origin).toBe(all()[0]!.games[0])
 go(300)
 const sequel=game().world.products.find(t=>t.id===all()[1]!.games[0])
 expect(sequel?.predecessorProductId).toBe(all()[0]!.games[0])
 check()
},60000)
it('项目取消时投资计损，名额释放',()=>{
 const {game,act,all,projects,go,check}=setup()
 go(31)
 const p=projects()[0]!
 act({action:'invest',target:p.id})
 game().world.projects.find(q=>q.id===p.id)!.phase='CANCELLED'
 go(1)
 expect(all()[0]!.closed).toBeTruthy()
 expect(all()[0]!.income).toBe(0)
 check()
})
for(const year of [1980,2005,2037])it('独立发行 '+year,()=>{
 const {c,act,all,projects,go,check,reload}=setup(gregorianToDayIndex(year,1,1))
 for(let i=0;i<(year===1980?120:12);i++){
  go(Math.floor((i+1)*365.3/12)-Math.floor(i*365.3/12))
  for(const p of projects()){
   if(all().filter(x=>!x.closed).length>=2)break
   act({action:'invest',target:p.id,tier:1})
   const id=all().at(-1)!.id
   act({action:'press',id})
   act({action:'demo',id})
  }
  if(i===4||i===61)reload()
  if(i%12===11){
   check()
   const a=all()
   console.log('PUBLISH',year,i+1,a.length,a.filter(v=>v.games.length).length,a.filter(v=>v.income>v.cost).length,a.filter(v=>v.mandate!.reason).length,a.reduce((s,v)=>s+v.income,0),a.reduce((s,v)=>s+v.cost,0),a.filter(v=>v.ready>v.mandate!.slot).length)
  }
 }
 expect(c().status).toBe('active')
 expect(all().some(v=>v.income>v.cost)).toBe(true)
},240000)

