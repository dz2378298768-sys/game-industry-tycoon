import {createGameWorld} from '@application/factories/create-game-world'
import {OPENING_DAY} from '@content/opening-scenarios'
import {parseSave} from '@infrastructure/storage/save-schema'
import {describe,expect,it} from 'vitest'
import type {Company} from '@domain/entities/company'
import type {Product} from '@domain/entities/product'
import {emptyEntry,highlights,journalText,prompt} from '@content/play-journal'
import {RELEASE_DESIGNS,defaultDesignOptions} from '@content/release-design'
const c={id:'studio'} as Company
describe('3.19 试玩手记',()=>{
 it.each(Object.keys(RELEASE_DESIGNS))('%s 三款独立游戏也能记录，不混算街机与家用机',genreId=>{
  const catalog=[1,2,3,4].map(i=>({id:String(i),launchDay:i,companyId:c.id,genreId,name:'作品'+i,designOptionIds:defaultDesignOptions(),supportedPlatformIds:['arcade_classic'],salesByPeriod:[{platformId:'arcade_classic',grossUnits:9},{platformId:'pc_pre_ibm',grossUnits:4}]} as unknown as Product))
  const rows=highlights(c,[...catalog,{...catalog[0]!,companyId:'other'}],'game',3)
  expect(rows).toHaveLength(3)
  expect(rows[2]).toContain('作品3')
  expect(rows[2]).toContain('9 局 / 4 份')
  expect(prompt('game',rows.length)).toContain('第四款')
 })
 it('不替玩家评分或选择意愿',()=>{
  const e=emptyEntry()
  const text=journalText('game','1980',[],prompt('game',3),e)
  expect(text.match(/未记录/g)).toHaveLength(5)
  expect(text).toContain('未选择')
 })
 it.each(['platform','hardware','publishing','engine'] as const)('%s 业务独立提问',kind=>{
  expect(prompt(kind,3)).not.toContain('第四款')
  expect(highlights(c,[],kind,1)).toEqual([])
 })
})

it.each(['game','engine','platform','hardware','publishing'] as const)('救援场景 %s 周转款保留旧债且只能追加一次',founder=>{
 const g=createGameWorld(42,{startDay:OPENING_DAY,stackVersion:2})
 const c=g.createCompany({name:'试验',cityId:'san_francisco',startingMarketId:'north_america',openingScenario:'rescue',founder,organizationRules:true})
 const old=g.getPlayerCompany()!.loan!
 if(founder==='game'){
  g.readReport(g.world.products.find(p=>p.companyId===c.id)!.id)
  expect(g.getOpeningTutorialProgress()?.released).toBe(false)
 }
 const before=g.finance.getCashBalance(c.id)
 expect(g.takeSmallLoan(1000000).success).toBe(false)
 const merged=g.takeSmallLoan(500000).result!
 expect(merged.installments.map(x=>x.dueDay)).toEqual(old.installments.map(x=>x.dueDay))
 expect(merged.installments.reduce((a,t)=>a+t.amountCents,0)).toBe(1166000)
 expect(g.finance.getCashBalance(c.id)).toBe(before+500000)
 const restored=parseSave(JSON.parse(JSON.stringify(g.serialize())))
 expect(restored.ok).toBe(true)
 if(!restored.ok)return
 g.restore(restored.state)
 expect(g.takeSmallLoan(500000).success).toBe(false)
 g.advanceSimulation(merged.installments[0]!.dueDay-OPENING_DAY)
 expect(g.getPlayerCompany()!.loan!.installments[0]!.paidDay).toBeDefined()
})
