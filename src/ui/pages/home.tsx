import React from 'react'
import {FollowingDesk} from './following-desk'
import {useGameStore,formatMoney as cash,formatDay,t} from '@ui/state/game-store'
import {calendar,score,type Dest,type Appointment} from '@ui/state/schedule'
import {dayIndexToGregorian} from '@domain/value-objects/day-index'
import {sectorName,ventures} from '@content/industry-network'
import {activeIssue,activePlan,pending,themes,trend} from '@content/season'
import {stageNames,type Business} from '@content/organization'
import {PlayJournal} from './play-journal'
import {tradeText} from '@content/edition-ledger'
import {tradeUnit} from '@content/audience-economy'
import {StudioView} from './home-art'
import {Emblem,tint} from './loft'
import './home.css'

const kinds:Business[]=['game','engine','hardware','platform','publishing']
const rooms={game:'游戏工作室',engine:'引擎研究室',hardware:'主机实验室',platform:'平台运营室',publishing:'发行编辑部'}
const intro={
 game:['做出第一款游戏','从小型独立游戏起步。先看看玩家在买什么，再选玩法和发售平台。','新建项目'],
 engine:['打造第一版引擎','看看工作室想在哪台设备上开发，再挑选技术。发布后，向适合的客户报价。','研发引擎'],
 hardware:['打造第一台主机','决定规格与售价。样机研发完成后还要投产，记得留出生产资金。','设计主机'],
 platform:['开设第一家平台','选择要支持的设备。上线后邀请兼容游戏入驻，让用户有理由留下。','筹建平台'],
 publishing:['签下第一部作品','投资在研游戏，安排宣传和发售。也可以先代理在售作品，赚取分成。','寻找作品']
}
const steps={
 game:['完成第一款游戏立项','开发并正式发售','查看反馈，复盘下一作'],
 engine:['确定技术与设备','发布首个版本','向工作室报价签约'],
 hardware:['启动机型研发','完成首款机型研发','生产并获得首笔收入'],
 platform:['开始搭建平台','正式上线','邀请入驻，获得收入'],
 publishing:['签约第一部作品','完成首发或代理上线','取得发行分成']
}
const num=(v:number)=>v.toLocaleString()
const date=(d:number)=>formatDay(d).split(' ')[0]!.slice(5)
type Props={focus:Business;pick:(k:Business)=>void;enter:(k:Business)=>void;go:(r:string,id?:string)=>void;jump:(k:Dest,id?:string)=>void;agenda:(n:number)=>void;still:boolean;quiet:()=>void;blocked:boolean}
export function Home({focus,pick,enter,go,jump,agenda,still,quiet,blocked}:Props){
 const s=useGameStore(),{game:g,company:c,dayIndex:d}=s
 const [change,report]=React.useState<{day:number;text:string;arrival:Appointment|undefined;kind:Business;gain:string}>()
 React.useEffect(()=>report(undefined),[s.loadRevision])
 if(!g||!c?.organization)return null
 const o=c.organization,k=o.businesses.includes(focus)?focus:o.founder
 const {year,month}=dayIndexToGregorian(d),people=s.employees.filter(e=>e.status==='hired').length
 const vs=ventures(c),lab=c.engineLab,project=s.projects.find(p=>!['LAUNCHED','CANCELLED'].includes(p.phase)),p=s.products.at(-1)
 const event=pending(c,d),plan=activePlan(c),hot=trend(c,d),signed=activeIssue(c,d)??c.season?.issues.find(i=>i.signed===d)
 const season=event??signed
 const list=calendar(g.world,c,d),next=list.find(a=>!a.optional&&a.day>d)
 const business=list.find(a=>a.kind===k&&!a.optional)
 const v=vs.filter(v=>v.kind===k&&!v.closed).at(-1)
 const ordinary=intro[k]
 const title=k==='game'?project?.name??p?.name:k==='engine'?(lab?.build||lab?.releases.length?lab.name:undefined):v?.name
 const desks=vs.filter(m=>m.kind===k&&!m.closed)
 const detail=k==='game'?(project?list.find(a=>a.id===project.id)?.text.split(' · ').at(-1)??'制作中':p?'媒体评分 '+score(p.reviewScore)+'　·　累计成交 '+tradeText(p.salesByPeriod,tradeUnit(p.supportedPlatformIds[0]??'')):undefined):
 k==='engine'?(lab?.build?lab.build.finish<=d?'研发完成，可以发布':'研发中，预计 '+date(lab.build.finish)+' 完成':lab?.releases.length?'已发布 '+lab.releases.length+' 版　·　累计 '+lab.deals.length+' 份合同':undefined):
 v?(v.ready>d?'筹备中，预计 '+date(v.ready)+' 就绪':k==='hardware'?'累计售出 '+num(v.units)+' 台　·　库存 '+num(v.stock)+' 台':k==='platform'?num(v.users)+' 名用户　·　收录 '+v.games.length+' 款':v.mandate&&!v.mandate.launched?'投资中，计划 '+date(v.mandate.slot)+' 首发':'累计分成 '+cash(v.income)):undefined
 const open=()=>k==='game'?project?go('projectDetail',project.id):p?go('productDetail',p.id):go('newProject'):enter(k)
 const label=k==='game'&&project?(project.phase==='READY_TO_LAUNCH'?'准备发售':'继续开发'):k==='game'&&p?'查看作品表现':title?'进入'+sectorName[k]:ordinary[2]
 const preview=(b:Business)=>{
  if(!o.businesses.includes(b))return '查看开放条件'
  const item=list.find(a=>a.kind===b&&!a.optional)
  if(item)return (item.day===d?'今天':date(item.day))+' · '+item.text.split(' · ').at(-1)
  if(b==='game')return p?'已发售 '+s.products.length+' 款':'等待立项'
  if(b==='engine')return lab?.releases.length?'已发布 '+lab.releases.length+' 版':'等待研发'
  const all=vs.filter(t=>t.kind===b&&!t.closed)
  return all.length?(b==='hardware'?all.length+' 款机型':b==='platform'?num(all.reduce((n,t)=>n+t.users,0))+' 名用户':all.length+' 项发行合作'):intro[b][2]
 }
 const volume=()=>{
  const now=useGameStore.getState()
  if(k==='game')return 0
  if(k==='engine')return now.company?.engineLab?.deals.length??0
  const row=now.company?.organization?.ventures?.find(x=>x.id===v?.id)
  return k==='platform'?row?.users??0:k==='publishing'?row?.income??0:row?.units??0
 }
 const step=()=>{
  const count=volume()
  const before=c.cashBalanceCents
  s.setSpeed('paused');s.advanceDays(Math.min(30,next?next.day-d:30))
  const after=useGameStore.getState(),delta=(after.company?.cashBalanceCents??before)-before
  const diff=volume()-count
  const gain=(k==='game'&&(!p||project)||!title)?'':k==='publishing'?'新增分成 '+cash(diff):k==='platform'?'用户净变化 '+(diff>0?'+':'')+num(diff):k==='engine'?'新增 '+num(diff)+' 份合同':k==='hardware'?'新售出 '+num(diff)+' 台':'新增成交 '+tradeText(after.products.find(x=>x.id===p?.id)?.salesByPeriod.filter(r=>r.dayIndex>d&&r.dayIndex<=after.dayIndex)??[],tradeUnit(p?.supportedPlatformIds[0]??''))
  report({kind:k,gain,day:after.dayIndex,arrival:next&&after.dayIndex>=next.day?next:undefined,text:'经过 '+(after.dayIndex-d)+' 天　现金 '+(delta>0?'+':'')+cash(delta)})
 }
 const issue=c.legacy?.chronicle?.issues[0]
 const guide=g.getOpeningTutorialProgress()
 const notice=season?themes[season.kind][Number(season.theme)]![0]:hot?'《'+hot.name+'》带动本土热潮':issue?.firms[0]?issue.firms[0].name+' 领跑上季作品流水榜':'看看本地玩家在买什么'
 const show=()=>document.querySelector<HTMLButtonElement>('.lo-exhibit')?.click()
 const today=list.find(a=>a.day===d&&!a.optional)
 const arrival=change?.day===d?change.arrival:undefined
 const upcoming=list.filter(a=>!arrival||arrival.day!==a.day||arrival.kind!==a.kind||a.text!==arrival.text)
 const tut=guide&&!guide.completed&&o.founder===k?guide:null
 const milestone=tut?[tut.hasProject,tut.released,k==='game'?!!c.lastReviewId:tut.madeSale]:[false,false,false]
 const start=!title&&!desks.length&&!business
 const showGuide=(!!tut||start&&c.openingScenario!=='free')&&!upcoming.length&&!event&&!arrival
 const role=c.office?.rules.find(r=>r.kind===k&&r.enabled)
 const stalled=c.office?.rules.filter(x=>x.enabled&&x.blocked).length??0
 const worked=c.office?.log.some(x=>x.ok&&x.kind===k&&d-x.day<=30)
 const line=o.stage===4&&o.businesses.length===5
 return <section className="hh" data-still={still} style={{'--ink':tint[k]} as React.CSSProperties}>
 <div className="hh-center">
 <div className="hh-world">
 <div className="hh-title"><div><h1>{c.name}</h1><span>{stageNames[o.stage]}　·　{people?people+' 名在职员工':'创始人独立经营'}　·　{o.businesses.length} 项业务</span></div>
 <div className="hh-tools">{o.stage>0&&<button onClick={()=>document.querySelector<HTMLButtonElement>('.manage-open')?.click()}>{stalled?stalled+' 业务受阻':role?worked?'托管中':'托管待命':'经营托管'}</button>}
 <FollowingDesk focus={k} enter={enter} {...(!project?{follow:(id:string)=>go('sequel',id)}:{})} manage={()=>go('organization')}/><PlayJournal focus={k}/><button aria-pressed={still} onClick={quiet}>{still?'开启动效':'静止画面'}</button></div></div>
 <div className="hh-picture">
 <StudioView kind={k} people={people} year={year} month={month} day={d} stage={o.stage}/>
 <button className="hh-pin exhibit" onClick={show}>产品展台</button>
 <button className="hh-pin desk" onClick={()=>project&&k==='game'?open():enter(k)}>{rooms[k]} ↗</button>
 <button className="hh-pin office" onClick={()=>go('organization')}>企业成长</button>
 </div>
 <div className="hh-wire">
 <button onClick={()=>season||hot?agenda(1):go('market')}><b>{event?'收到邀约':signed?signed.signed===d?'已报名':'参展中':hot?'本土热潮':'行业快讯'}</b><span>{notice}</span> ↗</button>
 <button onClick={()=>line?agenda(2):go('overview')}>{line?plan?plan.title+' · '+(plan.released===undefined?'剩 '+Math.max(0,plan.due-d)+' 天':'首月跟踪'):'联合首发计划':'工作室与团队'} →</button>
 </div>
 </div>
 <aside className="hh-side">
 <div className="hh-task">
 <div className="hh-kicker">{sectorName[k]}<span>{tut?t('opening.'+tut.scenario+'.title'):stageNames[o.stage]}</span></div>
 <h2>{title||ordinary[0]}</h2>
 <p>{detail||ordinary[1]}</p>
 {change?.day===d&&change.kind===k&&change.gain?<small>{change.gain} · 本次推进</small>:k==='game'&&p&&!project&&d>p.launchDay?<button className="review319" onClick={()=>go('review')}>{d-p.launchDay<7?'首日复盘':'查看买家反馈'} · 构思下一款 →</button>:title&&business&&k!=='game'&&<small>{business.day===d?'今天':date(business.day)}　{business.text}</small>}
 <div className="hh-actions"><button onClick={open}>{label} →</button><button onClick={()=>k==='game'&&p&&!project?go('newProject'):go('market')}>{k==='game'&&p&&!project?'新建项目':'查看市场'}</button></div>
 </div>
 <div className="hh-today">
 <div className="hh-kicker">{showGuide?'起步目标':'经营日程'}<button onClick={()=>agenda(0)}>全部日程 ↗</button></div>
 <div className="hh-rows">
 {arrival&&<button className="hh-arrived" onClick={()=>jump(arrival.kind,arrival.id)}><b>本次</b>{arrival.text} ↗</button>}
 {event&&<button onClick={()=>agenda(1)}><b>邀约</b>{notice} · 余 {event.day+22-d} 天</button>}
 {upcoming.slice(0,4-Number(!!event)-Number(!!arrival)).map((a,i)=><button key={i} title={a.text} onClick={()=>jump(a.kind,a.id)}><b>{a.day===d?'今天':date(a.day)}</b>{a.text}</button>)}
 {showGuide&&steps[k].map((line,i)=><div key={line} className="hh-goal" data-done={milestone[i]}><b>{milestone[i]?'✓':'0'+(i+1)}</b>{line}</div>)}
 {tut?.ready&&<button className="hh-arrived" onClick={()=>s.completeOpeningTutorial()}>完成教程 · 继续经营 →</button>}
 {!tut?.ready&&showGuide&&tut?.scenario==='rescue'&&<button onClick={()=>go('finance')}>维持可用现金至少 $6,000 · 查看财务 →</button>}
 {!list.length&&!event&&!arrival&&!showGuide&&<p>{role?.status||'本期没有预定事项。可前往业务现场查看经营情况。'}</p>}
 </div>
 <div className="hh-step"><span role="status">{change?.day===d?change.text:today?'今天有事项可查看':next?'距下一项还有 '+(next.day-d)+' 天':'可自由推进时间'}</span>
 <button disabled={blocked} onClick={step}>{next&&next.day-d<=30?'推进到 '+date(next.day):'推进 30 天'} ▸</button></div>
 </div>
 </aside>
 </div>
 <nav aria-label="总部各业务" className="hh-depts">{kinds.map(b=><button key={b} title={preview(b)} aria-pressed={b===k} data-locked={!o.businesses.includes(b)} onClick={()=>o.businesses.includes(b)?pick(b):enter(b)} style={{'--tone':tint[b]} as React.CSSProperties}>
 <Emblem kind={b}/><span>{sectorName[b]}<small>{preview(b)}</small></span>
 </button>)}</nav>
 </section>
}
