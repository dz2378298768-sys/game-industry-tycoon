import {describe,it,expect} from 'vitest'
import type {Product} from '@domain/entities/product'
import {defaultDesignOptions,defaultDesignQuality,resolveReleaseDesign,RELEASE_DESIGNS} from '@content/release-design'
import {reception} from '@content/theme-market'
import {sceneWork,sceneFit,board} from '@content/storyboard'
import {publishReview,preference,launchView,judge} from '@content/product-critics'
import {nextWorks} from '@content/next-work'
const scope='north_america:arcade_classic:arcade_enthusiasts'
const a=defaultDesignOptions(),b=['core-advanced',...a.slice(1)]
describe.each(Object.keys(RELEASE_DESIGNS))('3.10 %s',genre=>{
 const product=(id:string,day:number,options:string[],parent?:string)=>({
  id,launchDay:day,companyId:'mine',genreId:genre,themeId:'street',sceneVersion:2,designOptionIds:options,predecessorProductId:parent,
  salesByPeriod:[],launchMarketId:'north_america',launchPriceCents:28,defectLevel:0,qualityProfile:defaultDesignQuality(resolveReleaseDesign(genre,options)),finalQualityScore:64,
  press:{values:[60,60,60,60,60,60]},tradedByScope:{[scope]:120},launchSamples:{1:{[scope]:4},7:{[scope]:65}}
 } as unknown as Product)
 const x=product('x',1,a),y=product('y',20,b,'x'),z=product('z',40,b,'y')
 it('旧作入口不改变市场与媒体样本',()=>{
  const all=[x,y,z]
  const values=all.map(v=>[reception(all,'north_america',75,genre,'street',b,v.id),judge(product('q',75,b,v.id),all)])
  expect(values[0]).toEqual(values[2]);expect(values[1]).toEqual(values[2])
 })
 it('移植不占正作位置',()=>{
  const port={...z,technicalPlan:{portFrom:'y'}} as Product
  expect(reception([x,y,port],'north_america',75,genre,'street',b,'z')!.repeat).toBe(8)
 })
 it('缺失的第七天不能使用第八天的累计样本',()=>{
  expect(launchView({...z,launchSamples:{1:{[scope]:4}}},48).tradedByScope).toEqual({})
 })
 it('体验重点不奖励美术',()=>{
  const q=(v:string)=>defaultDesignQuality(resolveReleaseDesign(genre,[a[0]!,a[1]!,v,a[3]!]))
  expect(q('focus-advanced').art).toBe(q('focus-basic').art)
 })
 it('多项变化时能恢复整套原作',()=>{
  const g={...z,comparisonDesign:a,designOptionIds:[b[0]!, 'structure-advanced',a[2]!,a[3]!]}
  expect(nextWorks(g,47).some(i=>i.options.join()===a.join())).toBe(true)
 })
 it('跨市场或设备只推演本期偏好',()=>{
   for(const scope of [{launchMarketId:'japan'},{supportedPlatformIds:['home_console_g2']}]){
    const first={...x,supportedPlatformIds:['arcade_classic']}
    const current={...y,supportedPlatformIds:['arcade_classic'],...scope}
    publishReview(current,[first])
    expect(preference(current,'arcade_enthusiasts').message).toContain('仅推演本次')
   }
 })
 it('同一题材的额外挑战实际影响工量和群体偏好',()=>{
   const combo=[...b];combo[3]='innovation-advanced'
   const solo=[...a];solo[3]='innovation-advanced'
   expect(sceneWork('robots',combo)).toBeGreaterThan(sceneWork('robots',solo))
   expect(sceneFit('robots','arcade_enthusiasts',combo)).toBeGreaterThan(sceneFit('robots','arcade_enthusiasts',solo))
   expect(board(genre,'robots',combo).rule).toContain('过热')
 })
 it('八种基础题材有不同局内取舍',()=>{
  const themes=['robots','space','street','ruins','ocean','west','animals','mystery']
  expect(new Set(themes.map(t=>board(genre,t,a).rule)).size).toBe(8)
 })
})
import {MarketSimulationService} from '../../simulation/services/market-simulation-service'
it('零成交首日和第七天照常封存，读档后迟到的成交不能回填',()=>{
 const service=new MarketSimulationService({demandMode:true} as ConstructorParameters<typeof MarketSimulationService>[0])
 const product={sceneVersion:2,status:'active',launchDay:0,supportedPlatformIds:[],tradedByScope:{}}
 const settle=(day:number,counts:object,samples?:object)=>service.simulateDailySales({products:[{...product,tradedByScope:counts,launchSamples:samples}]} as unknown as Parameters<typeof service.simulateDailySales>[0],day).products[0]!.launchSamples
 const first=settle(1,{})
 expect(first).toEqual({1:{}})
 const week=settle(7,{[scope]:3},JSON.parse(JSON.stringify(first)))
 expect(settle(8,{[scope]:12},week)).toEqual({1:{},7:{[scope]:3}})
 expect(settle(7,{},first)).toEqual({1:{},7:{}})
})
