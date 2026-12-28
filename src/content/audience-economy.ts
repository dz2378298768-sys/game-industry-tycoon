import type { DemandScopeInput } from '@simulation/services/demand-pool'
import { MARKET_PROFILE,SEGMENT_PROFILE } from './market-inputs'
import { getPlatformType } from './c1-content'
import { yearOfDay } from './queries'

export const payPerPlay=(platform:string)=>['arcade','pinball'].includes(getPlatformType(platform)??'')
export const tradeUnit=(platform:string)=>payPerPlay(platform)?'局':'份'
const purchasingPower:Record<string,number>={north_america:1,western_europe:.96,japan:1.04,east_asia:.81,south_america:.7,rest_of_world:.78}
const appetite:Record<string,number>={arcade_enthusiasts:1,home_players:1.12,pc_gamers:1.16,mobile_gamers:.72,online_gamers:1.02,casual_players:.76}
// A cohort is a ceiling shared with the device base, never additive reach.
export function audienceProfile(s:DemandScopeInput,day:number){
  const m=MARKET_PROFILE[s.marketId],g=SEGMENT_PROFILE[s.segmentId]
  const years=m?yearOfDay(day)-m.launchYear:0
  const residents=m&&years>=0?Math.round(m.populationMillions*1e6*Math.pow(1.006,Math.min(65,years))):0
  const interested=residents*(g?.audienceShare??0)*Math.min(3,1+Math.max(0,years)*.04)
  const devices=s.installBaseUnits*s.marketShare*s.segmentShare
  const base=Math.floor(Math.min(devices,interested))
  const power=purchasingPower[s.marketId]??.85
  const interest=appetite[s.segmentId]??1
  const visits=payPerPlay(s.platformId)
  // A small publisher reaches more people as a platform grows, but does not own its whole storefront.
  const visibility=Math.min(1,Math.sqrt((visits?18000:65000)/Math.max(1,base)))
  return {residents,base,power,interest,visits,visibility,active:base*s.activityRate}
}

// The two groups split one audience. A price premium mainly loses the price-conscious share.
export function purchaseMix(power:number,interest:number,fit:number,quality:number,premium:number,tolerance:number){
  const enthusiasts=Math.max(.12,Math.min(.76,.28+(power-1)*.5+(interest-1)*.6+(fit-.5)*.42))
  const careful=Math.exp(-3.4*Math.max(0,premium-tolerance*.38))
  const committed=Math.exp(-1.65*Math.max(0,premium-tolerance*1.18))
  const satisfaction=Math.max(.65,Math.min(1.16,.99+(quality-.65)*.6+(fit-.55)*.22))
  return (enthusiasts*committed+(1-enthusiasts)*careful)*satisfaction
}

export function remainingDemand(profile:ReturnType<typeof audienceProfile>,owned:number){
  return profile.visits?profile.base:Math.max(0,profile.base-owned)
}
