import { describe, expect, it } from 'vitest'
import { THEMES, THEME_AFFINITY_AVERSION, THEME_AFFINITY_NEUTRAL, THEME_AFFINITY_STRONG, findTheme, themeSegmentAffinity, validateThemesCatalog } from '../themes'

const segmentIds = ['arcade_enthusiasts', 'home_players', 'pc_gamers', 'casual_players', 'online_gamers', 'mobile_gamers'] as const

const expectedThemes = [
  ['sci_fi', [0.6, 0.55, 0.6, 0.3], 1978, { art: 1.3 }, ['pc_gamers', 'home_players'], ['casual_players']],
  ['fantasy', [0.55, 0.6, 0.85, 0.25], 1978, { art: 1.3, story: 1.2 }, ['home_players', 'pc_gamers'], ['arcade_enthusiasts']],
  ['horror', [0.75, 0.6, 0.7, 0.1], 1980, { audio: 1.4 }, ['pc_gamers', 'arcade_enthusiasts'], ['casual_players']],
  ['historical', [0.4, 0.7, 0.8, 0.25], 1980, { story: 1.3, systems: 1.2 }, ['pc_gamers', 'home_players'], ['arcade_enthusiasts']],
  ['crime', [0.7, 0.6, 0.85, 0.2], 1982, { story: 1.3 }, ['pc_gamers', 'online_gamers'], ['casual_players']],
  ['military', [0.75, 0.75, 0.55, 0.6], 1982, { systems: 1.3 }, ['pc_gamers', 'online_gamers'], ['home_players']],
  ['slice_of_life', [0.3, 0.25, 0.75, 0.45], 1985, { story: 1.1, art: 1.1 }, ['mobile_gamers', 'casual_players'], ['arcade_enthusiasts']],
  ['post_apocalyptic', [0.65, 0.65, 0.65, 0.2], 1985, { art: 1.4 }, ['home_players', 'pc_gamers'], ['casual_players']],
  ['mythology', [0.6, 0.55, 0.85, 0.2], 1988, { art: 1.2, story: 1.3 }, ['pc_gamers', 'mobile_gamers'], ['arcade_enthusiasts']],
  ['fairy_tale', [0.45, 0.25, 0.7, 0.35], 1990, { art: 1.4, story: 0.9, systems: 0.9, audio: 0.9 }, ['mobile_gamers', 'casual_players'], ['online_gamers']],
  ['sports_drama', [0.85, 0.5, 0.55, 0.65], 1983, { systems: 1.1, story: 1.1 }, ['online_gamers', 'home_players'], ['pc_gamers']],
  ['urban', [0.55, 0.35, 0.65, 0.35], 1985, { story: 1.2 }, ['pc_gamers', 'mobile_gamers'], ['home_players']],
  ['extreme_sports', [0.95, 0.55, 0.15, 0.5], 1986, { art: 1.2, audio: 1.2 }, ['arcade_enthusiasts', 'online_gamers'], ['home_players']],
  ['comedy', [0.65, 0.2, 0.3, 0.45], 1980, { art: 1.1 }, ['casual_players', 'mobile_gamers'], ['pc_gamers']],
  ['fighting_culture', [0.9, 0.8, 0.3, 0.65], 1985, { art: 1.1 }, ['arcade_enthusiasts', 'home_players'], ['casual_players']],
  ['mecha', [0.85, 0.7, 0.55, 0.4], 1988, { art: 1.4, systems: 1.2 }, ['home_players', 'arcade_enthusiasts'], ['mobile_gamers']],
  ['frontier', [0.4, 0.65, 0.6, 0.45], 1981, { art: 1.2, systems: 1.2 }, ['pc_gamers', 'home_players'], ['mobile_gamers']],
  ['medical', [0.45, 0.7, 0.7, 0.2], 1989, { systems: 1.3, story: 1.1 }, ['pc_gamers', 'home_players'], ['arcade_enthusiasts']],
  ['space_opera', [0.65, 0.6, 0.75, 0.25], 1979, { art: 1.4, systems: 1.1 }, ['home_players', 'pc_gamers'], ['mobile_gamers']],
  ['variety', [0.85, 0.15, 0.25, 0.85], 1988, { art: 1.1 }, ['casual_players', 'mobile_gamers'], ['pc_gamers']],
] as const

describe('theme catalog and affinity', () => {
  it('locks every theme vector, era metadata, cost bias, and segment assignment', () => {
    expect(THEMES).toHaveLength(20)
    expect(THEMES.map((theme) => [
      theme.id, [theme.vector.P, theme.vector.M, theme.vector.N, theme.vector.S], theme.earliestYear,
      theme.costBias, theme.strongAffinity, theme.aversion,
    ])).toEqual(expectedThemes)
    expect(findTheme('sci_fi')).toBe(THEMES.find((theme) => theme.id === 'sci_fi'))
    expect(findTheme('not-a-theme')).toBeUndefined()
  })

  it('validates catalog values and duplicate affinity entries', () => {
    expect(() => validateThemesCatalog()).not.toThrow()
    for (const theme of THEMES) {
      expect(theme.strongAffinity).toHaveLength(2)
      expect(new Set(theme.strongAffinity).size).toBe(2)
      expect(theme.aversion).toHaveLength(1)
      expect(new Set(theme.aversion).size).toBe(1)
      expect(theme.strongAffinity).not.toContain(theme.aversion[0])
    }
  })

  it('locks all affinity coefficients as literal factors and treats unknown IDs neutrally', () => {
    expect(THEME_AFFINITY_STRONG).toBe(1.25)
    expect(THEME_AFFINITY_AVERSION).toBe(0.8)
    expect(THEME_AFFINITY_NEUTRAL).toBe(1)
    for (const [id, , , , strong, aversion] of expectedThemes) {
      expect(themeSegmentAffinity(id, strong[0])).toBe(1.25)
      expect(themeSegmentAffinity(id, strong[1])).toBe(1.25)
      expect(themeSegmentAffinity(id, aversion[0])).toBe(0.8)
      for (const segmentId of segmentIds) {
        const expected = (strong as readonly string[]).includes(segmentId) ? 1.25
          : (aversion as readonly string[]).includes(segmentId) ? 0.8 : 1
        expect(themeSegmentAffinity(id, segmentId)).toBe(expected)
      }
      expect(themeSegmentAffinity(id, 'not-a-segment')).toBe(1)
    }
    expect(themeSegmentAffinity('not-a-theme', 'pc_gamers')).toBe(1)
  })
})
