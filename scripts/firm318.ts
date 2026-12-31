import {parseSave as checkSchema} from '@infrastructure/storage/save-schema'
import {pending,respond} from '@content/season'
function events(g,c,day,mode,log){
 const q=pending(c,day)
 if(!q)return
 const a=['rush','steady','pass'][mode%3]
 const err=respond(g,c,q.day,a)
 if(!err)log.push([q.day,q.kind,a,q.paid])
 else console.log('BLOCK',day,err)
}
import {setPath} from '@content/house'
function houseReport(c){
 return c.house.plans.map(p=>{
  const all=c.house.history.filter(w=>w.kind===p.kind)
  return [p.kind,p.choice,all.length,all.filter(x=>x.met).length,all.filter(x=>x.met===false).length,Math.max(0,...all.map(x=>x.standing))]
 })
}
import {invest,room,buildCenter} from '@content/capital'
import {sales} from '@content/circuit'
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
import {designLine,candidates,lineOf,identity} from '@content/imprint'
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
import {configure,propose} from '@content/office'
import {field,pipeline} from '@content/circuit'
import {assets} from '@content/innovation'
import {createGameWorld} from '@application/factories/create-game-world'
import {OPENING_DAY} from '@content/opening-scenarios'
import {ventures,deviceOf} from '@content/industry-network'
import {standard,quoteConsole} from '@content/console-design'
import {deviceTargets,versionSnapshot} from '@content/platform-tech'
import {suggestedOffer,engineering} from '@content/engine-business'
import {defaultDesignOptions} from '@content/release-design'
import {scouting} from '@content/publishing'
const seed=Number(process.argv.at(-1))
for(const founder of ['game','engine','hardware','platform','publishing'] as const)for(const path of [0,1] as const){
 try{
 const alt=false;let operations=0
 
 const kind=founder
 const g=createGameWorld(seed,{startDay:OPENING_DAY,stackVersion:2})
 const owner=g.createCompany({name:'独立审查',cityId:'san_francisco',startingMarketId:'north_america',openingScenario:'free',founder:kind,organizationRules:true})
 const c=()=>g.getPlayerCompany()!,v=()=>ventures(c()),d=()=>g.calendar.currentDayIndex, cash=()=>g.finance.getCashBalance(owner.id)
 if(!setPath(c(),kind,({game:[1,0],hardware:[0,1],platform:[1,2],publishing:[0,2],engine:[0,2]})[kind][path]))throw Error('style')
 const start=cash(),years=[],daily=[],actions={},errors={}
 function act(o){operations++;const r=g.industryOrder({...o,kind});if(!r.success){errors[r.message]=(errors[r.message]??0)+1}else actions[o.action]=(actions[o.action]??0)+1;return r.success}
 const adv=n=>g.advanceSimulation(n)
 if(kind==='hardware'){
  act({action:'start',name:'朝阳',design:standard,price:Math.round(quoteConsole(d(),standard).price*(alt?1.25:1))})
  const row=v()[0],id=row.id;adv(row.ready-d());act({action:'produce',id,batch:100});if(!alt)act({action:'support',id})
 }
 if(kind==='platform'){
  act({action:'start',name:'朝阳',target:'pl_atari_vcs',price:12});adv(14)
  for(const action of (alt?['community','friends']:['community','friends','badges','membership']))act({action,id:v()[0].id,price:199})
 }
 if(path)configure(c(),d(),kind,true,3500000,3000000,true)
 let completed=0,first=0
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
  if(!c()||c().status!=='active')break
  if(i%12===0&&!invest(g,c(),kind,path?'focus':'scale'))console.log('SKIP',i,room(g,c()))
  if(i%3===0&&path)for(const z of c().centers?.lines??[])if(z.lastPaid>0)buildCenter(g,c(),z.kind)
  if(i%6===0&&!c().rivalry?.log.some(x=>!x.verdict))conduct(g,kind,i,path===1)
  if(i%4===0)brand(g,kind,kind==='hardware'?0:kind==='game'?0:Math.floor(i/4)%2,!!path)
  const day=d();if(path&&i%3===0)campaign(c(),kind,d(),i%2?'lead':'other')
  if(!path&&(kind==='game'||kind==='hardware')){
   const task=propose(g,c(),kind,true)
   if(typeof task!=='string'){task.run();operations++}
  }
  if(kind==='game'&&i%4===0){
   const list=deviceTargets(day,c().startingMarketId)
   const device=(alt||i%12===0?list.find(t=>t.bucket.startsWith('home_console')):undefined)??list.find(t=>t.bucket.startsWith('arcade'))??list[0]
   const arcade=device.bucket.startsWith('arcade')
   operations+=2;const r=g.createExecutionProject({name:'游玩'+i,genreId:i%8===0?'action':'racing',themeId:i%8===0?'robots':'street',fixedDevelopmentCosts:true,designOptionIds:defaultDesignOptions(),founderLed:true,hrb:.45,budgetCapacityCents:2000000,audienceSegmentIds:[arcade?'arcade_enthusiasts':'home_players'],targetPlatformIds:[device.bucket],deviceId:device.id})
   if(!r.success){errors[r.errorCode]=(errors[r.errorCode]??0)+1;adv(30);continue}
   const p=g.world.projects.find(q=>q.id===r.result.projectId)!
   adv(p.developmentPlan!.estimatedDays)
   let l=g.launchProject(p.id,arcade?28:1995,device.bucket)
   if(l.errorCode==='PRJ_PLATFORM_UNAVAILABLE'){
     const candidates=deviceTargets(d(),c().startingMarketId)
     const next=candidates.find(t=>t.bucket.startsWith(arcade?'arcade':'home_console'))??candidates[0]
     const change=g.replaceRetiredProjectPlatform(p.id,next.id)
     console.log('ADAPT',seed,d()-OPENING_DAY,device.id,next.id,change.success)
     operations++
     l=g.launchProject(p.id,next.bucket.startsWith('arcade')?28:1995,next.bucket)
   }
   if(l.success)completed++;else throw Error(JSON.stringify(l))
  }
  if(kind==='engine'&&i%4===0){
   const ps=g.engineProspects().filter(p=>!p.live&&p.device)
   const cand=ps.flatMap(p=>p.needs.map(id=>({id,device:p.device!.id}))).filter(q=>engineering(c(),q.id,0,q.device).level<=6)
   const best=cand.map(q=>({...q,score:ps.filter(p=>p.device?.id===q.device&&p.needs.includes(q.id)).length-(versionSnapshot(c(),q.device)?.capabilities.includes(q.id)?2:0)})).sort((a,b)=>b.score-a.score)[0]
   if(best&&++operations&&g.engineAction({kind:'build',id:best.id,deviceId:best.device}).success){
    operations++;adv(c().engineLab!.build!.finish-d());g.engineAction({kind:'publish',id:best.id})
   }
   if(!path)for(const p of g.engineProspects().filter(p=>!p.live&&p.focus&&p.cap>=100))if(++operations&&g.engineAction({kind:'offer',id:p.id,fee:Math.round(suggestedOffer(p.cap)*(alt?.70:1))*100}).success)completed++
  }
  const games=g.world.products.filter(p=>p.companyId!==owner.id&&p.status==='active').sort((a,b)=>b.launchDay-a.launchDay)
  if(founder==='publishing'&&!alt){
   for(const p of scouting(v(),g.world.projects,g.world.companies)){
    if(v().filter(t=>!t.closed).length>=2)break
    if(act({action:'invest',target:p.id,tier:1})){const id=v().at(-1).id;if(!path){act({action:'press',id});act({action:'demo',id})}}
   }
  }
  if(founder==='publishing'&&alt&&v().filter(t=>!t.closed).length<2){
   const p=games.find(p=>!p.publisher)
   if(p)act({action:'start',target:p.id,tier:1})
  }
  if(kind==='platform'){
   const store=v()[0],id=store.id,devices=deviceTargets(day,c().startingMarketId)
   const titles=games.filter(p=>(!p.storefront||p.storefront.until<day)&&devices.some(t=>t.id===deviceOf(p)))
   const next=titles.find(p=>!store.devices.includes(deviceOf(p)))
   if(next)act({action:'port',id,target:deviceOf(next)})
   if(!path)for(const p of titles.filter(t=>store.devices.includes(deviceOf(t))).slice(0,3))act({action:'invite',id,target:p.id})
   if(store.users>1200*2**store.community.servers&&store.community.servers<6)act({action:'capacity',id})
  }
  if(!c().innovations?.some(x=>x.ready>d()) && (c().innovations?.length??0)<6){
    const item=assets(g.world,c(),kind,d()).find(a=>!c().innovations?.some(x=>x.target===a.id))
    if(item&&g.startInnovation(kind,item.id,i%2 as 0|1,'新工艺'+i,0).success)operations++
  }
  if(!c().circuit?.some(x=>!x.result)){
    const f=field(g.world,c(),kind,d())
    const p=f.own.find(p=>f.rivals(p).length),q=p&&f.rivals(p)[0]
    const a=f.peers.find(t=>f.own.some(p=>p.companyId===t.id))??f.peers.find(t=>pipeline(g.world,c(),t.id,kind).length)??f.peers.find(t=>f.live.some(p=>p.companyId===t.id))
    if(!(p&&q&&g.joinCircuit(kind,q.companyId,p.id,q.id))&&a)g.joinCircuit(kind,a.id)
  }
  for(const [index,x] of (c().legacy?.letters??[]).entries())if((!path||!first)&&!x.reply&&d()-x.day<120){g.answerLetter(index,'local');operations++}
  const until=OPENING_DAY+Math.floor(365.25*(i+1)/12+.5)
  if(until>d())adv(until-d())
  daily.push(Math.round((cash()-start)/100))
  if(!first&&g.canEstablishStudio()){first=d()-OPENING_DAY;g.establishStudio();if(path)configure(c(),d(),kind,true,3500000,3000000,true,true)}
  if(i%12===11)years.push(daily.at(-1))
  if(i===35||i===119)console.log('POINT',JSON.stringify({seed,founder,alt,year:i===35?3:10,operations,net:daily.at(-1),status:c()?.status,first}))
 
 }
 const vals=v()
 console.log('AUDIT',JSON.stringify({checks,seed,founder,path,waves:[...waves],season:c().season,log,house:houseReport(c()),centers:c().centers,capital:c().capital,room:room(g,c()),diplomacy:stats(c()),brands:portfolio(c()),history:historyStats(c()),stage:c().organization?.stage,office:c().office?.rules,circuit:c().circuit?.map(x=>x.result),labs:c().innovations?.map(x=>[x.ready,x.prototype]),followers:g.world.projects.filter(x=>x.inspirationId&&g.world.products.some(p=>p.id===x.inspirationId&&p.companyId===owner.id)).length,operations,years,first,low:Math.min(...daily),elapsed:d()-OPENING_DAY,completed,ventures:vals.length,launched:vals.filter(t=>t.games.length).length,wins:vals.filter(t=>t.cost<t.income).length,actions,errors,active:c()?.status,people:vals[0]?.users,units:vals[0]?.units,subs:vals[0]?.community?.subscriptions,fees:vals[0]?.community?.fees}))
 }catch(e){console.log('FAULT',seed,founder,path,String(e))}
}
