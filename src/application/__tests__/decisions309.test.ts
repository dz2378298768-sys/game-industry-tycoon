import {it,expect} from 'vitest'
import {OPENING_DAY} from '@content/opening-scenarios'
import {createGameWorld} from '@application/factories/create-game-world'
import {defaultDesignOptions,RELEASE_DESIGNS,DESIGN_SLOTS} from '@content/release-design'
import {parseSave} from '@infrastructure/storage/save-schema'
import {deviceTargets} from '@content/platform-tech'
import {openingUnits} from '@content/industry-history'
import {preference,responseGroups,launchView,wordOfMouth} from '@content/product-critics'
import {nextWorks} from '@content/next-work'
import {reception} from '@content/theme-market'
import type {Product} from '@domain/entities/product'
const settings:Record<string,string>={action:'robots',racing:'street',adventure:'mystery',shooter:'west',strategy:'space',sports:'animals',puzzle:'ruins',simulation:'ocean'}
const modes=['延续','撤回','独立']
it.each(Object.keys(RELEASE_DESIGNS).flatMap(genre=>modes.map(mode=>({genre,mode}))))('$genre · $mode · 三次首周及存档',({genre,mode})=>{
 const game=createGameWorld(42,{startDay:OPENING_DAY,stackVersion:2})
 const c=game.createCompany({name:'海湾',cityId:'san_francisco',startingMarketId:'north_america',openingScenario:'free',founder:'game',organizationRules:true})!
 const device=deviceTargets(OPENING_DAY,c.startingMarketId).find(x=>x.bucket.startsWith('arcade'))!
 const owned=()=>game.world.products.filter(x=>x.companyId===c.id)
 let options=defaultDesignOptions()
 for(let i=0;i<3;i++){
   const old=owned().at(-1)
   const link=old&&!(mode==='独立'&&i===2)
   const r=game.createExecutionProject({name:genre+i,genreId:genre,themeId:settings[genre]!,...(link?{predecessorProductId:old.id}:{}),fixedDevelopmentCosts:true,designOptionIds:options,founderLed:true,hrb:.45,budgetCapacityCents:2000000,audienceSegmentIds:['arcade_enthusiasts'],targetPlatformIds:[device.bucket],deviceId:device.id})
   expect(r.success).toBe(true)
   const p=game.world.projects.find(x=>x.id===r.result!.projectId)!
   game.advanceSimulation(p.developmentPlan!.estimatedDays)
   expect(game.launchProject(p.id,28,device.bucket).success).toBe(true)
   expect(responseGroups(owned().at(-1)!)).toEqual([])
   game.advanceSimulation(1)
   const day=owned().at(-1)!
   const sample=JSON.stringify(day.launchSamples)
   game.advanceSimulation(6)
   const w=owned().at(-1)!
   expect(w.comparisonDesign).toEqual(link?old.designOptionIds:undefined)
   expect(JSON.stringify({'1':w.launchSamples?.[1]})).toEqual(sample)
   for(const n of [1,7]){
     const rows=responseGroups(launchView(w,w.launchDay+n))
     expect(rows.reduce((a,x)=>a+x.count,0)).toBe(openingUnits(w,n))
   }
   const ideas=nextWorks(w,w.launchDay+7,owned())
   expect(ideas.length).toBe(2)
   if(genre==='racing'&&!link&&i===0)expect(ideas.some(x=>x.title==='车手对抗')).toBe(true)
   const tiny=nextWorks({...w,launchSamples:{},tradedByScope:{['north_america:'+device.bucket+':arcade_enthusiasts']:4}},w.launchDay+1)
   expect(tiny.map(x=>x.reason)).toEqual(['创作灵感 · 样本少','创作灵感 · 样本少'])
   for(const idea of ideas)expect(idea.options.filter((v,k)=>v!==options[k])).toHaveLength(1)
   expect(nextWorks({...w,tradedByScope:{},launchSamples:{}},w.launchDay+7)).toEqual([])
   expect(wordOfMouth({...w,reception:{...w.reception!,repeat:0}})).toBe(wordOfMouth(w))
   if(i===0)options=ideas[0]!.options
   if(i===1)options=mode==='撤回'?defaultDesignOptions():ideas.find(x=>x.options.join()!==defaultDesignOptions().join())!.options
   const parsed=parseSave(JSON.parse(JSON.stringify(game.serialize())))
   expect(parsed.ok).toBe(true)
   if(parsed.ok){
    game.restore(parsed.state)
    expect(owned().at(-1)?.launchSamples).toEqual(w.launchSamples)
    expect(owned().at(-1)?.comparisonDesign).toEqual(w.comparisonDesign)
   }
 }
},60000)
it('同一项改动，不同设备群体可以持相反意见；多改不单独归因',()=>{
 const a=defaultDesignOptions(),g={genreId:'racing',themeId:'street',designOptionIds:[...a],comparisonDesign:a} as Product
 g.designOptionIds![1]='structure-advanced'
 expect(preference(g,'arcade_enthusiasts').direction).toBe(-1)
 expect(preference(g,'home_players').direction).toBe(1)
 g.designOptionIds![0]='core-advanced'
 expect(preference(g,'home_players').message).toContain('组合')
})
it('四档重复压力及隔代回归',()=>{
 const a=defaultDesignOptions(),b=['core-advanced',...a.slice(1)]
 const prior={id:'A',genreId:'racing',themeId:'street',designOptionIds:a,sceneVersion:2,launchDay:1,salesByPeriod:[]} as unknown as Product
 const edits=DESIGN_SLOTS.map((s,i)=>a.map((v,j)=>i===j?s+'-advanced':v))
 const score=(opts:string[])=>reception([prior],'NA',20,'racing','street',opts,'A')!.repeat
 expect([a,...edits].map(score)).toEqual([12,0,3,6,3])
 expect(reception([prior,{...prior,id:'B',predecessorProductId:'A',designOptionIds:b}],'NA',30,'racing','street',a,'B')!.repeat).toBe(4)
})
