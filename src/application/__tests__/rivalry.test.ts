import {it,expect} from 'vitest'
import {createGameWorld} from '@application/factories/create-game-world'
import {OPENING_DAY} from '@content/opening-scenarios'
import {negotiate,resolveRivals,willingness,rivalReach,strategicPitch} from '@content/rivalry'
import type {Product} from '@domain/entities/product'
import {parseSave} from '@infrastructure/storage/save-schema'

function sample(){
 const g=createGameWorld(42,{startDay:OPENING_DAY,stackVersion:2})
 g.createCompany({name:'城南',cityId:'san_francisco',startingMarketId:'north_america',openingScenario:'founder',organizationRules:true,founder:'game'})
 const c=g.world.companies.find(a=>a.isPlayer)!
 const id=g.world.companies.find(a=>!a.isPlayer&&a.status==='active')!.id
 const day=g.calendar.currentDayIndex
 const work=(companyId:string,n:number)=>({companyId,genreId:'action',status:'active',name:companyId,id:companyId,launchMarketId:'north_america',launchDay:day,supportedPlatformIds:['test'],salesByPeriod:[{grossRevenueCents:n*100,grossUnits:n,dayIndex:day+15}]}) as Product
 const p=work(c.id,10),q=work(id,5)
 const w={...g.world,products:[p,q]}
 return {g,c,w,id,p,q,day}
}

it('跨业务锁定且能存读',()=>{
 const {c,w,id,day,g}=sample()
 expect(negotiate(w,c,day,'game',c.id,'push')).toBe(false)
 expect(negotiate(w,c,day,'platform',id,'push')).toBe(false)
 expect(negotiate(w,c,day,'game',id,'push')).toBe(true)
 expect(negotiate(w,c,day,'game',id,'share')).toBe(false)
 expect(willingness(c,id,day+1)).toBeCloseTo(-.11)
 expect(parseSave(JSON.parse(JSON.stringify(g.serialize()))).ok).toBe(true)
})
it('多次反击，敌意留存，跟随产品类型',()=>{
 const {c,w,id,day}=sample()
 for(let i=0;i<3;i++){
  const start=day+i*180
  expect(negotiate(w,c,start,'game',id,'push')).toBe(true)
  resolveRivals(w,c,start+180)
 }
 expect(strategicPitch(c,id,'puzzle')).toBe('action')
 expect(willingness(c,id,day+541)).toBeCloseTo(-.06)
})
it('双方独立收入才可获胜，九十天后结束',()=>{
 const {c,w,id,day,p}=sample()
 negotiate(w,c,day,'game',id,'push')
 resolveRivals(w,c,day+15);resolveRivals(w,c,day+180)
 expect(c.rivalry?.log[0]).toMatchObject({left:1000,right:500,verdict:'我方领先'})
 expect(rivalReach(c,p,day+270)).toBeCloseTo(1.1)
 expect(rivalReach(c,p,day+271)).toBe(1)
})
it('对方无收入时不能刷奖励',()=>{
 const {c,w,id,day,p,q}=sample()
 q.salesByPeriod=[]
 negotiate(w,c,day,'game',id,'push')
 resolveRivals(w,c,day+15);resolveRivals(w,c,day+180)
 expect(rivalReach(c,p,day+181)).toBe(1)
})
it('共营修复关系，双方成交后才生效',()=>{
 const {c,w,id,day}=sample()
 negotiate(w,c,day,'game',id,'push');resolveRivals(w,c,day+180)
 negotiate(w,c,day+180,'game',id,'share')
 for(const t of w.products)t.salesByPeriod[0]!.dayIndex=day+195
 resolveRivals(w,c,day+195);resolveRivals(w,c,day+360)
 expect(willingness(c,id,day+361)).toBeCloseTo(.02)
 expect(c.rivalry?.log[0]?.verdict).toBe('共营成功')
})
it('授权合作流水只计共同部分',()=>{
 const {c,w,id,day,q}=sample()
 c.organization!.businesses.push('engine')
 q.technicalPlan={engine:{origin:'license',seller:c.id}} as NonNullable<Product['technicalPlan']>
 negotiate(w,c,day,'engine',id,'share');resolveRivals(w,c,day+15);resolveRivals(w,c,day+180)
 expect(c.rivalry?.log[0]).toMatchObject({left:0,right:0,common:500,verdict:'共营成功'})
})
