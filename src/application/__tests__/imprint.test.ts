import {it,expect} from 'vitest'
import {createGameWorld} from '@application/factories/create-game-world'
import {OPENING_DAY} from '@content/opening-scenarios'
import {parseSave} from '@infrastructure/storage/save-schema'
import {standard,quoteConsole} from '@content/console-design'
import {ventures} from '@content/industry-network'
import {configure} from '@content/office'
import {designLine,edition,lineOf,pairLines,mature,bindNew,strength,brandReach,engineBrand,hardwareBrand,threshold} from '@content/imprint'
import type {Product} from '@domain/entities/product'
function sample(){
 const g=createGameWorld(42,{startDay:OPENING_DAY,stackVersion:2})
 g.createCompany({name:'城南',cityId:'san_francisco',startingMarketId:'north_america',openingScenario:'free',organizationRules:true,founder:'hardware'})
 const c=g.getPlayerCompany()!,d=()=>g.calendar.currentDayIndex
 const set=(limit=3500000,reserve=0,on=true)=>configure(c,d(),'hardware',true,limit,reserve,on)
 return {g,c,d,set}
}
function consoleShop(){
 const a=sample(),{g,c,d}=a
 expect(g.industryOrder({kind:'hardware',action:'start',name:'朝阳',design:standard,price:Math.round(quoteConsole(d(),standard).price)}).success).toBe(true)
 g.advanceSimulation(ventures(c)[0]!.ready-d())
 const current=g.getPlayerCompany()!,v=ventures(current)[0]!
 expect(g.industryOrder({kind:'hardware',action:'produce',batch:50,id:v.id}).success).toBe(true)
 return {...a,c:current,v,set:(limit=3500000,reserve=0,on=true)=>configure(g.getPlayerCompany()!,d(),'hardware',true,limit,reserve,on)}
}

