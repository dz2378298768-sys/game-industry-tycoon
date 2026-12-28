import {z} from 'zod'
import type {Company} from '@domain/entities/company'
import type {Product} from '@domain/entities/product'
import type {WorldState} from '@simulation/services/world-state'
import type {Business} from './organization'
import {capability,targetDevice} from './platform-tech'

// Liquidation can mark even previously shipped projects as cancelled in old saves.
// Project history follows the actual release ledger without rewriting simulation state.
export function projectHistory(world:Pick<WorldState,'projects'|'products'>){
 const shipped=new Set(world.products.map(p=>p.sourceProjectId))
 return world.projects.map(p=>p.phase==='CANCELLED'&&shipped.has(p.id)?{...p,phase:'LAUNCHED' as const}:p)
}

export const directions={
 game:[
  ['高手挑战版','用更深的挑战留住熟客。完工后 90 天内，题材反响越好，口碑传播越强。',680,14],
  ['公开玩法范例','分享作品的核心玩法。半年内同类工作室可能借鉴，首月获得展示机会，也会培养对手。',420,7]],
 engine:[
  ['深度优化','专攻所选设备与模块。后续以此为首要匹配能力的新授权提升一级，最高六级，同时增加验证。偏好该能力的客户愿意多付费。',1450,28],
  ['快速接入包','为所选模块编写接入工具。以此为首要匹配能力的新签客户少付授权费，获得经过验证的模块。上期未采用的客户更愿意再试。',760,12]],
 hardware:[
  ['开发样机计划','在产主机向开发商提供样机。无需等到售出 20 台，愿意尝试新机的工作室增加。',1600,14],
  ['客厅试玩站','在零售店展示真实游戏。投放后半年内，在售阵容越好越能带动售机。空库无效。',1250,21]],
 platform:[
  ['新作首映厅','给上市四周内的本站游戏额外曝光。老作品让出部分展示位，适合持续签新作。',980,14],
  ['经典精选馆','推荐上市满四周且评分达到 7 分的本站作品。新作让出部分展示位，适合积累优质游戏库。',790,10]],
 publishing:[
  ['巡回试玩','用短期线下试玩冲刺。完成后或首发起 28 天集中扩大触达，宣传结束后恢复常规发行。',490,7],
  ['玩家通讯','面向长销作品。上市满四周后，在剩余合约期内持续扩大触达。合约结束即停止。',320,14]]
} as const
export const innovationSchema=z.object({
 prototype:z.object({choice:z.union([z.literal(0),z.literal(1)]),progress:z.number().int().nonnegative(),
  checked:z.number().int().optional(),passed:z.number().int().optional(),retired:z.number().int().optional(),
  base:z.number().int().nonnegative().optional()}).optional(),
 business:z.enum(['game','engine','hardware','platform','publishing']),
 target:z.string(),title:z.string(),name:z.string(),path:z.union([z.literal(0),z.literal(1)]),
 start:z.number().int(),ready:z.number().int(),cost:z.number().int().nonnegative()
})
export type Innovation=z.infer<typeof innovationSchema>
export const done=(c:Company|undefined,k:Business,target:string,day:number)=>
 c?.innovations?.find(x=>x.business===k&&x.target===target&&x.ready<=day)
