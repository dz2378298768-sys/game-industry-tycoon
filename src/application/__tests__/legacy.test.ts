import {expect,it} from 'vitest'
import {createGameWorld} from '@application/factories/create-game-world'
import {OPENING_DAY as startDay} from '@content/opening-scenarios'
import {gregorianToDayIndex} from '@domain/value-objects/day-index'
import {newLegacy,annual,settleLegacy,spotlight,lastDay,score} from '@content/legacy'
import {parseSave} from '@infrastructure/storage/save-schema'
import {openCommunity} from '@content/platform-ecosystem'
import type {Venture} from '@content/industry-network'
import type {Product} from '@domain/entities/product'
const setup=()=>{
 const game=createGameWorld(123,{startDay,stackVersion:2})
 const c=game.createCompany({name:'霞光',cityId:'san_francisco',startingMarketId:'north_america',founder:'game',organizationRules:true,openingScenario:'free'})
 const log=c.legacy=newLegacy(startDay)
 const letter={kind:'game' as const,day:startDay,target:'one',title:'新星',hook:'test',variant:1}
 log.letters.push(letter)
 const p={companyId:c.id,id:'one',name:'新星',status:'active',launchDay:startDay,firstSellingDay:startDay,reviewScore:85,salesByPeriod:[{dayIndex:startDay,grossUnits:20}]} as Product
 game.world.products.push(p)
 return {game,c,log,p,letter}
}
it('邀请只能结算一次，次日生效，满六十天封存',()=>{
 const {game,c,log,p}=setup()
 const cash=()=>game.finance.getCashBalance(c.id)
 const before=cash()
 expect(game.answerLetter(0,'tour')).toBe('')
 expect(game.answerLetter(0,'tour')).not.toBe('')
 expect(before-cash()).toBe(36000)
 expect(spotlight(c,'game','one',startDay)).toBe(1)
 expect(spotlight(c,'game','one',startDay+1)).toBe(1.32)
 expect(spotlight(c,'game','two',startDay+1)).toBe(1)
 expect(spotlight(c,'game','one',startDay+61)).toBe(1)
 const trust=c.trust??50
 p.salesByPeriod[0]!.grossUnits+=301
 settleLegacy(game.world,c,startDay+60)
 p.salesByPeriod[0]!.grossUnits+=10
 settleLegacy(game.world,c,startDay+61)
 expect(log.letters[0]!.result).toBe(301)
 expect(c.trust).toBe(Math.min(100,trust+1))
})
it('婉拒不收费，过期不能追回，归档不能接受',()=>{
 const {game,c,log,letter}=setup()
 const before=c.cashBalanceCents
 expect(game.answerLetter(0,'pass')).toBe('')
 expect(c.cashBalanceCents).toBe(before)
 log.letters.push({...letter,reply:undefined,day:startDay-120})
 expect(lastDay(log.letters[1]!)).toBe(startDay-1)
 expect(game.answerLetter(1,'local')).not.toBe('')
 log.letters.push({...letter,reply:undefined})
 c.archivedDay=startDay
 expect(game.answerLetter(2,'local')).not.toBe('')
})
it('并列最高可获奖，不重复，不能靠独家参赛刷奖',()=>{
 const {game,c,p,log}=setup()
 game.world.products=[p]
 const date=gregorianToDayIndex(1980,12,31)
 expect(annual(game.world,c,'game',1980).won).toBe(false)
 game.world.products.push({...p,id:'two',companyId:'peer'})
 settleLegacy(game.world,c,date)
 settleLegacy(game.world,c,date)
 expect(log.reviews).toHaveLength(1)
 expect(log.reviews[0]!.won).toBe(true)
 p.reviewScore=45
 expect(log.reviews[0]!.won).toBe(true)
 expect(annual(game.world,c,'game',1980).won).toBe(false)
})
it('平台卫冕需增长，累计目标不因月报滚动而丢失',()=>{
 const {game,c,log}=setup()
 const v={id:'store',kind:'platform',region:'north_america',users:1000,tier:0,income:0,cost:0} as Venture
 c.organization!.ventures=[v]
 const e=v.community=openCommunity(v,startDay)
 e.qualifiedPeriods=43
 for(const year of [1980,1981])for(const month of [1,2])e.history.push({...e.current,day:gregorianToDayIndex(year,month,30),orders:200,active:1000})
 const first=annual(game.world,c,'platform',1980)
 expect(first.won).toBe(true)
 log.reviews.push(first)
 expect(annual(game.world,c,'platform',1981).won).toBe(false)
 expect(score(game.world,c,'platform')).toBe(43)
})
it('追踪目标和历史来信可随存档恢复',()=>{
 const {game,c,log}=setup()
 game.world.products.pop()
 expect(game.pinLegacy('game',true)).toBe(true)
 expect(game.pinLegacy('platform',true)).toBe(false)
 const saved=parseSave(JSON.parse(JSON.stringify(game.serialize())))
 if(!saved.ok)throw Error(saved.errorMessage)
 const next=createGameWorld(123)
 next.restore(saved.state)
 expect(next.getPlayerCompany()!.legacy).toEqual(log)
 expect(c.legacy!.pin).toBe('game_award')
})
it('首日超出上限才发快讯，连续结算不重复',()=>{
 const {game,c,p,log}=setup()
 p.openingForecast={low:5,high:10,competitors:1,referenceCents:25}
 const day=Math.ceil(startDay/7)*7
 settleLegacy(game.world,c,day)
 settleLegacy(game.world,c,day+7)
 expect(log.reports).toHaveLength(1)
 expect(log.reports?.[0]?.text).toContain('新星')
})
