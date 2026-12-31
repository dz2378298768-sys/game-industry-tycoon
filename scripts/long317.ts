import {creativeChoices,compareTrail} from '@content/creative-trail'
import {createGameWorld} from '@application/factories/create-game-world'
import {OPENING_DAY} from '@content/opening-scenarios'
import {deviceTargets} from '@content/platform-tech'
import {defaultDesignOptions} from '@content/release-design'
import {pendingDecision} from '@content/development-decisions'
import {portExpenses,received} from '@content/edition-ledger'
const seed=Number(process.argv.at(-1))

import {parseSave} from '@infrastructure/storage/save-schema'
const mode=process.argv.at(-2)
if(!Number.isInteger(seed)||!mode||!['early','week'].includes(mode)) throw Error('Expected strategy and integer seed')
for(const [genre,theme] of Object.entries({action:'robots',adventure:'mystery',puzzle:'ruins',simulation:'ocean',sports:'animals',racing:'street',strategy:'space',shooter:'west'})){
 try{
 const kind='game'
 const g=createGameWorld(seed,{startDay:OPENING_DAY,stackVersion:2})
 const owner=g.createCompany({name:'独立审查',cityId:'san_francisco',startingMarketId:'north_america',openingScenario:'free',founder:kind,organizationRules:true})
 const c=()=>g.getPlayerCompany()!,d=()=>g.calendar.currentDayIndex, cash=()=>g.finance.getCashBalance(owner.id)

 let draft=defaultDesignOptions(),verified=0
 const start=cash(),years=[],titles=[]
 let low=start,completed=0,choices=0,abroad=0
 const ports=0,fees=0
 for(let i=0;i<30;i++){
  const list=deviceTargets(d(),c().startingMarketId)
  const device=list.find(t=>t.bucket.startsWith('arcade'))??list.find(t=>t.bucket.startsWith('home_console'))??list[0]
  const arcade=device.bucket.startsWith('arcade')
  const old=g.world.products.filter(p=>p.companyId===owner.id).at(-1)
  const opts=draft
  if(i===1&&g.canEstablishStudio())g.establishStudio()
  if(i===1&&mode==='own'&&!g.buildDistribution('japan'))throw Error('channel')
  const r=g.createExecutionProject({name:genre+i,genreId:genre,themeId:theme,...(old?{predecessorProductId:old.id}:{}),fixedDevelopmentCosts:true,designOptionIds:opts,founderLed:true,hrb:.45,budgetCapacityCents:2000000,audienceSegmentIds:[arcade?'arcade_enthusiasts':'home_players'],targetPlatformIds:[device.bucket],deviceId:device.id})
  if(!r.success)throw Error(JSON.stringify(r))
  const p=g.world.projects.find(q=>q.id===r.result.projectId)
  const current=()=>g.world.projects.find(q=>q.id===p.id)!
  const at=d(),intent=c().notebook.entries[p.id].question
  if(current().designOptionIds.join()!==opts.join())throw Error('options')
  while(current().phase!=='READY_TO_LAUNCH'&&d()-at<115){
   g.advanceSimulation(1)
   if(pendingDecision(current())){
    const choice=g.resolveDevelopmentDecision(p.id,(['a','b','keep'] as const)[i%3]!)
    if(!choice.success)throw Error('choice')
    choices++
   }
  }
  const expense=g.finance.getTransactionsByCompany(owner.id).filter(x=>x.referenceId===p.id&&x.category==='project_expense').reduce((n,x)=>n-x.amountCents,0)
  if(expense!==current().budgetSpentCents)throw Error('development ledger')
  const markets=['north_america']
  low=Math.min(low,cash())
  const l=g.launchProject(p.id,arcade?28:1995,device.bucket,'north_america',undefined,markets)
  if(!l.success)throw Error(JSON.stringify(l))
  completed++
  const product=g.world.products.filter(p=>p.companyId===owner.id).at(-1)
  if(!product.sceneVersion||!c().notebook.entries[product.sourceProjectId])throw Error('missing intent')
  if(c().notebook.entries[p.id].question!==intent)throw Error('intent')
  const delay=mode==='early'?1:7
  g.advanceSimulation(delay)
  const work=g.world.products.find(x=>x.id===product.id)!
  const ideas=creativeChoices(work,d(),g.world.products)
  if(ideas.length!==2)throw Error('ideas')
  const idea=ideas[i%3===1?1:0]
  g.readReport(work.id)
  if(!g.saveConcept(work.id,idea.options,idea.reason))throw Error('draft')
  draft=[...c().nextConcept!.options]
  if(delay===1)g.advanceSimulation(6)
  if(c().nextConcept?.options.join()!==draft.join())throw Error('lost')

  const snap=g.world.products.find(t=>t.id===product.id)
  const trail=compareTrail(snap,g.world.products,d())
  if(trail.rows.length!==Math.min(3,i+1))throw Error("trail")
  if(trail.delta!=null)verified++
  for(const n of [1,7]){
    const counts=snap.launchSamples?.[n]
    if(!counts||Object.values(counts).reduce((v,k)=>v+k,0)!==snap.salesByPeriod.filter(e=>e.dayIndex<=snap.launchDay+n).reduce((v,k)=>v+k.grossUnits,0))throw Error('window '+n)
  }
  g.advanceSimulation(OPENING_DAY+Math.round((i+1)*365.25/3)-d())
  const live=g.world.products.find(x=>x.id===snap.id)!
  if(live.salesByPeriod.some(r=>r.marketId==='japan'))abroad++
  if(live.salesByPeriod.some(r=>r.grossRevenueCents-r.platformFeeCents!==r.netSalesRevenueCents))throw Error('sales')
  if(!Number.isFinite(received(live.salesByPeriod)))throw Error('net')
  if(i%3===2)years.push(Math.round(cash()/100))
  if(i===2){const restored=parseSave(JSON.parse(JSON.stringify(g.serialize())));if(!restored.ok)throw Error('save');g.restore(restored.state)}
  titles.push([product.name,product.themeId,product.reviewScore])
 }
 const total=g.world.products.filter(p=>p.companyId===owner.id).reduce((n,p)=>n+portExpenses(p,c().ports),0)
 if(total!==fees)throw Error('ports')
 console.log('TRIAL',JSON.stringify({verified,ports,abroad,fees,choices,mode,seed,genre,days:d()-OPENING_DAY,completed,records:Object.keys(c().notebook.entries).length,low:low/100,years,status:c().status,net:Math.round((cash()-start)/100),titles}))
 }catch(e){process.exitCode=1;console.log('FAULT',mode,seed,genre,String(e))}
}
