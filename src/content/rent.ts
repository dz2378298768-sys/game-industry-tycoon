import type { Company } from '@domain/entities/company'
import { TUNING } from './tuning'
import { cityRentMultiplier } from './queries'
import {organizationMonthlyCost} from './organization'

// Legacy companies without an explicit solo phase keep their original lease.
export function monthlyRent(c: Company) {
  const starter = c.isPlayer && c.studioEstablished !== undefined && c.openingScenario !== 'rescue' && c.officeLevel === 1
  const share = starter ? (c.studioEstablished ? 0.5 : 0.25) : 1
  return Math.round(TUNING.company.baseMonthlyRentCents * cityRentMultiplier(c.cityId) *
    Math.max(1,c.officeLevel || 1) * share)+organizationMonthlyCost(c)
}
