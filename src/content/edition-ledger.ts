import type {SalesRecord} from '@domain/entities/sales-record'
import type {Product} from '@domain/entities/product'
import type {PortOrder} from './ports'
import {tradeUnit} from './audience-economy'
import {reversalRows} from './settlement'

export function tradeCounts(rows:readonly SalesRecord[]){
  const out={'局':0,'份':0}
  for(const row of rows)out[tradeUnit(row.platformId)]+=row.grossUnits
  return out
}

export function tradeText(rows:readonly SalesRecord[],fallback:string){
  const counts=tradeCounts(rows)
  return (['局','份'] as const).filter(k=>counts[k]).map(k=>counts[k].toLocaleString('en-US')+' '+k).join(' / ')||'0 '+fallback
}

// Cumulative net on these orders. Historical windows use their dated ledger instead.
export function received(rows:readonly SalesRecord[]){
  return rows.reduce((n,row)=>{
    const returned=row.actualRefundUnits||0
    const credit=returned?reversalRows(row,0,returned).reduce((s,a)=>s+a.amount,0):0
    return n+row.netSalesRevenueCents-(returned?returned*row.unitPriceAtSaleCents:0)+credit
  },0)
}

export function portExpenses(p:Product,pending:readonly PortOrder[]=[]){
  const completed=new Map(p.portedPlatforms?.map(v=>[v.platformId,v.costCents]))
  for(const job of pending)if(job.productId===p.id&&!completed.has(job.platformId))completed.set(job.platformId,job.costCents)
  return [...completed.values()].reduce((n,v)=>n+v,0)
}
