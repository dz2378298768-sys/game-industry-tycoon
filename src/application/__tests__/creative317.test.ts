import {compareTrail,creativeChoices} from '@content/creative-trail'
import {describe,it,expect} from 'vitest'
import type {Product} from '@domain/entities/product'
import {defaultDesignOptions,defaultDesignQuality,resolveReleaseDesign,RELEASE_DESIGNS} from '@content/release-design'
const scope='north_america:arcade_classic:arcade_enthusiasts'
const a=defaultDesignOptions(),b=['core-advanced',...a.slice(1)]
describe.each(Object.keys(RELEASE_DESIGNS))('3.17 %s',genre=>{
 const product=(id:string,day:number,options:string[],parent?:string)=>({
  id,launchDay:day,companyId:'mine',genreId:genre,themeId:'street',sceneVersion:2,designOptionIds:options,predecessorProductId:parent,
  supportedPlatformIds:['arcade_classic'],salesByPeriod:[],launchMarketId:'north_america',launchPriceCents:28,defectLevel:0,qualityProfile:defaultDesignQuality(resolveReleaseDesign(genre,options)),finalQualityScore:64,
  press:{values:[60,60,60,60,60,60]},tradedByScope:{[scope]:120},launchSamples:{1:{[scope]:4},7:{[scope]:65}}
 } as unknown as Product)
 const x=product('x',1,a),y=product('y',20,b,'x'),z=product('z',40,b,'y')
 it('零成交也能从首日试改，未到首周不读取偏好',()=>{
  expect(creativeChoices(x,1,[])).toHaveLength(0)
  const ideas=creativeChoices(x,2,[])
  expect(ideas).toHaveLength(2)
  expect(ideas[0]!.slot).not.toBe(ideas[1]!.slot)
  for(const idea of ideas)expect(idea.options.filter((v,i)=>a[i]!==v)).toHaveLength(1)
  expect(creativeChoices({...x,launchSamples:{1:{}}},6,[])).toEqual(ideas)
  expect(creativeChoices({...x,launchSamples:{7:{}}},8,[])).toHaveLength(2)
 })
 it('保留试改或回退，第三作只追溯实际系列',()=>{
  const work={...y,comparisonDesign:a}
  expect(creativeChoices(work,21,[x])[1]?.options).toEqual(a)
  const end={...z,designOptionIds:a,comparisonDesign:b}
  const history=[x,work,product('other',30,a)]
  const trial=compareTrail(end,history,47)
  expect(trial.rows.map(row=>row.work.id)).toEqual(['x','y','z'])
  expect(trial.delta).toEqual(expect.any(Number))
  expect(trial.verdict).toContain('回到早先玩法')
  expect(compareTrail(end,history,46).delta).toBeUndefined()
  for(const change of [{launchPriceCents:40},{launchMarketId:'japan'},{launchSamples:{7:{[scope]:29}}}]){
   expect(compareTrail({...end,...change},history,47).delta).toBeUndefined()
  }
 })
})
