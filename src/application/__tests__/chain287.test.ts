import {it,expect} from 'vitest'
import {createGameWorld} from '@application/factories/create-game-world'
import {OPENING_DAY} from '@content/opening-scenarios'
import {standard,quoteConsole} from '@content/console-design'
import {ventures} from '@content/industry-network'
import {parseSave} from '@infrastructure/storage/save-schema'
it('集团三方收款 · 自研主机上的第三方游戏，平台独占并代理发行',()=>{
 const g=createGameWorld(42,{startDay:OPENING_DAY,stackVersion:2})
 const c=()=>g.getPlayerCompany()!
 g.createCompany({name:'天穹',cityId:'san_francisco',startingMarketId:'north_america',openingScenario:'free',founder:'hardware',organizationRules:true})
 // Isolate settlement from the separate full progression tests.
 c().organization!.businesses.push('publishing','platform')
 const order=(o:Parameters<typeof g.industryOrder>[0])=>{
   const out=g.industryOrder(o)
   expect(out.success,out.message).toBe(true)
 }
 const day=()=>g.calendar.currentDayIndex
 order({kind:'hardware',action:'start',name:'海星',design:standard,price:quoteConsole(day(),standard).price})
 const id=ventures(c())[0]!.id
 g.advanceSimulation(ventures(c())[0]!.ready-day())
 order({kind:'hardware',id,action:'produce',batch:100})
 order({kind:'hardware',id,action:'automatic'})
 order({kind:'hardware',id,action:'support'})
 order({kind:'platform',action:'start',name:'海星商城',target:id,price:8})
 g.advanceSimulation(14)
 const shop=ventures(c())[1]!.id
 const find=()=>g.world.products.find(p=>p.technicalPlan?.deviceId===id&&p.companyId!==c().id&&p.status==='active'&&!p.publisher&&!p.storefront)
 for(let i=0;i<48&&!find();i++)g.advanceSimulation(15)
 const title=find()!
 expect(title).toBeTruthy()
 order({kind:'publishing',action:'start',target:title.id,tier:1})
 order({kind:'platform',action:'exclusive',target:title.id,id:shop,price:99999999})
 g.advanceSimulation(50)
 const p=g.world.products.find(t=>t.id===title.id)!
 const r=p.salesByPeriod.find(r=>r.allocations?.length===3)!
 expect(r).toBeTruthy()
 expect(r.channel!.exclusive).toBe(true)
 expect(r.channel!.units).toBe(r.grossUnits)
 expect(r.allocations!.reduce((n,a)=>n+a.amount,0)+r.netSalesRevenueCents).toBe(r.grossRevenueCents)
 const tx=g.finance.getTransactionsByCompany(c().id)
 for(const v of ventures(c()))expect(tx.filter(t=>t.referenceId===v.id).reduce((a,t)=>a+t.amountCents,0)).toBe(v.income-v.cost)
 console.log('CHAIN',title.name,p.technicalPlan?.engine.origin,JSON.stringify(r))
 const save=parseSave(JSON.parse(JSON.stringify(g.serialize())))
 if(!save.ok)throw Error(save.errorMessage)
 const next=createGameWorld(42);next.restore(save.state)
 expect(next.advanceSimulation(1).totalDays).toBe(1)
},90000)
