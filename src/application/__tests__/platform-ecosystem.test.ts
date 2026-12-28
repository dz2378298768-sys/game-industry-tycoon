import {expect,it} from 'vitest'
import {createGameWorld} from '@application/factories/create-game-world'
import {OPENING_DAY} from '@content/opening-scenarios'
import {deviceTargets} from '@content/platform-tech'
import {ventures,deviceOf,qualificationsCount,type Order} from '@content/industry-network'
import {totals,enrollment,uptime,upkeep} from '@content/platform-ecosystem'
import {parseSave} from '@infrastructure/storage/save-schema'
import {gregorianToDayIndex} from '@domain/value-objects/day-index'
function setup(start=OPENING_DAY){
 let g=createGameWorld(42,{startDay:start,stackVersion:2})
 g.createCompany({name:'星海',cityId:'san_francisco',openingScenario:'founder',startingMarketId:'north_america',founder:'platform',organizationRules:true})
 const c=()=>g.getPlayerCompany()!
 const row=()=>ventures(c())[0]!
 const day=()=>g.calendar.currentDayIndex
 const go=(n:number)=>g.advanceSimulation(n)
 const act=(cmd:Omit<Order,'kind'>)=>{
  const r=g.industryOrder({...cmd,kind:'platform',...(row()?{id:row().id}:{})})
  expect(r.success,r.message).toBe(true)
 }
 const prospects=()=>g.world.products.filter(p=>p.status==='active'&&p.companyId!==c().id&&(!p.storefront||p.storefront.until<day()))
 const devices=()=>deviceTargets(day(),c().startingMarketId)
 const base=devices().find(d=>d.id==='pl_atari_vcs')??devices()[0]!
 act({action:'start',target:base.id,price:12,name:'星海'})
 go(14)
 function reload(){
  const saved=parseSave(JSON.parse(JSON.stringify(g.serialize())))
  if(!saved.ok)throw Error(saved.errorMessage)
  const next=createGameWorld(42)
  next.restore(saved.state)
  expect(ventures(next.getPlayerCompany())).toEqual(ventures(c()))
  g=next
 }
 function check(){
  const v=row(),e=v.community!,people=totals(e)
  expect(people.accounts).toBeGreaterThanOrEqual(people.active)
  expect(people.active).toBeGreaterThanOrEqual(people.paid)
  const tx=g.finance.getTransactionsByCompany(c().id).filter(t=>t.referenceId===v.id)
  expect(tx.reduce((n,t)=>n+t.amountCents,0)).toBe(v.income-v.cost)
  const orders=g.world.products.flatMap(p=>p.salesByPeriod.filter(r=>r.channel?.id===v.id))
  expect(orders.reduce((s,r)=>s+r.channel!.units,0)).toBe(v.units)
  expect(orders.reduce((s,r)=>s+r.channel!.fee,0)).toBe(e.fees)
  expect(e.fees+e.subscriptions).toBe(v.income)
  expect(orders.every(r=>r.channel!.units<=r.grossUnits&&r.channel!.fee<=r.platformFeeCents)).toBe(true)
 }
 return {game:()=>g,c,row,day,go,act,prospects,devices,reload,check}
}
it('渠道隔离、独占保底、会员及活动补贴',()=>{
 const {game,c,row,day,go,act,prospects,reload,check}=setup()
 const [a,b]=prospects().filter(p=>row().devices.includes(deviceOf(p)))
 const first=a!.id,second=b!.id
 const invalid=prospects().find(p=>!row().devices.includes(deviceOf(p)))!
 const reject=(o:Omit<Order,'kind'>)=>expect(game().industryOrder({...o,kind:'platform',id:row().id}).success).toBe(false)
 reject({action:'invite',target:invalid.id})
 reject({action:'festival'})
 reject({action:'friends'})
 act({action:'invite',target:first})
 reject({action:'invite',target:first})
 const prev=game().finance.getCashBalance(b!.companyId)
 const bid=enrollment(row(),b!,day()).bid
 reject({action:'exclusive',target:second,price:bid-1})
 act({action:'exclusive',target:second,price:bid})
 expect(game().finance.getCashBalance(b!.companyId)).toBe(prev+bid)
 act({action:'price',price:25})
 act({action:'community'});act({action:'friends'});act({action:'badges'})
 act({action:'membership',price:199})
 act({action:'festival'});reject({action:'festival'})
 go(7);reload();go(23);check()
 const all=game().world.products
 const sales=(id:string)=>all.find(p=>p.id===id)!.salesByPeriod.filter(r=>r.channel)
 expect(sales(first).some(r=>r.channel!.units>0&&r.channel!.units<r.grossUnits)).toBe(true)
 expect(sales(first).every(r=>r.channel!.fee===Math.floor(r.channel!.units*r.unitPriceAtSaleCents*.12))).toBe(true)
 expect(sales(second).length).toBeGreaterThan(0)
 expect(sales(second).every(r=>r.channel!.units===r.grossUnits)).toBe(true)
 expect(row().community!.rebates).toBeGreaterThan(0)
 expect(row().community!.rebates).toBeLessThanOrEqual(60000)
 expect(row().community!.subscriptions).toBeGreaterThan(0)
 const before=totals(row().community!)
 go(230)
 expect(totals(row().community!).accounts).toBeGreaterThanOrEqual(before.accounts)
 expect(totals(row().community!).active).toBeLessThan(before.active)
 expect(totals(row().community!).paid).toBe(0)
 expect(c().status).toBe('active')
 check()
},60000)
it('跨结算日的活动按实际补贴入账，剩余款只退一次',()=>{
 const {row,go,act,prospects,check,reload}=setup()
 const title=prospects().find(p=>row().devices.includes(deviceOf(p)))!
 act({action:'invite',target:title.id})
 go(27)
 const prior=row().community!.current.expenses
 act({action:'festival'})
 go(2)
 const first=row().community!
 expect(first.history[0]!.expenses).toBe(prior+15000+first.rebates+upkeep(first))
 expect(first.campaignBudget).toBeGreaterThan(0)
 reload()
 go(30)
 const e=row().community!
 expect(e.campaignBudget).toBe(0)
 expect(e.history.reduce((a,b)=>a+b.expenses,0)).toBe(prior+15000+e.rebates+2*upkeep(e))
 check()
})
for(const year of [1980,2005,2037])it('单平台独立经营 '+year,()=>{
 const {game,c,row,day,go,act,prospects,devices,reload,check}=setup(gregorianToDayIndex(year,1,1))
 act({action:'community'});act({action:'friends'});act({action:'badges'})
 act({action:'membership',price:199})
 let inbound=0
 for(let i=0;i<(year===1980?120:12);i++){
  const v=row(),e=v.community!
  const titles=prospects().filter(p=>devices().some(d=>d.id===deviceOf(p))).sort((a,b)=>b.launchDay-a.launchDay)
  const next=titles.find(p=>!v.devices.includes(deviceOf(p)))
  if(next)act({action:'port',target:deviceOf(next)})
  for(const p of titles.filter(p=>v.devices.includes(deviceOf(p))).slice(0,3)){
   if(e.applications.includes(p.id))inbound++
   act({action:'invite',target:p.id})
  }
  if(i%6===0&&game().world.products.some(p=>p.status==='active'&&p.storefront?.venture===v.id&&p.storefront.until>=day()))act({action:'festival'})
  if(uptime(e)<.85&&e.servers<6)act({action:'capacity'})
  go(Math.floor((i+1)*365.3/12)-Math.floor(i*365.3/12))
  if(i%12===11){
   check()
   console.log('STORE',year,i+1,JSON.stringify(totals(row().community!)),row().games.length,row().units,row().income,row().cost,row().community!.subscriptions,inbound)
  }
  if(i===5||i===59)reload()
 }
 expect(c().status).toBe('active')
 expect(ventures(c()).length).toBe(1)
 expect(row().income).toBeGreaterThan(row().cost)
 expect(row().community!.subscriptions).toBeGreaterThan(0)
 if(year===1980){
  expect(qualificationsCount(c(),'platform')).toBeGreaterThanOrEqual(4)
  expect(game().advanceOrganization()).toBe(true)
  expect(game().archiveCareer(true)).toBe(true)
 }
},240000)
