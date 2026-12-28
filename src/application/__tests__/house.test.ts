import {it,expect} from 'vitest'
import {createGameWorld} from '@application/factories/create-game-world'
import {OPENING_DAY} from '@content/opening-scenarios'
import {followContract,setPath,stamp,workOf,assess,adopt,gameFit,machineEffect,houseReach,toolkitEffect,reputation,sold} from '@content/house'
import type {Venture} from '@content/industry-network'
import type {Product} from '@domain/entities/product'
import {parseSave} from '@infrastructure/storage/save-schema'

function sample(){
 const g=createGameWorld(42,{startDay:OPENING_DAY,stackVersion:2})
 g.createCompany({name:'城南',cityId:'san_francisco',startingMarketId:'north_america',openingScenario:'founder',organizationRules:true,founder:'game'})
 const c=g.world.companies.find(a=>a.isPlayer)!
 const id=g.world.companies.find(a=>!a.isPlayer&&a.status==='active')!.id
 const day=g.calendar.currentDayIndex
 const work=(companyId:string,n:number)=>({companyId,status:'active',name:companyId,id:companyId,launchMarketId:'north_america',launchDay:day,supportedPlatformIds:['test'],salesByPeriod:[{grossUnits:n,dayIndex:day+15}]}) as Product
 const p=work(c.id,10),q=work(id,5)
 const w={...g.world,products:[p,q]}
 return {g,c,w,id,p,q,day}
}


it('旧企业自愿选择，不能越权设定或复制新品口碑',()=>{
 const {c,g,p,w,day}=sample()
 expect(houseReach(c,p,day,w)).toBe(1)
 expect(setPath(c,'publishing',1)).toBe(false)
 expect(setPath(c,'game',3)).toBe(false)
 expect(setPath(c,'game',1)).toBe(true)
 stamp(c,'game','first','第一作',day)
 setPath(c,'game',0)
 stamp(c,'game','first','第一作',day)
 expect(workOf(c,'game','first')?.choice).toBe(1)
 const parsed=parseSave(JSON.parse(JSON.stringify(g.serialize())))
 if(!parsed.ok)throw Error(parsed.errorMessage)
 expect(parsed.state.companies.find(x=>x.isPlayer)?.house).toEqual(c.house)
})
it('系列革新必须有前作并改变玩法',()=>{
 const {p,q}=sample()
 p.designOptionIds=['core-basic'];q.designOptionIds=['core-basic']
 expect(gameFit(p,2,q)).toBe(false)
 p.predecessorProductId=q.id
 expect(gameFit(p,2,q)).toBe(false)
 p.designOptionIds=['core-advanced']
 expect(gameFit(p,2,q)).toBe(true)
 p.genreId='adventure';p.designOptionIds.push('innovation-advanced')
 expect(gameFit(p,0)).toBe(true)
})
it('口碑在第九十天结算且不追溯已发售作品，低评价损害积累',()=>{
 const {c,p,w,day}=sample()
 setPath(c,'game',1)
 p.genreId='action';p.reviewScore=65;p.salesByPeriod[0]!.grossUnits=350
 stamp(c,'game',p.id,p.name,day)
 assess(c,w,day+89)
 expect(reputation(c,'game',1)).toBe(0)
 assess(c,w,day+90);assess(c,w,day+91)
 expect(reputation(c,'game',1)).toBe(1)
 expect(houseReach(c,p,day+91,w)).toBeCloseTo(1.08)
 const later={...p,id:'next',reviewScore:50,salesByPeriod:[{...p.salesByPeriod[0]!,dayIndex:day+93}]}
 w.products.push(later)
 stamp(c,'game','next','新作',day+92)
 expect(houseReach(c,later,day+93,w)).toBeCloseTo(1.11)
 assess(c,w,day+182)
 expect(reputation(c,'game',1)).toBe(0)
})
it('硬件仅统计定位匹配时的出货，存量机型不得重复登记，次年更新',()=>{
 const {c,w,day}=sample()
 c.organization!.businesses.push('hardware')
 const v={kind:'hardware',id:'kit',name:'兼容机',tier:2,price:30000,ready:day,units:200} as Venture
 c.organization!.ventures=[v]
 setPath(c,'hardware',1)
 expect(adopt(c,v,day)).toBe(true)
 expect(adopt(c,v,day)).toBe(false)
 expect(machineEffect(c,v)).toBeGreaterThan(1)
 sold(c,v,25)
 v.price=17000;sold(c,v,100)
 expect(machineEffect(c,v)).toBeLessThan(1)
 assess(c,w,day+90)
 expect(workOf(c,'hardware','kit')?.amount).toBe(25)
 setPath(c,'hardware',0)
 assess(c,w,day+365)
 expect(workOf(c,'hardware','kit')?.choice).toBe(0)
 expect(machineEffect(c,v)).toBeGreaterThan(1)
})
it('引擎版本要求匹配客户实际立项',()=>{
 const {c,w,day}=sample()
 c.organization!.businesses.push('engine')
 setPath(c,'engine',2)
 const key=String(c.engineLab?.releases.length)
 stamp(c,'engine',key,'引擎',day)
 expect(toolkitEffect(c,false,1,2)).toBeGreaterThan(1)
 expect(toolkitEffect(c,false,1,1)).toBeLessThan(1)
 workOf(c,'engine',key)!.buyers=['test']
 assess(c,w,day+90)
 expect(reputation(c,'engine',2)).toBe(0)
})
it('引擎首期签约可待授权到期，其他版本或后续新合同不能借用成绩',()=>{
 const {c,w,day}=sample()
 c.organization!.businesses.push('engine')
 setPath(c,'engine',0)
 const key=String(c.engineLab?.releases.length)
 stamp(c,'engine',key,'新版',day)
 followContract(c,'client','first',day+80,day+200,true)
 followContract(c,'client','late',day+120,day+240,true)
 const work=workOf(c,'engine',key)!
 expect(work.until).toBe(day+200)
 expect(work.contracts).toEqual(['first'])
 assess(c,w,day+90)
 expect(work.met).toBeUndefined()
 const project=(id:string)=>({phase:'PRODUCTION',companyId:'client',createdAt:day+108,technicalPlan:{engine:{id,seller:c.id,version:c.engineLab?.releases.length,origin:'license'}}} as unknown as typeof w.projects[number])
 w.projects.push(project('first'),project('late'))
 assess(c,w,day+200)
 expect(work.met).toBe(true)
 expect(work.amount).toBe(1)
})
it('平台独占到期退出，发行合约和游戏协同触达有上限',()=>{
 const {c,w,day,p}=sample()
 c.organization!.businesses.push('platform','publishing')
 const v={kind:'platform',id:'shop',games:[p.id]} as Venture
 const a={kind:'publishing',id:'pub',start:day+45,games:[p.id]} as Venture
 c.organization!.ventures=[v,a]
 p.storefront={owner:c.id,venture:v.id,name:'店',rate:0,boost:0,from:day,until:day+180,exclusiveUntil:day+90}
 p.genreId='racing'
 for(const [k,key,i] of [['game',p.id,1],['platform','shop',0],['publishing','pub',2]] as const){
  setPath(c,k,i);stamp(c,k,key,key,day)
  workOf(c,k,key)!.standing=5
 }
 expect(houseReach(c,p,day+90,w,v.id,a.id)).toBeCloseTo(1.32)
 sold(c,v,45,p,day+90,w);sold(c,v,50,p,day+91,w)
 expect(workOf(c,'platform','shop')?.amount).toBe(45)
})
