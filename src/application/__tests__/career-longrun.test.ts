import {expect,it} from 'vitest'
import {createGameWorld} from '@application/factories/create-game-world'
import {gregorianToDayIndex,dayIndexToGregorian} from '@domain/value-objects/day-index'
import {defaultDesignOptions} from '@content/release-design'
import {deviceTargets,versionSnapshot} from '@content/platform-tech'
import {suggestedOffer,engineering} from '@content/engine-business'
import {parseSave} from '@infrastructure/storage/save-schema'

it('高级研发验证随版本锁定，归档后阻止推进及新研发',()=>{
 const start=gregorianToDayIndex(1980,1,1)
 const game=createGameWorld(42,{startDay:start,stackVersion:2})
 const owner=game.createCompany({name:'高级工具',cityId:'san_francisco',startingMarketId:'north_america',openingScenario:'free',engineFounder:true})
 const device=deviceTargets(start,'north_america')[0]!
 expect(game.setEngineStrategy('premium')).toBe(true)
 expect(game.engineAction({kind:'build',id:'input_mapping',deviceId:device.id}).success).toBe(true)
 game.advanceSimulation(owner.engineLab!.build!.finish-start)
 expect(game.engineAction({kind:'publish',id:'input_mapping'}).success).toBe(true)
 const snapshot=versionSnapshot(owner,device.id)!
 expect(snapshot.validated).toContain('input_mapping')
 expect(game.setEngineStrategy('accessible')).toBe(true)
 expect(versionSnapshot(owner,device.id)).toEqual(snapshot)
 expect(game.archiveCareer(true)).toBe(true)
 expect(game.engineAction({kind:'build',id:'collision_physics',deviceId:device.id}).success).toBe(false)
 expect(game.advanceSimulation(10).totalDays).toBe(0)
 expect(game.archiveCareer(false)).toBe(true)
 expect(game.advanceSimulation(1).totalDays).toBe(1)
})

// Exercise the normal player commands with only the selected business.
for(const year of [1980,1995,2037])for(const engine of [false,true]){
 it('独立经营 '+year+' '+(engine?'引擎':'游戏'),()=>{
   const start=gregorianToDayIndex(year,1,1)
   const game=createGameWorld(42,{startDay:start,stackVersion:2})
   const owner=game.createCompany({name:'长局测试',cityId:'san_francisco',startingMarketId:'north_america',openingScenario:'free',engineFounder:engine,organizationRules:true})
   const initial=game.finance.getCashBalance(owner.id)
   const blocks=year===1980?(process.env.CAREER_FULL==='1'?174:30):10
   let completed=0
   for(let block=0;block<blocks;block++){
     game.advanceSimulation(Math.max(0,start+block*120-game.calendar.currentDayIndex))
     const c=game.getPlayerCompany()!
     expect(c.status).toBe('active')
     const day=game.calendar.currentDayIndex
     if(engine){
       if(block%6===0)expect(game.setEngineStrategy(block%12===0?'accessible':'portability')).toBe(true)
       const prospects=game.engineProspects().filter(p=>!p.live&&p.device)
       const candidates=prospects.flatMap(p=>p.needs.map(id=>({id,device:p.device!.id})))
       const ranked=candidates.filter(q=>engineering(c,q.id,0,q.device).level<=6).map(q=>({
         ...q,n:prospects.filter(p=>p.device?.id===q.device&&p.needs.includes(q.id)).length,
         owns:versionSnapshot(c,q.device)?.capabilities.includes(q.id)?1:0
       })).sort((a,b)=>(b.n-b.owns*2)-(a.n-a.owns*2))
       const q=ranked[0]
       if(q&&game.engineAction({kind:'build',id:q.id,deviceId:q.device}).success){
         game.advanceSimulation(c.engineLab!.build!.finish-game.calendar.currentDayIndex)
         expect(game.engineAction({kind:'publish',id:q.id}).success).toBe(true)
       }
       for(const p of game.engineProspects().filter(p=>!p.live&&p.focus&&p.cap>=100)){
         if(game.engineAction({kind:'offer',id:p.id,fee:suggestedOffer(p.cap)*100}).success)completed++
       }
     }else{
       const devices=deviceTargets(day,c.startingMarketId)
       const arcade=devices.find(d=>d.bucket.startsWith('arcade'))
       const device=(block%3===0?devices.find(d=>d.bucket.startsWith('home_console')):undefined)??arcade??devices[0]!
       const segment=device.bucket.startsWith('arcade')?'arcade_enthusiasts':device.bucket.startsWith('home_console')?'home_players':'pc_gamers'
       const genre=block%2===0?'action':'racing'
       const result=game.createExecutionProject({name:'作品 '+block,genreId:genre,themeId:block%2===0?'robots':'street',fixedDevelopmentCosts:true,designOptionIds:defaultDesignOptions(),founderLed:true,hrb:.45,budgetCapacityCents:2000000,audienceSegmentIds:[segment],targetPlatformIds:[device.bucket],deviceId:device.id})
       expect(result.success).toBe(true)
       const project=game.world.projects.find(p=>p.id===result.result!.projectId)!
       game.advanceSimulation(project.developmentPlan!.estimatedDays)
       let target=device
       if(!deviceTargets(game.calendar.currentDayIndex,c.startingMarketId).some(d=>d.id===target.id)){
         target=deviceTargets(game.calendar.currentDayIndex,c.startingMarketId)[0]!
         expect(game.replaceRetiredProjectPlatform(project.id,target.id).success).toBe(true)
       }
       const launch=game.launchProject(project.id,target.bucket.startsWith('arcade')?28:1995,target.bucket)
       expect(launch.success,JSON.stringify({year,block,error:launch.errorCode,message:launch.message,device:target.id})).toBe(true)
       completed++
     }
     if(block%10===9||block===blocks-1)console.log('CAREER',year,engine,block+1,dayIndexToGregorian(game.calendar.currentDayIndex).year,Math.round((game.finance.getCashBalance(owner.id)-initial)/100),completed)
   }
   expect(completed).toBeGreaterThan(0)
   expect(game.getPlayerCompany()?.status).toBe('active')
   expect(game.finance.getCashBalance(owner.id)).toBeGreaterThan(0)
   expect(game.archiveCareer(true)).toBe(true)
   const day=game.calendar.currentDayIndex
   expect(game.advanceSimulation(30).totalDays).toBe(0)
   const saved=parseSave(JSON.parse(JSON.stringify(game.serialize())))
   if(!saved.ok)throw Error(saved.errorMessage)
   const loaded=createGameWorld(42)
   loaded.restore(saved.state)
   expect(loaded.getPlayerCompany()?.archivedDay).toBe(day)
   expect(loaded.archiveCareer(false)).toBe(true)
   expect(loaded.advanceSimulation(1).totalDays).toBe(1)
   if(engine)expect(game.world.projects.filter(p=>p.companyId===owner.id)).toHaveLength(0)
   else expect(game.getPlayerCompany()?.engineLab?.releases.length??0).toBe(0)
 }, process.env.CAREER_FULL==='1'?1800000:600000)
}
