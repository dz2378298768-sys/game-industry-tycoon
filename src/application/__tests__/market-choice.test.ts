import {it,expect} from 'vitest'
import {purchaseMix} from '@content/audience-economy'
import {consoleDemand,standard,quoteConsole} from '@content/console-design'
import {OPENING_DAY as day} from '@content/opening-scenarios'
import {openCommunity,tickPlatform} from '@content/platform-ecosystem'
import {focus} from '@content/publishing'
import {reception} from '@content/theme-market'
import {createGameWorld} from '@application/factories/create-game-world'
import {suggestedOffer} from '@content/engine-business'
import type {Product} from '@domain/entities/product'
import type {Venture} from '@content/industry-network'

const region='north_america'
const product=(id:string,genreId='action',reviewScore=78)=>({
  id,genreId,status:'active',launchDay:day,launchMarketId:region,reviewScore,
  supportedPlatformIds:['home_console_g2'],technicalPlan:{deviceId:'box',store:'store',consoleOwner:'maker'},salesByPeriod:[]
} as unknown as Product)

it('同样溢价，价格敏感用户更容易放弃',()=>{
 const ratio=(power:number,interest:number)=>purchaseMix(power,interest,.68,.82,.5,.4)/purchaseMix(power,interest,.68,.82,0,.4)
 expect(ratio(.7,.72)).toBeLessThan(ratio(1.04,1.16))
 expect(ratio(1.04,1.16)).toBeLessThan(1)
})

it('保持题材时，只换外围与重做核心的重复感不同',()=>{
 const prior={...product('old'),themeId:'robots',designOptionIds:['a','b']}
 const score=(a:string,b:string)=>reception([prior],region,day+30,'action','robots',[a,b],'old')!.repeat
 expect(score('a','b')).toBeGreaterThan(score('a','c'))
 expect(score('a','c')).toBeGreaterThan(score('c','b'))
})

it('同一主机的周需求随阵容而变，只有期待不支撑长期销量',()=>{
 const q=quoteConsole(day,standard)
 const v={id:'box',region,users:0,start:day,stock:500,price:q.price,console:{...standard,performance:q.performance,support:0,bucket:'home_console_g2',released:day}} as Venture
 const sales=(age:number,games:Product[]=[],pending=0)=>consoleDemand(v,day+age,[v],games,pending).sold
 const hit=product('a','action',93),weak=product('b','action',38)
 const results=[sales(0),sales(91),sales(91,[],3),sales(91,[weak]),sales(91,[hit]),sales(365),sales(365,[],3)]
 console.log('CONSOLE_AB',JSON.stringify(results))
 expect(sales(0)).toBeGreaterThanOrEqual(20)
 expect(sales(91)).toBeLessThan(sales(0))
 expect(sales(91,[],3)).toBeGreaterThan(sales(91))
 expect(sales(91,[hit])).toBeGreaterThan(sales(91,[weak]))
 expect(sales(365,[],3)).toBe(sales(365))
})

it('会员与徽章单独核算，品类不足和当地断供影响订阅',()=>{
 const run=(monthly:number,badges:boolean,genres=['action','puzzle','racing','sports'])=>{
  const games=genres.map((genre,i)=>product('g'+i,genre))
  const v={id:'store',devices:['box'],region,tier:0,users:950,games:games.map(x=>x.id),income:0,cost:0,units:0} as Venture
  const e=v.community=openCommunity(v,day)
  Object.assign(e,{monthly,badges,forum:1,friends:true})
  let cash=0
  for(let i=0;i<30;i++)tickPlatform(v,day+i,games,'owner',n=>{cash+=n})
  expect(cash).toBe(v.income-v.cost)
  return {paid:e.history[0]!.paid,active:v.users,cash}
 }
 const variants=[run(0,false),run(0,true),run(199,false),run(199,true)]
 console.log('STORE_AB',JSON.stringify(variants))
 expect(run(199,true).paid).toBeGreaterThan(run(199,true,Array(4).fill('action')).paid)
 expect(run(199,true,[]).paid).toBe(0)
 expect(run(199,true).paid).toBeGreaterThan(run(199,false).paid)
})

it('发行同类强敌挤压首发，错峰避开且异类不算',()=>{
 const v={region,start:day,tier:1,mandate:{genre:'action',channel:2,demo:1}} as Venture
 const rival=product('r','action',95)
 const strong=focus(v,[rival],day),weak=focus(v,[product('w','action',38)],day)
 expect(strong.buzz).toBeLessThan(weak.buzz)
 expect(focus(v,[rival],day+29).buzz).toBeGreaterThan(strong.buzz)
 expect(focus(v,[product('p','puzzle')],day).rivals).toBe(0)
})

it('未使用的授权续约需要让价，降价后真实成交',()=>{
 const g=createGameWorld(42,{startDay:day,stackVersion:2})
 const c=g.createCompany({name:'晨光',cityId:'san_francisco',startingMarketId:region,openingScenario:'free',engineFounder:true})
 const p=g.engineProspects().find(b=>b.device&&b.needs.includes('input_mapping'))!
 expect(g.engineAction({kind:'build',id:'input_mapping',deviceId:p.device!.id}).success).toBe(true)
 g.advanceSimulation(c.engineLab!.build!.finish-day)
 expect(g.engineAction({kind:'publish',id:'input_mapping'}).success).toBe(true)
 const customer=()=>g.engineProspects().find(b=>b.id===p.id)!
 const offer=(fee:number)=>g.engineAction({kind:'offer',id:p.id,fee}).success
 expect(offer(suggestedOffer(customer().cap)*100)).toBe(true)
 // Isolate expiry with no project started in the expired interval.
 const d=c.engineLab!.deals[0]!
 d.until=g.calendar.currentDayIndex
 const buyer=customer()
 expect(buyer.cautious).toBe(true)
 expect(offer(suggestedOffer(buyer.normalCap)*100)).toBe(false)
 expect(offer(suggestedOffer(buyer.cap)*100)).toBe(true)
})
