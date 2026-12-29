import {createGameWorld} from '@application/factories/create-game-world'
import {OPENING_DAY} from '@content/opening-scenarios'
import {deviceTargets} from '@content/platform-tech'
import {defaultDesignOptions} from '@content/release-design'
const seed=Number(process.argv.at(-1))

import {parseSave} from '@infrastructure/storage/save-schema'
const mode=process.argv.at(-2)
if(!Number.isInteger(seed)||!mode||!['copy','adjust','core','return','theme'].includes(mode)) throw Error('Expected strategy and integer seed')
for(const [genre,theme] of Object.entries({action:'robots',adventure:'mystery',puzzle:'ruins',simulation:'ocean',sports:'animals',racing:'street',strategy:'space',shooter:'west'})){
 try{
 const kind='game'
 const g=createGameWorld(seed,{startDay:OPENING_DAY,stackVersion:2})
 const owner=g.createCompany({name:'独立审查',cityId:'san_francisco',startingMarketId:'north_america',openingScenario:'free',founder:kind,organizationRules:true})
 const c=()=>g.getPlayerCompany()!,d=()=>g.calendar.currentDayIndex, cash=()=>g.finance.getCashBalance(owner.id)

 const start=cash(),years=[],titles=[]
 let low=start,completed=0
 for(let i=0;i<30;i++){
  const list=deviceTargets(d(),c().startingMarketId)
  const device=list.find(t=>t.bucket.startsWith('arcade'))??list.find(t=>t.bucket.startsWith('home_console'))??list[0]
  const arcade=device.bucket.startsWith('arcade')
  const old=g.world.products.filter(p=>p.companyId===owner.id).at(-1)
  const opts=defaultDesignOptions()
  if(mode==='adjust' && i%2)opts[1]='structure-advanced';if(mode==='core' && i%2)opts[0]='core-advanced';if(mode==='return' && i%3===1)opts[0]='core-advanced'

  if(mode==='theme' && i%2){opts[3]='innovation-advanced';opts[i%3]=['core-advanced','structure-advanced','focus-advanced'][i%3]}
  const r=g.createExecutionProject({name:genre+i,genreId:genre,themeId:theme,...(old?{predecessorProductId:old.id}:{}),fixedDevelopmentCosts:true,designOptionIds:opts,founderLed:true,hrb:.45,budgetCapacityCents:2000000,audienceSegmentIds:[arcade?'arcade_enthusiasts':'home_players'],targetPlatformIds:[device.bucket],deviceId:device.id})
  if(!r.success)throw Error(JSON.stringify(r))
  const p=g.world.projects.find(q=>q.id===r.result.projectId)
  g.advanceSimulation(p.developmentPlan.estimatedDays)
  low=Math.min(low,cash())
  const l=g.launchProject(p.id,arcade?28:1995,device.bucket)
  if(!l.success)throw Error(JSON.stringify(l))
  completed++
  const product=g.world.products.filter(p=>p.companyId===owner.id).at(-1)
  if(!product.sceneVersion||!c().notebook.entries[product.sourceProjectId])throw Error('missing intent')
  g.advanceSimulation(7)
  const snap=g.world.products.find(t=>t.id===product.id)
  for(const n of [1,7]){
    const counts=snap.launchSamples?.[n]
    if(!counts||Object.values(counts).reduce((v,k)=>v+k,0)!==snap.salesByPeriod.filter(e=>e.dayIndex<=snap.launchDay+n).reduce((v,k)=>v+k.grossUnits,0))throw Error('window '+n)
  }
  g.advanceSimulation(OPENING_DAY+Math.round((i+1)*365.25/3)-d())
  if(i%3===2)years.push(Math.round(cash()/100))
  if(i===2){const restored=parseSave(JSON.parse(JSON.stringify(g.serialize())));if(!restored.ok)throw Error('save');g.restore(restored.state)}
  titles.push([product.name,product.themeId,product.reviewScore])
 }
 console.log('TRIAL',JSON.stringify({mode,seed,genre,days:d()-OPENING_DAY,completed,records:Object.keys(c().notebook.entries).length,low:low/100,years,status:c().status,net:Math.round((cash()-start)/100),titles}))
 }catch(e){process.exitCode=1;console.log('FAULT',mode,seed,genre,String(e))}
}
