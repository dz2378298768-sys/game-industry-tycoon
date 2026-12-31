import {parseSave as checkSchema} from '@infrastructure/storage/save-schema'
import {createLaunch,command,pending,respond} from '@content/season'
import {supportedCapabilities} from '@content/platform-tech'
function events(g,c,day,mode,log){
 const q=pending(c,day)
 if(!q)return
 const a=['rush','steady','pass'][mode%3]
 const err=respond(g,c,q.day,a)
 if(!err)log.push([q.day,q.kind,a,q.paid])
 else console.log('BLOCK',day,err)
}
import {adopt,setPath} from '@content/house'
function houseReport(c){
 return c.house.plans.map(p=>{
  const all=c.house.history.filter(w=>w.kind===p.kind)
  return [p.kind,p.choice,all.length,all.filter(x=>x.met).length,all.filter(x=>x.met===false).length,Math.max(0,...all.map(x=>x.standing))]
 })
}
import {invest,room,buildCenter} from '@content/capital'
import {sales} from '@content/circuit'
import {field} from '@content/circuit'
import {negotiate} from '@content/rivalry'
function conduct(g,k,index,aggressive){
 const c=g.getPlayerCompany(),d=g.calendar.currentDayIndex
 const f=field(g.world,c,k,d)
 const partner=f.peers.find(t=>f.own.some(p=>p.companyId===t.id))??f.peers.find(t=>f.live.some(p=>p.companyId===t.id))
 const old=f.peers.find(t=>t.id===c.rivalry?.log[0]?.peer)
 const volume=t=>f.live.filter(p=>p.companyId===t.id).reduce((v,p)=>v+sales(p,d),0)
 const lead=f.peers.slice().sort((a,b)=>volume(b)-volume(a))[0]
 const a=(!aggressive&&partner&&volume(partner)?partner:old&&volume(old)?old:lead)??partner??f.peers[0]
 if(!a||!negotiate(g.world,c,d,k,a.id,aggressive?'push':'share'))throw Error('stance '+index+' '+d)
}
function stats(c){
 const r=c.rivalry
 return {moves:r.log.map(x=>[x.kind,x.side,x.verdict,x.left,x.right,x.common]),firms:r.firms.map(a=>[a.name,a.trust,a.heat,a.starts,a.changes,a.races,a.allies,a.strategy])}
}
import {designLine,candidates,pairLines,lineOf,identity} from '@content/imprint'
function brand(g,k,mode,bold,assign=true){
 const c=g.getPlayerCompany(),day=g.calendar.currentDayIndex
 const line=lineOf(c,k)
 const key=assign?candidates(g.world,c,k,day).find(t=>!line?.items.some(x=>x.key===t.key&&x.closed===undefined))?.key:''
 const ok=designLine(g.world,c,day,k,({game:'星光制梦',engine:'云核技术',hardware:'北斗主机',platform:'星港俱乐部',publishing:'海风发行'})[k],identity[k][mode][0],mode,bold,true,key??'',(['game','engine','hardware','platform','publishing'].indexOf(k)+1)%4)
 if(!ok)throw Error('brand failed '+k)
}
function portfolio(c){
 return c.imprints?.lines.map(l=>({k:l.kind,stars:l.stars,editions:l.items.length,won:l.items.filter(x=>x.won).length,lost:l.items.filter(x=>x.won===false).length,paired:l.items.filter(x=>x.partner).length,bonus:l.items.filter(x=>x.bonus).length}))
}
import {target as campaign} from '@content/chronicle'
function historyStats(c){
 const rows=c.legacy.chronicle.issues
 return {moves:rows.reduce((n,x)=>n+(x.ports?.length??0),0),issues:rows.length,shifts:rows.filter((x,i)=>rows[i+1]&&x.firms[0]?.id!==rows[i+1].firms[0]?.id).length,follow:rows.reduce((n,x)=>n+x.followers.length,0),cross:rows.reduce((n,x)=>n+x.overlap,0),led:rows.filter(x=>x.firms[0]?.id===c.id).length,choices:rows.filter(x=>x.policy).length,covered:rows.filter(x=>x.hits+x.misses>0).length,leaders:[...new Set(rows.map(x=>x.firms[0]?.name))],links:[...new Set(rows.flatMap(x=>x.links.map(y=>y.id)))]}
}
import {configure} from '@content/office'
import {ventures,deviceOf} from '@content/industry-network'
import {standard,quoteConsole} from '@content/console-design'
import {scouting} from '@content/publishing'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const seed=Number(process.argv.at(-1)),engine=false
const expect=(v:any,m?:string)=>({toBe:(x)=>assert.equal(v,x,m),toEqual:(x)=>assert.deepEqual(v,x,m),toHaveLength:x=>assert.equal(v.length,x,m),toBeGreaterThanOrEqual:x=>assert(v>=x,m)})
import {createGameWorld} from '@application/factories/create-game-world'
import {gregorianToDayIndex} from '@domain/value-objects/day-index'
import {defaultDesignOptions} from '@content/release-design'
import {deviceTargets,versionSnapshot} from '@content/platform-tech'
import {suggestedOffer,engineering} from '@content/engine-business'
import {parseSave} from '@infrastructure/storage/save-schema'
import {businessUnit} from '@content/organization'
import type {EmployeeRole} from '@domain/enums'

  const start=gregorianToDayIndex(1980,1,1)
  const game=createGameWorld(seed,{startDay:start,stackVersion:2})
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
  for(let round=0;round<16;round++){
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

 for(const k of ['hardware','platform','publishing'] as const){
  const dept=game.configureDepartment(k+'_ops',hire(k==='publishing'?'manager':'programmer'),hire(k==='publishing'?'producer':'qa'))
  assert(dept.success,dept.message)
  const id=company().organization!.departments.at(-1)!.id
  const task=game.startDepartmentTask(id)
  assert(task.success,task.message);advance(20)
  assert(game.unlockBusiness(k),'unlock '+k)
  assert(game.createBusinessUnit(id),'unit '+k)
 }
 const day=()=>game.calendar.currentDayIndex
 
 for(const u of company().organization!.units)assert(game.assignUnitCapital(u.id,3500000))
 const order=(kind,action,params)=>{const r=game.industryOrder({kind,action,...params});assert(r.success,r.message)}
 order('hardware','start',{name:'北斗',design:standard,price:Math.round(quoteConsole(day(),standard).price)})
 order('platform','start',{name:'星港',target:device().id,price:12})
 const all=()=>ventures(company())
 const hw=all()[0],store=all()[1]
 advance(Math.max(15,hw.ready-day()))

 order('platform','community',{id:store.id})
 const startGroup=day()
 const snapshot=JSON.stringify(game.serialize())
 console.log('GROUP',seed,day(),game.finance.getCashBalance(owner.id))
 if(seed===42)writeFileSync('../world318.json',snapshot)
for(const mode of ['expand']){
 const restored=parseSave(JSON.parse(snapshot));assert(restored.ok)
 const g=createGameWorld(seed);g.restore(restored.state)
 const c=()=>g.getPlayerCompany()!,d=()=>g.calendar.currentDayIndex,v=()=>ventures(c()),cash=()=>g.finance.getCashBalance(owner.id)
 for(const k of c().organization!.businesses){
   if(!setPath(c(),k,({game:1,hardware:0,platform:1,publishing:0,engine:2})[k]))throw Error('blocked '+k)
   for(const x of v().filter(x=>x.kind===k))adopt(c(),x,d())
 }
 const startCash=cash(),reserve=mode==='tight'?startCash:10000000
 const errors={},years=[],counts={},limits={hardware:35000,platform:1200,publishing:1600,game:2000,engine:500}
 const check=(key,r)=>{if(!r.success){const msg=key+' '+(r.message??r.errorCode);errors[msg]=(errors[msg]??0)+1}else counts[key]=(counts[key]??0)+1;return r.success}
 for(const k of c().organization!.businesses){
  assert(configure(c(),d(),k,mode!=='steady',limits[k]*100,reserve,true,true,true,mode!=='fixed'))
 }
 const machine=v()[0],storefront=v()[1]
 assert.equal(createLaunch(g,c(),machine.id,365),'')
 const device=deviceTargets(d(),c().startingMarketId,c()).find(x=>x.id===machine.id)
 assert(device)
 const part=supportedCapabilities(device).find(p=>p.id==='input_mapping')??supportedCapabilities(device)[0]
 const tech=g.engineAction({kind:'build',deviceId:device.id,id:part.id})
 assert(tech.success,tech.message)
 const port=g.industryOrder({kind:'platform',action:'port',id:storefront.id,target:machine.id})
 assert(port.success,port.message)
 assert.equal(command(g,c(),'promo'),'')
 g.advanceSimulation(c().engineLab.build.finish-d())
 const pub=g.engineAction({kind:'publish',id:part.id})
 assert(pub.success,pub.message)
 const test=parseSave(JSON.parse(JSON.stringify(g.serialize())));assert(test.ok)
 const own=versionSnapshot(c(),device.id)
 assert(own)
 let low=startCash;const hits={},gaps={};const stamp=0
 const waves=new Set<number>()
 const log=[]
 const checks=[]
 for(let i=0;i<120;i++){
  if(i===12||i===60){
    const t=performance.now()
    const data=JSON.stringify(g.serialize())
    const serialized=performance.now()
    const validation=checkSchema(JSON.parse(data))
    if(!validation.ok)throw Error('save validation '+JSON.stringify(validation).slice(0,160))
    checks.push([data.length,Math.round(serialized-t),Math.round(performance.now()-serialized)])
  }
  if(c())events(g,c(),d(),log.length,log);if(c()?.season?.pulse)waves.add(c().season.pulse.day)
  if(c().status!=='active')break
  if(i%12===0){
   const j=i/12%5,ks=['game','engine','publishing','platform','hardware']
   if(!invest(g,c(),ks[j],'chain',ks[(j+1)%5]))console.log('SKIP',i,room(g,c()))
  }
  if(i%3===0)for(const z of c().centers?.lines??[])if(z.lastPaid>0)buildCenter(g,c(),z.kind)
  if(i%6===0&&!c().rivalry?.log.some(x=>!x.verdict))conduct(g,c().organization.businesses[i/6%5],i,Math.floor(i/6)%2===0)
  if(i%4===0){
   const kinds=c().organization!.businesses
   for(const k of kinds)brand(g,k,k==='game'||k==='hardware'?0:Math.floor(i/4)%2,i%8===0,false)
   const j=Math.floor(i/4)%5
   if(!pairLines(c(),d(),kinds[j],kinds[(j+1)%5]))throw Error('pair')
   for(const k of kinds)brand(g,k,k==='game'||k==='hardware'?0:Math.floor(i/4)%2,i%8===0)
  }
  if(i%3===0){
   campaign(c(),c().organization!.businesses[Math.floor(i/3)%5],d(),i%2?'lead':'other')
   for(const dept of c().organization!.departments){
    const people=[dept.leader,...dept.members]
    const replace=people.map((id,n)=>{
     if(g.world.employees.some(e=>e.id===id&&e.status==='hired'))return id
     const role=({game_production:'designer',engine_research:'programmer',platform_ops:'programmer',hardware_ops:'programmer',publishing_ops:'producer'})[dept.type]
     const vacant=g.world.employees.find(e=>e.role===role&&e.companyId===owner.id&&e.status==='hired'&&!c().organization!.departments.some(a=>a.leader===e.id||a.members.includes(e.id))&&!people.includes(e.id))
     if(vacant){people.push(vacant.id);return vacant.id}
     const h=g.hireEmployee({name:dept.type+i+n,role,skillLevel:3,salaryMonthlyCents:140000})
     if(!check('hire',h))return id
     people.push(h.result.id);return h.result.id
    })
    if(replace.some((id,n)=>id!==people[n]))check('staff',g.configureDepartment(dept.type,replace[0],replace[1],dept.id))
   }
   for(const k of ['game','engine','publishing']){
    const u=businessUnit(c(),k)!
    if(u.budget-u.spent<1500000)check('capital',{success:g.assignUnitCapital(u.id,u.spent+3500000)})
   }
  }
  const devices=deviceTargets(d(),c().startingMarketId),target=i===0?device:(devices.find(t=>t.bucket.startsWith('arcade'))??devices[0])
  if(i%4===0){
   const r=g.createExecutionProject({name:'星光'+i,...(i===0?{engineChoiceId:own.id,store:storefront.id}:{}),genreId:'action',themeId:'robots',fixedDevelopmentCosts:true,designOptionIds:defaultDesignOptions(),founderLed:true,hrb:.45,budgetCapacityCents:2000000,targetPlatformIds:[target.bucket],deviceId:target.id,audienceSegmentIds:[target.bucket.startsWith('arcade')?'arcade_enthusiasts':'home_players']})
   if(check('project',r)){
    const pr=g.world.projects.find(p=>p.id===r.result.projectId)!
    g.advanceSimulation(pr.developmentPlan!.estimatedDays)
    if(!i){
     assert(!g.launchProject(pr.id,1995,target.bucket).success)
     const made=g.industryOrder({kind:'hardware',action:'produce',id:machine.id,batch:100});assert(made.success,made.message)
    }
    let result=g.launchProject(pr.id,target.bucket.startsWith('arcade')?28:1995,target.bucket)
    if(!i){assert(result.success,result.message);assert.equal(c().season.launches[0].roles.length,5);console.log('LAUNCH',c().season.launches[0].roles)}
    if(result.errorCode==='PRJ_PLATFORM_UNAVAILABLE'){
     const available=deviceTargets(d(),c().startingMarketId);const next=available.find(t=>t.bucket.startsWith('arcade'))??available[0]
     if(next&&check('adapt',g.replaceRetiredProjectPlatform(pr.id,next.id)))result=g.launchProject(pr.id,next.bucket.startsWith('arcade')?28:1995,next.bucket)
    }
    check('release',result)
   }
  }
  if(i%6===2&&!c().research&&!c().engineLab?.build){
   const prospects=g.engineProspects().filter(p=>!p.live&&p.device)
   const best=prospects.flatMap(p=>p.needs.map(id=>({id,device:p.device!.id}))).find(q=>engineering(c(),q.id,0,q.device).level<=6&&!versionSnapshot(c(),q.device)?.capabilities.includes(q.id))
   if(best&&check('build',g.engineAction({kind:'build',id:best.id,deviceId:best.device}))){
     g.advanceSimulation(c().engineLab!.build!.finish-d())
     check('publish',g.engineAction({kind:'publish',id:best.id}))
   }
  }
  const offer=scouting(v(),g.world.projects,g.world.companies).find(()=>v().filter(t=>t.kind==='publishing'&&!t.closed).length<2)
  if(offer)check('invest',g.industryOrder({kind:'publishing',action:'invest',target:offer.id,tier:1}))
  const s=v()[1],p=g.world.products.find(p=>p.companyId!==c().id&&p.status==='active'&&!s.devices.includes(deviceOf(p))&&devices.some(t=>t.id===deviceOf(p)))
  if(p)check('port',g.industryOrder({kind:'platform',action:'port',id:s.id,target:deviceOf(p)}))
  const end=startGroup+Math.round((i+1)*365.25/12)
  if(end>d())g.advanceSimulation(end-d())
  low=Math.min(low,cash())
  for(const r of c().office!.rules){
    for(const p of r.periods??[])if(p.day>=stamp){hits[r.kind+p.day]=p.blocked;gaps[r.kind+p.day]=p.extra}
   }
   assert(c().organization!.units.every(u=>u.budget>=u.spent))
  assert(c().office!.rules.every(r=>r.spent<=r.limit))
  if(seed===42&&i===11)writeFileSync('../sample318.json',JSON.stringify(g.serialize()));if(i%12===11)console.log('YEAR',seed,mode,i,d(),cash());if(i%12===11)years.push([Math.round(cash()/100),...c().office!.rules.map(r=>r.count)])
 }
 console.log('RESULT',JSON.stringify({checks,seed,mode,waves:[...waves],season:c().season,log,house:houseReport(c()),centers:c().centers,capital:c().capital,room:room(g,c()),diplomacy:stats(c()),brands:portfolio(c()),history:historyStats(c()),elapsed:d()-startGroup,active:c().status,opening:Math.round(startCash/100),low:Math.round(low/100),years,counts,errors,stats:c().office!.rules.map(r=>[r.kind,...[hits,gaps].map(obj=>Object.keys(obj).filter(k=>k.startsWith(r.kind)).reduce((n,k)=>n+obj[k],0))]),rules:c().office!.rules,units:v()[0].units}))
}

