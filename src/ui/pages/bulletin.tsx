import React from 'react'
import {createPortal} from 'react-dom'
import {useGameStore,formatDay,formatMoney as money} from '@ui/state/game-store'
import {labels,momentum,season,survey,target,type Issue} from '@content/chronicle'
import {industry,periodKnownBy} from '@content/industry-reference'
import {availableDeal,ventures,sectorName} from '@content/industry-network'
import type {Business} from '@content/organization'
import './bulletin.css'

const day=(n:number)=>formatDay(n).split(' ')[0]
const pct=(n:number,d:number)=>d?(n*100/d).toFixed(1)+'%':'—'
const advice={game:'自制游戏',engine:'第三方用你的授权引擎开发的作品',hardware:'使用你设备的作品',platform:'在你的商店经营的作品',publishing:'你的在约发行作品'}
function headline(row:Issue,last?:Issue){
 const top=row.firms[0],old=last?.firms[0]
 return !top?'等待首笔成交':!old?top.name+' 领跑本局':old.id===top.id?top.name+' 保持领先':top.name+' 超越 '+old.name
}
export function Bulletin({archive}:{archive:()=>void}){
 const s=useGameStore(),{company:c,game:g,dayIndex:d}=s
 const [open,toggle]=React.useState(false),[index,jump]=React.useState(-1)
 const [timeline,show]=React.useState(false)
 const [mode,change]=React.useState<'firms'|'devices'|'genres'>('firms')
 const [kind,choose]=React.useState<Business>('game')
 const [side,pick]=React.useState<'lead'|'other'>('lead')
 const [live,refresh]=React.useState<Issue>()
 const ref=React.useRef<HTMLDialogElement>(null)
 React.useEffect(()=>{if(open)ref.current?.showModal()},[open])
 if(!g||!c?.organization)return null
 const log=c.legacy?.chronicle,issues=log?.issues??[],now=season(d)
 const start=<button className="press-open" onClick={()=>{
  s.setSpeed('paused');show(false);jump(-1);choose(log?.focus&&log.focus.until>d?log.focus.kind:c.organization!.founder)
  refresh(survey(g.world,c,Math.max(now.start,Math.min(d,log?.since??c.foundingDay)),d));toggle(true)
 }}>产业季报</button>
 if(!open||!live)return start
 const closed=now.end===d&&issues[0]?.end===d
 const list=closed?issues:[live,...issues]
 const n=Math.max(0,Math.min(index,list.length-1))
 const row=list[n]!,last=list[n+1],current=n===0&&!closed
 const top=row.firms[0],popular=issues[0]?.genres[0]
 const focus=log?.focus&&log.focus.until>d?log.focus:undefined
 const our=new Set(ventures(c).filter(v=>v.closed===undefined&&v.ready<=d).map(v=>v.id))
 const eligible=g.world.products.filter(p=>{
  if(p.status!=='active')return false
  const plan=p.technicalPlan
  switch(kind){
   case 'game':return p.companyId===c.id
   case 'engine':return plan?.engine.seller===c.id&&plan.engine.origin==='license'
   case 'hardware':return plan?.consoleOwner===c.id||!!plan?.machine&&our.has(plan.machine)
   case 'platform':return our.has(availableDeal(p.storefront,d)?.venture??plan?.store??'')
   case 'publishing':return our.has(availableDeal(p.publisher,d)?.venture??'')
  }
 })
 const matched=eligible.filter(p=>(p.genreId===popular?.id)===(side==='lead'))
 const facts=industry.events.filter(e=>periodKnownBy(e.date_ref,row.end)&&!periodKnownBy(e.date_ref,row.start-1))
 const arrivals=industry.devices.filter(e=>periodKnownBy(e.fromDate,row.end)&&!periodKnownBy(e.fromDate,row.start-1))
 const policy=row.policy?.split('|')
 const highlight=row.genres[0]
 const reach=(id:string)=>Math.round((momentum(last,id)-1)*100)
 const sorted=row[mode]
 const entered=last?.participants?row.participants?.filter(a=>!last.participants!.some(b=>a.id===b.id))??[]:[]
 const exited=row.participants?last?.participants?.filter(a=>!row.participants!.some(b=>a.id===b.id))??[]:[]
 const transitions=list.flatMap((x,i)=>{
  const prev=list[i+1]
  const stories:string[]=[]
  if(x.firms.length&&x.firms[0]?.id!==prev?.firms[0]?.id)stories.push(headline(x,prev))
  if(x.devices.length&&x.devices[0]?.id!==prev?.devices[0]?.id)stories.push(x.devices[0]!.name+' 登顶')
  if(x.genres.length&&x.genres[0]?.id!==prev?.genres[0]?.id)stories.push(x.genres[0]!.name+' 成为热门')
  if(x.overlap)stories.push(x.overlap+' 款作品跨业务')
  if(x.followers.length)stories.push(x.followers.length+' 家同行跟进')
  if(x.ports?.length)stories.push(x.ports.length+' 项设备转向')
  return stories.length?[{i,stories,x}]:[]
 })
 return <>{start}{createPortal(<dialog className="gazette" ref={ref} onClose={()=>toggle(false)} aria-label="产业季报">
 <header><b>产业季报</b><span>本局模拟　/　{day(row.start)} — {day(row.end)}</span>
 <button aria-pressed={timeline} onClick={()=>show(!timeline)}>{timeline?'返回榜单':'产业年表'}</button>
 <button disabled={n===list.length-1} onClick={()=>jump(n+1)}>上一季</button>
 <select aria-label="选择季度" value={n} onChange={e=>jump(Number(e.target.value))}>{list.map((x,i)=><option key={x.end} value={i}>{season(x.end).label}{i===0&&!closed?' · 进行中':''}</option>)}</select>
 <button disabled={!n} onClick={()=>jump(n-1)}>下一季</button><button onClick={()=>ref.current?.close()}>返回经营</button></header>
 <div className="press-body">
 <section>
 <div className="press-lead"><small>{current?'本季快讯 · 暂定排名':'季度封面'}　/　全球游戏流水 {money(row.total)}</small>
 <h2>{headline(row,last)}</h2>
 {top?<p>《{top.star}》领衔，旗下 {top.titles} 款成交，占全球流水 {pct(top.gross,row.total)}。{row.devices[0]?.name} 位居设备榜首。</p>:<p>推进时间后查看企业、设备和类型的变化。</p>}</div>
  {timeline?<div className="press-timeline">{!transitions.length&&<p>有成交后，这里会记录行业转折。</p>}
 {transitions.map(({i,stories,x})=><button key={i} aria-pressed={n===i} onClick={()=>{jump(i);show(false)}}>{season(x.end).label}{i===0&&!closed?' · 暂定':''}<small>{stories.join('　/　')}</small></button>)}</div>:<>
 <div className="press-tabs">{(['firms','devices','genres'] as const).map((key,i)=><button key={key} aria-pressed={mode===key} onClick={()=>change(key)}>{['开发商','设备','游戏类型'][i]}</button>)}<small>按销售额排序 · 与上季名次对比</small></div>
 <div className="press-ranks">{sorted.map((x,i)=>{
 const was=last?.[mode].findIndex(t=>t.id===x.id)??-1
 return <div key={x.id} data-mine={x.id===c.id}><b>{i+1}</b><span>{x.name}<small>《{x.star}》</small></span>
 <em>{!last?'—':was<0?'新上榜':was===i?'持平':was>i?'↑'+(was-i):'↓'+(i-was)}</em>
 <span>{money(x.gross)}<small>{pct(x.gross,row.total)}{mode==='genres'?' · 触达 '+(reach(x.id)>0?'+':'')+reach(x.id)+'%':''}</small></span>
 <i style={{width:pct(x.gross,sorted[0]!.gross)}}/></div>
 })}</div>
 <div className="press-note"><b>行业风向</b>　{highlight?highlight.name+'流水居首。上季成交占比高于作品数量占比的类型，本季更容易触达买家。':'暂无成交数据。'}
 <p>{row.followers.length?'跟进上季热门类型「'+(last?.genres[0]?.name??'')+'」立项　'+row.followers.join('、'):'本期暂无同行因上季热潮改变立项。'}</p></div>
 </>}
 </section>
 <section>
 <h3>你的产业足迹　<small>多业务参与同一作品 {row.overlap} 款</small></h3>
 {c.organization.businesses.map(k=>{
  const x=row.links.find(t=>t.id===k)
  return <div className="press-link" key={k}><b>{sectorName[k]}</b><span title={x?.star}>{x?'《'+x.star+'》':'暂无关联成交'}</span><strong>{x?x.titles+' 款 · '+money(x.gross):'—'}</strong></div>
 })}
 <small>显示相关作品流水，业务间可能重叠，不等于公司收入。</small>
 {policy&&<p className="press-note">{sectorName[policy[0] as Business]} · {policy[1]==='lead'?'主推':'避开'}{labels[row.subject??'']??row.subject}　重点作品流水 {money(row.hits)}，其他 {money(row.misses)}。含自然成交。</p>}
 {n===0&&<div className="press-strategy"><h3>季度推广　<small>全公司共用一个方向</small></h3>
 {!popular?<p>首份有成交的季报结算后开放。下次结算 {day(now.end)}。</p>:focus?<p>{sectorName[focus.kind]} · {focus.side==='lead'?'主推':'避开'}{labels[focus.genre]??focus.genre}　{day(focus.from)} 至 {day(focus.until)}。重点作品触达 +8%，其他 −5%。</p>:<>
 <div className="press-tabs"><select aria-label="主推业务" value={kind} onChange={e=>choose(e.target.value as Business)}>{c.organization.businesses.map(t=><option key={t} value={t}>{sectorName[t]}</option>)}</select>
 <button aria-pressed={side==='lead'} onClick={()=>pick('lead')}>追热 · {popular.name}</button><button aria-pressed={side==='other'} onClick={()=>pick('other')}>错位 · 其他类型</button></div>
 <p>{advice[kind]}中，{side==='lead'?popular.name:'非'+popular.name}作品触达 +8%，其余 −5%。不另收费，不保证销量。</p>
 <small className="press-fit" data-warn={!matched.length}>{eligible.length?'当前在售 '+eligible.length+' 款，符合方向 '+matched.length+' 款。'+(matched.length?'包括《'+matched[0]!.name+'》':'现有作品都会减少曝光。'):'当前无关联在售作品。季内新上架的作品也会适用。'}</small>
 <button className="press-go"  disabled={c.status!=='active'||c.archivedDay!==undefined} onClick={()=>{if(target(c,kind,d,side))s.refresh()}}>确认推广 · 明日起锁定至 {day(season(d+1).end)}</button></>}
 </div>}
  {(entered.length>0||exited.length>0||!!row.ports?.length||row.overlap>0)&&<div className="press-changes">
 {entered.length>0&&<p><b>新入场</b>　{entered.map(a=>a.name).join('、')}</p>}
 {exited.length>0&&<p><b>已退出</b>　{exited.map(a=>a.name).join('、')}</p>}
 {!!row.ports?.length&&<p><b>设备转向</b>　{row.ports.join('、')}</p>}
 {row.chains?.map((x,i)=><p key={i}>《{x.title}》　{x.roles.map(k=>sectorName[k]).join(' × ')}</p>)}
 </div>}
 <div className="press-history"><button onClick={()=>{ref.current?.close();archive()}}>查阅产业档案 →</button><b>历史参照 · R03</b>
 <p>{[...facts.map(e=>e.date_ref+' '+e.label),...arrivals.map(e=>e.fromDate+' '+e.label)].slice(0,3).join('　/　')||'这一时段没有新增事件或设备记录。'}</p>
 <small>史料按已知日期展示，不决定本局输赢。</small></div>
 </section></div>
 </dialog>,document.body)}</>
}
