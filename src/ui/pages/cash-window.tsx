import React from 'react'
import {canBridge,combineLoans,createLoanPlan} from '@domain/value-objects/game-loan'
import {TUNING} from '@content/tuning'
import {monthlyRent} from '@content/rent'
import {upkeep} from '@content/platform-ecosystem'
import {ventures} from '@content/industry-network'
import {dayIndexToGregorian,daysInMonth} from '@domain/value-objects/day-index'
import {useGameStore,formatMoney as money,formatDay} from '@ui/state/game-store'

export function BridgeOffer(){
 const {company,dayIndex,takeSmallLoan}=useGameStore()
 const [confirm,ask]=React.useState(false)
 if(!company?.loan||!canBridge(company)||company.status!=='active')return null
 const terms=TUNING.finance.smallLoan
 const amount=terms.principalOptionsCents[0]!
 const extra=createLoanPlan('preview',dayIndex,amount,terms.feeRate,terms.months)
 const dues=combineLoans(company.loan,extra).installments.filter(i=>i.paidDay===undefined)
 return confirm?<div role="group" aria-label="周转贷款确认">
  <p>只可追加一次。到账 {money(amount)}，新增利息 {money(extra.feeCents)}，分 {terms.months} 期。旧债照还，两笔合计尚需还 {money(dues.reduce((n,i)=>n+i.amountCents,0))}。</p>
  <details><summary>下次还款 {formatDay(dues[0]!.dueDay).split(' ')[0]} · {money(dues[0]!.amountCents)}，查看各期</summary>{dues.map(x=><div key={x.dueDay}>{formatDay(x.dueDay).split(' ')[0]} · {(x.amountCents/100).toFixed(2)} 美元</div>)}</details>
  <button type="button" className="btn btn-small" onClick={()=>{ask(false);takeSmallLoan(amount)}}>确认借入 {money(amount)}</button>
  <button type="button" className="btn btn-small" onClick={()=>ask(false)}>暂不借款</button>
 </div>:<button type="button" className="btn btn-small" onClick={()=>ask(true)}>查看周转贷款 · {money(amount)}</button>
}
export function CashWindow({cost,days,go,extra='',quiet=false}:{cost:number;days:number;go:(r:string)=>void;extra?:string;quiet?:boolean}){
 const {company:c,employees,dayIndex:day,game}=useGameStore()
 if(!c||!game)return null
 const monthly=monthlyRent(c)+employees.filter(e=>e.companyId===c.id&&e.status==='hired').reduce((a,e)=>a+e.salaryMonthlyCents,0)
 const end=day+Math.max(1,days)
 let fixed=0
 const stores=ventures(c).filter(v=>v.community&&!v.closed)
 for(let d=day+1;d<=end;d++){
  const t=dayIndexToGregorian(d)
  if(t.day===daysInMonth(t.year,t.month))fixed+=monthly
  for(const v of stores)if(d>=v.ready&&(d-v.community!.start+1)%30===0)fixed+=upkeep(v.community!)
 }
 const debt=c.loan?.installments.filter(i=>i.paidDay===undefined&&i.dueDay<=end).reduce((a,i)=>a+i.amountCents,0)??0
 const left=game.finance.getCashBalance(c.id)-cost-debt-fixed
 const risk=left<monthly
 if(quiet&&!risk)return null
 return <div className={'cash-alert'+(risk?' risk':'')}><span>到 {formatDay(end).split(' ')[0]}，{extra}扣除本次投入、固定开支 {money(fixed)}{debt?'、还款 '+money(debt):''}，{left<0?'预计缺口 ':'预计余款 '}<b>{money(Math.abs(left))}</b>。{risk?'周转不足一个月。':''}未计未来销售与其他项目支出。</span>{risk&&(canBridge(c)?<BridgeOffer/>:<button className="btn btn-small" onClick={()=>go('credit')}>{c.loan?.installments.some(i=>i.paidDay===undefined)?'查看还款计划':'查看贷款'}</button>)}</div>
}
