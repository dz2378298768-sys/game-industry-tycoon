import { gregorianToDayIndex } from '@domain/value-objects/day-index'

export const OPENING_YEAR = 1980
export const OPENING_DAY = gregorianToDayIndex(OPENING_YEAR,1,1)

export const OPENING_SCENARIOS = ['founder', 'rescue', 'competition', 'free'] as const
export type OpeningScenario = (typeof OPENING_SCENARIOS)[number]

export const RESCUE_STARTING_CASH_CENTS = 350_000
export const TUTORIAL_CASH_RESERVE_CENTS = 600_000
