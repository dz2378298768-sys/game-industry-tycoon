import {expect,it} from 'vitest'
import {createGameWorld} from '@application/factories/create-game-world'
import {OPENING_DAY} from '@content/opening-scenarios'
import {defaultDesignOptions} from '@content/release-design'
import {deviceTargets,defaultDevice,engineChoices,versionSnapshot,capability} from '@content/platform-tech'
import {suggestedOffer} from '@content/engine-business'
import {parseSave} from '@infrastructure/storage/save-schema'
import {gregorianToDayIndex} from '@domain/value-objects/day-index'

const start=(engineFounder:boolean,seed=42)=>{
 const game=createGameWorld(seed,{startDay:OPENING_DAY,stackVersion:2})
 const owner=game.createCompany({name:'晨光',cityId:'san_francisco',startingMarketId:'north_america',openingScenario:'free',engineFounder})
 return {game,owner}
}
const base={name:'首作',genreId:'action',themeId:'robots',fixedDevelopmentCosts:true,designOptionIds:defaultDesignOptions(),
 founderLed:true,hrb:.45,budgetCapacityCents:2000000,audienceSegmentIds:['arcade_enthusiasts']}

it('开局设备与后世设备按资料日期开放，固定内容设备不参与软件发行',()=>{
 const devices=deviceTargets(OPENING_DAY,'north_america')
 expect(devices.length).toBeGreaterThanOrEqual(8)
 expect(devices.some(d=>d.label==='Apple II')).toBe(true)
 expect(devices.some(d=>d.label==='TRS-80')).toBe(true)
 expect(devices.some(d=>d.label.includes('Intellivision'))).toBe(false)
 expect(devices.some(d=>d.hardware.includes('3d'))).toBe(false)
 const late=deviceTargets(gregorianToDayIndex(2026,12,1),'north_america')
 expect(late.some(d=>d.label.includes('PlayStation 5'))).toBe(true)
 expect(late.some(d=>d.label.includes('Switch 2'))).toBe(true)
 expect(deviceTargets(gregorianToDayIndex(2030,1,1)).length).toBeGreaterThan(0)
})
it('研发、设备适配、合同版本、同行实际使用与存档',()=>{
 const {game,owner}=start(true)
 const prospect=game.engineProspects().find(p=>p.device&&p.needs.includes('input_mapping'))!
 const device=prospect.device!
 expect(game.engineAction({kind:'build',id:'render_3d',deviceId:device.id}).success).toBe(false)
 expect(game.engineAction({kind:'build',id:'input_mapping',deviceId:device.id}).success).toBe(true)
 game.advanceSimulation(owner.engineLab!.build!.finish-game.calendar.currentDayIndex)
 expect(game.engineAction({kind:'publish',id:'input_mapping'}).success).toBe(true)
 const p=game.engineProspects().find(p=>p.id===prospect.id)!
 expect(p.cap).toBeGreaterThan(0)
 expect(game.engineAction({kind:'offer',id:p.id,fee:p.cap+100}).success).toBe(false)
 expect(game.engineAction({kind:'offer',id:p.id,fee:suggestedOffer(p.cap)*100}).success).toBe(true)
 const deal=owner.engineLab!.deals[0]!
 expect(deal.snapshot?.deviceId).toBe(device.id)
 expect(deal.snapshot?.version).toBe(1)
 const {game:other}=start(false)
 expect(other.engineProspects().some(p=>p.marketRelease)).toBe(true)
 game.advanceSimulation(105)
 expect(game.world.projects.some(x=>x.companyId===p.id&&x.technicalPlan?.engine.id===deal.snapshot?.id)).toBe(true)
 const save=parseSave(JSON.parse(JSON.stringify(game.serialize())))
 if(!save.ok)throw Error(save.errorMessage)
 const loaded=createGameWorld(42);loaded.restore(save.state)
 expect(loaded.getPlayerCompany()?.engineLab?.deals[0]?.snapshot).toEqual(deal.snapshot)
})
it('购买版本只在兼容设备有效，授权到期后原项目仍可发售和移植',()=>{
 const {game,owner}=start(false)
 const vendor=game.engineProspects().find(p=>p.marketRelease?.deviceId&&p.marketRelease.capabilities.includes('sprite_animation'))!
 expect(game.engineAction({kind:'buy',id:vendor.id}).success).toBe(true)
 const license=owner.engineLab!.purchased[0]!
 const target=deviceTargets(OPENING_DAY).find(d=>d.id===license.snapshot!.deviceId)!
 const wrong=deviceTargets(OPENING_DAY).find(d=>d.id!==target.id)!
 expect(game.createExecutionProject({...base,targetPlatformIds:[wrong.bucket],deviceId:wrong.id,engineChoiceId:license.snapshot!.id}).success).toBe(false)
 expect(game.createExecutionProject({...base,targetPlatformIds:[target.bucket],deviceId:target.id,engineChoiceId:license.snapshot!.id,audienceSegmentIds:['home_players']}).success).toBe(true)
 const project=game.world.projects.find(p=>p.companyId===owner.id)!
 expect(project.technicalPlan?.engine.id).toBe(license.snapshot!.id)
 game.advanceSimulation(120)
 expect(game.launchProject(project.id,1995,target.bucket).success).toBe(true)
 const product=game.world.products.find(p=>p.companyId===owner.id)!
 expect(product.technicalPlan?.engine.id).toBe(license.snapshot!.id)
 expect(game.createExecutionProject({...base,name:'到期',targetPlatformIds:[target.bucket],deviceId:target.id,engineChoiceId:license.snapshot!.id}).success).toBe(false)
 expect(game.createExecutionProject({...base,name:'移植',targetPlatformIds:[wrong.bucket],deviceId:wrong.id,portFrom:product.id,predecessorProductId:product.id}).success).toBe(true)
})
for(const seed of [42,45,123])for(const engineFounder of [false,true]){
 it('新版 720 日经营对照 '+seed+' '+engineFounder,()=>{
  const {game,owner}=start(engineFounder,seed)
  const original=game.finance.getCashBalance(owner.id)
  const advance=(days:number)=>game.advanceSimulation(days)
  const until=(n:number)=>advance(Math.max(0,OPENING_DAY+n-game.calendar.currentDayIndex))
  const balances:number[]=[]
  for(let block=0;block<12;block++){
   until(block*60)
   if(engineFounder){
    // Choose a target and capability from the actual unpaid client list.
    const clients=game.engineProspects().filter(p=>!p.live&&p.device)
    const candidates=clients.flatMap(p=>p.needs.map(id=>({id,device:p.device!.id})))
    const scored=candidates.map(q=>({...q,n:clients.filter(p=>p.device?.id===q.device&&p.needs.includes(q.id)).length,
      owns:versionSnapshot(owner,q.device)?.capabilities.includes(q.id)?1:0})).sort((a,b)=>(b.n-b.owns*2)-(a.n-a.owns*2))
    const q=scored[0]
    if(q&&game.engineAction({kind:'build',id:q.id,deviceId:q.device}).success){
      const build=owner.engineLab!.build!
      advance(build.finish-game.calendar.currentDayIndex)
      expect(game.engineAction({kind:'publish',id:q.id}).success).toBe(true)
    }
    for(const {id} of game.engineProspects()){
      const p=game.engineProspects().find(x=>x.id===id)!
      if(!p.live&&p.cap>100&&p.focus)expect(game.engineAction({kind:'offer',id,fee:suggestedOffer(p.cap)*100}).success).toBe(true)
    }
   }else{
    const d=defaultDevice('arcade_classic',game.calendar.currentDayIndex,'north_america')!
    const r=game.createExecutionProject({...base,name:'新作'+block,targetPlatformIds:[d.bucket],deviceId:d.id})
    expect(r.success).toBe(true)
    const p=game.world.projects.find(x=>x.id===r.result!.projectId)!
    advance(p.developmentPlan!.estimatedDays)
    expect(game.launchProject(p.id,28).success).toBe(true)
   }
   if(block===5||block===11){
    until((block+1)*60)
    balances.push(Math.round((game.finance.getCashBalance(owner.id)-original)/100))
   }
  }
  console.log('STACK_BALANCE',seed,engineFounder,balances,owner.engineLab?.deals.length)
  expect(game.getPlayerCompany()?.status).toBe('active')
  expect(game.finance.getCashBalance(owner.id)).toBeGreaterThan(0)
 },60000)
}

