import {it,expect} from 'vitest'
import {createGameWorld} from '@application/factories/create-game-world'
import {OPENING_DAY} from '@content/opening-scenarios'
import {proceeds,emptyGroup,observe,unknownShare,book,pledge,backing,settleBacking,lineage,sequelName,inheritedTrust,experiment,opportunity} from '@content/following'
import {parseSave} from '@infrastructure/storage/save-schema'
import type {Product} from '@domain/entities/product'

function setup(){
 const game=createGameWorld(42,{startDay:OPENING_DAY,stackVersion:2})
 game.createCompany({name:'霓虹',cityId:'san_francisco',startingMarketId:'north_america',openingScenario:'founder',organizationRules:true,founder:'game'})
 const c=game.world.companies.find(a=>a.isPlayer)!
 const p={name:'南方',genreId:'action',id:'one',companyId:c.id,status:'active',launchDay:OPENING_DAY,launchMarketId:'north_america',supportedPlatformIds:['arcade_classic'],salesByPeriod:[],designOptionIds:['core-basic','structure-basic','focus-basic','innovation-basic']} as unknown as Product
 const w={...game.world,products:[p]}
 return {w,c,p,game,d:OPENING_DAY}
}
it('单次成交不制造粉丝，持续支持、失望、回访始终守恒',()=>{
 const g=emptyGroup('one','region:device:buyer','a','b',0)
 for(let i=0;i<200;i++){
  observe(g,i,1e5,i<10||i>=20?95:20,.4,false)
  if(i===0)expect(g.fan).toBe(0)
  if(i===9)expect(g.fan).toBeGreaterThan(0)
  if(i===19)expect(g.lost).toBeGreaterThan(0)
  if(i===20)expect(g.returning).toBeGreaterThan(0)
  const a=[g.aware,g.trial,g.fan,g.sleep,g.lost,unknownShare(g)]
  expect(Math.min(...a)).toBeGreaterThanOrEqual(0)
  expect(a.reduce((a,x)=>a+x)).toBe(10000)
 }
})
it('街机重复游玩不能直接等价于份数',()=>{
 const a=emptyGroup('one','scope','A','B',0),b={...a}
 observe(a,1,200,80,0,true);observe(b,1,200,80,0,false)
 expect(a.trial).toBeLessThan(b.trial)
})
it('只在同系列、同市场、同人群继承，长期空窗会减弱',()=>{
 const {p,c,w,d}=setup()
 const g=emptyGroup(p.id,'north_america:arcade_classic:fan','玩家',p.name,d)
 book(c,d).groups.push(g);g.trust=1
 const carry=(s:string,t:number)=>inheritedTrust(c,w.products,p,'north_america','arcade_classic',[s],t)!
 expect(carry('fan',d)).toBeGreaterThan(carry('fan',d+700))
 expect(carry('other',d)).toBe(0)
})
it('续作沿用根名称且不会重复编号，单项试验保留另三项',()=>{
 const {p,d}=setup()
 const q={...p,id:'two',predecessorProductId:p.id,name:'南方 II'}
 expect(sequelName([p,q],q)).toBe('南方 III')
 expect(experiment([p,q],q,d)?.changed.filter((x,i)=>x!==p.designOptionIds![i])).toHaveLength(1)
 p.predecessorProductId=q.id
 expect(lineage([p,q],q)).toHaveLength(2)
})
it('自愿背书仅作用于指定产品，次日生效，到期只结算一次',()=>{
 const {p,w,c,d}=setup()
 expect(pledge(w,c,'game',p.id,d)).toBe(true)
 expect(pledge(w,c,'game',p.id,d)).toBe(false)
 expect(backing(c,'game',p.id,d)).toBe(1)
 expect(backing(c,'game',p.id,d+1)).toBeGreaterThan(1)
 expect(backing(c,'game','other',d+1)).toBe(1)
 settleBacking(w,c,d+90);settleBacking(w,c,d+91)
 expect(c.following?.trust.game).toBe(-1)
 expect(backing(c,'game',p.id,d+91)).toBe(1)
 expect(pledge(w,c,'game',p.id,d+120)).toBe(false)
})
it('结算记录和关系状态能跨档，旧档不补造历史',()=>{
 const {game,c,d}=setup()
 expect(c.following).toBeUndefined()
 book(c,d).groups.push(emptyGroup('one','test','玩家','作品',d))
 const parsed=parseSave(JSON.parse(JSON.stringify(game.serialize())))
 expect(parsed.ok).toBe(true)
 if(parsed.ok)expect(parsed.state.companies.find(x=>x.id===c.id)?.following).toEqual(c.following)
})
it('跨设备跟进需要公开热销证据，不允许读取未上市产品',()=>{
 const {w,c,p,d}=setup()
 book(c,d);p.reviewScore=81
 p.salesByPeriod.push({dayIndex:d+8,marketId:'north_america',platformId:'arcade_classic',grossUnits:30000} as Product['salesByPeriod'][number])
 const ai={...c,id:'npc',name:'A'}
 const find=(day:number)=>['A','B','C','D','E'].map(name=>opportunity(w,c,{...ai,name},day,'puzzle','pc_ibm_compatible')).find(Boolean)
 expect(find(d+7)).toBeUndefined()
 expect(find(d+9)?.chosen).toBe('action')
 expect(find(d+150)).toBeUndefined()
})
it('移植不占正作编号',()=>{
 const {p}=setup()
 const port={...p,id:'port',predecessorProductId:p.id,technicalPlan:{portFrom:p.id}} as Product
 expect(sequelName([p,port],port)).toBe('南方 II')
})
it('集团实收对账排除内部结算，扣除双方按比例退款',()=>{
 const {c,d,p}=setup()
 const row={dayIndex:d,netSalesRevenueCents:800,grossRevenueCents:1000,grossUnits:10,actualRefundUnits:2,unitPriceAtSaleCents:100}
 const record=(owner:string)=>({...row,allocations:[{owner,amount:200}]}) as Product['salesByPeriod'][number]
 p.salesByPeriod=[record('other')]
 const partner={...p,id:'external',companyId:'other',salesByPeriod:[record(c.id)]}
 expect(proceeds([p,partner],c.id,d)).toEqual({orders:1600,studio:640,partner:160})
 expect(proceeds([p,partner],c.id,d+30).orders).toBe(0)
})
