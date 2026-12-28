import type { Company } from '@domain/entities/company'
import type { Employee } from '@domain/entities/employee'
import type { Product } from '@domain/entities/product'
import {staffForBusiness} from './organization'

export const launchWindow=90
export const seatsPerEmployee=3
export function studioWork(c:Company,people:Employee[],games:Product[],day:number) {
  const staff=people.filter(e=>e.companyId===c.id&&e.status==='hired')
  const engineStaff=staffForBusiness(c,people,'engine')
  const creative=staffForBusiness(c,people,'game')
  const installed=c.engineLab?.deals.filter(d=>d.integration && d.until>day).length??0
  const capacity=engineStaff.length*seatsPerEmployee
  const free=Math.max(0,capacity-installed)
  const recent=games.filter(p=>p.companyId===c.id&&p.status==='active'&&p.lifecycleStage!=='retired'&&
    p.launchDay<=day&&day-p.launchDay<launchWindow)
  const skills=engineStaff.reduce((s,e)=>s+Math.min(5,e.skillLevel),0)/Math.max(1,engineStaff.length)
  const hands=c.organization?creative.length:free/seatsPerEmployee
  const boost=c.studioEstablished? (Math.min(1,hands)+.6*Math.min(1,Math.max(0,hands-1))+
    .3*Math.min(2,Math.max(0,hands-2)))*(1.7+.16*skills):0
  return {staff,engineStaff,creative,installed,capacity,free,recent,boost,skills}
}
export function integrationValue(c:Company,skills:number) {
  return Math.round((c.persona==='indie'?320000:c.persona==='genre_specialist'?530000:650000)*(.8+skills*.08))
}
