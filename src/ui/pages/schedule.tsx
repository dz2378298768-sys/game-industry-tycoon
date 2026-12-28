import React from 'react'
import {createPortal} from 'react-dom'
import {calendar,type Appointment,type Dest} from '@ui/state/schedule'
import {useGameStore,formatDay} from '@ui/state/game-store'
import {sectorName} from '@content/industry-network'
import {Events,Premiere} from './premiere'
import {trend,pending,activePlan,activeIssue,themes} from '@content/season'
import './schedule.css'
const stamp=(n:number)=>formatDay(n).split(' ')[0]
const names={...sectorName,finance:'财务',organization:'企业管理'}
export function Schedule({jump,blocked,navigate,control}:{control?:React.MutableRefObject<((tab:number)=>void)|null>;navigate:(r:string,id?:string)=>void;jump:(k:Dest,id?:string)=>void;blocked:boolean}){
 const s=useGameStore(),{company:c,game:g,dayIndex:d}=s
 const ref=React.useRef<HTMLDialogElement>(null)
 const [opened,show]=React.useState(false),[all,expand]=React.useState(false)
 const [arrived,reach]=React.useState<Appointment>()
 const [desk,switchTo]=React.useState(0)
 const [view,set]=React.useState(false),[notice,note]=React.useState('')
 React.useImperativeHandle(control,()=> (tab:number)=>{
  s.setSpeed('paused');switchTo(tab);set(false);reach(undefined);note('');show(true);ref.current?.showModal()
 })
 if(!g||!c?.organization)return null
 const event=pending(c,d),joint=activePlan(c),hot=trend(c,d)
 const visit=(r:string,id?:string)=>{
  ref.current?.close()
  document.querySelector<HTMLDialogElement>('.lo-home[open]')?.close()
  navigate(r,id)
 }
 const openDesk=(n:number)=>{switchTo(n);note('')}
 const list=opened?calendar(g.world,c,d):[]
 const visible=list.filter(t=>all||!t.optional)
 const first=visible.find(t=>t.day>d)
 const stop=s.stopTarget
 const history=s.digest??[],last=history[0]
 const go=(kind:Dest,id?:string)=>{ref.current?.close();jump(kind,id)}
 const skip=(n:number)=>{
  s.setSpeed('paused');s.advanceDays(n)
  const after=useGameStore.getState()
  reach(first&&first.day<=after.dayIndex?first:undefined)
  note(after.pauseReport||'已推进 '+(after.dayIndex-d)+' 天，当前 '+stamp(after.dayIndex))
 }
 const open=()=>{s.setSpeed('paused');switchTo(event&&stop?.why.startsWith('收到产业邀约')?1:0);set(false);reach(undefined);note('');show(true);ref.current?.showModal()}
 return <><button className="btn btn-secondary btn-small agenda-open" aria-label="经营日程" onClick={open}>日程{event?' · 邀约':hot?' · 热潮':joint?' · 首发':last&&d-last.end<7?' •':''}</button>
 {createPortal(<dialog aria-label="经营日程" ref={ref} className="agenda" onClose={()=>show(false)}>
 {opened&&<>
 <header><strong>经营日程</strong><span>{stamp(d)}</span><button aria-pressed={!view&&!desk} onClick={()=>{openDesk(0);set(false)}}>待办与计划</button><button aria-pressed={desk===1} onClick={()=>openDesk(1)}>产业事件{event?' ●':''}</button><button aria-pressed={desk===2} onClick={()=>openDesk(2)}>联合首发</button><button aria-pressed={view&&!desk} onClick={()=>{openDesk(0);set(true)}}>提醒汇总{history.length?' · '+history.length:''}</button><button onClick={()=>ref.current?.close()}>返回经营</button></header>
 {desk===1?<Events go={visit} note={note} blocked={blocked}/>:desk===2?<Premiere go={visit} note={note} blocked={blocked}/>:<div className="ag-grid">
 <aside><b>推进到下一件事</b>
 <button className="ag-go" disabled={blocked||!first} onClick={()=>first&&skip(Math.min(90,first.day-d))}>{!first?'暂无预定日期':first.day-d>90?'先走 90 天':stamp(first.day)+' · '+(first.day-d)+' 天'}</button>
 <small>{first?.text??'可以按固定天数推进。'}</small>
 <div>{[7,30,90].map(n=><button key={n} disabled={blocked} onClick={()=>skip(n)}>+{n} 天</button>)}</div>
 <b>额外暂停</b>
 <label><input type="checkbox" checked={!!s.stopInvites} onChange={e=>useGameStore.setState({stopInvites:e.target.checked})}/> 收到产业邀约</label>
 <label><input type="checkbox" checked={!!s.stopLicenses} onChange={e=>useGameStore.setState({stopLicenses:e.target.checked})}/> 引擎授权到期</label>
 <label><input type="checkbox" checked={s.pauseBusiness} onChange={e=>useGameStore.setState({pauseBusiness:e.target.checked})}/> 主机售罄或渠道合约临期</label>
 <small>未勾选的事项只汇总。项目决策、可发售、引擎研发完成或财务危机仍会暂停。</small></aside>
 <section>
 {hot&&<button className="event-ping" onClick={()=>openDesk(1)}>《{hot.name}》带动本土热潮　查看影响 →</button>}
 {event?<button className="event-ping"  onClick={()=>openDesk(1)}>产业邀约 · {themes[event.kind][Number(event.theme)]![0]}　{stamp(event.day+21)} 前答复 →</button>:activeIssue(c,d)&&<button onClick={()=>openDesk(1)}>查看进行中的产业活动 →</button>}
 {joint&&<button className="event-ping" onClick={()=>openDesk(2)}>{joint.title} · {joint.released!==undefined?'联合首发跟踪':'首发目标 '+stamp(joint.due)} →</button>}
 {arrived&&!stop&&<button className="ag-alert" onClick={()=>go(arrived.kind,arrived.id)}>已到预定日期 · {arrived.text}　查看进展 →</button>}
 {stop&&<button className="ag-alert" onClick={()=>event&&stop.why.startsWith('收到产业邀约')?openDesk(1):go(stop.kind,stop.id)}>{stop.why}　前往处理 →</button>}
 {view?<><p>本次开局或读档后，仅保留最近 12 组提醒。记录为当时状态，合同可能已经续签或结束。</p>
 {!history.length&&<b>暂无提醒。</b>}
 {history.map(x=><article key={x.start}><b>{stamp(x.start)} — {stamp(x.end)}</b>
 {!!x.contracts&&<button onClick={()=>go('engine')}>引擎授权到期 {x.contracts} 份　→<small>{x.partners.join('、')}</small></button>}
 {x.alerts.map((a,i)=><button key={i} onClick={()=>go(a.kind)}>{a.at?stamp(a.at)+' 当时 · ':''}{a.why} →</button>)}</article>)}</>:<>
 <label><input type="checkbox" checked={all} onChange={e=>expand(e.target.checked)}/> 列入全部合约日期</label>
 {!visible.length&&<p>暂无待办，已有产品和新合同的关键日期会出现在这里。</p>}
 {visible.map((t,i)=><button className="ag-event" key={i} onClick={()=>go(t.kind,t.id)}><b>{t.day===d?'现在':stamp(t.day)}</b><span>{t.text}</span><small>{names[t.kind]} →</small></button>)}
 </>}
 </section></div>}
 <footer role="status">{notice||(desk?'活动可选，联合计划不自动付款。':'按预计日期推进，最多 90 天。若遇到需要决定的事项会提前暂停。')}</footer>
 </>}</dialog>,document.body)}</>
}
