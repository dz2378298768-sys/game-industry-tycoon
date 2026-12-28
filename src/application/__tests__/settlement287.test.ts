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
import {allocate,reversalRows} from '@content/settlement'
import {eraReview} from '@content/era-review'
import type {Product} from '@domain/entities/product'
import type {SalesRecord} from '@domain/entities/sales-record'
it('同一订单按日锁定发行、商店和主机，部分冲回无尾差',()=>{
 const deal={from:2,until:8,rate:.12,owner:'group',venture:'store'}
 const p={companyId:'studio',technicalPlan:{consoleOwner:'group',deviceId:'console',channelRate:.09},partnerRate:.09,
  publisher:{...deal,rate:.23,venture:'pub'},storefront:deal} as unknown as Product
 const channel={id:'store',units:3,fee:359,rebate:45,exclusive:false}
 const a=allocate(p,8,7,999,.2,channel)
 expect(a.map(x=>x.amount)).toEqual([1608,359,629])
 expect(allocate(p,9,7,999,.2).map(x=>x.kind)).toEqual(['主机'])
 expect(allocate({...p,companyId:'group'},8,7,999,.2,channel)).toEqual([])
 const r={allocations:a,grossUnits:7} as SalesRecord
 const partial=[...reversalRows(r,0,2),...reversalRows(r,2,4),...reversalRows(r,6,1)]
 for(const row of a)expect(partial.filter(t=>t.kind===row.kind).reduce((s,x)=>s+x.amount,0)).toBe(row.amount)
})
it('在售订单过期停售后退款、重放和读档，逐笔对账',()=>{
 const {game,c,row,day,go,act,prospects,reload,check}=setup()
 const id=prospects().find(p=>row().devices.includes(deviceOf(p)))!.id
 act({action:'invite',target:id})
 go(20)
 const product=()=>game().world.products.find(p=>p.id===id)!
 const r=product().salesByPeriod.find(x=>x.channel?.fee&&x.grossUnits>=2)!
 expect(r.allocations?.some(a=>a.kind==='商店')).toBe(true)
 go(190);reload()
 product().status='retired'
 const before=game().finance.getCashBalance(c().id)
 const cmd={requestId:'back',productId:id,salesRecordId:r.id,requestedUnits:r.grossUnits-r.actualRefundUnits,dayIndex:day()}
 const res=game().requestPlayerRefund(cmd)
 expect(res.result?.outcome,res.message).toBe('posted')
 const fee=reversalRows(r,r.actualRefundUnits,cmd.requestedUnits).find(a=>a.kind==='商店')!.amount
 expect(game().finance.getCashBalance(c().id)).toBe(before-fee)
 expect(game().requestPlayerRefund(cmd).result?.outcome).toBe('deduplicated')
 check();reload();check()
 expect(game().finance.getCashBalance(c().id)).toBe(before-fee)
},60000)
it('代理达标从次日降档，历史销售比例不变',()=>{
 const g=createGameWorld(42,{startDay:OPENING_DAY,stackVersion:2})
 const c=g.createCompany({name:'东海',cityId:'san_francisco',openingScenario:'free',startingMarketId:'north_america',founder:'publishing',organizationRules:true})
 const p=g.world.products.find(p=>p.status==='active'&&!p.publisher)!
 expect(g.industryOrder({kind:'publishing',action:'start',target:p.id,tier:0}).success).toBe(true)
 const v=ventures(c)[0]!
 v.agencyThreshold=1
 g.advanceSimulation(30)
 const rows=g.world.products.find(q=>q.id===p.id)!.salesByPeriod.flatMap(r=>r.allocations?.filter(a=>a.ref===v.id)??[])
 expect(rows[0]?.rate).toBe(.16);expect(rows.at(-1)?.rate).toBe(.08)
 expect(rows.reduce((s,a)=>s+a.amount,0)).toBe(ventures(g.getPlayerCompany())[0]!.income)
})
for(const year of [1980,1995,2010,2026,2037])it('产业检查点 '+year,()=>{
 const {game,c,day,reload}=setup(gregorianToDayIndex(year,1,1))
 const snap=()=>eraReview(day(),c(),game().world.companies,game().world.products)
 const view=snap()
 console.log('ERA',year,JSON.stringify(view))
 expect(view.yearbook).toBeLessThan(year)
 expect(view.future).toBe(year>2026)
 expect(view.tech).toBeTruthy()
 expect(view.device).toBeTruthy()
 reload();expect(snap()).toEqual(view)
},60000)
