import {expect,it} from 'vitest'
import {createGameWorld} from '@application/factories/create-game-world'
import {gregorianToDayIndex} from '@domain/value-objects/day-index'
import {defaultDesignOptions} from '@content/release-design'
import {deviceTargets,versionSnapshot} from '@content/platform-tech'
import {suggestedOffer,engineering} from '@content/engine-business'
import {parseSave} from '@infrastructure/storage/save-schema'
import {businessUnit} from '@content/organization'
import type {EmployeeRole} from '@domain/enums'

for(const engine of [false,true]){
 it('组织成长及双向跨界 '+(engine?'引擎商':'开发商'),()=>{
  const start=gregorianToDayIndex(1980,1,1)
  const game=createGameWorld(42,{startDay:start,stackVersion:2})
  const owner=game.createCompany({name:'组织测试',cityId:'san_francisco',startingMarketId:'north_america',openingScenario:'free',engineFounder:engine,organizationRules:true})
  const company=()=>game.getPlayerCompany()!
  const advance=(n:number)=>game.advanceSimulation(n)
  const device=()=>deviceTargets(game.calendar.currentDayIndex,'north_america').find(d=>d.bucket.startsWith('arcade'))!
  function makeGame(name:string,own=false,launch=true){
   const d=device()
   const result=game.createExecutionProject({name,genreId:'action',themeId:'robots',fixedDevelopmentCosts:true,designOptionIds:defaultDesignOptions(),founderLed:true,hrb:.45,budgetCapacityCents:2000000,audienceSegmentIds:['arcade_enthusiasts'],targetPlatformIds:[d.bucket],deviceId:d.id,...(own?{engineChoiceId:versionSnapshot(company(),d.id)!.id}:{})})
   expect(result.success,result.message).toBe(true)
   const project=game.world.projects.find(p=>p.id===result.result!.projectId)!
   advance(project.developmentPlan!.estimatedDays+2)
   if(launch)expect(game.launchProject(project.id,28,d.bucket).success).toBe(true)
   return project.id
  }
  const build=(id:string,d:string)=>{
   const r=game.engineAction({kind:'build',id,deviceId:d})
   if(!r.success)return false
   advance(company().engineLab!.build!.finish-game.calendar.currentDayIndex)
   expect(game.engineAction({kind:'publish',id}).success).toBe(true)
   return true
  }
  function sell(){
   for(const p of game.engineProspects().filter(p=>!p.live&&p.focus&&p.cap>=100))game.engineAction({kind:'offer',id:p.id,fee:suggestedOffer(p.cap)*100})
  }
  function hire(role:EmployeeRole){
   const result=game.hireEmployee({name:role+' '+game.world.employees.length,role,skillLevel:3,salaryMonthlyCents:80000})
   expect(result.success,result.message).toBe(true)
   return result.result!.id
  }
  if(engine){
   const d=device()
   expect(game.createExecutionProject({name:'违规',genreId:'action',hrb:.45,budgetCapacityCents:2000000,targetPlatformIds:[d.bucket]}).success).toBe(false)
  }else expect(game.engineAction({kind:'build',id:'input_mapping',deviceId:device().id}).success).toBe(false)
  let count=0
  for(let round=0;round<30;round++){
   const day=start+round*120
   advance(Math.max(0,day-game.calendar.currentDayIndex))
   if(engine){
    const prospects=game.engineProspects().filter(p=>!p.live&&p.device)
    const ranked=prospects.flatMap(p=>p.needs.map(id=>({id,device:p.device!.id}))).filter(q=>engineering(company(),q.id,0,q.device).level<=6).map(q=>({...q,n:prospects.filter(p=>p.device?.id===q.device&&p.needs.includes(q.id)).length,owns:versionSnapshot(company(),q.device)?.capabilities.includes(q.id)?1:0})).sort((a,b)=>(b.n-b.owns*2)-(a.n-a.owns*2))
    if(ranked[0])build(ranked[0].id,ranked[0].device)
    sell()
   }else{makeGame('作品 '+round);count++}
   advance(30)
   if(company().organization!.stage===0&&game.canEstablishStudio())expect(game.advanceOrganization()).toBe(true)
   if(company().organization!.stage===1){
    if(!game.world.employees.some(e=>e.companyId===owner.id&&e.status==='hired'))hire(engine?'programmer':'designer')
    const progress=game.organizationProgress()!
    if(progress.ready){
     const staff=progress.staff[0]!
     const leader=hire(engine?'programmer':'producer')
     const result=game.configureDepartment(engine?'engine_research':'game_production',leader,staff.id)
     expect(result.success,result.message).toBe(true)
    }
   }
   if(company().organization!.stage===2&&company().organization!.tasks.filter(t=>t.finished!==undefined).length<2){
    const dept=company().organization!.departments[0]!
    const result=game.startDepartmentTask(dept.id)
    expect(result.success,result.message).toBe(true)
    advance(20)
   }
   if(company().organization!.stage===2&&game.organizationProgress()!.ready)expect(game.advanceOrganization()).toBe(true)
   if(round%5===4)console.log('ORG_LONG',engine,round+1,company().organization!.stage,Math.round(game.finance.getCashBalance(owner.id)/100),game.organizationProgress()!.adopted,count)
  }
  expect(company().organization!.stage).toBeGreaterThanOrEqual(3)
  expect(company().organization!.businesses).toEqual([engine?'engine':'game'])
  const department=company().organization!.departments[0]!
  if([department.leader,...department.members].some(id=>!game.organizationProgress()!.staff.some(e=>e.id===id))){
   const replacement=game.configureDepartment(department.type,hire(engine?'programmer':'producer'),hire(engine?'programmer':'designer'),department.id)
   expect(replacement.success,replacement.message).toBe(true)
  }
  const member=hire(engine?'designer':'programmer')
  const leader=hire('producer')
  const result=game.configureDepartment(engine?'game_production':'engine_research',leader,member)
  expect(result.success,result.message).toBe(true)
  const second=company().organization!.departments.at(-1)!
  const combined=game.startDepartmentTask(second.id,department.id)
  expect(combined.success,combined.message).toBe(true)
  advance(20)
  if(engine){
   expect(game.unlockBusiness('game')).toBe(false)
   const id=makeGame('内部原型',false,false)
   expect(game.launchProject(id,28,device().bucket).success).toBe(false)
   expect(game.unlockBusiness('game')).toBe(true)
   expect(game.launchProject(id,28,device().bucket).success).toBe(true)
  }else{
   expect(game.unlockBusiness('engine')).toBe(false)
   expect(build('input_mapping',device().id)).toBe(true)
   expect(game.engineAction({kind:'offer',id:game.engineProspects()[0]!.id,fee:100}).success).toBe(false)
   makeGame('自有引擎验证',true)
   expect(game.unlockBusiness('engine')).toBe(true)
   sell()
  }
  if(game.organizationProgress()!.ready)expect(game.advanceOrganization()).toBe(true)
  expect(company().organization!.stage).toBe(4)
  expect(company().organization!.units).toHaveLength(2)
  const unit=company().organization!.units[0]!
  expect(game.assignUnitCapital(unit.id,100000)).toBe(true)
  expect(game.startDepartmentTask(unit.department).success).toBe(true)
  advance(20)
  const gameUnit=businessUnit(company(),'game')!
  expect(game.assignUnitCapital(gameUnit.id,3000000)).toBe(true)
  const grouped=makeGame('集团制作')
  expect(game.world.projects.find(q=>q.id===grouped)?.organizationUnitId).toBe(gameUnit.id)
  expect(gameUnit.spent).toBeGreaterThan(0)
  const techUnit=businessUnit(company(),'engine')!
  expect(game.assignUnitCapital(techUnit.id,3000000)).toBe(true)
  const target=device()
  const candidate=['input_mapping','collision_physics','audio_synthesis'].find(id=>engineering(company(),id,0,target.id).level<=6)!
  expect(build(candidate,target.id)).toBe(true)
  expect(company().engineLab!.releases.at(-1)!.unitId).toBe(techUnit.id)
  const save=parseSave(JSON.parse(JSON.stringify(game.serialize())))
  if(!save.ok)throw Error(save.errorMessage)
  const loaded=createGameWorld(42)
  loaded.restore(save.state)
  expect(loaded.getPlayerCompany()!.organization).toEqual(company().organization)
  expect(loaded.advanceSimulation(1).totalDays).toBe(1)
 },600000)
}
