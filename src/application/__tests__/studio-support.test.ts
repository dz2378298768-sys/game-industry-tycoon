import {expect,it} from 'vitest'
import {createGameWorld} from '@application/factories/create-game-world'
import {studioWork} from '@content/studio-work'
it('接入服务消耗名额、留在存档中且不能重复签约',()=>{
 const g=createGameWorld(42)
 const owner=g.createCompany({name:'接入测试',cityId:'san_francisco',openingScenario:'free',engineFounder:true,startingMarketId:'north_america'})
 expect(g.engineAction({kind:'build',id:'action'}).success).toBe(true)
 g.advanceSimulation(12)
 expect(g.engineAction({kind:'publish',id:'action'}).success).toBe(true)
 const p=g.engineProspects().find(x=>!!x.focus)!
 expect(g.engineAction({kind:'offer',id:p.id,fee:p.cap,integrate:true}).success).toBe(false)
 expect(g.engineAction({kind:'offer',id:p.id,fee:p.cap}).success).toBe(true)
 expect(g.establishStudio()).toBe(true)
 expect(g.recruitFromCandidate(g.listCandidates()[0]!.candidateId).success).toBe(true)
 g.advanceSimulation(120)
 const prospect=g.engineProspects().find(x=>x.id===p.id)!
 expect(prospect.integration).toBeGreaterThan(0)
 expect(g.engineAction({kind:'offer',id:p.id,fee:prospect.cap+prospect.integration,integrate:true}).success).toBe(true)
 const h=createGameWorld(42)
 h.restore(JSON.parse(JSON.stringify(g.serialize())))
 expect(h.getPlayerCompany()!.engineLab!.deals.at(-1)!.integration).toBe(true)
 const w=studioWork(h.getPlayerCompany()!,h.world.employees,h.world.products,h.calendar.currentDayIndex)
 expect(w.installed).toBe(1)
 expect(w.free).toBe(w.capacity-1)
 expect(h.engineAction({kind:'offer',id:p.id,fee:30000,integrate:true}).success).toBe(false)
})

