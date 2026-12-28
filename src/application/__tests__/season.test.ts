import {it,expect} from 'vitest'
import {createGameWorld} from '@application/factories/create-game-world'
import {OPENING_DAY} from '@content/opening-scenarios'
import {settleSeason,activePlan,eventEffect,recordLaunch,seasonReach,respond,command,createLaunch,recordUnits,trend} from '@content/season'
import {deviceTargets} from '@content/platform-tech'
import {standard} from '@content/console-design'
import type {Venture} from '@content/industry-network'
import type {Product} from '@domain/entities/product'
import {parseSave} from '@infrastructure/storage/save-schema'

function sample(){
 const g=createGameWorld(42,{startDay:OPENING_DAY,stackVersion:2})
 g.createCompany({name:'城南',cityId:'san_francisco',startingMarketId:'north_america',openingScenario:'founder',organizationRules:true,founder:'game'})
 const c=g.world.companies.find(a=>a.isPlayer)!
 const id=g.world.companies.find(a=>!a.isPlayer&&a.status==='active')!.id
 const day=g.calendar.currentDayIndex
 const work=(companyId:string,n:number)=>({companyId,status:'active',name:companyId,id:companyId,launchMarketId:'north_america',launchDay:day,supportedPlatformIds:['test'],salesByPeriod:[{marketId:"north_america",grossUnits:n,dayIndex:day+15}]}) as Product
 const p=work(c.id,10),q=work(id,5)
 const w={...g.world,products:[p,q]}
 return {g,c,w,id,p,q,day}
}



