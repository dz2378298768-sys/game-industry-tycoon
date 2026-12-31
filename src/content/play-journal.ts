import type {Company} from '@domain/entities/company'
import type {Product} from '@domain/entities/product'
import type {Business} from './organization'
import {sectorName,ventures} from './industry-network'
import {tradeText} from './edition-ledger'
import {tradeUnit} from './audience-economy'
import {names} from './storyboard'

export const feelings=['成就感','创造感','惊喜感','竞争感','影响力'] as const
export const ratings=['没感受到','有一点','很强烈']
export const interests=['愿意','还没决定','想先停下']
export type Entry={scores:number[];choice:string;reason:string}
export function emptyEntry():Entry{return {scores:feelings.map(()=>-1),choice:'',reason:''}}
export function prompt(k:Business,count:number){
 if(k==='game')return count===3?'你想做第四款游戏吗？':count?'你想继续做下一款游戏吗？':'你想开始第一款游戏吗？'
 return {engine:'你想发布下一版引擎吗？',platform:'你想继续经营平台吗？',hardware:'你想研制下一款硬件吗？',publishing:'你想再签一部作品吗？'}[k]
}
export function highlights(c:Company,products:readonly Product[],k:Business,day:number){
 const rows=ventures(c).filter(x=>x.kind===k&&!x.closed)
 const lab=c.engineLab
 switch(k){
  case 'game':return products.filter(p=>p.companyId===c.id&&p.launchDay<=day).slice(-3).map(p=>{
    const choice=p.designOptionIds?.length===4?names(p.genreId,p.designOptionIds).filter(x=>x!=='无').join(' · '):''
    return '《'+p.name+'》 '+choice+'　'+tradeText(p.salesByPeriod,tradeUnit(p.supportedPlatformIds[0]??''))
  })
  case 'engine':return lab?[lab.name+' · 已发布 '+lab.releases.length+' 版 · 当前授权 '+lab.deals.filter(x=>x.until>day).length+' 份']:[]
  case 'hardware':return rows.slice(-3).map(v=>v.name+' · 已售 '+v.units+' 台 · 库存 '+v.stock+' 台')
  case 'platform':return rows.slice(-3).map(v=>v.name+' · 活跃 '+v.users+' 人 · 付费会员 '+(Object.values(v.community?.regions??{}).reduce((n,r)=>n+r.paid,0))+' 人')
  case 'publishing':return rows.slice(-3).map(v=>v.name+' · 投入 $'+(v.cost/100).toFixed(2)+' · 回款 $'+(v.income/100).toFixed(2))
 }
}
export function journalText(k:Business|'group',day:string,context:string[],question:string,e:Entry){
 return ['游戏产业大亨 3.19 · '+(k==='group'?'集团经营':sectorName[k])+' · '+day,...context,...feelings.map((label,i)=>label+'　'+(ratings[e.scores[i]!]??'未记录')),question+' '+(e.choice||'未选择'),e.reason.trim()].join('\n')
}
