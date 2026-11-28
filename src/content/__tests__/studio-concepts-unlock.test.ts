import { describe, expect, it } from 'vitest'
import { conceptUnlockState } from '@content/studio-concepts'
import { DEFAULT_CONCEPT, type StudioConcept } from '@domain/entities/studio-concept'

const ctx = {
  researchCompletionDays: {},
  products: [] as Array<{ companyId: string; status: 'active' | 'retired' }>,
  companyId: 'c1',
  currentDayIndex: 0,
  platform: 'arcade_pre_1975',
}

describe('studio concept unlock derivation (C §4)', () => {
  it('three derivation paths gate scope and soundtrack finalization', () => {
    const bespoke: StudioConcept = { ...DEFAULT_CONCEPT, scope: 'bespoke' }
    const adaptive: StudioConcept = { ...DEFAULT_CONCEPT, soundtrack: 'adaptive' }

    const noResearch = conceptUnlockState(bespoke, ctx)
    expect(noResearch.canFinalize).toBe(false)
    expect(noResearch.conditions).toContain('editor.requires.sprite')
    expect(noResearch.conditions).toContain('editor.requires.product')
    expect(noResearch.conditions).not.toContain('editor.requires.sound')
    expect(noResearch.conditions).not.toContain('editor.requires.platform')
    expect(Object.keys(ctx)).not.toContain('cityId')
    expect(Object.keys(ctx)).not.toContain('technologyCapacity')

    const spriteOnly = conceptUnlockState(bespoke, {
      ...ctx,
      researchCompletionDays: { spriteTools: 0 },
      products: [{ companyId: 'c1', status: 'active' }],
    })
    expect(spriteOnly).toEqual({ canFinalize: true, conditions: [] })

    const adaptiveArcade = conceptUnlockState(adaptive, {
      ...ctx,
      researchCompletionDays: { soundTools: 0 },
      products: [{ companyId: 'c1', status: 'retired' }],
    })
    expect(adaptiveArcade.canFinalize).toBe(false)
    expect(adaptiveArcade.conditions).toContain('editor.requires.platform')

    const adaptivePc = conceptUnlockState(adaptive, {
      ...ctx,
      platform: 'pc_pre_ibm',
      researchCompletionDays: { soundTools: 0 },
      products: [{ companyId: 'c1', status: 'active' }],
    })
    expect(adaptivePc).toEqual({ canFinalize: true, conditions: [] })
  })

  it('product count zero blocks advanced finalization while core four stay open', () => {
    const coreFour: StudioConcept = { ...DEFAULT_CONCEPT, loop: 'pressure', art: 'silhouette', music: 'melody', effects: 'impact' }
    expect(conceptUnlockState(coreFour, ctx)).toEqual({ canFinalize: true, conditions: [] })

    const advanced = { ...coreFour, scope: 'bespoke' as const, soundtrack: 'adaptive' as const }
    const blocked = conceptUnlockState(advanced, {
      ...ctx,
      platform: 'pc_pre_ibm',
      researchCompletionDays: { spriteTools: 0, soundTools: 0 },
    })
    expect(blocked.canFinalize).toBe(false)
    expect(blocked.conditions).toEqual(['editor.requires.product'])

    const otherCompanyOnly = conceptUnlockState(advanced, {
      ...ctx,
      platform: 'pc_pre_ibm',
      researchCompletionDays: { spriteTools: 0, soundTools: 0 },
      products: [{ companyId: 'other', status: 'active' }],
    })
    expect(otherCompanyOnly.conditions).toContain('editor.requires.product')
  })
})
