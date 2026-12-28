import {ventures,type Venture} from '@content/industry-network'
import type {Company} from '@domain/entities/company'

export function positions(c?:Company|null){
 return ventures(c).filter(v=>!v.closed).map(v=>({id:v.id,units:v.units,income:v.income,cost:v.cost,users:v.users,price:v.price,fees:v.community?.fees??0}))
}
const currency=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'})
const money=(x:number)=>currency.format(x/100)
export function summarize(before:ReturnType<typeof positions>,c:Company|null|undefined,days:number){
 const reports:Record<string,string>={}
 if(days<=0||!before.length)return reports
 const rows=new Map(ventures(c).map(v=>[v.id,v]))
 for(const old of before){
  const v=rows.get(old.id)
  if(!v)continue
  const amount=v.income-old.income,spent=v.cost-old.cost,units=v.units-old.units
  if(!amount&&!spent&&!units&&v.ready>v.lastDay)continue
  const result=v.income>v.cost&&old.income<=old.cost?'收回投入！':amount>0&&!old.income?'首次回款！':''
  const head=result+'这 '+days+' 天 · '
  const userChange=v.users-old.users
  const sales=v.kind==='hardware'?'售出 '+units+' 台':v.kind==='platform'?'活跃用户 '+(userChange>=0?'+':'')+userChange+' · 佣金 '+money((v.community?.fees??0)-old.fees):'成交 '+units+' 笔'
  const proceeds=v.kind==='platform'?'':(v.kind==='hardware'?' · 收入 ':' · 分成 ')+money(amount)
  const net=spent||v.kind==='platform'?' · 净收支 '+money(amount-spent):''
  reports[v.id]=head+sales+proceeds+net+(v.kind==='publishing'&&v.price!==old.price?' · 新分成 '+v.price+'%':'')
 }
 return reports
}
export function objective(v:Venture,ready:boolean){
 if(ready)return '目标达成！完成教程后可以继续经营。'
 if(v.closed)return '已结束经营，可查看收支或筹备新项目。'
 if(v.kind==='platform'&&!v.games.length)return '先签下一款兼容游戏，再推进一周看佣金。'
 if(!v.income)return v.kind==='hardware'?'首批生产后推进一周，观察实际销量。':'等待首次成交，留意签约和上线日期。'
 return v.income>v.cost?'已收回直接投入。':'还差 '+money(v.cost-v.income)+' 收回直接投入。'
}
