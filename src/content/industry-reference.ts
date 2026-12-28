import raw from './industry-reference.json'
import {dayIndexToGregorian,gregorianToDayIndex,daysInMonth} from '@domain/value-objects/day-index'
import {OPENING_DAY} from './opening-scenarios'

export const industry=raw
export const INDUSTRY_VERSION='R03' as const

export const industryEntity=(ref:string)=>industry.entities.find(e=>e.id===ref)
export const industryFirm=(ref:string)=>industry.opening.firms.find(e=>e.ref===ref)
export const industryWork=(ref:string)=>industry.opening.works.find(e=>e.ref===ref)
export const industrySource=(ref:string)=>industry.sources.find(e=>e.id===ref)
export const industryLabel=(ref:string)=>industryFirm(ref)?.label??industryEntity(ref)?.label??industryWork(ref)?.title??ref

// A bare year/month identifies a period, not a known occurrence at its start.
// Show the record when that period has finished. The R03 opening snapshot was
// specifically verified for 1980-01-01 and is available on that day.
export function periodKnownBy(value:string|null,day:number):boolean {
  if(!value)return false
  const [year,month,date]=value.split('-').map(Number)
  if(!year||year<1970)return false
  if(!month)return day>=gregorianToDayIndex(year+1,1,1)
  if(month<1||month>12)return false
  if(date)return day>=gregorianToDayIndex(year,month,date)
  return day>gregorianToDayIndex(year,month,daysInMonth(year,month))
}
export function referenceDevices(bucket:string,day:number,marketId?:string){
  const regions:Record<string,string[]>={north_america:['美国','美国市场','US'],japan:['日本','JP'],western_europe:['欧洲','英国','EU','UK'],east_asia:['KR','CN']}
  return industry.devices.filter(d=>d.bucket===bucket&&periodKnownBy(d.fromDate,day)&&(!marketId||!d.region||(regions[marketId]??[]).includes(d.region)))
}
// Research-only lifetime cohorts are intentionally separate from the dated feed.
export const historicalPlatformCode=(code:string)=>industry.platformMap.find(row=>row.source_code===code)
export const referenceCohorts=(dimension:string,label:string)=>industry.cohorts.filter(row=>row.dimension===dimension&&row.label===label)
export function historyAvailable(day:number){
  const year=dayIndexToGregorian(day).year
  const historical=industry.entities.filter(e=>typeof e.payload.launch_date==='string'?periodKnownBy(e.payload.launch_date,day):e.source_year<year)
  return {
    opening:day>=OPENING_DAY?industry.opening:undefined,
    entities:historical,
    events:industry.events.filter(e=>periodKnownBy(e.date_ref,day)),
    observations:industry.observations.filter(o=>periodKnownBy(o.as_of,day)),
    annual:industry.annual.filter(a=>a.year<year)
  }
}
