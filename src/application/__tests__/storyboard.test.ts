import {it,expect} from 'vitest'
import {OPENING_DAY} from '@content/opening-scenarios'
import {createGameWorld} from '@application/factories/create-game-world'
import {board,sceneFit,sceneWork,scenes,notebookSchema,question} from '@content/storyboard'
import {defaultDesignOptions} from '@content/release-design'
import {advancedFor} from '@content/company-research'
import {parseSave} from '@infrastructure/storage/save-schema'
import {deviceTargets} from '@content/platform-tech'
import {openingUnits} from '@content/industry-history'
import {responseGroups} from '@content/product-critics'
const titles:Record<string,string>={action:'robots',racing:'street',adventure:'mystery',shooter:'west',strategy:'space',sports:'animals',puzzle:'ruins',simulation:'ocean'}
it.each(Object.keys(scenes))('%s 三代作品 · 存档恢复创作问题与证据',genre=>{
 const game=createGameWorld(42,{startDay:OPENING_DAY,stackVersion:2})
 const c=game.createCompany({name:'南风',cityId:'san_francisco',startingMarketId:'north_america',openingScenario:'free',founder:'game',organizationRules:true})!
 const device=deviceTargets(OPENING_DAY,c.startingMarketId).find(x=>x.bucket.startsWith('arcade'))!
 const theme=titles[genre]!
 const titlesMade=()=>game.world.products.filter(x=>x.companyId===c.id)
 for(let i=0;i<3;i++){
   const old=titlesMade().at(-1)
   const options=defaultDesignOptions()
   if(i)options[0]='core-advanced'
   if(i===2)options[3]='innovation-advanced'
   const r=game.createExecutionProject({name:'新星'+i,genreId:genre,themeId:i===2?advancedFor(theme)!.id:theme,...(old?{predecessorProductId:old.id}:{}),fixedDevelopmentCosts:true,designOptionIds:options,founderLed:true,hrb:.45,budgetCapacityCents:2000000,audienceSegmentIds:['arcade_enthusiasts'],targetPlatformIds:[device.bucket],deviceId:device.id})
   expect(r.success).toBe(true)
   const p=game.world.projects.find(x=>x.id===r.result!.projectId)!
   const saved=c.notebook!.entries[p.id]!
   expect(saved.question).toBe(question(genre,p.themeId!,options,old))
   const before={...saved}
   game.advanceSimulation(p.developmentPlan!.estimatedDays)
   expect(game.launchProject(p.id,28,device.bucket).success).toBe(true)
   game.advanceSimulation(1)
   expect(saved).toEqual(before)
   const release=titlesMade().at(-1)!
   expect(release.sceneVersion).toBe(2)
   if(!openingUnits(release,1))expect(responseGroups(release)).toEqual([])
 }
 const parsed=parseSave(JSON.parse(JSON.stringify(game.serialize())))
 expect(parsed.ok).toBe(true)
 if(parsed.ok)expect(parsed.state.companies.find(x=>x.id===c.id)?.notebook).toEqual(c.notebook)
 expect(Object.keys(c.notebook!.entries)).toHaveLength(3)
},30000)
it('废土机甲按游戏类型改变残骸用途，冒险规则有投入和受众代价',()=>{
 const a=defaultDesignOptions(),b=[...a];b[3]='innovation-advanced'
 expect(board('action','scrap',a).rule).toContain('修复')
 expect(board('simulation','scrap',b).rule).toContain('备用机')
 expect(board('racing','scrap',b).rule).toContain('护甲')
 expect(sceneWork('scrap',b)).toBeGreaterThan(sceneWork('scrap',a))
 expect(sceneFit('scrap','arcade_enthusiasts',b)).toBeGreaterThan(sceneFit('scrap','home_players',b))
 expect(notebookSchema.safeParse({entries:{},draft:{title:'错',genre:'action',theme:'robots',options:[]}}).success).toBe(false)
})
