import {industry,industryLabel,historyAvailable} from './industry-reference'
import {dayIndexToGregorian} from '@domain/value-objects/day-index'
import {deviceTargets,supportedCapabilities} from './platform-tech'
import type {Company} from '@domain/entities/company'
import type {Product} from '@domain/entities/product'

export function eraReview(day:number,c:Company,companies:Company[],products:Product[]){
 const year=dayIndexToGregorian(day).year
 const facts=historyAvailable(day)
 const devices=deviceTargets(day,c.startingMarketId,c)
 const studio=companies.find(f=>f.industryRef&&f.foundingDay<=day&&f.status==='active'&&industry.opening.firms.some(x=>x.ref===f.industryRef))
 const works=products.filter(p=>p.launchDay<=day&&p.technicalPlan&&(p.companyId===c.id||p.technicalPlan?.engine.seller===c.id||p.technicalPlan?.consoleOwner===c.id))
 const latest=works.at(-1)
 const dated=new Map(industry.devices.map(x=>[x.ref,x.fromDate??'']))
 const device=devices.find(d=>d.id===latest?.technicalPlan?.deviceId)??devices.find(d=>d.maker===c.id)??devices.filter(d=>dated.has(d.ref)).sort((a,b)=>(dated.get(b.ref)??"").localeCompare(dated.get(a.ref)??""))[0]??devices[0]
 const capability=device?supportedCapabilities(device).at(-1):undefined
 const baseline=industry.devices.find(d=>d.ref===device?.ref)
 return {year,future:year>2026,firm:studio?.name,source:studio?.industryRef?industryLabel(studio.industryRef):undefined,
  annotations:facts.events.length,yearbook:facts.annual.reduce((a,x)=>Math.max(a,x.year),0),
  device:device?.label,since:baseline?.fromDate,tech:capability?.tech,condition:capability?.feature,
  latest:latest?.name,engine:latest?.technicalPlan?.engine.label,shipped:works.length}
}
