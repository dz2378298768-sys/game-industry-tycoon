
import {describe,it,expect} from 'vitest'
import {useGameStore} from '@ui/state/game-store'
import {calendar,score} from '@ui/state/schedule'
import {createGameWorld} from '@application/factories/create-game-world'
import {newLab} from '@content/engine-business'
import {OPENING_DAY} from '@content/opening-scenarios'

function setup(){
 const g=createGameWorld(42,{startDay:OPENING_DAY,stackVersion:2})
 g.createCompany({name:'北方',cityId:'san_francisco',startingMarketId:'north_america',openingScenario:'free',organizationRules:true,founder:'engine'})
 const c=g.getPlayerCompany()!
 const lab=c.engineLab=newLab(c.name,true)
 for(const n of [1,2,2,4])lab.deals.push({buyer:'test'+n,name:'甲'+n,fee:100,version:1,focus:'audio',integration:false,start:OPENING_DAY,until:OPENING_DAY+n})
 useGameStore.setState({game:g,stopLicenses:false,pauseBusiness:false,digest:[],pauseReport:'',stopTarget:null})
 useGameStore.getState().refresh()
 return {g,c,lab}
}
const state=useGameStore.getState
describe('经营日程',()=>{
 it('到期不会截断默认推进，合并显示',()=>{
  setup()
  state().advanceDays(7)
  expect(state().dayIndex).toBe(OPENING_DAY+7)
  expect(state().digest?.[0]?.contracts).toBe(4)
  expect(state().digest?.[0]?.partners).toHaveLength(3)
  expect(state().stopTarget).toBeNull()
 })
 it('同日多份到期只停一次，恢复后不重复',()=>{
  setup();useGameStore.setState({stopLicenses:true})
  state().advanceDays(7);expect(state().dayIndex).toBe(OPENING_DAY+1)
  state().advanceDays(7);expect(state().dayIndex).toBe(OPENING_DAY+2)
  expect(state().pauseReport).toContain('2 份')
  useGameStore.setState({stopLicenses:false})
  state().advanceDays(7);expect(state().dayIndex).toBe(OPENING_DAY+9)
  expect(state().pauseReport).toBe('')
 })
 it('连续单日推进保留同一批提醒',()=>{
  setup()
  for(let i=0;i<8;i++)state().advanceDays(1)
  expect(state().digest).toHaveLength(1)
  expect(state().digest?.[0]?.contracts).toBe(4)
 })
 it('多份同日授权合并为同一条预告',()=>{
  const {g,c}=setup()
  const a=calendar(g.world,c,OPENING_DAY).filter(t=>t.text.includes('授权到期'))
  expect(a.map(t=>t.day-OPENING_DAY)).toEqual([1,2,4])
  expect(a[1]?.text).toContain('2 份')
 })
 it('新旧评分都以十分制显示',()=>{
  expect(score(69)).toBe('6.9 / 10');expect(score(null)).toBe('暂无')
 })
})
