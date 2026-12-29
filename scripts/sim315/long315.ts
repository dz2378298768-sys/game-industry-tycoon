import {createGameWorld} from '@application/factories/create-game-world'
import {OPENING_DAY} from '@content/opening-scenarios'
import {deviceTargets} from '@content/platform-tech'
import {defaultDesignOptions} from '@content/release-design'
import {referencePriceCents,platformAvailability} from '@content/c1-content'
import {parseSave} from '@infrastructure/storage/save-schema'

const mode=process.argv[2]
const seed=Number(process.argv[3])
const family=process.env.SIM_FAMILY??'arcade'
const market=process.env.SIM_MARKET??'north_america'
const variant=process.env.SIM_VARIANT??'base'
if(!Number.isInteger(seed)||!['copy','adjust','core','return','theme'].includes(mode)) throw Error('Expected strategy and integer seed')

const segOf:Record<string,string>={arcade:'arcade_enthusiasts',console:'home_players',pc:'pc_gamers'}
const familyOf=(bucket:string)=>bucket.startsWith('arcade')?'arcade':bucket.startsWith('home_console')||bucket==='handheld_dedicated'?'console':'pc'
const genres:Record<string,string>={action:'robots',adventure:'mystery',puzzle:'ruins',simulation:'ocean',sports:'animals',racing:'street',strategy:'space',shooter:'west'}

for(const [genre,theme] of Object.entries(genres)){
 let at=0,stage='init'
 try{
  const g=createGameWorld(seed,{startDay:OPENING_DAY,stackVersion:2})
  const owner=g.createCompany({name:'独立审查',cityId:'san_francisco',startingMarketId:market,openingScenario:'free',founder:'game',organizationRules:true})
  const c=()=>g.getPlayerCompany()!,d=()=>g.calendar.currentDayIndex,cash=()=>g.finance.getCashBalance(owner.id)
  const pickDevice=()=>{
   const list=deviceTargets(d(),c().startingMarketId)
   const future=deviceTargets(d()+300,c().startingMarketId).map(t=>t.id)
   const fam=(t:any)=>familyOf(t.bucket)===family&&t.access!=='cooperation'
   // 避开「立项时还在、完工前换代退市」的设备：优先选 300 天后仍在设备清单里的，其次看平台存续，最后放宽。
   return list.find(t=>fam(t)&&future.includes(t.id))
    ??list.find(t=>fam(t)&&platformAvailability(t.bucket,d()+200)>0)
    ??list.find(t=>familyOf(t.bucket)===family&&t.access==='cooperation'&&future.includes(t.id))
    ??list.find(t=>familyOf(t.bucket)===family&&future.includes(t.id))
    ??list.find(t=>familyOf(t.bucket)===family)
    ??list.find(t=>t.bucket.startsWith('arcade'))??list.find(t=>t.bucket.startsWith('home_console'))??list[0]!
  }

  const start=cash(),years:number[]=[],rel:any[]=[]
  let low=start,completed=0
  for(let i=0;i<30;i++){
   at=i;stage='pick'
   const device=pickDevice()
   const fam=familyOf(device.bucket)
   const seg=segOf[fam]!
   const price=Math.max(1,referencePriceCents(genre,device.bucket,seg))
   const old=g.world.products.filter(p=>p.companyId===owner.id).at(-1)
   const opts=defaultDesignOptions()
   if(mode==='adjust' && i%2)opts[1]='structure-advanced'
   if(mode==='core' && i%2)opts[0]='core-advanced'
   if(mode==='return' && i%3===1)opts[0]='core-advanced'
   if(mode==='theme' && i%2){opts[3]='innovation-advanced';opts[i%3]=['core-advanced','structure-advanced','focus-advanced'][i%3]}

   const r=g.createExecutionProject({name:genre+i,genreId:genre,themeId:theme,...(old?{predecessorProductId:old.id}:{}),fixedDevelopmentCosts:true,designOptionIds:opts,founderLed:true,hrb:.45,budgetCapacityCents:2000000,audienceSegmentIds:[seg],targetPlatformIds:[device.bucket],deviceId:device.id})
   if(!r.success)throw Error(JSON.stringify(r))
   const p=g.world.projects.find(q=>q.id===r.result.projectId)!
   if(process.env.SIM_DEBUG==='1'&&genre==='action')console.log('DBG',i,'pickDay',d(),'device',device.id,device.bucket,'est',p.developmentPlan!.estimatedDays,'planLaunch',p.plannedLaunchDay)
   g.advanceSimulation(p.developmentPlan!.estimatedDays)
   low=Math.min(low,cash())
   stage='launch';if(process.env.SIM_DEBUG==='1'&&genre==='action')console.log('DBG2',i,'launchDay',d(),'tech',p.technicalPlan?.deviceId,p.technicalPlan?.bucket,'price',price,'listed',deviceTargets(d(),c().startingMarketId!).some(t=>t.id===p.technicalPlan?.deviceId));const l=g.launchProject(p.id,price,device.bucket)
   if(!l.success)throw Error(JSON.stringify(l))
   completed++
   const product=g.world.products.filter(p=>p.companyId===owner.id).at(-1)!
   if(!product.sceneVersion||!c().notebook.entries[product.sourceProjectId])throw Error('missing intent')
   g.advanceSimulation(7)
   const snap=g.world.products.find(t=>t.id===product.id)!
   for(const n of [1,7]){
    const counts=snap.launchSamples?.[n]
    if(!counts||Object.values(counts).reduce((v,k)=>v+k,0)!==snap.salesByPeriod.filter(e=>e.dayIndex<=snap.launchDay+n).reduce((v,k)=>v+k.grossUnits,0))throw Error('window '+n)
   }
   const firstWeek=snap.salesByPeriod.filter(e=>e.dayIndex<=snap.launchDay+7).reduce((v,k)=>v+k.grossUnits,0)
   const sampleMax=Math.max(0,...Object.values(snap.launchSamples?.[7]??{}))
   rel.push({b:device.bucket,r:snap.reviewScore??0,f:firstWeek,m:sampleMax,p:snap.reception?.points??0,q:snap.reception?.repeat??0})
   g.advanceSimulation(OPENING_DAY+Math.round((i+1)*365.25/3)-d())
   if(i%3===2)years.push(Math.round(cash()/100))
   if(i===2){const restored=parseSave(JSON.parse(JSON.stringify(g.serialize())));if(!restored.ok)throw Error('save');g.restore(restored.state)}
  }
  const avg=rel.reduce((s,x)=>s+x.r,0)/(rel.length||1)
  console.log('TRIAL',JSON.stringify({variant,mode,seed,genre,family,market,days:d()-OPENING_DAY,completed,records:Object.keys(c().notebook.entries).length,low:Math.round(low/100),years,status:c().status,net:Math.round((cash()-start)/100),avgReview:Math.round(avg*10)/10,rel}))
 }catch(e){process.exitCode=1;console.log('FAULT',variant,mode,seed,genre,'at',at,stage,String(e))}
}
