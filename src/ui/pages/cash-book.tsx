import {tradeText,portExpenses} from '@content/edition-ledger'
import {ventures,sectorName} from '@content/industry-network'
import {labTotals} from '@content/engine-business'
import {monthlyRent} from '@content/rent'
import {tradeUnit} from '@content/audience-economy'
import { useState } from 'react'
import { useGameStore, formatDay } from '@ui/state/game-store'
import { dayIndexToGregorian } from '@domain/value-objects/day-index'

const usd = new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'})
const money = (value:number)=>usd.format(value/100)
function month(day:number) {
  const date = dayIndexToGregorian(day)
  return date.year*12+date.month-1
}
export function CashBook({view='summary'}:{view?:'summary'|'products'}) {
  const {company, financial, dayIndex, projects, products, transactions} = useGameStore()
  const [offset,setOffset] = useState(0)
  const current = month(dayIndex)
  const selected = current-offset
  const rows = transactions.filter(t=>month(t.day)===selected)
  const sum = (...categories:string[])=>rows.reduce((a,t)=>a+(!categories.length||categories.includes(t.category)?t.amountCents:0),0)
  const funding = sum('loan_proceeds','loan_repayment','advance')
  const movement = sum()
  const operating = movement-funding
  const business=ventures(company)
  const map=new Map(business.map(v=>[v.id,v]))
  const details=rows.filter(t=>map.has(t.referenceId??''))
  const regular=(...cats:string[])=>rows.reduce((s,t)=>s+(cats.includes(t.category)&&!map.has(t.referenceId??'')?t.amountCents:0),0)
  const sales=regular('sales_revenue','platform_fee','customer_refund')
  const businessRows:[string,number][]=[]
  for(const k of ['publishing','hardware','platform'] as const){
   const tx=details.filter(t=>map.get(t.referenceId!)?.kind===k)
   const credit=tx.filter(t=>t.amountCents>0).reduce((s,t)=>s+t.amountCents,0)
   const cost=tx.filter(t=>t.amountCents<0).reduce((s,t)=>s+t.amountCents,0)
   if(credit)businessRows.push([k==='publishing'?'发行分成':k==='hardware'?'售机与软件授权':'平台佣金、订阅与退回款',credit])
   if(cost)businessRows.push([sectorName[k]+'投入',cost])
  }
  const ventureNet=businessRows.reduce((s,row)=>s+row[1],0)
  const lab=company?.engineLab
  const research=rows.filter(tx=>tx.referenceId?.startsWith('research:')).reduce((a,t)=>a+t.amountCents,0)
  const distribution=rows.filter(tx=>tx.referenceId?.startsWith('channel:')).reduce((a,t)=>a+t.amountCents,0)
  const engineBuild=rows.filter(t=>t.referenceId?.startsWith('engine-build:')).reduce((s,t)=>s+t.amountCents,0)
  const licenses=rows.filter(t=>t.referenceId?.startsWith('engine-license:'))
  const income=licenses.reduce((s,t)=>s+Math.max(0,t.amountCents),0)
  const purchase=licenses.reduce((s,t)=>s+Math.min(0,t.amountCents),0)
  const portsPaid=rows.filter(t=>t.idempotencyKey.startsWith('port:')).reduce((n,t)=>n+t.amountCents,0)
  const development = regular('project_expense','marketing')-research-distribution-engineBuild-portsPaid
  const upkeep = sum('salary','office_rent','severance')
  const split:[string,number][] = [
    ...businessRows,['销售到账（已扣分成与退款）',sales],['开发与推广',development],['移植适配费',portsPaid],['自建发行渠道',distribution],['技术研发',research],['薪资、遣散与租金',upkeep],
    ['引擎研发',engineBuild],['授权收入',income],['技术采购',purchase],
    ['其他收支',operating-ventureNet-sales-development-portsPaid-upkeep-research-distribution-engineBuild-income-purchase],['启动资金与其他预收款',sum('advance')],['贷款到账',sum('loan_proceeds')],['还款',sum('loan_repayment')],
  ]
  const scale = Math.max(1,...split.map(x=>Math.abs(x[1])))
  const due = company?.loan?.installments.find(x=>x.paidDay===undefined)
  const active = projects.find(p=>p.companyId===company?.id && p.developmentPlan && !['LAUNCHED','CANCELLED'].includes(p.phase))
  const unspent = active ? Math.max(0,active.budgetTotalCapCents-active.budgetSpentCents) : 0
  const left = (financial?.availableCashCents??company?.cashBalanceCents??0)-unspent
  return <div className="folio cashbook">
    <header><small>公司财务　/　{formatDay(dayIndex)}</small><h2>账上现金　{money(company?.cashBalanceCents??0)}</h2></header>
    {view==='summary'&&<div className="spread"><section>
      <div className="cash-month"><button disabled={selected<=month(0)} onClick={()=>setOffset(offset+1)}>← 上月</button>
        <b>{Math.floor(selected/12)} 年 {selected%12+1} 月</b>
        <button disabled={!offset} onClick={()=>setOffset(offset-1)}>下月 →</button></div>
      <h3>经营净流入　{money(operating)}</h3>
      {split.filter(([,v])=>!business.length||v!==0).map(([k,v])=><div key={k} className="cash-line"><span>{k}</span><i><em style={{width:Math.abs(v)/scale*100+'%',background:v<0?'var(--red)':'var(--success)'}}/></i><b>{money(v)}</b></div>)}
      <h3>现金变动　{money(movement)}</h3>
      <small>经营净流入 {money(operating)} ＋ 启动资金、预收与借还款净额 {money(funding)}。借钱会增加现金，不算经营收入。</small>
    </section>
    <aside><h3>接下来要付的钱</h3>
      {active ? <><b>《{active.name}》</b><p>剩余开发成本约 {money(unspent)}。</p>
        <p className={left<0?'negative':''}>{left<0?'可用资金还差':'扣除这笔成本，当前可用资金还剩'} {money(Math.abs(left))}。</p></> : <p>{business.length?'本月业务收支净额 '+money(ventureNet)+'，可展开回本页追查每笔款项。':'目前没有待支付的在研新作成本。'}</p>}
      {company&&<p>{company.studioEstablished?'工作室':'个人工作区'}月租 {money(monthlyRent(company))}。</p>}
      <h3>下一笔还款</h3>
      {due ? <p>{formatDay(due.dueDay)}　{money(due.amountCents)}</p>: <p>当前没有未还贷款。</p>}
      <small>开发余款只按现有计划估算。未来销售、日常开销和后续还款会改变余额。</small>
    </aside></div>}
    {view==='products'&&<>
    <div className="money-objects">
    <h3>业务与作品回本进度</h3>
    {business.slice().reverse().map(v=>{
      const tx=transactions.filter(t=>t.referenceId===v.id)
      return <details key={v.id}><summary>{sectorName[v.kind]} · {v.name}　{v.closed?'已结束':v.ready>dayIndex?'筹备中':'经营中'}　到账 {money(v.income)}　投入 {money(v.cost)}　{v.income>=v.cost?'结余 ':'还差 '}{money(Math.abs(v.income-v.cost))}</summary>
      {v.console&&<small>主机 {money(v.income-v.console.fees)} · 软件授权 {money(v.console.fees)}</small>}
      {v.community&&<small>本站佣金 {money(v.community.fees)} · 会员 {money(v.community.subscriptions)} · 待退或待用补贴 {money(v.community.campaignBudget)}</small>}
      {v.mandate&&<small>研发预付 {money(v.mandate.advance)} · 合约流水 {money(v.mandate.gross)} · 发行比例 {v.price}%</small>}
      <small>逐笔收付 · {tx.length} 条</small><div style={{maxHeight:180,overflow:'auto'}}>{tx.slice().reverse().map((t,i)=><div key={i}>{formatDay(t.day)}　{t.description}　{money(t.amountCents)}</div>)}</div></details>
    })}
    {lab&&<details><summary>引擎授权 · {lab.name}　收入 {money(labTotals(lab).earned)}　研发 {money(labTotals(lab).spent)}　直接净收益 {money(labTotals(lab).net)}</summary>{lab.deals.map((d,i)=><small key={i}>{formatDay(d.start)}　{d.name} · v{d.version}　{money(d.fee)}</small>)}</details>}
    {!products.length&&!business.length&&!lab&&<p>开始经营后，这里会逐项记录投入、到账和回本进度。</p>}
    {products.map(p=>{
      const base=projects.find(x=>x.id===p.sourceProjectId)?.budgetSpentCents
      const ports=portExpenses(p,company?.ports)
      const upgrades=company?.innovations?.find(x=>x.business==='game'&&x.target===p.id)?.cost??0
      const cost=base==null?undefined:base+ports+upgrades
      const received = p.salesByPeriod.reduce((a,x)=>a+x.netSalesRevenueCents,0)+transactions.filter(x=>(x.category==='customer_refund'||(x.category==='platform_fee'&&x.amountCents>0))&&x.referenceId===p.id).reduce((a,x)=>a+x.amountCents,0)

      return <div className="cash-line" key={p.id}><span><b>{p.name}</b>　{tradeText(p.salesByPeriod,tradeUnit(p.supportedPlatformIds[0]??''))}<small>累计到账 {money(received)}　开发 {base===undefined?'—':money(base)}{ports?'　移植 '+money(ports):''}{upgrades?'　改进 '+money(upgrades):''}</small></span>
      <i><em style={{width:cost?Math.max(0,Math.min(100,received/cost*100))+'%':'0%'}}/></i>
      <b>{cost===undefined?'成本未知':received>=cost?'已赚 '+money(received-cost):'还差 '+money(cost-received)}</b></div>
    })}
    <small>以上为各项直接收支，不分摊公司租金及未分配的工资。借还款只影响公司现金。</small></div>
    </>}
  </div>
}
