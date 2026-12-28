import { describe, it, expect } from 'vitest'
import { formatDay } from '@i18n'
import { gregorianToDayIndex, dayIndexToGregorian } from '@domain/value-objects/day-index'

describe('formatDay 与游戏世界共用 1970 年起点', () => {
  it.each([
    [0, '1970-01-01'],
    [1, '1970-01-02'],
    [31, '1970-02-01'],
    [365, '1971-01-01'],
  ])('显示 Day %i 为 %s', (day, date) => {
    expect(formatDay(day)).toBe(`${date} (Day ${day})`)
  })

  it('支持闰日', () => {
    const day = gregorianToDayIndex(1972, 2, 29)
    expect(dayIndexToGregorian(day).isLeapYear).toBe(true)
    expect(formatDay(day)).toBe(`1972-02-29 (Day ${day})`)
  })
})
