import {monthlyRent} from '@content/rent'
import {upkeep} from '@content/platform-ecosystem'
import {ventures} from '@content/industry-network'
import {dayIndexToGregorian,daysInMonth} from '@domain/value-objects/day-index'
import {useGameStore,formatMoney as money,formatDay} from '@ui/state/game-store'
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
 return <div className={'cash-alert'+(risk?' risk':'')}><span>到 {formatDay(end).split(' ')[0]}，{extra}扣除本次投入、固定开支 {money(fixed)}{debt?'、还款 '+money(debt):''}，{left<0?'预计缺口 ':'预计余款 '}<b>{money(Math.abs(left))}</b>。{risk?'周转不足一个月。':''}未计未来销售与其他项目支出。</span>{risk&&<button className="btn btn-small" onClick={()=>go('credit')}>查看贷款</button>}</div>
}
