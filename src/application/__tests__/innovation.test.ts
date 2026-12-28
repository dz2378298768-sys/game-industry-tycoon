import {expect,it} from 'vitest'
import {createGameWorld} from '@application/factories/create-game-world'
import {OPENING_DAY as startDay} from '@content/opening-scenarios'
import {projectHistory,assets,reachFromInnovation, type Innovation} from '@content/innovation'
import {parseSave} from '@infrastructure/storage/save-schema'
import {suggestedOffer,labTotals} from '@content/engine-business'
import {consoleDemand,quoteConsole,standard,considerConsole} from '@content/console-design'
import type {Company} from '@domain/entities/company'
import type {Venture} from '@content/industry-network'
import type {Product} from '@domain/entities/product'

it('清算后仍显示已上市作品，未发售的取消项目不计入',()=>{
 const projects=['a','b'].map(id=>({id,phase:'CANCELLED'})) as Parameters<typeof projectHistory>[0]['projects']
 const products=[{sourceProjectId:'a'}] as Product[]
 expect(projectHistory({projects,products}).map(p=>p.phase)).toEqual(['LAUNCHED','CANCELLED'])
 expect(projects[0]!.phase).toBe('CANCELLED')
})

for(const path of [0,1] as const)it('研发费只收一次，版本升级只作用于完工后签约的技术 '+path,()=>{
 const g=createGameWorld(42,{startDay,stackVersion:2})
 const c=g.createCompany({name:'山谷',cityId:'san_francisco',startingMarketId:'north_america',openingScenario:'free',founder:'engine',organizationRules:true})
 const buyer=()=>g.engineProspects().find(x=>x.device&&x.needs.includes('input_mapping'))!
 const device=buyer().device!.id
 expect(g.engineAction({kind:'build',id:'input_mapping',deviceId:device}).success).toBe(true)
 g.advanceSimulation(c.engineLab!.build!.finish-startDay)
 expect(g.engineAction({kind:'publish',id:'input_mapping'}).success).toBe(true)
 const id=assets(g.world,c,'engine',g.calendar.currentDayIndex)[0]!.id
 const cash=()=>g.finance.getCashBalance(c.id)
 const before=cash()
 expect(g.startInnovation('game',id,path,'侵入').success).toBe(false)
 expect(g.startInnovation('engine',id,path,'星系').success).toBe(true)
 const x=c.innovations![0]!
 expect(g.startInnovation('engine',id,path,'重复').success).toBe(false)
 expect(before-cash()).toBe(x.cost)
 expect(labTotals(c.engineLab!).spent).toBe(x.cost+c.engineLab!.releases[0]!.cost)
 expect(buyer().upgrade).toBeUndefined()
 const save=parseSave(JSON.parse(JSON.stringify(g.serialize())))
 if(!save.ok)throw Error(save.errorMessage)
 const restored=createGameWorld(42)
 restored.restore(save.state)
 expect(restored.getPlayerCompany()!.innovations).toEqual(c.innovations)
 g.advanceSimulation(x.ready-g.calendar.currentDayIndex)
 const b=buyer()
 expect(b.upgrade?.name).toBe('星系')
 expect(g.engineAction({kind:'offer',id:b.id,fee:suggestedOffer(b.cap)*100}).success).toBe(true)
 const snapshot=c.engineLab!.deals.at(-1)!.snapshot!
 expect(snapshot.levels.input_mapping).toBe(path===0?2:1)
 expect(snapshot.validated).toContain('input_mapping')
 expect(snapshot.label).toContain('星系')
 expect(g.startInnovation('engine',id,path,'重复').success).toBe(false)
})

const item=(business:Innovation['business'],path:0|1):Innovation=>({business,path,target:'a',ready:startDay+10,start:startDay,cost:100,title:'A',name:'星系'})
const game={id:'a',launchDay:startDay,reviewScore:80,reception:{points:16}} as Product
const effect=(k:Innovation['business'],path:0|1,d:number,id='a')=>reachFromInnovation({innovations:[item(k,path)]} as Company,game,startDay+d,id,id)
it('作品改进按完工日和推广窗口结算',()=>{
 expect(effect('game',0,9)).toBe(1)
 expect(effect('game',0,10)).toBeGreaterThan(1)
 expect(effect('game',0,100)).toBe(1)
 expect(effect('game',1,40)).toBe(1)
})
it('推荐位受渠道与上架时间约束',()=>{
 expect(effect('platform',0,12)).toBeGreaterThan(1)
 expect(effect('platform',1,12)).toBeLessThan(1)
 expect(effect('platform',1,40)).toBeGreaterThan(1)
 expect(effect('platform',1,40,'b')).toBe(1)
})
it('巡回和通讯的合约窗口不同',()=>{
 expect(effect('publishing',0,12)).toBeGreaterThan(1)
 expect(effect('publishing',0,38)).toBe(1)
 expect(effect('publishing',1,27)).toBe(1)
 expect(effect('publishing',1,28)).toBeGreaterThan(1)
 expect(effect('publishing',1,28,'b')).toBe(1)
})
it('开发样机能破零，空库不能用试玩站刷销量',()=>{
 const q=quoteConsole(startDay,standard)
 const v={id:'a',users:0,stock:500,price:q.price,region:'north_america',start:startDay,console:{...standard,performance:q.performance,support:0,bucket:'home_console_g2',released:startDay}} as Venture
 const clients=Array.from({length:100},(_,i)=>({name:'同行'+i}) as Company)
 const at=startDay+50
 const chosen=(samples:boolean)=>clients.filter(c=>considerConsole(v,at,c,0,[v],samples).accepted)
 expect(chosen(false)).toHaveLength(0)
 expect(chosen(true).length).toBeGreaterThan(0)
 const sold=(games:Product[],demo=false)=>consoleDemand(v,at,[v],games,0,demo?item('hardware',1):undefined).sold
 expect(sold([],true)).toBe(sold([]))
 const library=[{...game,launchMarketId:v.region,supportedPlatformIds:['home_console_g2'],technicalPlan:{deviceId:'a',consoleOwner:'player'},status:'active'} as Product]
 expect(sold(library,true)).toBeGreaterThan(sold(library))
})
