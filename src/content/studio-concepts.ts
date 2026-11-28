import type { StudioConcept } from '@domain/entities/studio-concept'
import type { BlueprintDiscipline } from '@domain/entities/product-blueprint'

const PROTOTYPES = { fighting: 'duel', shooter: 'shooter', puzzle: 'puzzle' } as const

export function prototypeForGenre(genre: string) {
  return PROTOTYPES[genre as keyof typeof PROTOTYPES]
}

export function conceptRequirements(concept: StudioConcept, platform: string, research: Record<string, number>, day: number): string[] {
  const requirements: string[] = []
  if (concept.scope === 'bespoke' && (research.spriteTools ?? Infinity) > day) requirements.push('editor.requires.sprite')
  if (concept.soundtrack === 'adaptive' && (research.soundTools ?? Infinity) > day) requirements.push('editor.requires.sound')
  if (concept.soundtrack === 'adaptive' && ['arcade_pre_1975', 'arcade', 'PLT-ARCADE'].includes(platform)) requirements.push('editor.requires.platform')
  return requirements
}

/** C §4.3：高级 2 维解锁派生。核心 4 维无条件可定稿；cityId 不在此入参。 */
export function conceptUnlockState(
  concept: StudioConcept,
  ctx: {
    researchCompletionDays: Record<string, number>
    products: Array<{ companyId: string; status: 'active' | 'retired' }>
    companyId: string
    currentDayIndex: number
    platform: string
  },
): { canFinalize: boolean; conditions: string[] } {
  const baseConditions = conceptRequirements(concept, ctx.platform, ctx.researchCompletionDays, ctx.currentDayIndex)
  const hasAdvancedOption = concept.scope === 'bespoke' || concept.soundtrack === 'adaptive'
  const hasCompletedProduct = ctx.products.some(
    (product) => product.companyId === ctx.companyId && (product.status === 'active' || product.status === 'retired'),
  )
  const productCountConditions = hasAdvancedOption && !hasCompletedProduct ? ['editor.requires.product'] : []
  const conditions = [...baseConditions, ...productCountConditions]
  return { canFinalize: conditions.length === 0, conditions }
}

export function conceptWork(concept: StudioConcept): Record<BlueprintDiscipline, number> {
  return {
    design: concept.loop === 'pressure' ? 5 : 0,
    code: (concept.effects === 'impact' ? 9 : 0) + (concept.soundtrack === 'adaptive' ? 5 : 0),
    art: (concept.art === 'silhouette' ? 3 : 0) + (concept.scope === 'bespoke' ? 18 : 0),
    audio: (concept.music === 'melody' ? 4 : 0) + (concept.soundtrack === 'adaptive' ? 12 : 0),
    qa: (concept.loop === 'pressure' ? 4 : 0) + (concept.effects === 'impact' ? 7 : 0) + (concept.scope === 'bespoke' ? 5 : 0),
  }
}
