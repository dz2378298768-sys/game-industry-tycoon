import {businessCash} from '@content/business-review'
import {sectors as lines} from '@content/capital'
import React from 'react'
import {createPortal} from 'react-dom'
import {useGameStore,formatDay,formatMoney as money} from '@ui/state/game-store'
import {sectorName,ventures} from '@content/industry-network'
import {activeDepartments,departmentPeople,departmentSpec,stageNames,businessUnit,type Business} from '@content/organization'
import {allowance,freeCapital,quarter,assignment,cadence,configure,interval,policies,propose} from '@content/office'
import './management.css'
import {CapitalBoard} from './capital-board'

const dollars=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'})
const exactCash=(amount:number)=>dollars.format(amount/100)
const defaults={game:2000,hardware:20000,platform:500,publishing:1500,engine:500}
const date=(d:number)=>formatDay(d).split(' ')[0]
export function Management({initial,grow,go}:{go:(r:string,id?:string)=>void;initial:Business;grow:()=>void}){
 const s=useGameStore(),{company:c,game:g,dayIndex:d}=s
 const ref=React.useRef<HTMLDialogElement>(null)
 const [review,reviewing]=React.useState(false)
 const [capital,plan]=React.useState(false)
 const [opened,show]=React.useState(false)
 const [k,choose]=React.useState(initial)
 const [wide,set]=React.useState(false)
 const [reserve,keep]=React.useState('')
 const [limit,cap]=React.useState('')
 const [msg,note]=React.useState('')
 const [letters,reply]=React.useState(false)
 const [renew,auto]=React.useState(false)
 const [refill,fund]=React.useState(false)
 const [board,overview]=React.useState(false)
 const [history,report]=React.useState(false)
 React.useEffect(()=>{if(opened)ref.current?.showModal()},[opened])
 if(!c?.organization||!g)return null
 const org=c.organization,o=c.office,rules=o?.rules??[],active=rules.filter(r=>r.enabled)
 const select=(kind:Business)=>{
  const r=rules.find(t=>t.kind===kind)
  overview(false);fund(!!r?.refill);reply(!!r?.letters);auto(!!r?.renew);choose(kind);set(r?.wide??false);keep(String((o?.reserve??3000000)/100));cap(String(r?r.limit/100:defaults[kind]))
  note('');report(false)
 }
 const blocked=active.filter(t=>t.blocked).length
 const button=<button className="manage-open" aria-label="经营托管" onClick={()=>{s.setSpeed('paused');reviewing(false);plan(false);select(org.businesses.includes(initial)?initial:org.founder);overview(org.businesses.length>1);show(true)}}>经营托管{blocked?' · '+blocked+' 项受阻':active.length?' · '+active.length:''}</button>
 if(!opened)return button
 const from=Math.max(0,d-89)
 const book=opened&&review?businessCash(c,g.finance.getTransactionsByCompany(c.id,{fromDay:from,toDay:d})):undefined
 const status=g.organizationProgress(),r=rules.find(t=>t.kind===k)
 const all=[...rules.map(t=>t.kind),...org.businesses.filter(t=>!rules.some(r=>r.kind===t))]
 const locked=c.status!=='active'||c.archivedDay!==undefined
 const cash=s.financial?.availableCashCents??0
 const normal=locked?'公司经营受限':propose(g,c,k,wide,letters)
 const task=!locked&&renew&&typeof normal==='string'?assignment(g,c,k)??normal:normal
 const cost=typeof task==='string'?0:task.cost
 const owner=typeof task==='string'?undefined:allowance(c,k,task)
 const gap=owner?Math.max(0,cost+owner.spent-owner.budget):0
 const sectors=ventures(c)
 const missing=activeDepartments(c).filter(dept=>departmentPeople(dept).some(id=>!status?.staff.some(e=>e.id===id)))
 const metric=(b:Business)=>{
  const rows=sectors.filter(v=>v.kind===b&&v.closed===undefined)
  switch(b){
   case 'game':return '在售 '+g.world.products.filter(x=>x.companyId===c.id&&x.status==='active').length+' 款'
   case 'engine':return '有效授权 '+(c.engineLab?.deals.filter(x=>x.until>d).length??0)+' 份'
   case 'platform':return '平台用户 '+rows.reduce((n,v)=>n+v.users,0).toLocaleString()
   case 'hardware':return '库存 '+rows.reduce((n,v)=>n+v.stock,0).toLocaleString()+' 台'
   case 'publishing':return '在管合约 '+rows.length+' 份'
  }
 }
 const valid=[reserve,limit].every(n=>/^\d{1,9}$/.test(n))
 const stop=(all:boolean)=>{
  for(const t of rules)if(all||t.kind===k){t.enabled=false;t.blocked=undefined;t.status='已暂停'}
  c.version++;note(all?'已暂停全部托管':'已暂停本业务托管');s.refresh()
 }
 return <>{button}{createPortal(<dialog className="manage" ref={ref} aria-label="经营托管" onClose={()=>show(false)}>
 <header><strong>经营托管</strong><span>{date(d)}　可用现金 {money(cash)}</span><button aria-pressed={capital} onClick={()=>{reviewing(false);plan(!capital)}}>战略投资</button><button aria-pressed={!capital&&board} onClick={()=>{reviewing(false);plan(false);report(false);overview(review||capital||!board);note('')}}>经营总览</button><button onClick={()=>{reviewing(false);plan(false);overview(false);report(!history)}}>{history?'返回策略':'执行记录'}</button>
 <button aria-pressed={review} onClick={()=>{reviewing(!review);plan(false);report(false)}}>业务收支</button>
 <button disabled={!active.length||locked} onClick={()=>stop(true)}>全部暂停</button><button onClick={()=>ref.current?.close()}>返回经营</button></header>
 {book?<section className="book318" data-testid="business-cash">
   <div><b>{date(from)} 至 {date(d)} · 现金净变化</b> <strong>{exactCash(Object.values(book).reduce((sum,row)=>sum+row.net,0))}</strong></div>
   <small>按实际收付归类。工资、房租、融资和跨部门支出列入公司公共收支。内部拨款不算收入。</small>
   <table><thead><tr><th>业务</th><th>流入</th><th>流出</th><th>净变化</th><th>经营情况</th></tr></thead><tbody>
   {([...lines,'shared'] as const).map(b=>{
    const row=book[b],shared=b==='shared'
    const enabled=!shared&&org.businesses.includes(b)
    if(!shared&&!enabled&&!row.income&&!row.expense)return null
    const rule=rules.find(x=>x.kind===b)
    return <tr key={b}><td>{enabled?<button onClick={()=>{reviewing(false);select(b)}}>{sectorName[b]} ›</button>:shared?'公司公共收支':sectorName[b]}</td>
    <td>{exactCash(row.income)}</td><td>{exactCash(row.expense)}</td><td data-loss={row.net<0}>{exactCash(row.net)}</td>
    <td>{shared?'含未归类款项':rule?.enabled&&rule.blocked?rule.blocked:metric(b)}</td></tr>
   })}
   </tbody></table>
   <small>净变化包含投资及回款时间差。点击业务查看托管策略和经费，收支只统计已入账金额。</small>
 </section>:capital?<CapitalBoard initial={k} go={(r,id)=>{show(false);go(r,id)}}/>:<><div className="manage-growth"><div>{stageNames.map((name,i)=><span key={name} aria-current={i===org.stage}>{name} · {cadence[i]} 天</span>)}</div>
 {missing.length>0&&<button onClick={()=>{ref.current?.close();grow()}}>补齐人员 · {missing.length} 部门</button>}
 <button onClick={()=>{ref.current?.close();grow()}}>企业晋升 →</button>
 <small>{status?.checks.find(t=>!t.ok)?.label?'晋升还需 · '+status.checks.find(t=>!t.ok)?.label:org.stage===4?'集团业务可独立安排':'晋升条件已满足'}　｜　对应部门与业务单位各缩短 1 天，最快每天一次。</small></div>
 {board?<div className="portfolio">
 <div className="portfolio-top"><b>执行统计 · {date(Math.max(0,d-d%30-60))} 至 {date(d)}</b><span>已托管 {active.length} / {all.length}　受阻 {blocked} 项</span>
 <span>未分配 {money(freeCapital(c,cash))}　现金底线 {o?money(o.reserve):'未设'}</span></div>
 {all.map((b,i)=>{
  const plan=rules.find(t=>t.kind===b),stats=quarter(plan,d),unit=businessUnit(c,b)
  const problem=plan?.enabled?plan.blocked:undefined
  const vacant=missing.find(dept=>departmentSpec(dept.type)?.business===b)
  const advice=problem?.startsWith('本期额度')?'额度不足 · '+date(plan!.start+30)+' 重置':problem?.includes('单位经费')?'检查经费或开启补拨':problem?.includes('周转金')?'现金不足 · 已保护底线':problem?.includes('离职')?'企业管理 · 补齐人员':problem?'检查执行条件':''
  return <button key={b} className="portfolio-row" data-alert={!!problem} onClick={()=>select(b)}>
   <span>{i+1}　{sectorName[b]}<small>{vacant?'人员空缺 · ':''}{metric(b)}</small></span>
   <span>{stats.orders} 次 · {money(stats.cost)}<small>其中补拨 {money(stats.extra)}</small></span>
   <span>{unit?'单位余款 '+money(unit.budget-unit.spent):'公司直接支付'}<small>{plan?'本周期已用 '+money(plan.spent)+' / '+money(plan.limit):'未设额度'}</small></span>
   <span data-testid={problem?'management-blocked':undefined} title={problem}>{!plan?.enabled?'未启用':problem?advice:policies[b][Number(plan.wide)]![0]}<small title={problem??plan?.status}>{plan?.enabled?(problem??plan.status):'点此设置策略'}</small></span><span>›</span>
  </button>
 })}
 <small>按上方顺序处理同日任务。统计从新版首次检查开始，支出含补拨。点击业务查看策略与下一步。</small>
 </div>:<main><aside><small>同日按下列顺序处理</small>{all.map(t=>{
 const a=rules.find(row=>row.kind===t)
 return <button key={t} aria-pressed={k===t&&!history} onClick={()=>select(t)}>{sectorName[t]}　{a?.enabled?'运行中':'未启用'}<small>{a?.count??0} 次执行 · {interval(c,t)} 天一次</small></button>
 })}<small>业务解锁后可单独授权。每次只处理一件事。</small></aside>
 {history?<section><h3>最近 40 条记录 · 相同等待原因合并</h3>
 {!o?.log.length&&<p>启用后从次日开始检查，重新启用沿用原排期。</p>}
 {o?.log.map((t,i)=><div key={i} className="manage-entry"><small>{date(t.day)}　{sectorName[t.kind]}　{t.ok?'已执行':'未执行'}</small>{t.text} {t.cost?' · 支出 '+money(t.cost):''}</div>)}</section>:
 <section>
 <div className="manage-pair">{policies[k].map(([title,text],i)=><button key={title} aria-pressed={Number(wide)===i} onClick={()=>{set(!!i);note('')}}><b>{title}</b><small>{text}</small></button>)}</div>
 <div className="manage-pair"><label>公司共用现金底线（美元）<input type="number" min="0" value={reserve} onChange={e=>{keep(e.target.value);note('')}}/></label>
 <label>本业务每 30 天托管额度（美元）<input type="number" min="0" value={limit} onChange={e=>{cap(e.target.value);note('')}}/></label></div>
 <small>仅限制托管支出。固定开支、手动操作及原有自动补货另计。{k==='hardware'?'已开启原有自动补货的主机会跳过。':k==='publishing'?'试玩或预热将锁定地区。':''}</small>
 <div className="manage-options"><label><input type="checkbox" disabled={org.stage<1} checked={letters} onChange={e=>{reply(e.target.checked);note('')}}/> 成长期 · 优先免费参加本业来信活动</label>
 <label><input type="checkbox" disabled={org.stage<2} checked={renew} onChange={e=>{auto(e.target.checked);note('')}}/> 扩张期 · 空闲时补做本业部门任务</label>
 {org.stage===4&&<label><input type="checkbox" checked={refill} onChange={e=>{fund(e.target.checked);note('')}}/> 按需补拨 · 仅从未分配资金补足本次差额</label>}</div>
  {renew&&<small>{Number(limit)<200?'当前额度不足以派工。':''}部门任务按每工期日 $20 一次支付，占用人员，完工后 180 天内不重复。</small>}
 <div className="manage-preview"><b>按当前选择预览</b>　{typeof task==='string'?task:task.text+' · 支出 '+money(cost)}
 <small>{!valid?'请填入 0 至 999999999 的整数':cost>0&&cost+(r?.spent??0)>Number(limit)*100?'本期额度不足':cost&&cash-cost<Number(reserve)*100?'会低于底线，系统将跳过':gap?!refill?'单位经费不足，可开启按需补拨':gap>freeCapital(c,cash)?'未分配资金不足':'预计补拨 '+money(gap):'执行前会重新检查条件'}　·　本期已用 {money(r?.spent??0)}　·　{r?'额度重置 '+date(r.start+30):'首次开启次日检查'}</small></div>
 <p>{r?.enabled?'下次检查 '+date(Math.max(d+1,r.next))+' · '+policies[k][Number(r.wide)]![0]:'当前未托管'}　{r?.status}</p>
 <button className="manage-start" disabled={locked||!valid} onClick={()=>{
 const ok=configure(c,d,k,wide,Number(limit)*100,Number(reserve)*100,true,letters,renew,refill)
 note(ok?'策略已生效 · 推进时间后执行':'设置无效');s.refresh()
 }}>{r?.enabled?'保存策略':'启用托管'}</button>
 <button disabled={!r?.enabled||locked} onClick={()=>stop(false)}>暂停本业务</button>
 {r&&rules.length>1&&rules[0]!==r&&<button disabled={locked} onClick={()=>{rules.splice(rules.indexOf(r),1);rules.unshift(r);c.version++;s.refresh();note('已优先安排')}}>优先安排</button>}
 </section>}
 </main>}<footer role="status">{msg||'立项、定价、产品发售、投资和独占由你决定。额度与执行记录随存档保留。'}</footer></>}
 </dialog>,document.body)}</>
}