it('无默认品牌，拒绝空白名称、未开放路线和不存在的产品',()=>{
 const {g,c,d}=sample()
 expect(designLine(g.world,c,d(),'hardware',' ','红',0,false,true)).toBe(false)
 expect(designLine(g.world,c,d(),'hardware','银河','红',0,false,true,'missing')).toBe(false)
 expect(designLine(g.world,c,d(),'game','银河','红',0,false,true)).toBe(false)
 expect(c.imprints).toBeUndefined()
})
it('硬件首发自动挂标，追加生产不重复，存读档保留定位',()=>{
 const {g,c,d}=sample()
 expect(designLine(g.world,c,d(),'hardware','星火','银翼',0,true,true,'',2)).toBe(true)
 expect(g.industryOrder({kind:'hardware',action:'start',name:'朝阳',design:standard,price:Math.round(quoteConsole(d(),standard).price)}).success).toBe(true)
 g.advanceSimulation(ventures(c)[0]!.ready-d())
 const v=ventures(g.getPlayerCompany()!)[0]!
 for(let i=0;i<2;i++)expect(g.industryOrder({kind:'hardware',action:'produce',batch:50,id:v.id}).success).toBe(true)
 const line=lineOf(g.getPlayerCompany(),'hardware')!
 expect(line.items).toHaveLength(1)
 expect(line.items[0]!.ink).toBe(2)
 const raw=parseSave(JSON.parse(JSON.stringify(g.serialize())))
 if(!raw.ok)throw Error(raw.errorMessage)
 const restored=createGameWorld(42);restored.restore(raw.state)
 expect(restored.getPlayerCompany()?.imprints).toEqual(g.getPlayerCompany()?.imprints)
 restored.advanceSimulation(91)
 expect(lineOf(restored.getPlayerCompany(),'hardware')?.items[0]?.closed).toBeDefined()
})
it('不能重复挂标，修改新方案不改变在售产品',()=>{
 const {g,c,d,v}=consoleShop()
 const add=(key:string)=>designLine(g.world,c,d(),'hardware','辰光','玩家版',0,false,true,key)
 expect(add(v.id)).toBe(true)
 expect(add(v.id)).toBe(false)
 expect(designLine(g.world,c,d(),'hardware','新名','旗舰',1,true,false)).toBe(false)
 expect(designLine(g.world,c,d(),'hardware','辰光','旗舰',1,true,false)).toBe(true)
 expect(edition(c,'hardware',v.id,d())?.mark).toBe('玩家版')
 expect(hardwareBrand(c,v.id,d(),160,100)).toBeCloseTo(1.08)
 expect(hardwareBrand(c,v.id,d(),161,100)).toBeCloseTo(.94)
})
it('考核只计新增销量，期末仅结算一次，新期继承星级',()=>{
 const {g,c,d,v}=consoleShop()
 v.units=200
 const add=(day:number)=>designLine(g.world,c,day,'hardware','夏光','新星',0,true,true,v.id)
 expect(add(d())).toBe(true)
 v.units+=36
 mature(g.world,c,d()+89)
 const l=lineOf(c,'hardware')!
 expect(l.stars).toBe(0)
 mature(g.world,c,d()+90);mature(g.world,c,d()+90)
 expect(l.stars).toBe(2)
 expect(l.items[0]!.progress).toBe(36)
 expect(add(d()+91)).toBe(true)
 expect(l.items[0]!.score).toBe(2)
 expect(hardwareBrand(c,v.id,d()+91,150,100)).toBeCloseTo(1.19)
 expect(threshold('hardware',true,l.stars)).toBe(56)
})
it('集团联名双向背书，未达标连带扣星，期限外可解绑',()=>{
 const {g,c,d,v}=consoleShop()
 const org=c.organization!
 org.businesses.push('engine')
 designLine(g.world,c,d(),'hardware','星球','入门',0,false,true)
 expect(designLine(g.world,c,d(),'engine','星球','入门',0,false,true)).toBe(false)
 designLine(g.world,c,d(),'engine','雷光','工具',0,false,true)
 const other=lineOf(c,'engine')!
 other.stars=4
 expect(pairLines(c,d(),'hardware','engine')).toBe(false)
 org.stage=4
 expect(pairLines(c,d(),'hardware','engine')).toBe(true)
 expect(pairLines(c,d()+89,'hardware')).toBe(false)
 bindNew(g.world,c,'hardware',d(),v.id)
 const item=edition(c,'hardware',v.id,d())
 expect(item?.bonus).toBe(2)
 expect(strength(item,true)).toBeCloseTo(1.12)
 mature(g.world,c,d()+90)
 expect(other.stars).toBe(3)
 expect(lineOf(c,'hardware')!.stars).toBe(0)
 expect(pairLines(c,d()+90,'hardware')).toBe(true)
})
it('五业效果分开结算，合并触达限制在合理区间',()=>{
 const {g,c,d,v}=consoleShop()
 const org=c.organization!
 const p={id:'A',launchDay:d(),designOptionIds:['core-basic']} as Product
 for(const k of ['hardware','platform','publishing','engine','game'] as const){
  if(!org.businesses.includes(k))org.businesses.push(k)
  designLine(g.world,c,d(),k,k,'专属',0,true,false)
  lineOf(c,k)!.items.push({key:k==='game'?p.id:v.id,start:d(),title:'1',base:0,score:5,mode:0,mark:'专属',bold:true,progress:0,bonus:0})
 }
 expect(brandReach(c,p,d(),v.id,v.id)).toBe(1.35)
 expect(brandReach(c,p,d()+31,v.id,v.id)).toBeCloseTo(1.25*.86*.86)
 expect(engineBrand(c,v.id,d(),false)).toBe(.86)
 expect(engineBrand(c,v.id,d(),true)).toBe(1.25)
 expect(brandReach(c,p,d()+91,v.id,v.id)).toBe(1)
})
