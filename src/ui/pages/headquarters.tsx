import React from 'react'
import {createPortal} from 'react-dom'
import {formatDay,formatMoney,useGameStore} from '@ui/state/game-store'
import {stageNames,type Business} from '@content/organization'
import {sectorName,ventures} from '@content/industry-network'
import {dayIndexToGregorian} from '@domain/value-objects/day-index'
import {lineOf} from '@content/imprint'
import {facility} from '@content/capital'
import {Glyph,dreams} from './atelier-art'
import {score} from '@ui/state/schedule'
import {tradeUnit} from '@content/audience-economy'
import {Jacket} from './game-jacket'
import {Emblem,Loft,tint} from './loft'
import './headquarters.css'

const day=(d:number)=>formatDay(d).split(' ')[0]
const goals={game:'新建项目，做出第一款能发售的游戏。',engine:'研发并发布第一版引擎，再向工作室报价。',hardware:'选定架构，完成研发并生产首批主机。',platform:'搭建平台，再邀请兼容游戏入驻。',publishing:'挑选在研项目投资，或签下已发售作品。'}
const names={game:'创作室',engine:'技术室',hardware:'主机实验室',platform:'运营中心',publishing:'发行部'}
const num=(v:number)=>v.toLocaleString()
const total=<T,>(xs:T[],fn:(t:T)=>number)=>xs.reduce((n,t)=>n+fn(t),0)

