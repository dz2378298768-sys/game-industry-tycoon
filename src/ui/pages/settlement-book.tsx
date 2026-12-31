import {tradeText,received,portExpenses} from '@content/edition-ledger'
import React from 'react'
import regions from '@content/market_regions.json'
import {useGameStore,formatDay} from '@ui/state/game-store'
import {reversalRows} from '@content/settlement'
import {tradeUnit} from '@content/audience-economy'
const usd=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'})
const money=(n:number)=>usd.format(n/100)
export function SettlementBook(){
 const {dayIndex,game,company}=useGameStore()
 const [title,pick]=React.useState('')
 const [date,setDate]=React.useState('')
 if(!company||!game)return null
 const own=company.id
 const titles=game.world.products.filter(p=>p.salesByPeriod.length&&(p.companyId===own||p.salesByPeriod.some(r=>r.allocations?.some(a=>a.owner===own)||company.organization?.ventures?.some(v=>v.id===r.channel?.id)))).reverse()
 const p=titles.find(t=>t.id===title)??titles[0]
 if(!p)return <section className="panel"><h2>销售分账</h2>你的作品或合作作品成交后，可在这里查看每个销售日各方收到的钱。设备销售、订阅、预付和引擎授权另见交易流水。</section>
 const records=p.salesByPeriod.slice().reverse()
 const r=records.find(t=>t.id===date)??records[0]!
 const refunds=reversalRows(r,0,r.actualRefundUnits)
 const returned=refunds.reduce((s,a)=>s+a.amount,0)
 const net=r.netSalesRevenueCents-r.actualRefundUnits*r.unitPriceAtSaleCents+returned
 const name=(id:string)=>game.world.companies.find(c=>c.id===id)?.name??'外部渠道'
 const edition=(id:string)=>p.portedPlatforms?.find(v=>v.platformId===id)?.deviceLabel??p.technicalPlan?.deviceLabel??id
 const sum=records.reduce((a,x)=>a+x.grossRevenueCents,0)
 return <article className="folio" data-testid="settlement-book"><div className="flex-gap">
 <label>作品 <select aria-label="分账作品" value={p.id} onChange={e=>{pick(e.target.value);setDate('')}}>{titles.map(t=><option key={t.id} value={t.id}>{t.name} · {name(t.companyId)}</option>)}</select></label>
 <label>销售日 <select aria-label="销售日" value={r.id} onChange={e=>setDate(e.target.value)}>{records.map(t=><option key={t.id} value={t.id}>{formatDay(t.dayIndex)} · {edition(t.platformId)} · {regions.find(x=>x.id===t.marketId)?.displayNameZh??t.marketId} · {money(t.grossRevenueCents)}</option>)}</select></label></div>
 <div className="spread"><section><h3>该日订单 · {r.grossUnits} {tradeUnit(r.platformId)} × {money(r.unitPriceAtSaleCents)}</h3>
 <p>公共渠道 {r.grossUnits-(r.channel?.units??0)}　商店 {r.channel?.units??0} {r.channel?.exclusive?'· 独占':''}　已退 {r.actualRefundUnits}</p>
 <table><thead><tr><th>收款方</th><th>原分账</th><th>退回</th><th>实收</th></tr></thead><tbody>
 {(r.allocations??[]).map(a=>{
 const back=refunds.find(b=>b.kind===a.kind)?.amount??0
 return <tr key={a.kind}><td>{a.kind} · {name(a.owner)} {+(a.rate*100).toFixed(2)}%</td><td>{money(a.amount)}</td><td>{money(back)}</td><td>{money(a.amount-back)}</td></tr>})}
 {!r.allocations&&r.platformFeeCents>0&&<tr><td>旧档合并费用</td><td>{money(r.platformFeeCents)}</td><td>—</td><td>{money(r.platformFeeCents)}</td></tr>}
 <tr><td>制作方 · {name(p.companyId)}</td><td>{money(r.netSalesRevenueCents)}</td><td>{money(r.netSalesRevenueCents-net)}</td><td>{money(net)}</td></tr></tbody></table>
 <p>各方合计 {money(r.grossRevenueCents-r.actualRefundUnits*r.unitPriceAtSaleCents)} · 按成交时合同核算，退款更新至 {formatDay(dayIndex)}。</p></section>
 <aside><h3>这笔钱怎么分</h3><p>商店按本站成交抽成，公共渠道只计其余订单。发行与主机授权按合同另计。自营业务不向自己收费。</p>
 <p>当日商店补贴 {money(r.channel?.rebate??0)}，来自活动经费，已包含在订单原价内。部分退款按累计退货比例冲回分成。</p>
 <p>本作共 {tradeText(records,tradeUnit(r.platformId))} · 流水 {money(sum)} · 开发方到账 {money(received(records))}。{own===p.companyId&&!!portExpenses(p,company.ports)&&'已付移植费 '+money(portExpenses(p,company.ports))+'。'}引擎授权和发行预付按签约时点入账，不从每笔销售重复扣除。</p>
 {p.technicalPlan&&<p>{edition(r.platformId)} · {p.technicalPlan.engine.label}</p>}</aside></div></article>
}
