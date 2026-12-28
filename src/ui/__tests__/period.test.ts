import {it,expect} from 'vitest'
import {positions,summarize} from '../state/period'
import type {Company} from '@domain/entities/company'
import {ventures} from '@content/industry-network'
const company=()=>({organization:{ventures:[
 {kind:'publishing',id:'p',units:12,income:1250,cost:1700,price:23},
 {kind:'hardware',id:'h',units:0,income:0,cost:20000,price:13100},
 {kind:'platform',id:'s',units:2,income:700,cost:3500,users:75,community:{fees:300}}
]}} as unknown as Company)
it('跨天结算只计算本段变化，区分退款支出、毛收入和净收支',()=>{
 const c=company()
 const start=positions(c)
 const [p,h,s]=ventures(c)
 Object.assign(p!,{units:19,income:2100,cost:1750,price:11.5})
 Object.assign(h!,{units:9,income:117900,cost:120000})
 Object.assign(s!,{units:13,income:1100,cost:4500,users:73,community:{fees:500}})
 const report=summarize(start,c,6)
 expect(report.p).toContain('收回投入！这 6 天 · 成交 7 笔 · 分成 $8.50 · 净收支 $8.00 · 新分成 11.5%')
 expect(report.h).toContain('首次回款！这 6 天 · 售出 9 台 · 收入 $1,179.00 · 净收支 $179.00')
 expect(report.s).toContain('活跃用户 -2 · 佣金 $2.00 · 净收支 -$6.00')
})
it('未推进、无业务和旧档不产生虚假提示',()=>{
 const c=company()
 expect(summarize(positions(c),c,0)).toEqual({})
 expect(summarize(positions(c),null,7)).toEqual({})
 expect(summarize(positions(undefined),c,7)).toEqual({})
})
