import {projectHistory} from '@content/innovation'
import {ventures,sectors,sectorName} from '@content/industry-network'
import {useGameStore,formatDay,formatMoney} from '@ui/state/game-store'
import {wordOfMouth} from '@content/product-critics'
import {tradeUnit} from '@content/audience-economy'
import {capability,targetDevice} from '@content/platform-tech'
import {labTotals} from '@content/engine-business'
import {Chronicle} from './studio-history'
import {dayIndexToGregorian} from '@domain/value-objects/day-index'

export function Career({go}:{go:(route:string,id?:string)=>void}){
 const store=useGameStore()
 const {game,company,products,projects,transactions,dayIndex}=store
 if(!game||!company)return null
 const lab=company.engineLab
 const archived=company.archivedDay!==undefined
 const adopted=projectHistory(game.world).filter(p=>p.technicalPlan?.engine.seller===company.id&&p.technicalPlan.engine.origin==='license'&&p.phase!=='CANCELLED')
 const actual=game.world.products.filter(p=>p.technicalPlan?.engine.seller===company.id&&p.technicalPlan.engine.origin==='license')
 const signed=new Set(lab?.deals.map(d=>d.buyer))
 const live=new Set(lab?.deals.filter(d=>d.until>dayIndex&&game.world.companies.some(c=>c.id===d.buyer&&c.status==='active')).map(d=>d.buyer))
 const expenses=transactions.filter(t=>t.status==='posted'&&t.amountCents<0).reduce((n,t)=>n-t.amountCents,0)
 const years=new Map<number,{received:number;paid:number;financing:number}>()
 for(const tx of transactions){
   if(tx.status!=='posted')continue
   const year=dayIndexToGregorian(tx.day).year
   const row=years.get(year)??{received:0,paid:0,financing:0}
   if(['advance','loan_proceeds','loan_repayment'].includes(tx.category))row.financing+=tx.amountCents
   else if(tx.amountCents>0)row.received+=tx.amountCents
   else row.paid-=tx.amountCents
   years.set(year,row)
 }
 const catalog=products.map(p=>{
   const received=p.salesByPeriod.reduce((n,r)=>n+r.netSalesRevenueCents,0)+transactions.filter(t=>t.referenceId===p.id&&(t.category==='customer_refund'||(t.category==='platform_fee'&&t.amountCents>0))).reduce((n,t)=>n+t.amountCents,0)
   const cost=projects.find(x=>x.id===p.sourceProjectId)?.budgetSpentCents
   return {p,profit:cost===undefined?undefined:received-cost}
 })
 const debt=company.loan?.installments.filter(i=>i.paidDay===undefined).reduce((sum,i)=>sum+i.amountCents,0)??0
 const archive=async (value:boolean)=>{
   store.setSpeed('paused')
   if(game.archiveCareer(value)){store.refresh();await store.save()}
 }
 const inProgress=projects.filter(p=>!['LAUNCHED','CANCELLED'].includes(p.phase)).length
 return <article className="folio" data-testid="career">
   <header className="issue-head"><div><small>{formatDay(company.foundingDay)} — {formatDay(dayIndex)}</small><h1>{company.name} · 经营生涯</h1><p>{archived?'已归档':company.status==='dissolved'?'正式清算':'经营中'}</p></div></header>
   {sectors.map(k=>{const rows=ventures(company).filter(v=>v.kind===k);return rows.length?<p key={k}>{sectorName[k]} · {rows.length} 项 · 成交 {rows.reduce((s,v)=>s+v.units,0)} · 直接净收益 {formatMoney(rows.reduce((s,v)=>s+v.income-v.cost,0))}</p>:null})}
   <div className="issue-totals"><section><small>账上现金</small><strong>{formatMoney(company.cashBalanceCents)}</strong></section><section><small>累计付款</small><strong>{formatMoney(expenses)}</strong></section><section><small>待还本息</small><strong>{formatMoney(debt)}</strong></section></div>
   {lab?.founder?<section className="panel">
     <h2>技术产品与客户关系</h2>
     <p>已发布 {lab.releases.length} 个版本 · 服务过 {signed.size} 家公司 · 有效客户 {live.size} 家 · 续签 {lab.deals.length-signed.size} 次</p>
     <p>实际采用 {adopted.length} 个项目 · 上市 {actual.length} 款作品 · 工具业务直接净收入 {formatMoney(labTotals(lab).net)}</p>
     <h3>代表性客户作品</h3>
     {actual.slice(-8).reverse().map(p=><p key={p.id}>《{p.name}》 · {p.technicalPlan?.deviceLabel} · {p.technicalPlan?.engine.capabilities.map(id=>capability(id)?.tech??id).join('、')}</p>)}
     {!actual.length&&<p>等待客户使用授权版本完成上市。</p>}
     <h3>设备与合同风险</h3>
     {Array.from(new Set(lab.releases.map(r=>r.deviceId).filter((id):id is string=>!!id))).map(id=><p key={id}>{targetDevice(id,dayIndex,company.startingMarketId)?.label??id} · {targetDevice(id,dayIndex,company.startingMarketId)?'仍有市场':'设备已退市'} · {lab.deals.filter(d=>d.snapshot?.deviceId===id).length} 笔历史合同</p>)}
     {(lab.decisions??[]).slice(-5).reverse().map((d,i)=><p key={i}>{formatDay(d.day)} · {d.buyer} · {d.reason}</p>)}
     {!archived&&company.status==='active'&&<button className="btn" onClick={()=>go('engine')}>规划下一版或客户续约</button>}
   </section>:<section className="panel">
     <h2>作品与创作积累</h2>
     <p>已上市 {catalog.length} 款作品 · {catalog.filter(x=>x.p.predecessorProductId).length} 款延续或移植作品 · {company.technologies?.length??0} 项玩法研究</p>
     <table><thead><tr><th>作品</th><th>设备</th><th>成交</th><th>购买者口碑</th><th>直接净收益</th></tr></thead><tbody>{catalog.slice(-15).reverse().map(({p,profit})=><tr key={p.id}><td>{p.name}</td><td>{p.technicalPlan?.deviceLabel??p.supportedPlatformIds[0]}</td><td>{p.salesByPeriod.reduce((n,r)=>n+r.grossUnits,0).toLocaleString()} {tradeUnit(p.supportedPlatformIds[0]??'')}</td><td>{wordOfMouth(p)??'待积累'}</td><td>{profit===undefined?'历史成本未知':formatMoney(profit)}</td></tr>)}</tbody></table>
     {!archived&&company.status==='active'&&<button className="btn" onClick={()=>go('review')}>查看上作反馈，规划下一作</button>}
   </section>}
   <section className="panel"><h2>年度现金流水</h2><details open={years.size<=4}><summary>查看 {years.size} 年经营记录</summary>
     <table><thead><tr><th>年份</th><th>经营及其他收入</th><th>经营及其他付出</th><th>筹资净额</th></tr></thead><tbody>{[...years.entries()].sort((a,b)=>b[0]-a[0]).map(([year,row])=><tr key={year}><td>{year}</td><td>{formatMoney(row.received)}</td><td>{formatMoney(row.paid)}</td><td>{formatMoney(row.financing)}</td></tr>)}</tbody></table>
   </details></section>
   <Chronicle/>
   {company.status!=='dissolved'&&<section className="panel"><h2>{archived?'继续生涯':'归档本局'}</h2>
     <p>在研项目 {inProgress} 项{lab?.build?'，另有引擎研发进行中':''}，有效授权客户 {live.size} 家。</p>
     <button className="btn" onClick={()=>void archive(!archived)}>{archived?'恢复经营':'暂停经营并保存生涯'}</button>
   </section>}
 </article>
}
