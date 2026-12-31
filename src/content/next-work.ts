import type {Product} from '@domain/entities/product'
import {labelsFor,preference,responseGroups,launchView} from './product-critics'
import {pairs} from './creative-direction'
import {RELEASE_DESIGNS} from './release-design'

export const first:Record<string,number>={action:0,shooter:1,adventure:1,strategy:1,simulation:0,racing:1,sports:0,puzzle:3}
export const risks:Record<string,string[]>={
 action:['冲刺更险','失误要重跑','更考验落点','失误会断连'],
 shooter:['移动时难瞄准','要留弹药','容错更低','漏靶会断连'],
 adventure:['岔口容易迷路','可能漏掉线索','故事更隐蔽','一次看不全'],
 strategy:['要留意补给','损耗带到下一战','计划会被打乱','要熟悉阵营'],
 simulation:['要分配多台设备','库存会延续','要节省材料','计划会被打乱'],
 racing:['对手打乱节奏','单局更长','要冒险超车','要学会选车'],
 sports:['需要配合','赛程更长','战术上手慢','纪录难比较'],
 puzzle:['更考验空间感','后期难度高','需要推演','试错机会少']
}
export function nextWorks(p:Product,day:number,history:readonly Product[]=[]){
 const a=p.designOptionIds,genre=p.genreId,pair=pairs[genre]
 if(!a||a.length!==4||!pair||p.sceneVersion!==2)return []
 const samples=responseGroups(launchView(p,day))
 const rows=day-p.launchDay<7?[]:samples.filter(x=>x.count>=30).sort((x,y)=>y.count-x.count)
 const lead=rows[0]??samples[0]
 if(!lead)return []
 const {changed,direction}=preference(p,lead.id)
 const last=changed[0]
 const target=first[genre]!
 const positive=rows.find(r=>preference(p,r.id).direction===1)
 const negative=rows.find(r=>preference(p,r.id).direction===-1)
 const other=pair[0]===last?pair[1]:pair[0]
 const tried=new Set(history.filter(x=>x.genreId===genre&&x.launchDay<=p.launchDay&&x.companyId===p.companyId).map(x=>x.designOptionIds?.join()))
 const flip=(i:number)=>a.map((v,j)=>i===j?v.replace(/(basic|advanced)$/,v.endsWith('basic')?'advanced':'basic'):v)
 const order=[...new Set([...(last==null?[target]:[other]),target,2,3,1,0])].filter(i=>i!==last)
 order.sort((i,j)=>Number(tried.has(flip(i).join()))-Number(tried.has(flip(j).join())))
 const explore=order[0]!
 // A debut compares the core against its alternative. Keep the other button exploratory.
 const requested=!p.predecessorProductId&&negative&&explore!==0
 const rollback=last??(requested?0:order[1]!)
 const choices=last!=null&&rows.length>0&&direction<0?[rollback,explore]:[explore,rollback]
 return choices.map(i=>{
  if(i===last&&changed.length>1&&p.comparisonDesign){
   return {options:[...p.comparisonDesign],reason:'撤回本次全部 '+changed.length+' 项改动',title:'恢复上作玩法',cost:'保留本作题材与设备设置',slot:i}
  }
  const options=flip(i),adding=options[i]!.endsWith('advanced')
  const label=(o:string[])=>labelsFor(genre,o)[i]==='无'?'关闭'+RELEASE_DESIGNS[genre]!.innovation[1]:labelsFor(genre,o)[i]!
  const undo=i===last
  const reason=day-p.launchDay<7&&lead.count>=30?(undo?'试回上作':'创作假设 · 待首周验证'):!rows.length?'创作灵感 · 样本少':
   !p.predecessorProductId&&negative&&i===0?negative.name+'更期待':
   undo?(negative&&changed.length===1?negative.name+'偏爱原方案':'撤回这一项改动'):
   positive&&last!=null&&changed.length===1?'保留'+positive.name+'喜欢的变化':tried.has(options.join())?'重试熟悉的搭配':'试试新搭配'
  const cost=adding?risks[genre]![i]:'放弃「'+label(a)+'」'
  return {options,reason,title:label(options),cost,slot:i}
 })
}
