import {expect,it} from 'vitest'
import {createGameWorld} from '@application/factories/create-game-world'
import {defaultDesignOptions} from '@content/release-design'
import {engineTools,term} from '@content/engine-business'
import {parseSave} from '@infrastructure/storage/save-schema'
const open=(engineFounder=true,openingScenario:'free'|'founder'|'competition'|'rescue'='founder')=>{
 const g=createGameWorld(42)
 g.createCompany({name:'晨光',cityId:'san_francisco',openingScenario,engineFounder,startingMarketId:'north_america'})
 return g
}
const gameParams={name:'开场',genreId:'action',themeId:'robots',designOptionIds:defaultDesignOptions(),fixedDevelopmentCosts:true,hrb:.45,budgetCapacityCents:2000000,targetPlatformIds:['arcade_pre_1975'],audienceSegmentIds:['arcade_enthusiasts']}
for (const mode of ['free','founder','competition','rescue'] as const)it('引擎创业 · '+mode,()=>{
 const g=open(true,mode)
 const owner=g.getPlayerCompany()!
 const start=g.finance.getCashBalance(owner.id)
 const build={kind:'build' as const,id:'action',name:'星火'}
 expect(g.engineAction(build).success).toBe(true)
 expect(g.engineAction(build).success).toBe(false)
 expect(g.engineAction({kind:'publish',id:'action'}).success).toBe(false)
 expect(g.finance.getCashBalance(owner.id)).toBe(start-75000)
 expect(g.startResearch('action').success).toBe(false)
 g.advanceSimulation(12)
 expect(g.engineAction({kind:'publish',id:'action'}).success).toBe(true)
 expect(g.engineAction({kind:'publish',id:'action'}).success).toBe(false)
 const p=g.engineProspects().find(x=>x.cap>0)!
 const cash=g.finance.getCashBalance(owner.id),budget=g.finance.getCashBalance(p.id)
 const offer={kind:'offer' as const,id:p.id,fee:p.cap}
 expect(g.engineAction({...offer,fee:p.cap+100}).success).toBe(false)
 expect(g.engineAction({...offer,fee:-100}).success).toBe(false)
 expect(g.engineAction(offer).success).toBe(true)
 expect(g.engineAction(offer).success).toBe(false)
 expect(g.finance.getCashBalance(p.id)).toBe(budget-p.cap)
 expect(g.finance.getCashBalance(owner.id)).toBe(cash+p.cap)
 expect(g.world.products.filter(p=>p.companyId===owner.id)).toHaveLength(0)
 if(mode==='founder')expect(g.getOpeningTutorialProgress()?.ready).toBe(true)
 expect(parseSave(JSON.parse(JSON.stringify(g.serialize()))).ok).toBe(true)
})
it('授权期间项目采用技术，续签锁定新版本，读档不额外入账',()=>{
 const g=open()
 g.engineAction({kind:'build',id:'action'})
 g.advanceSimulation(12)
 g.engineAction({kind:'publish',id:'action'})
 const p=g.engineProspects().find(x=>x.focus)!
 const send={kind:'offer' as const,id:p.id,fee:30000}
 expect(g.engineAction(send).success).toBe(true)
 g.engineAction({kind:'build',id:'shooter'})
 const h=createGameWorld(42)
 h.restore(JSON.parse(JSON.stringify(g.serialize())))
 h.advanceSimulation(16)
 expect(h.engineAction({kind:'publish',id:'shooter'}).success).toBe(true)
 expect(h.engineProspects().find(x=>x.id===p.id)?.live?.version).toBe(1)
 h.advanceSimulation(term-16)
 expect(h.world.projects.some(x=>x.companyId===p.id&&x.techId==='action')).toBe(true)
 expect(h.engineAction(send).success).toBe(true)
 expect(h.getPlayerCompany()!.engineLab!.deals.map(d=>d.version)).toEqual([1,2])
})
it('不制作游戏也能经营一年，首版与续签全部走账本',()=>{
 const g=open(true,'free')
 for (const id of ['action','shooter','adventure']){
   expect(g.engineAction({kind:'build',id}).success).toBe(true)
   const build=g.getPlayerCompany()!.engineLab!.build!
   g.advanceSimulation(build.finish-build.started)
   expect(g.engineAction({kind:'publish',id}).success).toBe(true)
 }
 for(let i=0;i<4;i++){
   for(const p of g.engineProspects()){
     if(p.cap>=100&&!p.live)expect(g.engineAction({kind:'offer',id:p.id,fee:Math.floor(p.cap*0.85/100)*100}).success).toBe(true)
   }
   if(i<3)g.advanceSimulation(term)
 }
 const owner=g.getPlayerCompany()!,lab=owner.engineLab!
 const tx=g.finance.getTransactionsByCompany(owner.id)
 expect(lab.deals.length).toBeGreaterThan(3)
 expect(tx.filter(t=>t.category==='contract_payment').reduce((v,t)=>v+t.amountCents,0)).toBe(lab.deals.reduce((v,t)=>v+t.fee,0))
 expect(g.world.products.filter(x=>x.companyId===owner.id)).toHaveLength(0)
 console.log('ENGINE_YEAR',g.calendar.currentDayIndex,lab.deals.length,lab.deals.reduce((s,t)=>s+t.fee,0),g.finance.getCashBalance(owner.id))
})
it('开发商采购可用于游戏，未取得所有权，过期不可新立项',()=>{
 const g=open(false)
 expect(g.getPlayerCompany()?.engineLab).toBeUndefined()
 g.advanceSimulation(1)
 const p=g.engineProspects()[0]!
 expect(g.engineAction({kind:'buy',id:p.id}).success).toBe(true)
 expect(g.engineAction({kind:'buy',id:p.id}).success).toBe(false)
 const owner=g.getPlayerCompany()!
 expect(owner.technologies??[]).not.toContain(p.market)
 expect(engineTools(owner,term+1)).not.toContain(p.market)
 const h=createGameWorld(42);h.restore(JSON.parse(JSON.stringify(g.serialize())))
 h.advanceSimulation(term)
 expect(h.createExecutionProject({...gameParams,techId:p.market}).success).toBe(false)
 expect(g.createExecutionProject({...gameParams,techId:p.market}).success).toBe(true)
})
