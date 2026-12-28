import {it,expect} from 'vitest'
import {createGameWorld} from '@application/factories/create-game-world'
import {OPENING_DAY} from '@content/opening-scenarios'
import {invest,room,audit,live,capitalReach,effect,serviceCost,buildCenter,operations,capacity,flows} from '@content/capital'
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

it('首期支出与止损不可重复扣款',()=>{
 const {g,c,day}=sample(),before=room(g,c)
 expect(invest(g,c,'game','scale')).toBe(true)
 expect(invest(g,c,'game','focus')).toBe(false)
 expect(room(g,c)).toBe(before-31200-100)
 expect(audit(g,c,day,true)).toBe(true)
 expect(invest(g,c,'game','scale')).toBe(false)
 expect(live(c,day+1)).toBeUndefined()
})
it('四期独立扣款与到期',()=>{
 const {g,c,day}=sample(),before=room(g,c)
 invest(g,c,'game','focus')
 expect(live(c,day)).toBeUndefined()
 for(let i=1;i<=12;i++){audit(g,c,day+30*i);audit(g,c,day+30*i)}
 expect(c.capital?.[0]).toMatchObject({rounds:4,reason:'完成年度计划'})
 expect(room(g,c)).toBe(before-350000)
})
it('保护现金底线，首期后续投失败',()=>{
 const {g,c,day}=sample()
 expect(invest(g,c,'game','scale')).toBe(true)
 c.office={reserve:room(g,c),rules:[],log:[]}
 audit(g,c,day+90)
 expect(c.capital?.[0]?.rounds).toBe(1)
 expect(c.capital?.[0]?.reason).toContain('不足')
 expect(buildCenter(g,c,'game')).toBe(false)
})
it('自研与外部代理不能重复投资同一作品',()=>{
 const {g,c}=sample()
 c.organization!.stage=4;c.organization!.businesses.push('publishing')
 expect(invest(g,c,'game','chain','publishing')).toBe(false)
 expect(invest(g,c,'publishing','chain','game')).toBe(false)
 expect(c.capital?.length??0).toBe(0)
})
it('未晋升不可联动，联动仅奖励共同作品',()=>{
 const {g,c,day,p}=sample()
 expect(invest(g,c,'game','chain','engine')).toBe(false)
 c.organization!.stage=4;c.organization!.businesses.push('engine')
 expect(invest(g,c,'game','chain','game')).toBe(false)
 expect(invest(g,c,'game','chain','engine')).toBe(true)
 expect(capitalReach(c,p,day+1)).toBe(.86)
 p.technicalPlan={engine:{origin:'own'}} as NonNullable<Product['technicalPlan']>
 expect(capitalReach(c,p,day+1)).toBe(1.72)
})
it('高端路线存在错配代价',()=>{
 const {g,c,day}=sample()
 invest(g,c,'game','focus')
 expect(effect(c,'game',day+1,true)).toBe(1.48)
 expect(effect(c,'game',day+1,false)).toBe(.82)
 expect(effect(c,'platform',day+1,true)).toBe(1)
})
it('设施次期生效并保留存档',()=>{
 const {g,c,day}=sample()
 expect(buildCenter(g,c,'game')).toBe(true)
 expect(buildCenter(g,c,'game')).toBe(false)
 expect(c.centers?.lines[0]?.level).toBe(0)
 expect(parseSave(JSON.parse(JSON.stringify(g.serialize()))).ok).toBe(true)
 operations(g,c,day+30)
 expect(c.centers?.lines[0]?.level).toBe(1)
})
it('只计超额部分，结算幂等且不重复扣外包费',()=>{
 const {g,c,day}=sample()
 operations(g,c,day)
 const income=capacity('game',0)+100000
 expect(g.finance.postTransaction({companyId:c.id,day:day+2,idempotencyKey:'sales:test',category:'sales_revenue',amountCents:income,description:'售出'}).success).toBe(true)
 const start=g.finance.getCashBalance(c.id)
 operations(g,c,day+30);operations(g,c,day+30)
 expect(g.finance.getCashBalance(c.id)).toBe(start-16000)
 expect(flows(g,c,day+1,day+30).game).toBe(income)
 expect(serviceCost('game',1,income)).toBe(0)
})
