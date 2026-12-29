import {describe,it,expect} from 'vitest'
import {createGameWorld} from '@application/factories/create-game-world'
import {OPENING_DAY} from '@content/opening-scenarios'
import {syncHistoryLog,stableHistoryId} from '@content/industry-history'
import {priceAppeal} from '@content/price-appeal'
import {parseSave} from '@infrastructure/storage/save-schema'
import type {Product} from '@domain/entities/product'

describe('3.11 救援开局、年鉴事件化与溢价可读性',()=>{
 it('救援开局带老作品、到期债务与低口碑，且存档可往返',()=>{
  const g=createGameWorld(42,{startDay:OPENING_DAY,stackVersion:2})
  g.createCompany({name:'待救工作室',cityId:'san_francisco',startingMarketId:'north_america',openingScenario:'rescue',founder:'game',organizationRules:true})
  const c=g.getPlayerCompany()!
  expect(c.brand).toBe(18)
  expect(c.trust).toBe(32)
  expect(c.loan?.installments.length).toBeGreaterThan(0)
  const old=g.world.products.find(p=>p.companyId===c.id)
  expect(old).toBeDefined()
  expect(old!.name).toBe('失控机库')
  expect(old!.press).toBeDefined()
  expect(c.notebook?.entries[old!.sourceProjectId]?.question).toContain('口碑不佳')
  const restored=parseSave(JSON.parse(JSON.stringify(g.serialize())))
  expect(restored.ok,restored.ok?'':restored.errorCode+':'+restored.errorMessage).toBe(true)
 })
 it('年鉴事件有稳定 ID 且只追加不重复',()=>{
  const g=createGameWorld(42,{startDay:OPENING_DAY,stackVersion:2})
  g.createCompany({name:'年鉴测试',cityId:'san_francisco',startingMarketId:'north_america',openingScenario:'rescue',founder:'game',organizationRules:true})
  const first=syncHistoryLog(g.world)
  expect(first.length).toBeGreaterThan(0)
  expect(first[0]!.id).toBe(stableHistoryId(first[0]!.day,first[0]!.text))
  g.world={...g.world,historyLog:first}
  expect(syncHistoryLog(g.world)).toEqual(first)
 })
 it('溢价提示与模型中爱好者和价格敏感群体的留存一致',()=>{
  const p={launchPriceCents:40,openingForecast:{referenceCents:28,low:1,high:2,competitors:0},
   finalQualityScore:72,brandImpact:40,reception:{fit:65,wave:0,buzz:0,fatigue:0,crowd:0,loyalty:0,repeat:0,points:70},
   qualityProfile:{gameplay:70,technical:70,content:70,art:70,innovation:78}} as unknown as Product
  const a=priceAppeal(p)
  expect(a.premium).toBeGreaterThan(.4)
  expect(a.committed).toBeGreaterThan(a.careful)
  expect(a.note).toContain('比参考价高')
  expect(a.willing).toContain('爱好者')
 })
})
