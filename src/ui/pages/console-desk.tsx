import {planFor,paths} from '@content/house'
import {Signature} from './signature'
import {Glyph} from './atelier-art'
import {developmentStageProgress} from '@simulation/systems/project-progress'
import {phaseLabel} from '@content/publishing'
import {projectHistory} from '@content/innovation'
import {objective} from '../state/period'
import {CashWindow} from './cash-window'
import {Destination} from './business-signals'
import React from 'react'
import {useGameStore,formatDay,formatMoney as money} from '@ui/state/game-store'
import {asDevice,compatible,eraParts,quoteConsole,standard,type Blueprint} from '@content/console-design'
import {ventures,type Order} from '@content/industry-network'
import {taskBonus,canOperate} from '@content/organization'
import {NetworkDesk} from './network-desk'
import './console.css'

const dollars=(n:number)=>'$'+(n/100).toFixed(2)
function Machine({name,design}:{name:string;design:Blueprint}){
 const tint=['#c4b599','#f2e3c0','#a5bbc0'][design.cpu]
 return <svg viewBox="0 0 360 132" role="img" aria-label="原创主机样机示意">
  <ellipse cx="165" cy="107" rx="129" ry="14" fill="#07192a" opacity=".55"/>
  <path fill="#6a7780" d="M44 65L85 14H272L238 65V106H44Z"/>
  <path fill="#566673" d="M238 65L272 14V55L238 106Z"/>
  <path fill={tint} d="M44 65L85 14H272L238 65Z"/>
  <path fill="#20354a" d="M44 65H238V102H44Z"/>
  <path fill="#c1422d" d="M44 67H238V71H44Z"/>
  {design.media===0?<path d="M108 39L114 32H195L190 39Z" fill="#1c3349" stroke="#877964" strokeWidth="3"/>:design.media===1?<ellipse cx="150" cy="39" rx="51" ry="19" fill="none" stroke="#8f8270" strokeWidth="2"/>:<rect x="95" y="43" width="85" height="4" fill="#5f776e"/>}
  {Array.from({length:6+design.graphics*2},(_,i)=><path key={i} d={'M'+(209+4*i)+' 46l15 -22'} stroke="#455563" strokeWidth="2"/>)}
  <text x="56" y="91" fontSize="13" fill="#fff4d8" fontWeight="bold">{name.slice(0,10)}</text>
  <circle cx="218" cy="86" r="4" fill="#f6b53a"/>
  <path d="M186 89C190 146 344 120 315 71" fill="none" stroke="#071929" strokeWidth="4"/>
  <g transform="translate(236,65) rotate(-9)"><rect x="0" y="0" width="107" height="47" rx="7" fill="#071929"/><rect x="0" y="-4" width="107" height="46" rx="7" fill={tint}/><rect x="4" width="99" height="38" rx="5" fill="#21394a"/>
  <path d="M20 6h9v9h9v9h-9v9h-9v-9h-9v-9h9Z" fill="#e6dcc6"/><circle cx="89" cy="14" r="7" fill="#df4b34"/><circle cx="72" cy="23" r="7" fill="#df4b34"/></g>
 </svg>
}

