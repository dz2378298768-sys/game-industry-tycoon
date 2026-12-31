import { TUNING } from '@content/tuning'
import type { DevelopmentPlan, Project } from '@domain/entities/project'
import { qaWorkForProduction } from './phase-rules'
import { advanceProjectWork, allProductionDisciplinesCompleteAtLeast, completionRatio, founderWorkPerDay, PRODUCTION_DISCIPLINES } from './project-progress'
import { computeFinalQualityScore, computeInitialDefectLevel, growQualityEstimate } from './qa-quality'
import type { QualityProfile } from '@domain/value-objects'

// Count progress, not idle assigned hours or duplicate work on larger scopes.
export function craftWork(plan:Pick<DevelopmentPlan,'productionWork'>,remaining:DevelopmentPlan['productionWork'],daily:DevelopmentPlan['productionWork']){
  const t=TUNING.project
  const credit=(k:keyof DevelopmentPlan['productionWork'])=>Math.min(remaining[k],daily[k])*Math.round(t.workPerMillionBudget[k]*t.founderBaseWorkloadScale)/Math.max(1,plan.productionWork[k])
  return {design:credit('design'),programming:credit('programming'),art:credit('art')}
}

function simulateSoloProduction(productionWork: DevelopmentPlan['productionWork'], qualityEstimate: QualityProfile,plan?:DevelopmentPlan) {
  const work = { ...productionWork, qa: 0 }
  let project = {
    founderLed: true, phase: 'PRODUCTION' as const,
    workTotalByDiscipline: work, workRemainingByDiscipline: work, qualityEstimate,
  }
  let days = 0
  while (!allProductionDisciplinesCompleteAtLeast(project, TUNING.project.productionCompletionThreshold)) {
    const daily = founderWorkPerDay(project)
    const contribution=plan?.size?craftWork(plan,project.workRemainingByDiscipline,daily):daily
    project = advanceProjectWork(project, daily, PRODUCTION_DISCIPLINES)
    project = { ...project, qualityEstimate: growQualityEstimate(project, contribution) }
    days++
  }
  return { days, project }
}

export function quoteDevelopment(workloadMultiplier: number,scope?:ReturnType<typeof import("@content/production-scope").scopeFor>): DevelopmentPlan {
  const tuning = TUNING.project
  const scaled = (base: number,index:number) => Math.ceil(Math.round(base * tuning.founderBaseWorkloadScale) * (scope?.factors[index]??workloadMultiplier))
  const productionWork = {
    design: scaled(tuning.workPerMillionBudget.design,0),
    programming: scaled(tuning.workPerMillionBudget.programming,1),
    art: scaled(tuning.workPerMillionBudget.art,2),
  }
  const totalWork = productionWork.design + productionWork.programming + productionWork.art
  const productionDays = Math.ceil(totalWork * tuning.productionCompletionThreshold / tuning.founderDailyWorkPoints)
  const testingDays = Math.ceil(qaWorkForProduction(totalWork) / tuning.founderDailyWorkPoints)
  return {
    ...(scope?{size:scope.size,extensions:scope.ids}:{}),
    productionWork,
    productionCostCents: productionDays * tuning.founderDailyExpenseCents,
    testingCostCents: testingDays * tuning.founderDailyExpenseCents,
    estimatedDays: simulateSoloProduction(productionWork, { gameplay: 60, technical: 60, content: 60, art: 60, innovation: 60 }).days + testingDays,
  }
}

export function estimateSoloReleaseQuality(plan: DevelopmentPlan, targets: QualityProfile): number {
  const { project } = simulateSoloProduction(plan.productionWork, targets,plan)
  const defectsAfterTesting = Math.round(computeInitialDefectLevel(project) * (1 - TUNING.qa.repairRatio))
  return computeFinalQualityScore(defectsAfterTesting)
}

export function developmentBaselineCents(plan: DevelopmentPlan): number {
  return plan.productionCostCents + plan.testingCostCents
}

export function developmentCostAccrued(project: Project, plan: DevelopmentPlan): number {
  if (project.phase === 'PRODUCTION') {
    const target = TUNING.project.productionCompletionThreshold
    const total = PRODUCTION_DISCIPLINES.reduce((work, discipline) => work + plan.productionWork[discipline], 0)
    const completed = PRODUCTION_DISCIPLINES.reduce((work, discipline) => (
      work + plan.productionWork[discipline] * Math.min(target, completionRatio(project, discipline))
    ), 0)
    const paid=project.decisionEvent?.prepaid??0
    return paid+Math.round((plan.productionCostCents-paid) * completed / (target * total))
  }
  if (project.phase === 'QA') {
    return plan.productionCostCents + Math.round(plan.testingCostCents * completionRatio(project, 'qa'))
  }
  return project.phase === 'READY_TO_LAUNCH' ? developmentBaselineCents(plan) : 0
}
