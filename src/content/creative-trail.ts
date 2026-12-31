import type {Product} from '@domain/entities/product'
import {first,nextWorks,risks} from './next-work'
import {pairs} from './creative-direction'
import {names} from './storyboard'
import {RELEASE_DESIGNS} from './release-design'
import {launchView,responseGroups} from './product-critics'

// Both directions describe what a player would actually do. They do not predict sales.
const hooks:Record<string,[string,string,string,string]>={
 action:['用挡板控制落点','冲过障碍抢分','每次失误都能重新起步','能不能一口气连拿高分？'],
 shooter:['一轮打完就结算','留弹药迎接下一波','静下心瞄准弱点','连续火力下还能找到喘息的机会吗？'],
 adventure:['循线索走到终点','在岔路间选择线索','让故事汇到同一结局','换一条路，值得再看一次结局吗？'],
 strategy:['一局定胜负','把几场战斗连成一场战役','抢占棋盘关键位置','何时把资源调去前线？'],
 simulation:['亲手操作设备','给多台设施排班','按固定流程运转','突发变化会打乱操作节奏吗？'],
 racing:['跑完一条赛道再挑战纪录','把比赛分成几个赛段','独自挑战自己的最快纪录','多一个对手，超车时机会怎么变？'],
 sports:['靠个人动作赢下对决','用传球和配合创造空当','打磨动作时机','改变战术能扭转比分吗？'],
 puzzle:['不限次数试错','限制每局可用步数','放松试一试，不必预判','能不能先想清每一步再落手？'],
}
export function changeText(g:Product,prior?:Product){
 const opts=g.designOptionIds
 if(!opts?.length)return '旧作未记录玩法'
 const now=names(g.genreId,opts)
 if(!prior?.designOptionIds||prior.genreId!==g.genreId)return now.slice(0,2).join(' · ')
 const old=names(g.genreId,prior.designOptionIds)
 const diff=now.flatMap((label,i)=>old[i]===label?[]:[label==='无'?'取消'+old[i]:old[i]==='无'?'加入'+label:old[i]+' → '+label])
 return [prior.themeId!==g.themeId?'换题材':'',...diff].filter(Boolean).join('、')||'保留上作玩法'
}
export function lineage(p:Product,history:readonly Product[]){
 const chain=[p]
 while(chain.length<3){
  const child=chain[0]!
  const parent=history.find(t=>t.id===child.predecessorProductId&&t.companyId===p.companyId&&t.launchDay<=child.launchDay&&!chain.includes(t))
  if(!parent)break
  chain.unshift(parent)
 }
 return chain
}
export function sameRelease(a:Product,b:Product){
 const device=(p:Product)=>p.technicalPlan?.deviceId??p.supportedPlatformIds[0]
 const markets=(p:Product)=>p.releaseMarkets?.map(m=>m.marketId).sort().join('|')??p.launchMarketId
 return a.genreId===b.genreId&&a.themeId===b.themeId&&a.launchMarketId===b.launchMarketId&&device(a)===device(b)&&markets(a)===markets(b)
}
export function weeklyNote(p:Product){
 if(!p.launchSamples?.[7])return '缺少首周记录'
 const lead=responseGroups(launchView(p,p.launchDay+7)).sort((a,b)=>b.count-a.count)[0]
 if(!lead)return '首周未成交，先检查售价与渠道'
 return lead.name+' · '+(lead.count<30?'样本不足，先不判断偏好':lead.comment)
}
export function compareTrail(p:Product,history:readonly Product[],day:number){
 const chain=lineage(p,history)
 const previous=chain.at(-2)
 const period=day-p.launchDay>=7?7:1
 const current=responseGroups(launchView(p,day)).sort((a,b)=>b.count-a.count)
 const focus=current.find(x=>chain.every(t=>(t.launchSamples?.[period]?.[x.key]??0)>=30))??current[0]
 const rows=chain.map((work,i)=>{
   const group=focus&&responseGroups(launchView(work,work.launchDay+period)).find(x=>x.key===focus.key)
   return {work,change:changeText(work,chain[i-1]),count:group?.count,score:group&&group.count>=30?Math.round(group.satisfaction):undefined}
 })
 const baseline=rows.at(-2),last=rows.at(-1)!
 const matched=!!previous&&sameRelease(p,previous)&&previous.launchPriceCents===p.launchPriceCents
 const delta=matched&&last.score!=null&&baseline?.score!=null?last.score-baseline.score:undefined
 const recovered=chain.length===3&&p.designOptionIds?.join()===chain[0]!.designOptionIds?.join()&&p.designOptionIds?.join()!==previous?.designOptionIds?.join()&&chain.every(t=>sameRelease(t,p))
 const verdict=period!==7?'立项后也会收到首周反馈。':!previous?'保留一个特点，再试一个变化。':!matched?'题材、市场、设备或售价不同，分开看。':
 delta==null?'同一群体样本不足，暂不判断。':(recovered?'回到早先玩法，':'')+focus!.name+'评分较上作'+(delta===0?'持平':delta>0?'提高 '+delta+' 分':'降低 '+(-delta)+' 分')+'。'
 return {rows,focus,period,verdict,delta:period===7?delta:undefined}
}
export function creativeChoices(p:Product,day:number,history:readonly Product[]){
 const a=p.designOptionIds,genre=p.genreId,hook=hooks[genre],pair=pairs[genre]
 if(!hook||!pair||!a||a.length!==4||p.sceneVersion!==2||day<=p.launchDay)return []
 const before=p.comparisonDesign
 const changes=before?a.flatMap((v,i)=>before[i]!==v?[i]:[]):[]
 const main=first[genre]!
 const other=pair[0]===main?pair[1]:pair[0]
 const last=changes[0]
 const explore=last===undefined?main:pair[0]===last?pair[1]:pair[0]
 const second=last??other
 const observed=day>=p.launchDay+7
 const weekly=observed?nextWorks(p,day,history):[]
 const make=(slot:number)=>{
   const undo=slot===last
   const opts=undo&&before?[...before]:a.map((v,i)=>i===slot?v.replace(/(basic|advanced)$/,v.endsWith('advanced')?'basic':'advanced'):v)
   const adding=opts[slot]!.endsWith('advanced')
   const label=names(genre,opts)[slot]!
   const multi=undo&&changes.length>1
   const reason=undo?(multi?'撤回全部 '+changes.length+' 项':'试回上作'):last!=null?'保留变化，再试一项':slot===main?'换个玩法':'换种挑战'
   return {slot,options:opts,title:multi?'恢复上作玩法':label==='无'?'关闭'+RELEASE_DESIGNS[genre]!.innovation[1]:label,reason,cost:multi?'恢复上作四项选择':adding?risks[genre]![slot]!:'放弃「'+names(genre,a)[slot]+'」'}
 }
 return (weekly.length?weekly:[make(explore),make(second)]).map(x=>{
   const advanced=x.options[x.slot]!.endsWith('advanced')
   const line=x.slot===main?hook[advanced?1:0]:x.slot===other?hook[advanced?3:2]:x.cost
   return {...x,pitch:x.slot===last&&changes.length>1?'完整试回原设计':line}
 })
}