it.each(['arcade_classic','home_console_g2','pc_pre_ibm'])('1980 目标市场对照 %s',bucket=>{
 const {game,owner}=start(false,42)
 const startCash=game.finance.getCashBalance(owner.id)
 const d=defaultDevice(bucket,OPENING_DAY,owner.startingMarketId)!
 const segment=bucket==='arcade_classic'?'arcade_enthusiasts':bucket==='home_console_g2'?'home_players':'pc_gamers'
 const price=bucket==='arcade_classic'?28:bucket==='home_console_g2'?3999:1995
 for(let i=0;i<5;i++){
  game.advanceSimulation(Math.max(0,OPENING_DAY+i*72-game.calendar.currentDayIndex))
  const created=game.createExecutionProject({...base,name:'设备作品'+i,targetPlatformIds:[bucket],deviceId:d.id,audienceSegmentIds:[segment]})
  expect(created.success).toBe(true)
  const p=game.world.projects.find(x=>x.id===created.result!.projectId)!
  game.advanceSimulation(p.developmentPlan!.estimatedDays)
  expect(game.launchProject(p.id,price).success).toBe(true)
 }
 game.advanceSimulation(Math.max(0,OPENING_DAY+360-game.calendar.currentDayIndex))
 console.log('STACK_DEVICE',bucket,Math.round((game.finance.getCashBalance(owner.id)-startCash)/100))
 expect(game.getPlayerCompany()?.status).toBe('active')
})

it('三维表现由目标设备和已发布引擎共同解锁，旧项目保持基础方案',()=>{
 const date=gregorianToDayIndex(1995,1,1)
 const game=createGameWorld(42,{startDay:date,stackVersion:2})
 const owner=game.createCompany({name:'三维实验室',cityId:'san_francisco',startingMarketId:'north_america',openingScenario:'free'})
 const target=deviceTargets(date).find(d=>d.ref==='tech_system22')!
 expect(target.hardware).toContain('3d')
 const params={...base,targetPlatformIds:[target.bucket],deviceId:target.id,presentation:'3d' as const}
 expect(game.createExecutionProject(params).success).toBe(false)
 expect(game.engineAction({kind:'build',id:'render_3d',deviceId:target.id}).success).toBe(true)
 game.advanceSimulation(owner.engineLab!.build!.finish-game.calendar.currentDayIndex)
 expect(game.engineAction({kind:'publish',id:'render_3d'}).success).toBe(true)
 const own=versionSnapshot(owner,target.id)!
 expect(game.createExecutionProject({...params,engineChoiceId:own.id}).success).toBe(true)
 expect(game.world.projects.find(p=>p.companyId===owner.id)?.technicalPlan?.presentation).toBe('3d')
})
