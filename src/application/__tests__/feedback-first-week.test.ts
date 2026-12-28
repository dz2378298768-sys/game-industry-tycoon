import {expect,it} from 'vitest'
import {createGameWorld} from '@application/factories/create-game-world'
import {OPENING_DAY} from '@content/opening-scenarios'
import {judge} from '@content/product-critics'
import {openingUnits,weekEnd} from '@content/industry-history'
import {craftWork} from '@simulation/systems/development-plan'
import {growQualityEstimate} from '@simulation/systems/qa-quality'
import {parseSave} from '@infrastructure/storage/save-schema'
import type {Product} from '@domain/entities/product'
function make(){
 const g=createGameWorld(42,{startDay:OPENING_DAY,stackVersion:2})
 g.createCompany({name:'松林',cityId:'san_francisco',startingMarketId:'north_america',openingScenario:'free',founder:'game',organizationRules:true})
 return g
}
it('首周从可售日起算，零销量日占一天，旧档与存读一致',()=>{
 const g=make(),p=g.world.products[0]!
 const start=p.launchDay
 for(const offset of [0,1]){
  const q={...p,firstSellingDay:start+offset,salesByPeriod:[1,6,7,8].map(i=>({dayIndex:start+offset+i,grossUnits:i}))} as Product
  expect(weekEnd(q)).toBe(start+offset+6)
  expect(openingUnits(q)).toBe(7)
  expect(openingUnits(q,1)).toBe(0)
  delete q.firstSellingDay
  if(offset)q.audienceModel=1
  else delete q.audienceModel
  expect(openingUnits(q)).toBe(7)
 }
 p.firstSellingDay=start+1
 const saved=parseSave(JSON.parse(JSON.stringify(g.serialize())))
 expect(saved.ok&&saved.state.products[0]?.firstSellingDay).toBe(start+1)
})
it('相同的制作投入与作品评测不因工作室身份改变，超额工时不重复计分',()=>{
 const g=make()
 const p=g.world.products[0]!
 const quantity={design:180,programming:240,art:120}
 const plan={productionWork:quantity}
 const left={design:0,programming:8,art:5}
 const work=craftWork(plan,left,quantity)
 expect(work.design).toBe(0)
 expect(work).toEqual(craftWork(plan,left,left))
 const players=[g.getPlayerCompany()!.id,p.companyId]
 const results=players.map(companyId=>{
  const build={companyId,qualityEstimate:p.qualityProfile}
  return judge({...p,companyId,qualityProfile:growQualityEstimate(build,work)},[])
 })
 expect(results[0]).toEqual(results[1])
 const base=judge({...p,defectLevel:0},[])
 expect(judge({...p,defectLevel:70},[]).values[4]).toBeLessThan(base.values[4]!)
})
it('同行的真实立项和上市有不同的玩法和媒体结果',()=>{
 const g=make();g.advanceSimulation(365)
 const cohort=g.world.products.filter(p=>p.launchDay>OPENING_DAY)
 expect(new Set(cohort.map(p=>p.reviewScore)).size).toBeGreaterThan(3)
 expect(cohort.every(p=>p.firstSellingDay===p.launchDay)).toBe(true)
 expect(new Set(cohort.map(p=>p.designOptionIds?.join())).size).toBeGreaterThan(2)
},60000)