export function Headquarters({initial,go,enter,blocked}:{initial:Business;go:(r:string,id?:string)=>void;enter:(k:Business)=>void;blocked:boolean}){
 const s=useGameStore(),{game:g,company:c,dayIndex:d}=s
 const ref=React.useRef<HTMLDialogElement>(null)
 const [opened,open]=React.useState(false),[k,pick]=React.useState(initial),[idx,turn]=React.useState(0)
 const [quiet,mute]=React.useState(false)
 const [report,say]=React.useState('')
 const select=(b:Business)=>{pick(b);turn(0);say('')}
 if(!c?.organization||!g)return null
 const org=c.organization
 const launch=<button aria-label={s.locale==='zh-CN'?'产品展台':'公司总部'} className="lo-open lo-exhibit" onClick={()=>{
 s.setSpeed('paused');select(org.businesses.includes(initial)?initial:org.founder);open(true);ref.current?.showModal()
 }}><Glyph kind="company"/>总部</button>
 const close=()=>ref.current?.close()
 const people=s.employees.filter(e=>e.status==='hired').length
 const vs=opened?ventures(c):[],lab=c.engineLab
 const line=lineOf(c,k),issue=c.legacy?.chronicle?.issues[0],rank=issue?.firms.findIndex(t=>t.id===c.id)??-1
 const staff=org.departments.filter(t=>!t.closed).length
 function exhibit(b:Business){
  if(b==='game')return s.products.map(p=>({id:p.id,name:p.name,date:p.launchDay,tag:p.reviewScore==null?'待评测':'评分 '+score(p.reviewScore),metric:num(total(p.salesByPeriod,t=>t.grossUnits))+' '+tradeUnit(p.supportedPlatformIds[0]??'')+'成交',sub:'累计流水 '+formatMoney(total(p.salesByPeriod,t=>t.grossRevenueCents)),detail:p.id})).reverse()
  if(b==='engine')return (lab?.releases??[]).map((v,i)=>{
   const deals=lab!.deals.filter(t=>t.version===i+1)
   return {id:String(i+1),name:lab!.name+' v'+(i+1),date:v.published,tag:'技术授权',metric:deals.length+' 份合同',sub:'签约金额 '+formatMoney(total(deals,t=>t.fee)),detail:''}
  }).reverse()
  return vs.filter(v=>v.kind===b).map(v=>({id:v.id,name:v.name,date:v.ready,tag:v.closed!==undefined?'已结束':v.ready>d?'筹备中':b==='hardware'&&v.console&&!v.console.released?'待投产':v.mandate&&!v.mandate.launched?'投资中':'经营中',
   metric:b==='hardware'?num(v.units)+' 台售出':b==='platform'?num(v.users)+' 名用户':num(v.units)+' 笔分账成交',
   sub:b==='hardware'?'库存 '+num(v.stock)+' 台':b==='platform'?'已收录 '+v.games.length+' 款':'分成 '+formatMoney(v.income),detail:''})).reverse()
 }
 const items=opened?exhibit(k):[],i=Math.min(idx,Math.max(items.length-1,0)),item=items[i]
 const featured=k==='game'?s.products.find(p=>p.id===item?.id):k==='publishing'?g.world.products.find(p=>vs.find(v=>v.id===item?.id)?.games.includes(p.id)):undefined
 const center=c.centers?.lines.find(y=>y.kind===k)
 const seed=[...(item?.name??c.name)].reduce((n,a)=>n+a.charCodeAt(0),0)
 const action=()=>{
  close()
  if(blocked)return
  if(item?.detail)go('productDetail',item.detail)
  else if(k==='game'&&!s.projects.some(t=>!['LAUNCHED','CANCELLED'].includes(t.phase)))go('newProject')
  else enter(k)
 }
 const step=()=>{
  const before=d,cash=c.cashBalanceCents,last=s.messages.at(-1)?.id
  s.advanceDays(30)
  const next=useGameStore.getState(),elapsed=next.dayIndex-before,delta=(next.company?.cashBalanceCents??cash)-cash
  const msg=next.messages.at(-1)
  say('推进 '+elapsed+' 天　现金 '+(delta>0?'+':'')+formatMoney(delta)+(msg&&msg.id!==last?'　'+msg.text:elapsed<30?'　有事项需要处理，请返回经营。':''))
 }
 return <>{launch}{createPortal(<dialog ref={ref} className="lo-home" aria-label="公司总部" onClose={()=>open(false)} data-still={quiet} style={{'--beam':tint[k]} as React.CSSProperties}>
 {opened&&<>
 <header><span className="lo-logo"><Glyph kind="company"/></span><div><h2>{c.name}</h2><small>{stageNames[org.stage]}　·　{people} 名在职员工　·　{staff} 个部门</small></div>
 <div className="lo-day"><strong>{day(d)}</strong>　{formatMoney(c.cashBalanceCents)}</div>
 <button aria-pressed={quiet} onClick={()=>mute(!quiet)}>{quiet?'开启动效':'静止画面'}</button><button onClick={close}>返回经营</button></header>
 <div className="lo-body">
 <div className="lo-left">
 <div className="lo-window"><Loft kind={k} stage={org.stage} people={people} year={dayIndexToGregorian(d).year} seed={Math.floor(d/30)}/>
 <div className="lo-label"><Glyph kind={k}/>{names[k]}　{line?.name}</div>
 <div className="lo-level">{center?.level?facility[k]+' · '+center.level+' 级':c.studioEstablished?'工作室':'独立创业'}</div>
 </div>
 <nav aria-label="总部业务">{org.businesses.map(b=><button key={b} aria-pressed={k===b} onClick={()=>select(b)}>
 <Glyph kind={b}/><b>{sectorName[b]}</b><small>{exhibit(b).length} {b==='engine'?'版':b==='publishing'?'份合约':'项'}　{c.office?.rules.some(y=>y.kind===b&&y.enabled)?'托管':'自主'}</small>
 </button>)}</nav></div>
 <section className="lo-case">
 <div className="lo-kicker"><span>产品陈列室</span><small>{item?(i+1)+' / '+items.length:'等待首件产品'}</small></div>
 <div className="lo-art" style={{'--hue':seed%60+'deg'} as React.CSSProperties} key={item?.id??k}>{featured?<Jacket id={featured.themeId} title={featured.name}/>:<Emblem kind={k} seed={seed}/>}
 {item&&<b>{item.tag}</b>}</div>
 <div className="lo-item"><button aria-label="上一件产品" disabled={items.length<2} onClick={()=>turn((i+items.length-1)%items.length)}>‹</button>
 <h3 title={item?.name}>{item?.name??dreams[k]}</h3>
 <button aria-label="下一件产品" disabled={items.length<2} onClick={()=>turn((i+1)%items.length)}>›</button></div>
 <div className="lo-fig">{item?<><b>{item.metric}</b>　{item.sub}<small>{item.date>d?'预计就绪 ':'记录日期 '}{day(item.date)}　{line?'品牌 '+line.stars+' 星':''}</small></>:goals[k]}</div>
 <button className="lo-go" disabled={blocked} onClick={action}>{blocked?'请返回经营处理待办':item?.detail?'查看作品表现 →':'进入'+sectorName[k]+' →'}</button>
 </section></div>
 <div className="lo-strip"><button onClick={()=>{close();go('organization')}} disabled={blocked}><small>企业成长　↗</small>{stageNames.map((t,j)=><i key={t} title={t} data-lit={j<=org.stage}/>)}　{stageNames[org.stage]}</button>
 <button onClick={()=>{close();go('market')}} disabled={blocked}><small>上季作品流水榜　↗</small>{issue?(rank>=0?'本社第 '+(rank+1)+' 名':'本社未上榜')+'　·　领跑 '+(issue.firms[0]?.name??'暂无'):'首份季报尚未出刊'}</button>
 <button onClick={()=>{close();enter(k)}} disabled={blocked}><small>业务现场　↗</small>{c.office?.rules.find(r=>r.kind===k&&r.enabled)?.status??(k==='game'?s.projects.find(t=>!['LAUNCHED','CANCELLED'].includes(t.phase))?.name:k==='engine'&&lab?.build?'研发中':undefined)??'前往'+sectorName[k]}</button></div>
 <footer><span role="status">{s.pauseReport||report||'选择业务切换展台。点击产品按钮进入对应业务。'}</span>{s.stopTarget?<button onClick={()=>{close();document.querySelector<HTMLButtonElement>('.handle-now')?.click()}}>前往处理</button>:<button onClick={()=>document.querySelector<HTMLButtonElement>('.agenda-open')?.click()}>经营日程</button>}<button disabled={blocked} onClick={step}>推进 30 天</button></footer>
 </>}
 </dialog>,document.body)}</>
}
