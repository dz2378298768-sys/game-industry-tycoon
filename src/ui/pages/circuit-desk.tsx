import React from 'react'
import {createPortal} from 'react-dom'
import {formatDay,useGameStore} from '@ui/state/game-store'
import {field,pipeline,sales,ties,unit,verdict} from '@content/circuit'
import type {Business} from '@content/organization'
import {sectorName} from '@content/industry-network'
import './circuit.css'
import {RivalBoard} from './rival-board'

const guide={
 game:'双方作品互推，各自需要有成交。选一家有在售作品的同行，也要及时推出自己的作品。',
 engine:'这家客户的授权估价提高 12%，仍受需求和资金限制。客户采用你的工具并发售作品后才能带来联合成交。',
 hardware:'这家工作室选用你的原创主机时，评估分增加 10。仍需足够装机量或样机。争取让对方在主机上发售游戏。',
 platform:'先看对方有无兼容作品。接入所需设备并签下对方的游戏，让在售阵容产生订单。',
 publishing:'投资对方在研项目或代理其在售作品，赶在合作结束前取得成交。'
}
const need={game:'先发售自己的游戏',engine:'等待授权客户的游戏上市',hardware:'让工作室在原创主机上发售游戏',platform:'先让作品在平台上架',publishing:'先让投资或代理作品进入发行期'}
const stamp=(d:number)=>formatDay(d).split(' ')[0]
const num=(n:number)=>n.toLocaleString()
export function CircuitDesk({initial}:{initial:Business}){
 const s=useGameStore()
 const {game:g,company:c,dayIndex:d}=s
 const ref=React.useRef<HTMLDialogElement>(null)
 const [tab,set]=React.useState(-1)
 const [choice,choose]=React.useState(initial)
 const [id,pick]=React.useState('')
 const [target,select]=React.useState('')
 const [error,warn]=React.useState('')
 React.useEffect(()=>{if(tab>=0&&!ref.current?.open)ref.current?.showModal()},[tab])
 if(!g||!c?.organization)return null
 const log=c.circuit??[],x=log[0],running=x&&!x.result
 const launch=<button className="circuit-open" aria-label="企业关系" onClick={()=>{
  s.setSpeed('paused');choose(c.organization!.businesses.includes(initial)?initial:c.organization!.founder)
  set(running?2:0);pick('');select('');warn('')
 }}>企业关系{running?' · '+(x.end-d)+'天':''}</button>
 if(tab<0)return launch
 const k=choice,f=field(g.world,c,k,d)
 const firms=f.peers.map(a=>{
  const titles=f.live.filter(p=>p.companyId===a.id)
  const shared=f.own.filter(p=>p.companyId===a.id)
  const client=c.engineLab?.deals.filter(t=>t.buyer===a.id&&t.until>d).length??0
  const past=log.filter(t=>t.peer===a.id)
  return {a,titles,shared,client,past,building:pipeline(g.world,c,a.id,k),trust:ties(c,a.id)}
 }).sort((a,b)=>b.shared.length-a.shared.length||b.building.length-a.building.length||b.client-a.client||b.titles.length-a.titles.length)
 const firm=firms.find(t=>t.a.id===target)??firms[0]
 const options=f.own.filter(p=>f.rivals(p).length)
 const mine=options.find(p=>p.id===id)??options[0]
 const opponents=mine?f.rivals(mine):[]
 const q=opponents.find(p=>p.id===target)??opponents.find(p=>!log.some(t=>t.other===p.id&&d<t.end+60))??opponents[0]
 const limit=q&&log.find(t=>t.other===q.id&&d<t.end+60)
 const signed=(peer:string,left?:string,right?:string)=>{
  if(!g.joinCircuit(k,peer,left,right)){warn('条件已变化，请换个对象或等待当前活动结束。');return}
  s.refresh();warn('');set(2)
 }
 const locked=c.status!=='active'||c.archivedDay!==undefined||!!running
 const name=(key:string)=>f.peers.find(a=>a.id===key)?.name
 return <>{launch}{createPortal(<dialog className="circuit" aria-label="企业关系" ref={ref} onClose={()=>set(-1)}>
 <header><h2>企业关系</h2>{['合作伙伴','作品对决','往来记录','商业博弈'].map((t,i)=><button key={i} aria-pressed={tab===i} onClick={()=>{set(i);pick('');select('');warn('')}}>{t}</button>)}<button onClick={()=>ref.current?.close()}>返回经营</button></header>
 <div className="circuit-line"><b>{stamp(d)}　{c.name}</b>{tab!==2&&<select aria-label="关系业务" value={k} onChange={e=>{choose(e.target.value as Business);pick('');select('')}}>{c.organization.businesses.map(b=><option value={b} key={b}>{sectorName[b]}</option>)}</select>}
 <span>{tab===3?'全公司统一决策 · 次日起计算流水':running?x.studio+' · '+(x.mode==='race'?'对决':'合作')+'中，还剩 '+(x.end-d)+' 天':'全公司同时可选一项合作或对决，次日起生效'}</span></div>
 {error&&<p role="alert">{error}</p>}
 {tab===3&&<RivalBoard kind={k}/>}{tab===0&&!firm&&<section>目前没有活跃的同行可接洽。</section>}{tab===0&&firm&&<main><aside>{firms.map(({a,shared,titles,client,trust,building})=><button key={a.id} aria-pressed={a.id===firm.a.id} onClick={()=>select(a.id)}>{a.name}<small>{titles.length} 款在售　{shared.length?'关联 '+shared.length+' 款':building.length?'关联在研 '+building.length+' 款':client?'授权客户':trust?'老伙伴':'可接洽'}</small></button>)}</aside>
 <section><small>合作提案　/　{sectorName[k]}</small><h2>{firm.a.name}</h2>
 <p>合作成交 {firm.trust} 次　·　交手 {firm.past.filter(t=>t.mode==='race').length} 次　·　有效授权 {firm.client} 份</p>
 <div className="circuit-card">{firm.building.slice(0,2).map(p=><div key={p.id}>在研 · 《{p.name}》<b>已关联</b></div>)}{firm.titles.slice(0,4).map(p=><div key={p.id}>《{p.name}》{firm.shared.includes(p)?' · 已关联':''}<b>近 30 天 {num(sales(p,d))} {unit(p)}</b></div>)}{!firm.titles.length&&'暂无在售作品，合作期内可能没有成交。'}</div>
 <p>{firm.past.some(t=>t.result==='win')?'老对手 · 对方再次交手会加强首轮宣传。 ':''}{guide[k]}</p><p>合作期内{ k==='game'?'你的作品':'双方关联作品'}触达提高 {10+2*Math.min(3,firm.trust)}%。{k==='game'?'对方作品触达也提高 10%。':''}每次合作成交，下次加成多 2 个百分点，最高 16%。销量仍取决于需求。</p>
 <button className="go" disabled={locked} onClick={()=>signed(firm.a.id)}>联合推广 · 90 天</button></section></main>}
 {tab===1&&(!mine||!q?<section><h2>{f.own.length?'暂时没有匹配的竞争作品':need[k]}</h2><p>需要同一首发地区、成交单位一致的双方在售作品。不能挑战自己的作品或本业务已关联的作品。</p></section>:
 <section><small>按近期日均成交推荐对手 · 下方为近 30 天累计，比赛从零开始</small>
 <div className="circuit-pair"><label>我方 · {sectorName[k]}<select aria-label="参赛作品" value={mine.id} onChange={e=>{pick(e.target.value);select('')}}>{options.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select><strong>{num(sales(mine,d))} {unit(mine)}</strong></label>
 <label>对手 · {name(q.companyId)}<select aria-label="对手作品" value={q.id} onChange={e=>select(e.target.value)}>{opponents.map(p=><option key={p.id} value={p.id}>{name(p.companyId)} · {p.name}</option>)}</select><strong>{num(sales(q,d))} {unit(q)}</strong></label></div>
 <p>同首发地区，按未来 30 天全渠道成交量决胜。我方触达增加 6%，{log.some(t=>t.peer===q.companyId&&t.result==='win')?'对方此前落败，本次反击增加 12%':'对方增加 6%'}。半程落后方下半场改为增加 16%。胜者随后 45 天触达增加 12%，平局无奖励。</p>
 <p>提前停售后已取得的成绩保留。如果我方失去业务关联或对手转入我方业务，对决中止。结束后同一对手作品需间隔 60 天。</p>
 <button className="go" disabled={locked||!!limit} onClick={()=>signed(q.companyId,mine.id,q.id)}>{limit?stamp(limit.end+60)+' 可再挑战':'发起对决 · 30 天'}</button></section>)}
 {tab===2&&<section><small>最近 40 次往来 · 交手和合作加成按这些记录计算</small>{!log.length&&<p>还没有往来记录。先选一家工作室合作，或带作品向同行发起挑战。</p>}
 {log.map(t=><div className="circuit-card" key={t.start+'-'+t.peer}>
 <div>{sectorName[t.kind]} · {t.studio}　{stamp(t.start+1)} 至 {stamp(t.end)}<b>{t.result?verdict[t.result]:'进行中'}</b></div>
 {t.mode==='race'?<><h3>《{t.title}》 {num(t.left)}　对　{num(t.right)} 《{t.opponent}》 · {t.unit}</h3><progress value={t.left+t.right?t.left/(t.left+t.right):.5} max={1}/><small>{t.comeback?'半程追赶 · 《'+(t.comeback===t.mine?t.title:t.opponent)+'》':'按实际成交结算'}{t.result==='win'||t.result==='loss'?'　胜方推广至 '+stamp(t.end+45):''}</small></>:<p>{t.kind==='game'?'我方':'关联作品'}成交 {num(t.left)}　·　对方全部作品成交 {num(t.right)}（含关联作品）</p>}</div>)}</section>}
 </dialog>,document.body)}</>
}
