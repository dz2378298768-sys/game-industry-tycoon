import {it,expect} from 'vitest'
import {createGameWorld} from '@application/factories/create-game-world'
import {OPENING_DAY as day} from '@content/opening-scenarios'
import {season,survey,settleHistory,target,momentum,coverage,pitch,migration} from '@content/chronicle'
import {deviceTargets} from '@content/platform-tech'
import {parseSave} from '@infrastructure/storage/save-schema'
import type {Product} from '@domain/entities/product'
import {newLegacy} from '@content/legacy'
function fixture(){
 const g=createGameWorld(42,{startDay:day,stackVersion:2})
 g.createCompany({name:'春分',cityId:'san_francisco',startingMarketId:'north_america',openingScenario:'free',organizationRules:true,founder:'game'})
 const c=g.getPlayerCompany()!
 c.legacy=newLegacy(day)
 const end=season(day).end
 const product=(name:string,genreId:string,value:number,companyId=c.id)=>({name,genreId,companyId,launchDay:day,supportedPlatformIds:['test'],salesByPeriod:[{dayIndex:day,grossRevenueCents:value,grossUnits:1},{dayIndex:end+1,grossRevenueCents:9000,grossUnits:1}]}) as Product
 const a=product('甲','action',900),b=product('乙','racing',50,'comp'),d=product('丙','racing',50,'comp')
 const w={...g.world,products:[a,b,d]}
 settleHistory(w,c,day)
 settleHistory(w,c,end)
 const log=c.legacy.chronicle!
 return {g,c,a,b,d,w,end,log,prev:log.issues[0]!}
}
it('闰年与跨年季度不遗漏',()=>{
 expect(season(day).end-day).toBe(90)
 expect(season(day+365).end).toBe(day+365)
 expect(season(day+366).start).toBe(day+366)
})
it('仅计当季，重复结算不改历史',()=>{
 const {a,c,w,end,log,prev}=fixture()
 expect(prev.total).toBe(1000)
 a.name='新名'
 settleHistory(w,c,end)
 expect(log.issues).toHaveLength(1)
 expect(prev.firms[0]!.star).toBe('甲')
 expect(survey(w,c,end+1,end+2).total).toBe(27000)
})
it('供求偏差有上下限，冷门空白有机会',()=>{
 const {prev}=fixture()
 expect(momentum(prev,'action')).toBeCloseTo(1.09)
 expect(momentum(prev,'racing')).toBeCloseTo(.91)
 expect(momentum(prev,'strategy')).toBeCloseTo(1.04)
 expect(momentum(undefined,'action')).toBe(1)
})
it('集团当季只能确定一个推广方向，次日生效，季度结束后失效',()=>{
 const {a,b,c,end}=fixture()
 expect(target(c,'engine',end,'lead')).toBe(false)
 c.organization!.businesses.push('engine')
 expect(target(c,'game',end,'lead')).toBe(true)
 expect(target(c,'engine',end+1,'lead')).toBe(false)
 expect(coverage(c,a,end)).toBe(1)
 expect(coverage(c,a,end+1)).toBe(1.08)
 expect(coverage(c,b,end+1)).toBe(1)
 expect(coverage(c,{...a,genreId:'racing'},end+1)).toBe(.95)
 expect(coverage(c,a,season(end+1).end+1)).toBe(1)
})
it('相同初始作品在错位与追热两种决策下方向相反',()=>{
 const x=fixture(),y=fixture()
 target(x.c,'game',x.end,'lead');target(y.c,'game',y.end,'other')
 expect(coverage(x.c,x.a,x.end+1)).toBeGreaterThan(coverage(y.c,y.a,y.end+1))
 expect(survey(x.w,x.c,x.end+1,x.end+1).hits).toBe(9000)
 expect(survey(y.w,y.c,y.end+1,y.end+1).misses).toBe(9000)
})
it('集团跨业影响不重复计入行业总流水',()=>{
 const {c,b,w,end}=fixture()
 const game={...b,technicalPlan:{deviceId:'machine',deviceLabel:'设备',consoleOwner:c.id,engine:{seller:c.id,origin:'license'}}} as Product
 const x=survey({...w,products:[game]},c,day,end)
 expect(x.total).toBe(50)
 expect(x.overlap).toBe(1)
 expect(x.chains?.[0]?.roles).toEqual(['engine','hardware'])
})
it('模拟跟进只读已结束的季度，每季最多两项',()=>{
 const {c,end,log}=fixture()
 const keys=['甲','乙','丙','丁','戊','己'].map(name=>({...c,name}))
 expect(keys.every(k=>pitch(c,k,'racing',end)==='racing')).toBe(true)
 expect(keys.some(k=>pitch(c,k,'racing',end+1)==='action')).toBe(true)
 log.moves.push('a','b')
 expect(keys.every(k=>pitch(c,k,'racing',end+1)==='racing')).toBe(true)
})
it('同机种跟进只选仍可用的热门设备',()=>{
 const {c,end,prev}=fixture()
 const devices=deviceTargets(end+1,c.startingMarketId)
 const base=devices[0]!,other=devices.find(x=>x.bucket===base.bucket&&x.id!==base.id)!
 expect(other).toBeDefined()
 prev.devices=[{...prev.devices[0]!,id:other.id},prev.devices[0]!]
 expect(['甲','乙'].some(name=>migration(c,{...c,name},base,end+1)?.id===other.id)).toBe(true)
 prev.devices[0]!.id='retired'
 expect(migration(c,c,base,end+1)).toEqual(base)
})
it('旧档无季报字段仍能推进，读档保留新季度',()=>{
 const {g,c}=fixture()
 delete c.legacy!.chronicle
 g.advanceSimulation(93)
 const save=parseSave(JSON.parse(JSON.stringify(g.serialize())))
 if(!save.ok)throw Error(save.errorMessage)
 const restored=createGameWorld(42)
 restored.restore(save.state)
 expect(restored.getPlayerCompany()!.legacy!.chronicle!.issues).toHaveLength(1)
 restored.advanceSimulation(91)
 expect(restored.getPlayerCompany()!.legacy!.chronicle!.issues).toHaveLength(2)
})

it('领头设备过于拥挤时，有工作室会寻找同类替代设备',()=>{
 const {c,end,prev}=fixture()
 const devices=deviceTargets(end+1,c.startingMarketId)
 const base=devices[0]!
 prev.devices=[{...prev.devices[0]!,id:base.id},prev.devices[0]!]
 const selected=['A','B','C'].map(name=>migration(c,{...c,name},base,end+1))
 expect(selected.some(x=>x?.id!==base.id&&x?.bucket===base.bucket)).toBe(true)
 expect(selected.some(x=>x?.id===base.id)).toBe(true)
})
it('有两款成交的跨设备龙头可吸引新工作室',()=>{
 const {c,end,prev}=fixture()
 const devices=deviceTargets(end+1,c.startingMarketId)
 const base=devices[0]!,other=devices.find(t=>t.bucket!==base.bucket)!
 prev.devices=[{...prev.devices[0]!,id:other.id},prev.devices[0]!]
 const choices=()=>['A','B','C','D','E'].map(name=>migration(c,{...c,name},base,end+1))
 expect(choices().some(x=>x?.id===other.id)).toBe(true)
 prev.devices[0]!.titles=1
 expect(choices().every(x=>x?.id===base.id)).toBe(true)
})