export function assets(world:WorldState,c:Company,k:Business,day:number){
 const products=world.products
 if(k==='game')return products.filter(p=>p.companyId===c.id&&p.status==='active').map(p=>({id:p.id,title:p.name})).reverse()
 if(k==='engine'){
  const seen=new Set<string>()
  return (c.engineLab?.releases??[]).flatMap((r,i)=>{
   if(!r.deviceId)return []
   const id=r.deviceId+'|'+r.module
   if(seen.has(id))return []
   seen.add(id)
   return [{id,title:c.engineLab!.name+' v'+(i+1)+' · '+(capability(r.module)?.tech??r.module)+' · '+(targetDevice(r.deviceId,r.published,c.startingMarketId,c)?.label??'旧设备')}]
  }).reverse()
 }
 return (c.organization?.ventures??[]).filter(v=>v.kind===k&&!v.closed&&
   (k==='publishing'?v.mandate?.launched===undefined&&!!v.mandate||products.some(p=>p.status==='active'&&p.publisher?.venture===v.id&&p.publisher.until>=day)
    :v.ready<=day&&(k!=='hardware'||v.console?.released!==undefined)))
   .map(v=>({id:v.id,title:v.name})).reverse()
}
export function reachFromInnovation(c:Company|undefined,p:Product,day:number,store?:string,publisher?:string){
 if(!c?.innovations?.length)return 1
 const age=day-p.launchDay
 let factor=1
 const game=done(c,'game',p.id,day)
 if(game){
  const tech=signature(game,day)
  if(tech===0&&age>=30)factor*=1.28
  if(tech===1&&day-game.prototype!.passed!<=45)factor*=1.4
  const elapsed=day-game.ready
  if(!game.path&&elapsed<90)factor*=1.12+Math.min(.36,Math.max(0,(p.reception?.points??0)/60))
  if(game.path&&elapsed<30)factor*=1.2
 }
 const venue=store&&done(c,'platform',store,day)
 if(venue)factor*=venue.path?(age<28?.94:(p.reviewScore??0)>=70?1.31:1):age<28?1.35:.94
 const campaign=publisher&&done(c,'publishing',publisher,day)
 if(campaign)factor*=campaign.path?(age>=28?1.33:1):day-Math.max(campaign.ready,p.launchDay)<28?1.65:1
 if(campaign){
  const tech=signature(campaign,day)
  if(tech===0)factor*=(p.reviewScore??0)>=70?1.35:1.05
  if(tech===1&&age>=30)factor*=1.24
 }
 return factor
}

// Prototypes are attached to a concrete asset. No retroactive changes to old contracts.
export const signatures={
 game:[
  ['回合变奏','用变化的规则留住老玩家。上市满 30 天后，长尾触达提高 28%。'],
  ['连击挑战','把操作变成冲榜挑战。突破后 45 天，触达提高 40%，之后结束。']],
 engine:[
  ['专用编译器','为该模块生成设备专用代码。首要匹配该模块的新授权再提升一级，最高六级。'],
  ['自动化验收','打通整套工具的测试流程。首要匹配该模块的新授权，所有已支持能力均通过验证。']],
 hardware:[
  ['高速总线','优化主机吞吐。相同性价比要求下，消费者可接受的参考价提高 18%。'],
  ['兼容调试器','减少移植困难。工作室为该主机选型时，评估分增加 14。']],
 platform:[
  ['兴趣推荐','当地有在售作品时，沉默用户回流的基础概率提高 50%。'],
  ['社群匹配','当地有在售作品时，用户流失率降低四分之一。']],
 publishing:[
  ['精准投放','瞄准高口碑受众。评分至少 7 分时，合约内触达提高 35%，否则提高 5%。'],
  ['长线分销','建立补货网络。上市满 30 天，合约内触达提高 24%。']]
} as const
export const proof={
 game:[3,'累计有成交的天数','天'],
 engine:[1,'外部项目实际采用该设备与模块','项'],
 hardware:[30,'新增售出的主机','台'],
 platform:[7,'活跃用户达到 100 人的累计天数','天'],
 publishing:[25,'新增合约成交','笔']
} as const
export function signature(x:Innovation|undefined,day:number){
 return x?.prototype?.passed!==undefined&&x.prototype.passed<day?x.prototype.choice:undefined
}
export function verifyPrototypes(w:WorldState,c:Company,d:number){
 for(const x of c.innovations??[]){
  const t=x.prototype
  if(!t||t.passed!==undefined||t.retired!==undefined||x.ready>d||t.checked===d)continue
  t.checked=d
  const v=c.organization?.ventures?.find(a=>a.id===x.target)
  if(x.business==='game'){
   const game=w.products.find(p=>p.id===x.target)
   if(game?.salesByPeriod.some(r=>r.dayIndex===d&&r.grossUnits>0))t.progress++
   if(!game||game.status!=='active')t.retired=d
  }else if(x.business==='engine'){
   const [device,module]=x.target.split('|')
   if(module&&projectHistory(w).some(p=>{
    const e=p.technicalPlan?.engine
    return p.companyId!==c.id&&p.phase!=='CANCELLED'&&e?.origin==='license'&&e.seller===c.id&&e.deviceId===device&&e.capabilities.includes(module)
   }))t.progress=1
  }else if(!v)t.retired=d
  else{
   if(x.business==='platform'){
    if(v.users>=100&&!v.closed)t.progress++
   }else{
    if(t.base===undefined)t.base=v.units
    t.progress=Math.max(0,v.units-t.base)
   }
   if(v.closed)t.retired=d
  }
  if(t.progress>=proof[x.business][0]){
   t.passed=d
   delete t.retired
  }
 }
}
