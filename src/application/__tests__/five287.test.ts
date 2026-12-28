import {it,expect} from 'vitest'
import {createGameWorld} from '@application/factories/create-game-world'
import {OPENING_DAY} from '@content/opening-scenarios'
import {standard,quoteConsole} from '@content/console-design'
import {ventures} from '@content/industry-network'
import {parseSave} from '@infrastructure/storage/save-schema'
it('五业联动授权 · 自研主机上的第三方游戏，平台独占并代理发行',()=>{
 const g=createGameWorld(42,{startDay:OPENING_DAY,stackVersion:2})
 const c=()=>g.getPlayerCompany()!
 g.createCompany({name:'天穹',cityId:'san_francisco',startingMarketId:'north_america',openingScenario:'free',founder:'engine',organizationRules:true})
 // Isolate settlement from the separate full progression tests.
 c().organization!.businesses.push('publishing','platform','hardware')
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
 for(const module of ['input_mapping','memory_tools','audio_synthesis','collision_physics']){
   const start=g.engineAction({kind:'build',id:module,deviceId:id})
   expect(start.success,start.message).toBe(true)
   g.advanceSimulation(c().engineLab!.build!.finish-day())
   expect(g.engineAction({kind:'publish',id:module}).success).toBe(true)
 }
 const find=()=>g.world.products.find(p=>p.technicalPlan?.deviceId===id&&p.technicalPlan.engine.origin==='license'&&p.companyId!==c().id&&p.status==='active'&&!p.publisher&&!p.storefront)
 for(let i=0;i<120&&!find();i++){
   for(const peer of g.engineProspects().filter(q=>q.device?.id===id&&q.cap>=100&&!q.live))g.engineAction({kind:'offer',id:peer.id,fee:Math.floor(peer.cap/200)*100})
   g.advanceSimulation(15)
 }
 console.log('CLIENTS',c().engineLab?.deals.length,g.world.projects.filter(q=>q.technicalPlan?.engine.origin==='license'&&q.technicalPlan?.deviceId===id).length)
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
 expect(p.technicalPlan?.engine.origin).toBe('license')
 const engineId=p.technicalPlan!.engine.licenseId!
 const license=g.finance.getAllTransactions().filter(t=>t.referenceId===engineId)
 expect(license).toHaveLength(2)
 expect(license.reduce((s,t)=>s+t.amountCents,0)).toBe(0)
 expect(license.some(t=>t.companyId===p.companyId&&t.amountCents<0)).toBe(true)
 const tx=g.finance.getTransactionsByCompany(c().id)
 for(const a of r.allocations!)expect(tx.some(t=>t.referenceId===a.ref&&t.day===r.dayIndex&&t.amountCents===a.amount)).toBe(true)
 for(const v of ventures(c()))expect(tx.filter(t=>t.referenceId===v.id).reduce((a,t)=>a+t.amountCents,0)).toBe(v.income-v.cost)
 console.log('FIVE',title.name,p.technicalPlan?.engine.origin,JSON.stringify(r))
 const save=parseSave(JSON.parse(JSON.stringify(g.serialize())))
 if(!save.ok)throw Error(save.errorMessage)
 const next=createGameWorld(42);next.restore(save.state)
 expect(next.advanceSimulation(1).totalDays).toBe(1)
},90000)
