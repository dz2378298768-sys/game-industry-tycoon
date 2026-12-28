import React from 'react'
import {useGameStore,formatMoney as money,formatDay} from '@ui/state/game-store'
import {canOperate,type Business} from '@content/organization'
import {ventures,sectorName,deviceOf} from '@content/industry-network'
import {scouting,offer,phaseLabel} from '@content/publishing'
import {deviceTargets,capability} from '@content/platform-tech'
import {totals,capacity} from '@content/platform-ecosystem'
import {quoteConsole,standard} from '@content/console-design'
import {MarketIssue} from './market-issue'
import './signals.css'
type Intent={id?:string;page?:number;device?:string;part?:string;product?:string}
export const Destination=React.createContext<Intent>({})
export function BusinessSignals({go,current}:{go:(key:string,id?:string)=>void;current:Business}){
 const {game:g,company:c,dayIndex:day}=useGameStore()
 const [choice,pick]=React.useState<Business>()
 if(!c||!g||!c.organization)return null
 const k=choice??(canOperate(c,current)?current:c.organization.founder)
 const jump=(opts:Intent={})=>go('opportunity',JSON.stringify({k,...opts}))
 const all=ventures(c),rows=all.filter(v=>v.kind===k&&!v.closed)
 const games=g.world.products.filter(p=>p.status==='active'&&p.companyId!==c.id).sort((a,b)=>b.launchDay-a.launchDay)
 const devices=deviceTargets(day,c.startingMarketId,c)
 const table:{name:string;info:string;result:string;label:string;target:Intent}[]=[]
 let title='',hint='',action=''
 if(k==='engine'){
  title='工作室需要哪些工具？';action='研发与客户'
  hint='先看设备能否适配，再选择多家客户共同需要的能力。已有授权的客户可跟踪采用情况。'
  for(const p of g.engineProspects().filter(p=>p.device).sort((a,b)=>Number(!!a.live)-Number(!!b.live))){
   const part=p.needs.find(t=>!p.fit.includes(t))??p.needs[0]
   table.push({name:p.name,info:p.device!.label+' · '+p.needs.map(t=>capability(t)?.tech??t).join('、'),result:p.live?p.applied?'已采用 · '+p.applied:'已签约，尚未采用':p.cap?'报价上限 '+money(p.cap):'待匹配能力',label:p.live?'查合同':p.cap?'查看客户':'选研能力',target:{id:p.id,device:p.device!.id,part:part??'',page:p.live?2:0}})
  }
 }else if(k==='publishing'){
  title='现在签新作，还是代理在售作品？';action='前往发行部'
  hint='在研投资先付工作室，取消时可能全损。在售作品可立即签约，近期流水不代表未来销量。'
  for(const p of scouting(all,g.world.projects,g.world.companies)){
   const terms=offer(all,p,0,day)
   table.push({name:p.name,info:(phaseLabel[p.phase]??'开发中')+' · '+(p.technicalPlan?.deviceLabel??'通用设备'),result:'最低预付 '+money(terms.advance),label:'谈投资',target:{product:p.id,page:0}})
  }
  for(const p of games.filter(t=>!t.publisher||t.publisher.until<day&&t.publisher.owner!==c.id)){
   table.push({name:p.name,info:'在售 '+(day-p.launchDay)+' 天',result:'近七天流水 '+money(p.salesByPeriod.filter(r=>r.dayIndex>day-7).reduce((s,r)=>s+r.grossRevenueCents,0)),label:'谈代理',target:{product:p.id,page:2}})
  }
 }else if(k==='hardware'){
  title='哪种设备已有内容支持？';action='主机经营'
  const q=quoteConsole(day,standard)
  hint='标准原创机研发 '+money(q.investment)+'，首批 10 台另需 '+money(q.cost*10)+'。兼容机可借用已有游戏库，原创机靠自己积累装机。'
  for(const v of rows.filter(x=>x.console))table.push({name:v.name,info:'装机 '+v.users+' 台 · 库存 '+v.stock+' 台',result:'软件授权 '+money(v.console!.fees),label:'查看机型',target:{id:v.id}})
  for(const d of devices.filter(x=>!x.maker)){
   const library=games.filter(p=>deviceOf(p)===d.id)
   if(library.length)table.push({name:d.label,info:library.length+' 款在售 · '+library[0]!.name,result:'近七天流水 '+money(library.flatMap(p=>p.salesByPeriod).filter(r=>r.dayIndex>day-7).reduce((s,r)=>s+r.grossRevenueCents,0)),label:'设计兼容机',target:{device:d.id}})
  }
 }else if(k==='platform'){
  title='哪里有游戏可签？';action='平台经营'
  hint='先接入有在售作品的设备。上架合约到期后，相应玩家可能离开，付费会员也会减少。'
  for(const v of rows){
   const e=v.community
   const expiring=games.filter(t=>t.storefront?.venture===v.id&&t.storefront.until>=day&&t.storefront.until<=day+30)
   table.push({name:v.name,info:e?'活跃 '+totals(e).active+' / 容量 '+capacity(e):'筹备中',result:expiring.length+' 款将在 30 天内到期',label:'管理目录',target:{id:v.id,page:1}})
  }
  for(const d of devices){
   const offers=games.filter(t=>deviceOf(t)===d.id&&(!t.storefront||t.storefront.until<day))
   const v=rows.find(x=>x.devices.includes(d.id))??rows[0]
   if(offers[0])table.push({name:d.label,info:'可签 '+offers.length+' 款 · '+offers[0].name,result:v?.devices.includes(d.id)?'已兼容':v?'扩展兼容 $550':'可用作起始设备',label:v?'查看招商':'筹办平台',target:{id:v?.id??'',device:d.id,product:offers[0].id}})
  }
 }
 return <article className="signals">
 {c.organization.businesses.length>1&&<div>{c.organization.businesses.map(x=><button key={x} className="btn btn-small" disabled={x===k} onClick={()=>pick(x)}>{sectorName[x]}</button>)}</div>}
 {k==='game'?<MarketIssue go={go}/>:<>
 <div className="sig-top"><div><small>{sectorName[k]}　 /　市场机会　 ·　{formatDay(day)}</small><h2>{title}</h2></div><button className="btn" onClick={()=>jump()}>{action} →</button></div>
 <p>{hint}</p>
 <section className="sig-list">{table.length===0&&<p>没有匹配的对象。可先经营已有业务或推进到下个月再查看。</p>}{table.map((r,i)=><div key={i}><b>{r.name}</b><span>{r.info}</span><span>{r.result}</span><button className="btn btn-secondary btn-small" onClick={()=>jump(r.target)}>{r.label} →</button></div>)}</section>
 {!canOperate(c,'game')&&<p className="sig-lock">游戏开发尚未开放　·　进入扩张期，成立游戏制作部门并完成内部验证。<button className="folio-link" onClick={()=>go('opportunity',JSON.stringify({k:'game'}))}>查看解锁进度 →</button></p>}
 </>}</article>
}