function scenario(){
 const ctx=sample(),{c,g,day}=ctx
 c.organization!.stage=4
 c.organization!.businesses=['game','engine','publishing','platform','hardware']
 const v:Venture={cost:1000,income:0,price:10000,tier:0,stock:0,units:0,users:0,games:[],devices:[],last:'',lastDay:day,id:'unit',kind:'hardware',name:'晨星',console:{...standard,bucket:'home_console_g3',generation:1,performance:2,support:0,automatic:false,copies:0,cost:1000,fees:0,feedback:[]},ready:day,start:day,region:'north_america'}
 c.organization!.ventures=[v]
 expect(createLaunch(g,c,v.id,365)).toBe('')
 return {...ctx,v}
}
it('活动只收费一次，次日起生效，实绩独立结算',()=>{
 const {g,c,day}=sample()
 c.season={issues:[{kind:'game',day,detail:'测试',theme:true,units:0,paid:0}],launches:[]}
 const cash=g.finance.getCashBalance(c.id)
 expect(respond(g,c,day,'rush')).toBe('')
 expect(respond(g,c,day,'steady')).toBeTruthy()
 expect(g.finance.getCashBalance(c.id)).toBe(cash-35000)
 expect(eventEffect(c,'game',day,true)).toBe(1)
 expect(eventEffect(c,'game',day+1,true)).toBe(1.35)
 expect(eventEffect(c,'game',day+30,false)).toBe(.9)
 expect(eventEffect(c,'game',day+31,true)).toBe(1)
 recordUnits(c,'game',day+2,30);recordUnits(c,'game',day+32,60)
 expect(c.season.issues[0]?.units).toBe(30)
 const parsed=parseSave(JSON.parse(JSON.stringify(g.serialize())))
 expect(parsed.ok).toBe(true)
 if(parsed.ok)expect(parsed.state.companies.find(a=>a.id===c.id)?.season).toEqual(c.season)
})
it('过期不扣款，自由联展不改变其他业务',()=>{
 const {g,c,day}=sample()
 c.season={issues:[{kind:'game',day:day-22,detail:'测试',theme:true,units:0,paid:0}],launches:[]}
 const cash=g.finance.getCashBalance(c.id)
 expect(respond(g,c,day-22,'rush')).toBeTruthy()
 c.season.issues[0]!.day=day
 expect(respond(g,c,day,'steady')).toBe('')
 expect(eventEffect(c,'engine',day+1,true)).toBe(1)
 expect(eventEffect(c,'game',day+60,false)).toBe(1.055)
 expect(g.finance.getCashBalance(c.id)).toBe(cash)
})
it('日程按存档种子复现，错过活动不会强制签约',()=>{
 const {c,w,day}=sample()
 for(let d=day;d<day+365;d++)settleSeason(w,c,d)
 expect(c.season?.issues.length).toBe(3)
 expect(c.season?.issues.every(x=>!x.choice&&x.paid===0)).toBe(true)
})
it('集团权限、主机生产、预热、重复指令与首月统计',()=>{
 const {g,c,p,w,v,day}=scenario()
 expect(createLaunch(g,c,v.id,180)).toBeTruthy()
 expect(deviceTargets(day,c.startingMarketId,c).find(t=>t.id===v.id)?.maker).toBe(c.id)
 const cash=g.finance.getCashBalance(c.id)
 expect(command(g,c,'promo')).toBe('')
 expect(command(g,c,'promo')).toBeTruthy()
 expect(g.finance.getCashBalance(c.id)).toBe(cash-60000)
 expect(command(g,c,'delay')).toBe('')
 expect(command(g,c,'delay')).toBeTruthy()
 p.technicalPlan={deviceId:v.id,engine:{origin:'own',seller:c.id},store:'store'} as NonNullable<Product['technicalPlan']>
 c.organization!.ventures!.push({kind:'platform',id:'store',ready:day} as Venture)
 recordLaunch(c,p,day+31)
 expect(activePlan(c)?.product).toBeUndefined()
 v.console!.released=day+31
 recordLaunch(c,p,day+31)
 expect(activePlan(c)?.roles.length).toBe(5)
 expect(seasonReach(c,p,day+32)).toBeCloseTo(1.34)
 expect(seasonReach(c,p,day+62)).toBe(1)
 p.salesByPeriod[0]!.dayIndex=day+41;p.salesByPeriod[0]!.grossRevenueCents=1599
 settleSeason(w,c,day+41);settleSeason(w,c,day+61)
 expect(c.season!.launches[0]).toMatchObject({sales:10,gross:1599,reason:'五业联合首发'})
 expect(activePlan(c)).toBeUndefined()
})
it('错过档期不会删除项目或允许补收预热费用',()=>{
 const {w,c,day,g}=scenario()
 settleSeason(w,c,day+366)
 expect(activePlan(c)).toBeUndefined()
 expect(command(g,c,'promo')).toBeTruthy()
 expect(c.season?.launches[0]?.reason).toContain('未赶上')
})
it('外部发行不能重复享受自发行预热',()=>{
 const {c,p,v,g,day}=scenario()
 command(g,c,'promo')
 v.console!.released=day
 p.technicalPlan={deviceId:v.id,engine:{origin:'base'}} as NonNullable<Product['technicalPlan']>
 p.publisher={owner:'other'} as NonNullable<Product['publisher']>
 recordLaunch(c,p,day+35)
 expect(activePlan(c)?.roles).toEqual(['game','hardware'])
 expect(seasonReach(c,p,day+36)).toBe(1)
})
it('真实同类热销触发本土热潮，不蔓延到海外和其他类型',()=>{
 const {w,c,q,p,day}=sample(),d=Math.ceil((day+50)/30)*30
 q.genreId=p.genreId='action';q.reviewScore=80;q.launchDay=d-10
 q.salesByPeriod[0]!.dayIndex=d-8;q.salesByPeriod[0]!.grossUnits=1200
 settleSeason(w,c,d)
 expect(trend(c,d+1)?.name).toBe(q.name)
 expect(seasonReach(c,p,d+60)).toBe(1.16)
 expect(seasonReach(c,{...p,genreId:'racing'},d+1)).toBe(1)
 expect(seasonReach(c,{...p,launchMarketId:'japan'},d+1)).toBe(1)
 expect(seasonReach(c,p,d+61)).toBe(1)
})
