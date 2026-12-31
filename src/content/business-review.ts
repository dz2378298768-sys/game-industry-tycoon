import type {Company} from '@domain/entities/company'
import type {Product} from '@domain/entities/product'
import type {Business} from './organization'
import {ventures} from './industry-network'
import {sectors} from './capital'
import {PARTNER_SHARE,CHANNEL_BUILD_COST_CENTS} from './distribution'
import {received} from './edition-ledger'

type Entry={amountCents:number;category:string;referenceId?:string|null;idempotencyKey:string}
type Line=Business|'shared'
const empty=()=>({income:0,expense:0,net:0})
// Count every posted entry once. Never add venture counters or internal budget transfers.
export function businessCash(c:Company,entries:readonly Entry[]){
 const book:Record<Line,ReturnType<typeof empty>>={game:empty(),engine:empty(),hardware:empty(),platform:empty(),publishing:empty(),shared:empty()}
 const ids=new Map(ventures(c).map(v=>[v.id,v.kind]))
 function route(t:Entry):Line{
  const key=t.idempotencyKey
  const business=ids.get(t.referenceId??'')
  if(business)return business
  if(key.startsWith('engine-license:'))return t.amountCents>0?'engine':'game'
  if(key.startsWith('engine-build:'))return 'engine'
  if(key.startsWith('research:')||key.startsWith('market-research:'))return 'game'
  if(key.startsWith('facility:')||key.startsWith('service:'))return sectors.find(b=>key.startsWith(key.split(':')[0]+':'+c.id+':'+b+':'))??'shared'
  if(key.startsWith('capital:')){
   const action=c.capital?.find(x=>t.referenceId==='capital:'+c.id+':'+x.start)
   if(action&&!action.peer)return action.kind
  }
  if(['sales_revenue','platform_fee','customer_refund'].includes(t.category)||['founder-work:','channel:','port:'].some(prefix=>key.startsWith(prefix)))return 'game'
  return 'shared'
 }
 for(const t of entries){
  const row=book[route(t)]
  row.net+=t.amountCents
  if(t.amountCents>0)row.income+=t.amountCents
  else row.expense-=t.amountCents
 }
 return book
}

export function channelReview(products:readonly Product[],companyId:string,market:string,day:number){
 let partner=0,own=0,orders=0
 for(const p of products){
  if(p.companyId!==companyId)continue
  const entry=p.releaseMarkets?.find(m=>m.marketId===market)
  if(!entry||entry.channel==='publisher')continue
  for(const r of p.salesByPeriod){
   if(r.marketId!==market||r.dayIndex>day)continue
   const gross=r.grossRevenueCents-(r.actualRefundUnits??0)*r.unitPriceAtSaleCents
   if(entry.channel==='own')own+=gross
   else if(r.dayIndex>day-90){partner+=gross;orders++}
  }
 }
 const saved=Math.round(own*PARTNER_SHARE)
 const potential=Math.round(partner*PARTNER_SHARE)
 return {saved,potential,orders,remaining:Math.max(0,CHANNEL_BUILD_COST_CENTS-saved),cycles:potential?Math.ceil(CHANNEL_BUILD_COST_CENTS/potential):undefined}
}

export function recovery(p:Product,platform:string,cost:number){
 const rows=p.salesByPeriod.filter(r=>r.platformId===platform)
 const net=received(rows)
 return {net,gap:net-cost,reason:!rows.some(r=>r.grossUnits)?'尚无成交':net>=cost?'已回收':rows.some(r=>r.actualRefundUnits)?'退款后仍差':'尚差'}
}

// Compare completed 30-day windows. Only the player's own catalogue counts.
export function portHistory(catalog:readonly Product[],source:Product,platform:string,day:number){
 const recent=catalog.flatMap(p=>{
  if(p.companyId!==source.companyId||p.genreId!==source.genreId||p.id===source.id)return []
  const port=p.portedPlatforms?.find(v=>v.platformId===platform)
  if(!port||port.launchDay+29>day)return []
  const rows=p.salesByPeriod.filter(r=>r.platformId===platform&&r.dayIndex>=port.launchDay&&r.dayIndex<port.launchDay+30)
  return [{name:p.name,day:port.launchDay,margin:received(rows)-port.costCents}]
 }).sort((a,b)=>b.day-a.day).slice(0,3)
 return {total:recent.length,paid:recent.filter(x=>x.margin>=0).length,last:recent[0]}
}