export function HardwareDesk({go}:{go:(r:string,id?:string)=>void}){
 const s=useGameStore(),{game,company:c,dayIndex:day}=s
 const landing=React.useContext(Destination)
 const rows=ventures(c).filter(v=>v.console).reverse()
 const count=ventures(c).filter(t=>t.kind==='hardware'&&!t.closed).length,limit=2+2*(c?.organization?.stage??0)
 const [mode,tab]=React.useState(()=>landing.device?'legacy':rows.length?'operate':ventures(c).some(v=>v.kind==='hardware')?'legacy':'design')
 const [id,select]=React.useState(landing.id??'')
 const [draft,set]=React.useState<Blueprint>(standard)
 const [label,title]=React.useState('')
 const [ask,price]=React.useState('')
 const [cut,rate]=React.useState('')
 const [message,note]=React.useState('')
 React.useEffect(()=>note(''),[day,s.loadRevision])
 const [batch,preview]=React.useState(10)
 const [history,view]=React.useState('项目')
 if(!c||!game)return null
 const v=rows.find(t=>t.id===id)??rows[0],x=v?.console
 const name=label.trim()||c.name+' '+(rows.length+1)
 const parts=eraParts(day),q=quoteConsole(day,draft)
 const launch=mode==='design',busy=ventures(c).find(r=>r.kind==='hardware'&&!r.closed&&r.ready>day)
 const tutorial=c.organization?.founder==='hardware'?game.getOpeningTutorialProgress():null
 const direction=planFor(c,'hardware')
 const gross=Number(ask|| (launch?q.price:v?.price??0)/100)
 const reset=()=>{price('');rate('');note('')}
 const create=(previous?:string)=>{set(previous?{...standard,previous,backward:true}:standard);title('');reset();tab('design')}
 const run=(o:Omit<Order,'kind'>)=>{
  s.setSpeed('paused')
  const result=game.industryOrder({kind:'hardware',...o})
  if(result.success){
   if(o.action==='start'){select('');reset();tab('operate')}
   s.refresh()
  }
  note(result.message)
 }
 const advance=(n:number)=>{note('');s.setSpeed('paused');s.advanceDays(n)}
 const projects=projectHistory(game.world).filter(p=>v&&p.technicalPlan?.deviceId===v.id&&p.companyId!==c.id)
 const games=game.world.products.filter(p=>v&&p.technicalPlan&&compatible(v,p.technicalPlan.deviceId,rows))
 const studio=(key:string)=>game.world.companies.find(t=>t.id===key)?.name??'原开发团队'
 const fields=['cpu','memory','graphics','media'] as const
 const names=['处理器','内存','图形芯片','存储介质']
 const choices=eraParts(v?.start??day)
 const ready=v&&day>=v.ready
 const shipped=x?.released!==undefined
 const sold=v?s.transactions.filter(t=>t.referenceId===v.id&&t.category==='sales_revenue'&&t.day>day-7&&t.amountCents>0).reduce((n,t)=>n+t.amountCents,0):0
 const low=!!(v&&x&&!x.automatic&&shipped&&(v.stock===0||v.stock*v.price<sold))
 const wait=v?Math.max(0,v.ready-day):0
 return <><div className="machine-tabs">
 <small>在营机型 {count} / {limit}</small>
 <button aria-pressed={launch} onClick={()=>create()}>设计原创主机</button>
 <button disabled={!rows.length} aria-pressed={mode==='operate'} onClick={()=>{reset();tab('operate')}}>主机经营 · {rows.length}</button>
 <button aria-pressed={mode==='legacy'} onClick={()=>{reset();tab('legacy')}}>兼容机业务</button>
 {tutorial?.ready&&!tutorial.completed?<button onClick={()=>s.completeOpeningTutorial()}>完成教程 · 继续经营</button>:<button onClick={()=>go('organization')}>{game.canEstablishStudio()?'可成立工作室':'企业成长 →'}</button>}</div>
 {mode==='legacy'?<NetworkDesk kind="hardware" go={go}/>:<article className="console-desk" data-testid="console-desk">
 <aside><span className="role-stamp"><Glyph kind="hardware"/></span>
 <Signature kind="hardware" target={(launch?undefined:v?.id)}/><small>{launch?'硬件设计室　/　独立架构':v?.closed?'已停产':!ready?'样机研发中':!shipped?'验证通过 · 等待首批生产':'已上市　/　第 '+x?.generation+' 代'}</small>
 {launch?<input aria-label="主机名称" value={label} maxLength={28} placeholder={name} onChange={e=>title(e.target.value)}/>:<select aria-label="经营机型" value={v?.id} onChange={e=>{select(e.target.value);reset()}}>{rows.map(row=><option key={row.id} value={row.id}>{row.name}</option>)}</select>}
 <Machine name={launch?name:v!.name} design={launch?draft:x!}/>
 {launch?<><p>{draft.backward?'保留上代游戏库，增加研发时间和成本。':'独立设计硬件规格。发售后，同行会自行评估是否为这台主机开发游戏。'}</p>
 <div>研发周期 <b>{q.days} 天</b></div><div>制造成本 <b>{dollars(q.cost)} / 台</b></div><div>预计单台毛利 <b>{dollars(gross*100-q.cost)}</b></div>
 {tutorial&&!tutorial.completed&&<p>{tutorial.scenario==='competition'?'目标 · 两个机型实现盈利':tutorial.scenario==='rescue'?'目标 · 取得收入并恢复 $6,000 可用现金':'目标 · 让一款机型收回投入'}</p>}</>:v&&x&&<>
 <p>{fields.map(key=>choices[key][x[key]]).join(' · ')}{asDevice(v,day).hardware.includes('3d')?' · 可适配 3D 引擎':''}{x.backward?' · 向下兼容':''}</p>
 <div>装机量 <b>{v.units.toLocaleString()} 台</b></div>
 <div>游戏销量 <b>{x.copies.toLocaleString()} 份</b></div>
 <div>授权收入 <b>{money(x.fees)}</b></div>
 <div>直接净收益 <b>{money(v.income-v.cost)}</b></div>
 {s.period[v.id]&&<p className="period-result" role="status">{s.period[v.id]}</p>}
 <p>{shipped&&!v.closed&&!v.stock?'库存已空 · '+(x.automatic?'自动补货已开启，请检查现金。':'补货后才能继续销售。'):shipped&&!v.closed&&day-v.lastDay>=7?'最近 7 天未更新周报 · 当前库存 '+v.stock+' 台，游戏库 '+games.length+' 款。':formatDay(v.lastDay).split(' ')[0]+'　'+v.last}</p>
 {tutorial&&!tutorial.completed&&<p>{objective(v,tutorial.ready)}</p>}</>}
 </aside>
 {launch?<section><h2>定义硬件规格</h2>
 {direction!==undefined&&<div className="house-guide"><b>{paths.hardware[direction]![0]}</b>
 {direction===0?(gross*100<=q.cost*1.6?'当前定价符合定位':'降低报价可触达大众玩家'):direction===1?(Math.max(draft.cpu,draft.memory,draft.graphics)<2?'至少一项核心部件需要满级':gross*100<=q.cost*1.6?'旗舰定价应超过成本的 1.6 倍':'当前规格和定价符合定位'):draft.backward&&draft.previous?'已延续上代游戏库':'需要上一代主机和向下兼容'}</div>}
 <p>高规格能吸引开发商，也会增加研发和量产成本。{parts.media.length===1?'当前只支持卡带。':'选择介质会影响成本与性能。'}</p>
 {fields.map((key,i)=><div className="parts" key={key}><b>{names[i]}</b>{parts[key].map((part,j)=><button key={part} aria-pressed={draft[key]===j} onClick={()=>{set({...draft,[key]:j});price('')}}>{part}</button>)}</div>)}
 {rows.some(r=>r.console?.released!==undefined)&&<div className="machine-line"><label>产品世代<select aria-label="上代机型" value={draft.previous??''} onChange={e=>set({...draft,previous:e.target.value||undefined,backward:!!e.target.value})}><option value="">全新系列</option>{rows.filter(r=>r.console?.released!==undefined).map(r=><option key={r.id} value={r.id}>{r.name} 的后继机</option>)}</select></label>
 {draft.previous&&<button aria-pressed={draft.backward} onClick={()=>set({...draft,backward:!draft.backward})}>{draft.backward?'向下兼容 ✓':'不兼容上代'}</button>}</div>}
 <div className="machine-line"><label>首发价 $ <input aria-label="首发价" type="number" min="30" max="1000" value={ask} placeholder={String(q.price/100)} onChange={e=>price(e.target.value)}/></label><label>游戏抽成 % <input aria-label="游戏抽成" type="number" min="0" max="30" value={draft.rate} onChange={e=>set({...draft,rate:+e.target.value})}/></label></div>
 <p>{count>=limit?'机型已满。先晋升企业或停产旧机型。':'首批生产另付费。较低的抽成更容易吸引开发商。'}</p>
 <CashWindow cost={Math.round(q.investment*taskBonus(c,'hardware',day))+q.cost*10} days={q.days+7} extra="含首批 10 台，" go={go}/>
 <button className="btn" disabled={!!busy||count>=limit} onClick={()=>run({action:'start',design:draft,name,price:Math.round(gross*100)})}>{busy?'等待当前研发完成':'启动原创研发 · '+money(Math.round(q.investment*taskBonus(c,'hardware',day)))}</button>
 </section>:v&&x&&<section>
 {!ready?<><h2>研制《{v.name}》</h2><progress max={v.ready-v.start} value={day-v.start}/><p>完成硬件验证后，生产首批主机即可上市。开发商将根据实际销售情况决定是否立项。</p><button className="btn" onClick={()=>advance(wait)}>推进至样机完成 · {wait} 天</button></>:<>
 {!v.closed&&<><div className="machine-line"><b>{shipped&&!v.stock&&!x.automatic?'已售罄 · 请补货':'库存 '+v.stock+' 台'}</b><span>单台成本 {dollars(x.cost)}</span>
 {[10,50,200].map(n=><button key={n} onFocus={()=>preview(n)} onMouseEnter={()=>preview(n)} onClick={()=>run({action:'produce',id:v.id,batch:n})}>{shipped?'生产':'首发'} {n} 台 · {money(n*x.cost)}</button>)}</div>
 <div className="machine-line"><label>售价 $ <input type="number" aria-label="主机售价" placeholder={String(v.price/100)} value={ask} onChange={e=>price(e.target.value)}/></label><button onClick={()=>run({action:'price',id:v.id,price:Math.round(gross*100)})}>调价</button>
 {shipped&&<button aria-pressed={x.automatic} onClick={()=>run({action:'automatic',id:v.id})}>{x.automatic?'自动补货中 · 点击暂停':'低于 50 台自动补 100 台'}</button>}
 <button onClick={()=>{if(window.confirm('停产会核销剩余库存并停止接纳新项目，已售游戏继续结算。'))run({action:'close',id:v.id})}}>停产</button></div>
 <div className="machine-line"><label>抽成 % <input type="number" aria-label="新签抽成" value={cut} placeholder={String(x.rate)} onChange={e=>rate(e.target.value)}/></label>
 <button onClick={()=>run({action:'rate',id:v.id,price:Number(cut||x.rate)})}>调整新签比例</button>
 <button disabled={x.support>=3} onClick={()=>run({action:'support',id:v.id})}>{x.support>=3?'开发套件已满级':'升级开发套件 · '+money((x.support+1)*85000)}</button>
 </div></>}
 {!v.closed&&<CashWindow cost={x.cost*batch} days={7} extra={'按生产 '+batch+' 台，'} go={go}/>}
 {shipped&&!v.closed&&<details className="decision-note"><summary>每台毛利 {dollars(v.price-x.cost)} · 库存占款 {money(x.cost*v.stock)} · {low?'库存紧张，建议先补货':v.units<20&&!c.innovations?.some(i=>i.target===v.id&&i.ready<=day&&i.path===0)?'再售 '+(20-v.units)+' 台，同行才会考虑':!games.some(p=>p.status==='active')?'暂无在售游戏，尝鲜需求会衰减，查看选机反馈':'每百台售出 '+Math.floor(x.copies*100/Math.max(1,v.units))+' 份游戏'}</summary>
 <p>尝鲜热度逐周下降。按期在研作品能短暂拉动预期，长期看本地游戏口碑与类型。售机收入 {money(v.income-x.fees)}　·　软件授权 {money(x.fees)}。{v.price<x.cost?'每台亏损，试着调整售价。':v.stock===0?x.automatic?'自动补货已开启，请检查现金。':'库存不足，请补货或开启自动补货。':x.feedback[0]?.reason??'等待工作室评估。'}</p>
 <button className="folio-link" onClick={()=>view('选机反馈')}>查看同行决定 →</button></details>}
 <div className="machine-line"><b>开发商生态</b>{['项目','游戏库','选机反馈','经营账目'].map(t=><button key={t} aria-pressed={history===t} onClick={()=>view(t)}>{t}{t==='项目'?' '+projects.length:t==='游戏库'?' '+games.length:''}</button>)}
 {shipped&&<button onClick={()=>create(v.id)}>研发下一代 →</button>}</div>
 <div className="machine-feed">
 {history==='项目'&&low&&v&&!v.closed&&<div className="urgent-stock">仅剩 {v.stock} 台。{sold?'按最近一周的销售额估计，现有库存不足一周。':''}可在上方生产，或开启自动补货。</div>}
 {history==='经营账目'?<><div>主机销售收入　{money(v.income-x.fees)}　·　软件授权收入　{money(x.fees)}</div><div>研发、生产及套件投入　{money(v.cost)}　·　开发套件 {x.support} 级</div>{s.transactions.filter(t=>t.referenceId===v.id).slice(-30).reverse().map(t=><div key={t.id}>{formatDay(t.day)}　{t.description}　{money(t.amountCents)}</div>)}</>:history==='项目'?projects.length?projects.slice().reverse().sort((a,b)=>Number(["LAUNCHED","CANCELLED"].includes(a.phase))-Number(["LAUNCHED","CANCELLED"].includes(b.phase))).map(p=><div key={p.id}>{p.name}{p.name.startsWith(studio(p.companyId))?'':' · '+studio(p.companyId)} · {phaseLabel[p.phase]??'开发中'}
 {!['LAUNCHED','CANCELLED','READY_TO_LAUNCH'].includes(p.phase)&&<span> · {p.phase==='QA'||p.phase==='PRODUCTION'?'阶段进度 '+Math.floor(developmentStageProgress(p)*100)+'% · ':''}{p.plannedLaunchDay<day?'已超出计划 '+(day-p.plannedLaunchDay)+' 天':'计划 '+formatDay(p.plannedLaunchDay).split(' ')[0]}</span>}　·　抽成 {Math.round(100*p.technicalPlan!.channelRate)}%</div>):<p>{!shipped?'先生产首批主机。':v.units<20&&!c.innovations?.some(i=>i.target===v.id&&i.ready<=day&&i.path===0)?'先让主机卖出至少 20 台，开发商才会考虑立项。':'同行每月评估新项目。可降低抽成或升级开发套件，查看选机反馈。'}</p>:history==='游戏库'?games.length?games.map(p=><div key={p.id}>{p.name} · {studio(p.originalStudio??p.companyId)} · {p.technicalPlan?.deviceId===v.id?'本机':'上代兼容'} · {p.salesByPeriod.reduce((a,r)=>a+r.grossUnits,0)} 份</div>):'还没有已发售的作品。':x.feedback.length?x.feedback.map((f,i)=><div key={i}>{formatDay(f.day)}　{f.company} · {f.reason}</div>):'暂无评估记录，等待同行下一次立项。'}
 </div>
 <div className="machine-line">{[7,30,90].map(n=><button key={n} onClick={()=>advance(n)}>推进 {n} 天</button>)}{canOperate(c,'game')&&shipped&&!v.closed&&<button onClick={()=>go('newProject',['action',asDevice(v,day).bucket,'home_players',0,'robots',v.id].join('|'))}>自制游戏 →</button>}</div>
 </>}
 </section>}
 {message&&<footer role="status">{message}</footer>}
 </article>}</>
}
