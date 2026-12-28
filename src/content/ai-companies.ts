/**
 * AI 公司内容与生成（DECISION-M3-P0-AI-003 §2）。
 *
 * 规则：
 *   - 入场年、画像、城市来自 `ai-companies.json`，不得在代码里散落。
 *   - 画像只决定起始现金/团队/品牌/预算上限，不进入销量、质量、现金结算。
 *   - 生成是纯函数：同 (specs, dayIndex) 必得同一结果；重复入场按 id 幂等。
 */
import aiCompaniesRaw from './ai-companies.json'
import {industry} from './industry-reference'
import { TUNING } from '@content/tuning'
import { createNewCompany, type Company } from '@domain/entities/company'
import type { Employee } from '@domain/entities/employee'
import type { EmployeeRole } from '@domain/enums'
import type { CompanyPersona } from '@domain/enums'
import { citySalaryMultiplier } from '@content/queries'
import { gregorianToDayIndex } from '@domain/value-objects/day-index'

export interface AiCompanySpec {
  id: string
  name: string
  persona: CompanyPersona
  cityId: string
  entryYear: number
  industryRef?:string
  marketId?:string
}

export const AI_COMPANIES: readonly AiCompanySpec[] = aiCompaniesRaw as AiCompanySpec[]
export const R03_AI_COMPANIES: readonly AiCompanySpec[] = industry.companySpecs as AiCompanySpec[]

/** 1970-01-01 的 dayIndex 0；入场日固定在当年 1 月 1 日，避免月内抖动 */
export function entryDayIndex(spec: AiCompanySpec): number {
  return gregorianToDayIndex(spec.entryYear, 1, 1)
}

export function aiCompanyId(spec: AiCompanySpec): string {
  return `ai-${spec.id}`
}

/** 生成一家 AI 公司（不含员工/项目，二者由后续批次接入） */
export function createAiCompany(spec: AiCompanySpec, dayIndex: number): Company {
  const profile = TUNING.ai.persona[spec.persona]
  const monthlySalary = TUNING.employee.defaultStartingSalaryCents * citySalaryMultiplier(spec.cityId)
  const monthlyFixed = Math.round(profile.teamSize * monthlySalary + TUNING.company.baseMonthlyRentCents)
  const company = createNewCompany({
    id: aiCompanyId(spec),
    name: spec.name,
    cityId: spec.cityId,
    foundingDay: dayIndex,
    ...(spec.marketId?{startingMarketId:spec.marketId}:{}),
    cashCents: profile.startingCashCents,
    brand: profile.brand,
    monthlyFixedExpenseCents: monthlyFixed,
  })
  return {
    ...company,
    isPlayer: false,
    ...(spec.industryRef?{industryRef:spec.industryRef}:{}),
    persona: spec.persona,
    managementCapacity: profile.teamSize + 2,
    growthStage:
      spec.persona === 'indie' ? 'startup' : spec.persona === 'genre_specialist' ? 'small_studio' : 'mid_publisher',
  }
}

/**
 * 把「今日应入场」的公司并入现有列表。
 * 幂等：已存在同 id 的公司不重复生成；返回顺序按 spec 原序（保证确定性）。
 */
export function seedDueAiCompanies(
  companies: readonly Company[],
  dayIndex: number,
  specs: readonly AiCompanySpec[] = AI_COMPANIES,
): { companies: Company[]; seeded: Company[] } {
  const existing = new Set(companies.map((c) => c.id))
  const seeded: Company[] = []
  for (const spec of specs) {
    const due = entryDayIndex(spec) <= dayIndex
    if (!due) continue
    const id = aiCompanyId(spec)
    if (existing.has(id)) continue
    const company = createAiCompany(spec, dayIndex)
    seeded.push(company)
    existing.add(id)
  }
  if (seeded.length === 0) return { companies: [...companies], seeded }
  return { companies: [...companies, ...seeded], seeded }
}


const AI_ROLES: readonly EmployeeRole[] = ['designer', 'programmer', 'artist', 'qa', 'producer']

/**
 * AI 初始团队：按画像人数生成，角色轮转，技能 3。
 * 这些员工是真实实体，与玩家共用项目工作量与薪资结算，不做额外加成。
 */
export function createAiStaff(company: Company, spec: AiCompanySpec, dayIndex: number): Employee[] {
  const profile = TUNING.ai.persona[spec.persona]
  const salary = Math.round(
    TUNING.employee.defaultStartingSalaryCents * citySalaryMultiplier(company.cityId),
  )
  return Array.from({ length: profile.teamSize }, (_, index) => {
    const role = AI_ROLES[index % AI_ROLES.length]!
    return {
      id: `ai-emp-${company.id}-${index + 1}`,
      companyId: company.id,
      name: `${company.name} 员工 ${index + 1}`,
      role,
      primarySkill: role === 'artist' ? 'graphics' : role === 'programmer' ? 'systems' : 'gameplay',
      skillLevel: 3,
      salaryMonthlyCents: salary,
      contractStartDay: dayIndex,
      contractEndDay: null,
      morale: TUNING.employee.moraleBaseline,
      fatigue: 0,
      experience: 0,
      status: 'hired',
      hireDay: dayIndex,
      version: 1,
      createdAt: dayIndex,
      updatedAt: dayIndex,
    }
  })
}

/** 按公司 id 反查内容 spec（公司 id 规则 `ai-<spec.id>`） */
export function findAiSpec(companyId: string, specs:readonly AiCompanySpec[]=AI_COMPANIES): AiCompanySpec | undefined {
  return specs.find((spec) => aiCompanyId(spec) === companyId)
}
