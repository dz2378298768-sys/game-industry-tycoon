import {describe,it,expect} from 'vitest'
import {createGameWorld} from '@application/factories/create-game-world'
import {OPENING_DAY} from '@content/opening-scenarios'
import {deviceTargets} from '@content/platform-tech'
import {defaultDesignOptions} from '@content/release-design'
import {pendingDecision} from '@content/development-decisions'
import {parseSave} from '@infrastructure/storage/save-schema'

function setup(){
 const g=createGameWorld(42,{startDay:OPENING_DAY,stackVersion:2})
 const id=g.createCompany({name:'决策测试',cityId:'san_francisco',startingMarketId:'north_america',openingScenario:'free',founder:'game',organizationRules:true})
 const c=g.getPlayerCompany()!
 const device=deviceTargets(g.calendar.currentDayIndex,c.startingMarketId)[0]!
 const created=g.createExecutionProject({name:'关键决定',genreId:'action',themeId:'robots',fixedDevelopmentCosts:true,designOptionIds:defaultDesignOptions(),founderLed:true,hrb:.45,budgetCapacityCents:2000000,audienceSegmentIds:['arcade_enthusiasts'],targetPlatformIds:[device.bucket],deviceId:device.id})
 if(!created.success)throw Error(JSON.stringify(created))
 const p=g.world.projects.find(x=>x.id===created.result!.projectId)!
 return {g,id,p}
}

describe('3.11 D-42 开发中的关键决策',()=>{
 it('推进到生产中段触发一次决策（界面逐日推进时由 game-store 暂停）',()=>{
  const {g,p}=setup()
  g.startDevelopment(p.id)
  let triggered=false
  for(let i=0;i<30&&!triggered;i++){
   g.advanceSimulation(1)
   triggered=!!pendingDecision(g.world.projects.find(x=>x.id===p.id)!)
  }
  expect(triggered).toBe(true)
  const current=g.world.projects.find(x=>x.id===p.id)!
  expect(current.phase).toBe('PRODUCTION')
  expect(pendingDecision(current)!.options.length).toBe(2)
 })
 it('选择后改变质量、工期与创作记录，且只能结算一次',()=>{
  const {g,p}=setup()
  g.startDevelopment(p.id)
  for(let i=0;i<30&&!pendingDecision(g.world.projects.find(x=>x.id===p.id)!);i++)g.advanceSimulation(1)
  const current=g.world.projects.find(x=>x.id===p.id)!
  const ev=pendingDecision(current)!
  const chosen=ev.options[1]
  const beforeCash=g.finance.getCashBalance(g.getPlayerCompany()!.id)
  const res=g.resolveDevelopmentDecision(p.id,chosen.id)
  expect(res.success).toBe(true)
  const after=g.world.projects.find(x=>x.id===p.id)!
  expect(after.decisionEvent?.chosen).toBe(chosen.id)
  expect(after.qualityEstimate).not.toEqual(current.qualityEstimate)
  expect(after.developmentPlan!.estimatedDays).toBe(current.developmentPlan!.estimatedDays+chosen.extraDays)
  expect(g.finance.getCashBalance(g.getPlayerCompany()!.id)).toBe(beforeCash-chosen.costCents)
  expect(g.getPlayerCompany()!.notebook?.entries[p.id]?.evidence).toContain(ev.title)
  expect(g.resolveDevelopmentDecision(p.id,'a').success).toBe(false)
  // 存档往返保留待决/已决状态
  const restored=parseSave(JSON.parse(JSON.stringify(g.serialize())))
  expect(restored.ok, restored.ok ? '' : restored.errorCode+':'+restored.errorMessage).toBe(true)
  if(restored.ok)expect(restored.state.projects.find(x=>x.id===p.id)?.decisionEvent?.chosen).toBe(chosen.id)
 })
 it('发售时把决策写入作品复盘回放',()=>{
  const {g,p}=setup()
  g.startDevelopment(p.id)
  for(let i=0;i<30&&!pendingDecision(g.world.projects.find(x=>x.id===p.id)!);i++)g.advanceSimulation(1)
  expect(g.resolveDevelopmentDecision(p.id,'a').success).toBe(true)
  const dev=g.world.projects.find(x=>x.id===p.id)!
  g.advanceSimulation(dev.developmentPlan!.estimatedDays+12)
  const l=g.launchProject(p.id,28,dev.targetPlatformIds[0])
  expect(l.success).toBe(true)
  if(l.success)expect(l.result!.decisionLog?.[0]?.outcome).toContain('你选了')
 })
})
