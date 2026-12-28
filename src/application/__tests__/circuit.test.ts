import {it,expect} from 'vitest'
import {createGameWorld} from '@application/factories/create-game-world'
import {OPENING_DAY} from '@content/opening-scenarios'
import {enter,settleCircuit,circuitReach,field,partner} from '@content/circuit'
import type {Product} from '@domain/entities/product'
import {parseSave} from '@infrastructure/storage/save-schema'

function sample(){
 const g=createGameWorld(42,{startDay:OPENING_DAY,stackVersion:2})
 g.createCompany({name:'城南',cityId:'san_francisco',startingMarketId:'north_america',openingScenario:'founder',organizationRules:true,founder:'game'})
 const c=g.world.companies.find(a=>a.isPlayer)!
 const id=g.world.companies.find(a=>!a.isPlayer&&a.status==='active')!.id
 const day=g.calendar.currentDayIndex
 const work=(companyId:string,n:number)=>({companyId,status:'active',name:companyId,id:companyId,launchMarketId:'north_america',launchDay:day,supportedPlatformIds:['test'],salesByPeriod:[{grossUnits:n,dayIndex:day+15}]}) as Product
 const p=work(c.id,10),q=work(id,5)
 const w={...g.world,products:[p,q]}
 return {g,c,w,id,p,q,day}
}
it('合作锁定，次日起生效，存档可解析',()=>{
 const {g,c,id,day}=sample()
 expect(g.joinCircuit('game',c.id)).toBe(false)
 expect(g.joinCircuit('game',id)).toBe(true)
 expect(g.joinCircuit('game',id)).toBe(false)
 expect(partner(c,id,'game',day)).toBe(0)
 expect(partner(c,id,'game',day+1)).toBe(1)
 expect(partner(c,id,'game',day+91)).toBe(0)
 expect(parseSave(JSON.parse(JSON.stringify(g.serialize()))).ok).toBe(true)
})
it('半程落后方反击，胜者曝光期，冷却和再战',()=>{
 const {c,w,id,p,q,day}=sample()
 expect(enter(w,c,'game',day,id,p.id,q.id)).toBe(true)
 for(let n=1;n<=15;n++)settleCircuit(w,c,day+n)
 expect(circuitReach(c,q,day+16)).toBe(1.16)
 settleCircuit(w,c,day+30)
 expect(c.circuit?.[0]?.result).toBe('win')
 expect(circuitReach(c,p,day+75)).toBe(1.12)
 expect(circuitReach(c,p,day+76)).toBe(1)
 expect(enter(w,c,'game',day+31,id,p.id,q.id)).toBe(false)
 q.salesByPeriod[0]!.dayIndex=day+85
 expect(enter(w,c,'game',day+90,id,p.id,q.id)).toBe(true)
 expect(circuitReach(c,q,day+91)).toBe(1.12)
})
it('空场、异地和失去资格',()=>{
 const {c,w,id,p,q,day}=sample()
 expect(field(w,c,'game',day+80).rivals(p)).toHaveLength(0)
 q.launchMarketId='japan'
 expect(enter(w,c,'game',day,id,p.id,q.id)).toBe(false)
 q.launchMarketId=p.launchMarketId!
 expect(enter(w,c,'game',day,id,p.id,q.id)).toBe(true)
 w.products.pop()
 settleCircuit(w,c,day+1)
 expect(c.circuit?.[0]?.result).toBe('void')
})
