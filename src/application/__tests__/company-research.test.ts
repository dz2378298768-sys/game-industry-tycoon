import { expect,it } from 'vitest'
import { createGameWorld } from '@application/factories/create-game-world'
import { defaultDesignOptions } from '@content/release-design'
import { discoveries,advancedThemes } from '@content/company-research'
const params={name:'初作',genreId:'action',themeId:'robots',designOptionIds:defaultDesignOptions(),
  fixedDevelopmentCosts:true,hrb:.45,budgetCapacityCents:2000000,
  targetPlatformIds:['arcade_pre_1975'],audienceSegmentIds:['arcade_enthusiasts']}
it('先实践再解锁，研发只扣一次费，存档续研后可组合应用',()=>{
 const g=createGameWorld(41)
 const c=g.createCompany({name:'研发',openingScenario:'free',cityId:'san_francisco',startingMarketId:'north_america'})
 expect(discoveries.length).toBe(8)
 expect(advancedThemes.length).toBe(8)
 expect(g.startResearch('action').success).toBe(false)
 expect(g.createExecutionProject({...params,themeId:'scrap'}).success).toBe(false)
 expect(g.createExecutionProject({...params,techId:'action'}).success).toBe(false)
 const result=g.createExecutionProject(params)
 g.advanceSimulation(60)
 expect(g.launchProject(result.result!.developmentProjectId,28).success).toBe(true)
 const cash=g.finance.getCashBalance(c.id)
 expect(g.startResearch('action').success).toBe(true)
 expect(g.startResearch('action').success).toBe(false)
 expect(g.finance.getCashBalance(c.id)).toBe(cash-60000)
 g.advanceSimulation(6)
 const h=createGameWorld(41)
 h.restore(JSON.parse(JSON.stringify(g.serialize())))
 expect(h.getPlayerCompany()?.research?.id).toBe('action')
 h.advanceSimulation(6)
 expect(h.getPlayerCompany()?.technologies).toEqual(['action'])
 expect(h.startResearch('action').success).toBe(false)
 const next=h.createExecutionProject({...params,name:'混合',genreId:'racing',techId:'action',themeId:'scrap'})
 expect(next.success).toBe(true)
 const id=next.result!.developmentProjectId
 expect(h.world.projects.find(p=>p.id===id)?.qualityTargets.innovation).toBe(69)
 h.advanceSimulation(80)
 expect(h.launchProject(id,28).result).toMatchObject({techId:'action',themeId:'scrap',genreId:'racing'})
})
it('重要竞争公司用已有作品独立研发，玩家没有自动获得技术',()=>{
 const g=createGameWorld(42)
 g.createCompany({name:'同行',openingScenario:'competition',cityId:'san_francisco',startingMarketId:'north_america'})
 g.advanceSimulation(48)
 const rival=g.world.companies.find(c=>c.id==='ai-lunar_lark')!
 expect(rival.technologies).toContain('action')
 expect(g.finance.getTransactionsByCompany(rival.id).filter(t=>t.referenceId==='research:'+rival.id+':action')).toHaveLength(1)
 expect(g.getPlayerCompany()?.technologies).toBeUndefined()
})
