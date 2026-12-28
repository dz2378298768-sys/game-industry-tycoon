import { expect,it } from 'vitest'
import { createGameWorld } from '@application/factories/create-game-world'
import { defaultDesignOptions } from '@content/release-design'
import { reception, themes } from '@content/theme-market'

it('题材偏好随地区时间变化，发售后记录留存，照搬续作与改编的反应不同',()=>{
  const game=createGameWorld(42)
  game.createCompany({name:'创作',openingScenario:'free',cityId:'san_francisco',startingMarketId:'north_america'})
  const design=defaultDesignOptions()
  const signal=(day:number)=>reception([], 'north_america',day,'simulation','space',design)!
  expect(themes).toHaveLength(8)
  expect(signal(1).wave).not.toBe(signal(121).wave)
  const result=game.createExecutionProject({
    name:'月球港',genreId:'simulation',themeId:'space',designOptionIds:design,fixedDevelopmentCosts:true,
    targetPlatformIds:['arcade_pre_1975'],audienceSegmentIds:['arcade_enthusiasts'],hrb:.45,budgetCapacityCents:2000000,
  })
  game.advanceSimulation(60)
  const released=game.launchProject(result.result!.developmentProjectId,28).result!
  expect(released.themeId).toBe('space')
  expect(released.reception?.fit).toBeGreaterThan(0)
  game.advanceSimulation(30)
  const restored=createGameWorld(42)
  restored.restore(JSON.parse(JSON.stringify(game.serialize())))
  const products=restored.world.products
  expect(products.find(x=>x.id===released.id)?.reception).toEqual(released.reception)
  const compare=(opts:string[])=>reception(products,'north_america',150,'simulation','space',opts,released.id)!
  expect(compare(design).loyalty).toBeGreaterThan(0)
  // The series already pays repeat pressure. Only another release should add theme fatigue.
  expect(compare(design).repeat).toBe(12)
  expect(compare(design).fatigue).toBe(0)
  const rival={...released,id:'other-title',companyId:'other-studio'}
  const crowded=reception([...products,rival],'north_america',150,'simulation','space',design,released.id)!
  expect(crowded.fatigue).toBe(9)
  expect(crowded.repeat).toBe(compare(design).repeat)
  expect(compare(design).points).toBeLessThan(compare(['core-advanced',...design.slice(1)]).points)
})
