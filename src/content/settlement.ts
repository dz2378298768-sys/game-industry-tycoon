import {z} from 'zod'
import type {Product} from '@domain/entities/product'
import type {SalesRecord} from '@domain/entities/sales-record'
import {availableDeal} from './industry-network'

export const allocationSchema=z.object({
 kind:z.enum(['发行','商店','主机','公共渠道','经销']),
 owner:z.string(),ref:z.string(),rate:z.number().min(0).max(1),amount:z.number().int().nonnegative()
})
export type Allocation=z.infer<typeof allocationSchema>
export function allocate(p:Product,day:number,n:number,price:number,baseRate:number,channel?:SalesRecord['channel'],partnerRate?:number){
 const rows:Allocation[]=[]
 const gross=n*price,tech=p.technicalPlan
 const add=(kind:Allocation['kind'],owner:string,ref:string,rate:number,amount=Math.floor(gross*rate))=>{
  if(rate>0&&owner!==p.companyId)rows.push({kind,owner,ref,rate,amount})
 }
 const pub=availableDeal(p.publisher,day),shop=availableDeal(p.storefront,day)
 if(pub)add('发行',pub.owner,pub.venture,pub.rate)
 if(channel&&shop&&shop.venture===channel.id)add('商店',shop.owner,shop.venture,shop.rate,channel.fee)
 if(tech?.consoleOwner)add('主机',tech.consoleOwner,tech.deviceId,tech.channelRate)
 if(!tech?.consoleOwner&&(!tech?.store||channel?.id!==tech.store))add('公共渠道','','',baseRate,Math.round((n-(channel?.units??0))*price*baseRate))
 add('经销','','',Math.max(0,(partnerRate??p.partnerRate??0)-(tech?.consoleOwner?tech.channelRate:0)))
 return rows
}
// Round cumulative shares once. Successive partial refunds must exactly exhaust the original fee.
export function reversed(amount:number,units:number,total:number){
 return total?Number(BigInt(amount)*BigInt(units)/BigInt(total)):0
}
export function reversalRows(r:SalesRecord,previous:number,count:number){
 return (r.allocations??[]).map(a=>({...a,amount:reversed(a.amount,previous+count,r.grossUnits)-reversed(a.amount,previous,r.grossUnits)})).filter(a=>a.amount>0)
}
