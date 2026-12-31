import type { CancellationReason, Discipline, ProjectPhase } from '@domain/enums'
import type { Employee } from '@domain/entities/employee'
import type { Employment } from '@domain/entities/personnel'
import type { Company } from '@domain/entities/company'
import type { Project } from '@domain/entities/project'
import type { WorldState } from '@simulation/services/world-state'
import type { DomainEvent } from '@domain/events'
import type { FinanceService } from '@simulation/services/finance-service'
import type { MarketSimulationService } from '@simulation/services/market-simulation-service'
import type { RefundService } from '@simulation/services/refund-service'
import type { ProductPricingService } from '@simulation/services/product-pricing-service'
import type { MarketingService } from '@simulation/services/marketing-service'
import type { ContractService } from '@simulation/services/contract-service'
import { settleMonthlySalaries } from '@simulation/services/personnel-settlement'
import { cancelEffectiveMonthFor } from '@domain/value-objects/personnel-salary'
import { uuid } from '@domain/types'
import {
  budgetExhaustedEventKey,
  createBudgetExhaustedEvent,
  createPauseTimeoutCancelledEvent,
  createCompanyBankruptedEvent,
  createCompanyRecoveredEvent,
  createCompanyDissolvedEvent,
  createCompanyRestructuringExtendedEvent,
  createCompanyWinddownStartedEvent,
} from '@domain/events'
import { TUNING } from '@content/tuning'
import { dayIndexToGregorian } from '@domain/value-objects/day-index'
import { computeSalaryAllocations } from '@domain/entities/project-cost-allocation'
import { recomputeRemaining } from '@domain/value-objects/project-budget'
import {
  advanceProjectWork,
  allowedDisciplinesForPhase,
  allProductionDisciplinesCompleteAtLeast,
  founderWorkPerDay,
  isQaComplete,
} from '@simulation/systems/project-progress'
import {
  baseEffectiveWorkPerDay,
  clamp,
  roleToDiscipline,
  round2,
} from '@simulation/systems/work-systems'
import {
  isTerminalProjectPhase,
  PAUSE_TIMEOUT_DAYS,
  transitionProject,
} from '@simulation/systems/phase-rules'
import { growQualityEstimate } from '@simulation/systems/qa-quality'
import { craftWork, developmentCostAccrued } from '@simulation/systems/development-plan'
import { monthlyRent } from '@content/rent'

export interface DailySchedulerDeps {
  finance: FinanceService
  /** 销售阶段（M2-B）；未注入时跳过，保持 M1 行为不变 */
  sales?: MarketSimulationService
  /** 退款阶段（M2-C）；未注入时跳过到期兑现，保持 M2-A/B 行为不变 */
  refunds?: RefundService
  /** 生命周期阶段（M2-D）；未注入时阶段不推进，保持既有行为不变 */
  pricing?: ProductPricingService
  /** 营销投放（M2-F）；未注入时跳过 */
  marketing?: MarketingService
  /** 发行合同（M2-F）；未注入时跳过结算 */
  contracts?: ContractService
  /**
   * CODE-06：人事每日 tick（§8.2；ORD-01 人事变更加于月度结算之前）。
   * 未注入时跳过（旧夹具/直连调度器测试行为不变）。
   */
  personnelTick?: (state: WorldState, dayIndex: number) => WorldState
}


/**
 * DailyScheduler —— 唯一每日调度实现。
 *
 * GameWorld 只负责推进 GameCalendar 并调用本类，不得再复制一套
 * 项目工作量、员工状态或阶段推进公式。
 *
 * 幂等：同一天重复调用不会重复扣工作量、重复更新士气/疲劳或重复结算财务。
 */
export class DailyScheduler {
  private deps: DailySchedulerDeps

  constructor(deps: DailySchedulerDeps) {
    this.deps = deps
  }

  executeDay(world: WorldState, dayIndex: number): WorldState {
    // 同一天只执行一次（含 Day 0）
    if (world.currentDayIndex === dayIndex) return world

    let state: WorldState = { ...world, currentDayIndex: dayIndex }
    // 先累计暂停天数/触发超时取消，再推进研发：被取消的项目当日即不再产出
    state = this.applyPauseTimeout(state, dayIndex)
    // 销售阶段先于研发（08/04 Phase 4 → Phase 5）：当日研发完成上市的产品最早 D+1 销售
    if (this.deps.sales !== undefined) {
      state = this.deps.sales.simulateDailySales(state, dayIndex)
    }
    // 生命周期阶段只改 Product 元数据（DESIGN-M2-001-D §6.3），不碰批次/流水，故不破坏退款相邻性
    if (this.deps.pricing !== undefined) {
      state = this.deps.pricing.advanceLifecycles(state, dayIndex)
    }
    // 退款到期兑现紧随销售之后（DESIGN-M2-001-C §10.10.2）：保证当日 sales 已落账再判 remaining
    if (this.deps.refunds !== undefined) {
      state = this.deps.refunds.processDueRefunds(state, dayIndex).world
    }
    // 营销与合同在退款之后（DESIGN-M2-001-F §8）：分成基数含当日退款冲减
    if (this.deps.marketing !== undefined) {
      state = this.deps.marketing.tick(state, dayIndex).world
    }
    if (this.deps.contracts !== undefined) {
      state = this.deps.contracts.settle(state, dayIndex).world
    }
    state = this.applyProjectWork(state, dayIndex)
    state = this.applyEmployeeDailyUpdate(state, dayIndex)
    // CODE-06（ORD-01）：人事变更先于月度薪资结算——士气递推/离职判定/试用期/退休每日推进
    if (this.deps.personnelTick !== undefined) {
      state = this.deps.personnelTick(state, dayIndex)
    }
    state = this.applyMonthlySettlement(state, dayIndex)
    state = this.applyLoanPayments(state, dayIndex)
    // 预算耗尽在当日所有工资分摊/合同付款/直接支出入账后统一判定一次（DESIGN-G05 §6.1）
    state = this.applyBudgetExhaustion(state, dayIndex)
    state = this.syncCompanyCash(state)
    // 破产检查：公司现金为负时触发 status='bankrupt'（DESIGN-OI-21 §2.3）
    state = this.applyBankruptcyCheck(state, dayIndex)
    state = this.applyClearanceMode(state)
    state = this.applyRestructuringClock(state, dayIndex)
    // 终局：破产满 360 天仍未恢复 → dissolved（仅月末判定，DECISION-M3-P0-ENDGAME-002 §D1）
    state = this.applyDissolutionCheck(state, dayIndex)
    return state
  }

  private applyLoanPayments(state: WorldState, dayIndex: number): WorldState {
    let changed = false
    const companies = state.companies.map(company => {
      if (!company.loan || company.status === 'dissolved') return company
      const loan = company.loan
      let paid = false
      const installments = loan.installments.map((installment, index) => {
        if (installment.paidDay !== undefined || installment.dueDay > dayIndex ||
            this.deps.finance.getCashBalance(company.id) < installment.amountCents) return installment
        const transaction = this.deps.finance.postTransaction({
          idempotencyKey: `loan-installment:${loan.id}:${index}`,
          companyId: company.id, day: dayIndex, category: 'loan_repayment',
          amountCents: -installment.amountCents, referenceId: loan.id, description: 'Loan installment',
        })
        if (!transaction.success) return installment
        paid = true
        return { ...installment, paidDay: dayIndex }
      })
      if (!paid) return company
      changed = true
      return { ...company, loan: { ...loan, installments }, version: company.version + 1, updatedAt: dayIndex }
    })
    return changed ? { ...state, companies } : state
  }

  // ---------- 暂停计时与超时自动取消（D-01） ----------

  /**
   * 每个游戏日累计一次完整暂停天数：进入暂停当天计 0，次日起 +1。
   * 只要 isPaused=true 即累计，不区分手动/预算耗尽原因（TASK-D01 §9.8）。
   * 达到 60 天当日触发系统自动取消；终态项目不累计、不判超时。
   */
  private applyPauseTimeout(state: WorldState, dayIndex: number): WorldState {
    const events: DomainEvent[] = []
    let changed = false
    const openingCompanyIds = new Set(state.companies.filter(company => company.isPlayer && company.openingScenario).map(company => company.id))

    const projects = state.projects.map((project) => {
      if (!project.isPaused || isTerminalProjectPhase(project.phase)) return project

      const pausedDays = project.pausedDays + 1
      changed = true

      const keepsProject = project.developmentPlan || (project.founderLed && openingCompanyIds.has(project.companyId))
      if (!keepsProject && pausedDays >= PAUSE_TIMEOUT_DAYS) {
        events.push(createPauseTimeoutCancelledEvent(uuid(), project.id, dayIndex))
        const cancelled: Project = {
          ...project,
          phase: 'CANCELLED' as ProjectPhase,
          isPaused: false,
          // 终态清理口径（DESIGN-G05 §6.3）：过程态标记不留入终态，超时计数统一清零
          pausedDays: 0,
          pauseReason: null,
          budgetExhausted: false,
          riskFlags: project.riskFlags.filter((f) => f !== 'budget_exhausted'),
          cancellationReason: 'pause_timeout' as CancellationReason,
          // 终态解除团队分配（DESIGN-G05 v1.7 §3.3）：超时取消同样必须释放员工
          teamAssignments: [],
          version: project.version + 1,
          updatedAt: dayIndex,
        }
        return cancelled
      }

      return {
        ...project,
        pausedDays,
        version: project.version + 1,
        updatedAt: dayIndex,
      }
    })

    if (!changed) return state
    return {
      ...state,
      projects,
      events: events.length > 0 ? [...state.events, ...events] : state.events,
    }
  }

  // ---------- 项目研发 ----------

  private applyProjectWork(state: WorldState, dayIndex: number): WorldState {
    const events: DomainEvent[] = []
    const activeCompanies = new Set(state.companies.filter(company => company.status === 'active').map(company => company.id))
    const employeesById = new Map<string, Employee>()
    for (const e of state.employees) {
      if (e.status === 'hired') employeesById.set(e.id, e)
    }

    // Paid integration support contributes engineering time to the customer's current game.
    const supplier = state.companies.find(c => c.isPlayer && c.status === 'active' && c.studioEstablished)
    const supportStaff = state.employees.filter(e => e.companyId === supplier?.id && e.status === 'hired').length
    const supported = (supplier?.engineLab?.deals ?? [])
      .filter(d => d.integration && d.start <= dayIndex && dayIndex < d.until)
      .slice(0, supportStaff * 3)
    const useCraft = state.companies.some(c=>c.isPlayer&&c.stackVersion===2)
    const supportedProjects = new Set(supported.flatMap(d => {
      const project = state.projects.find(p => p.companyId === d.buyer && (d.snapshot?p.technicalPlan?.engine.id===d.snapshot.id:p.techId === d.focus) &&
        p.createdAt >= d.start && !p.isPaused && p.phase === 'PRODUCTION')
      return project ? [project.id] : []
    }))
    const projects = state.projects.map((project) => {
      // 暂停门控复用：手动暂停与预算耗尽暂停均在此停止研发产出（DESIGN-G05 §6.2，自下日起生效）
      if (project.isPaused) return project
      if (isTerminalProjectPhase(project.phase)) return project
      const choice=project.decisionEvent
      if(choice?.prepaid!==undefined&&choice.chosenDay!==undefined){
        const days=choice.options.find(o=>o.id===choice.chosen)?.extraDays??0
        if(days>0&&dayIndex<=choice.chosenDay+days)return project
      }
      if (project.developmentPlan && !activeCompanies.has(project.companyId)) return project

      const allowed = allowedDisciplinesForPhase(project.phase)
      if (allowed.length === 0) return project

      const daily = this.collectDailyWork(project, allowed, employeesById)
      if (supportedProjects.has(project.id) && allowed.includes('programming')) daily.programming += 1
      let base = project
      if (project.founderLed && !project.developmentPlan) {
        const fullExpense = TUNING.project.founderDailyExpenseCents
        const available = Math.max(0, project.budgetTotalCapCents - project.budgetCommittedCents - project.budgetSpentCents)
        const expense = Math.min(fullExpense, available)
        if (expense === 0) return project
        const payment = this.deps.finance.postTransaction({
          idempotencyKey: `founder-work:${project.id}:${dayIndex}`,
          companyId: project.companyId,
          day: dayIndex,
          category: 'project_expense',
          amountCents: -expense,
          referenceId: project.id,
          description: 'Independent development expense',
        }, { allowNegativeBalance: true })
        if (!payment.success) throw new Error(payment.errorMessage ?? 'Independent development expense failed')
        const budget = recomputeRemaining({
          totalCapCents: project.budgetTotalCapCents,
          committedCents: project.budgetCommittedCents,
          spentCents: project.budgetSpentCents + expense,
          remainingCapCents: available - expense,
        })
        base = { ...project, budgetSpentCents: budget.spentCents, remainingCapCents: budget.remainingCapCents }
        for (const discipline of allowed) daily[discipline] *= expense / fullExpense
      }
      let next = advanceProjectWork(base, daily, allowed)

      if (next !== project) {
        if (project.phase === 'PRODUCTION') {
          next = { ...next, qualityEstimate: growQualityEstimate(next, project.developmentPlan?.size||useCraft
            ? craftWork({productionWork:project.workTotalByDiscipline},project.workRemainingByDiscipline,daily)
            : daily) }
        }
        next = { ...next, version: next.version + 1, updatedAt: dayIndex }
      }

      if (project.phase === 'PRODUCTION') {
        if (allProductionDisciplinesCompleteAtLeast(next, TUNING.project.productionCompletionThreshold)) {
          const transitioned = transitionProject(next, 'QA', dayIndex)
          if (transitioned) {
            next = transitioned
            events.push({
              id: uuid(),
              type: 'ProjectPhaseChanged',
              day: dayIndex,
              payload: { projectId: next.id, from: 'PRODUCTION', to: 'QA' },
            })
          }
        }
      } else if (project.phase === 'QA') {
        if (isQaComplete(next)) {
          const transitioned = transitionProject(next, 'READY_TO_LAUNCH', dayIndex)
          if (transitioned) {
            next = transitioned
            events.push({
              id: uuid(),
              type: 'ProjectPhaseChanged',
              day: dayIndex,
              payload: { projectId: next.id, from: 'QA', to: 'READY_TO_LAUNCH' },
            })
          }
        }
      }

      if (project.developmentPlan && next !== project) {
        const plan = project.developmentPlan
        // A paid decision is already in spent. Reconcile the final cent after a scope change.
        const accrued=developmentCostAccrued(next,plan)
        const expense = accrued - (project.decisionEvent?.prepaid!==undefined
          ? project.budgetSpentCents : developmentCostAccrued(project, plan))
        if (expense > 0) {
          const payment = this.deps.finance.postTransaction({
            idempotencyKey: `founder-work:${project.id}:${dayIndex}`,
            companyId: project.companyId,
            day: dayIndex,
            category: 'project_expense',
            amountCents: -expense,
            referenceId: project.id,
            description: 'Development cost earned by work completed',
          }, { allowNegativeBalance: true })
          if (!payment.success) throw new Error(payment.errorMessage ?? 'Development expense failed')
          const spent = next.budgetSpentCents + expense
          next = {
            ...next,
            budgetSpentCents: spent,
            remainingCapCents: next.budgetTotalCapCents - next.budgetCommittedCents - spent,
          }
        }
      }
      return next
    })

    return {
      ...state,
      projects,
      events: events.length > 0 ? [...state.events, ...events] : state.events,
    }
  }

  /** 汇总某项目今日各学科产能，只保留 allowed 内的学科 */
  private collectDailyWork(
    project: Project,
    allowed: Discipline[],
    employeesById: Map<string, Employee>,
  ): Record<Discipline, number> {
    const daily = founderWorkPerDay(project)
    for (const assignment of project.teamAssignments) {
      const emp = employeesById.get(assignment.employeeId)
      if (!emp || emp.companyId !== project.companyId) continue
      if (assignment.allocationRatio <= 0) continue
      const work = baseEffectiveWorkPerDay(emp, assignment.allocationRatio)
      for (const d of allowed) {
        daily[d] = round2(daily[d] + work[d])
      }
    }
    return daily
  }

  // ---------- 员工状态 ----------

  private applyEmployeeDailyUpdate(state: WorldState, dayIndex: number): WorldState {
    const { moraleBaseline, moraleRecoveryRate, fatigueGainPerAllocation, fatigueRestRecovery } = TUNING.employee
    const allocations = this.activeAllocationByEmployee(state)

    const employees = state.employees.map((e) => {
      if (e.status !== 'hired') return e

      // 士气：向基准回归，保留小数精度
      let morale = e.morale + (moraleBaseline - e.morale) * moraleRecoveryRate
      morale = round2(clamp(morale, 0, 100))

      // 疲劳：有可推进的研发任务则增加，否则休息恢复
      const ratio = allocations.get(e.id) ?? 0
      let fatigue = ratio > 0
        ? e.fatigue + fatigueGainPerAllocation * Math.min(1, ratio)
        : e.fatigue - fatigueRestRecovery
      fatigue = round2(clamp(fatigue, 0, 100))

      return { ...e, morale, fatigue, version: e.version + 1, updatedAt: dayIndex }
    })

    return { ...state, employees }
  }

  /** 员工在当前「可推进且未暂停」项目中、且岗位学科被该阶段允许的投入比例合计 */
  private activeAllocationByEmployee(state: WorldState): Map<string, number> {
    const out = new Map<string, number>()
    const employeesById = new Map<string, Employee>()
    for (const e of state.employees) {
      if (e.status === 'hired') employeesById.set(e.id, e)
    }

    for (const p of state.projects) {
      if (p.isPaused) continue
      const allowed = allowedDisciplinesForPhase(p.phase)
      if (allowed.length === 0) continue
      for (const a of p.teamAssignments) {
        const emp = employeesById.get(a.employeeId)
        if (!emp || emp.companyId !== p.companyId) continue
        // 只有岗位学科在该阶段能产生有效工作时，才计入疲劳
        const discipline = roleToDiscipline(emp.role)
        if (!discipline || !allowed.includes(discipline)) continue
        out.set(a.employeeId, (out.get(a.employeeId) ?? 0) + a.allocationRatio)
      }
    }
    return out
  }

  // ---------- 月度结算 ----------

  private applyMonthlySettlement(state: WorldState, dayIndex: number): WorldState {
    const g = dayIndexToGregorian(dayIndex)
    if (g.day !== daysInMonth(g.year, g.month)) return state

    // 与既有薪资分摊幂等键保持同一格式，确保改造不改变分摊行为
    const periodKey = `m${g.year}-${g.month}`

    // 分摊幂等键随存档生命周期保留（DESIGN-G05 §7.2）：先收集既有键
    const existingKeys = new Set<string>()
    for (const p of state.projects) {
      for (const a of p.costAllocations ?? []) existingKeys.add(a.idempotencyKey)
    }

    // 仅在真正新增分摊时克隆项目，避免无谓的对象变更
    const updatedProjects = new Map<string, Project>()

    // ===== 月薪：②流水线（FIN 承诺兑现）——唯一产出点（TASK-P1-CODE-06 / D-03 §6.3 / ADJ-09）=====
    // ①流水线（本函数原裸 postTransaction 的 `salary:${emp.id}:${periodKey}` 薪资分支）已停用删除：
    // 其判据"结算当日 status"结构上无法表达 ADJ-09"当月任一天在职即计 1 笔"（D03-36/ORD-01）。
    // 判付唯一入口 = releaseCommitment(effectiveMonth = monthOf(endDay)+1)（PersonnelService 调用）；
    // 本处只兑现（含 cancelled 承诺的已赚取周期补记），不判定停付（D03-43）。
    const settlement = settleMonthlySalaries(state, this.deps.finance, dayIndex)
    let employments = state.employments
    if (settlement.updatedEmployments.length > 0 && employments !== undefined) {
      const byId = new Map(settlement.updatedEmployments.map((e) => [e.employmentId, e]))
      employments = employments.map((e) => byId.get(e.employmentId) ?? e)
    }

    for (const company of state.companies) {
      // 已解散公司不再产生任何固定支出（DECISION-M3-P0-ENDGAME-002 §D2）
      if (company.status === 'dissolved') continue
      // 破产公司仍需继续支付工资和租金（DESIGN-OI-21 §6.3：固定结算不受破产状态影响）

      // G05 工资成本分摊：对本次兑现的薪资交易做项目归属（承诺兑现交易 → 分摊记录）。
      for (const entry of settlement.realized) {
        if (entry.companyId !== company.id || entry.idempotent) continue
        const emp = employments?.find((e: Employment) => e.employmentId === entry.employmentId)
        // 离职员工的已赚取周期补记（ADJ-09）只兑现工资，不参与分摊：
        // 分配已随解雇/辞职解除（D-03 不变量），此处双保险过滤非在职雇佣。
        if (emp !== undefined && !emp.occupiesPerson) continue
        const salaryMonthlyCents = emp?.salaryMonthlyCents ?? entry.amountCents
        const empName = emp !== undefined ? `员工 ${emp.employmentId}` : `员工 ${entry.employmentId}`

        // 有效分配以 TeamAssignment 是否仍存在为准，暂停项目不归零（G05-R6）
        // 终态项目不入账（DESIGN-G05 v1.7 §3.3 / §6.1）：复用 isTerminalProjectPhase 的 active 定义，
        // 作为旧存档或遗漏路径的双保险；本过滤不引入 isPaused 判断（暂停项目仍然分摊）。
        const assignments: Array<{ projectId: string; allocationRatio: number }> = []
        for (const p of state.projects) {
          if (p.companyId !== company.id) continue
          if (isTerminalProjectPhase(p.phase) || p.developmentPlan) continue
          for (const a of p.teamAssignments) {
            if (a.employeeId !== entry.employmentId) continue
            assignments.push({ projectId: p.id, allocationRatio: a.allocationRatio })
          }
        }

        const { created } = computeSalaryAllocations({
          companyId: company.id,
          employeeId: entry.employmentId,
          salaryMonthlyCents,
          periodKey,
          cashTransactionId: entry.txId,
          day: dayIndex,
          assignments,
          existingIdempotencyKeys: existingKeys,
          description: `工资分摊：${empName} ${g.year}/${g.month}`,
        })

        for (const alloc of created) {
          const base =
            updatedProjects.get(alloc.projectId) ?? state.projects.find((p) => p.id === alloc.projectId)
          if (!base) continue

          // spentCents 随分摊累加，复用 001-A 的权威预算计算
          const budget = recomputeRemaining({
            totalCapCents: base.budgetTotalCapCents,
            committedCents: base.budgetCommittedCents,
            spentCents: base.budgetSpentCents + alloc.amountCents,
            remainingCapCents: 0,
          })
          updatedProjects.set(alloc.projectId, {
            ...base,
            budgetSpentCents: budget.spentCents,
            costAllocations: [...(base.costAllocations ?? []), alloc],
            version: base.version + 1,
            updatedAt: dayIndex,
          })
          existingKeys.add(alloc.idempotencyKey)
        }
      }

      const rentCents = monthlyRent(company)
      this.deps.finance.postTransaction(
        {
          idempotencyKey: `rent:${company.id}:${periodKey}`,
          companyId: company.id,
          day: dayIndex,
          category: 'office_rent',
          amountCents: -rentCents,
          description: `办公室租金 ${g.year}/${g.month}`,
        },
        { allowNegativeBalance: true },
      )
    }

    if (updatedProjects.size === 0 && (employments === state.employments)) return state
    const next: WorldState = {
      ...state,
      projects: state.projects.map((p) => updatedProjects.get(p.id) ?? p),
    }
    if (employments !== undefined) next.employments = employments
    return next
  }

  // ---------- 预算耗尽判定（G-05 / G05-R8） ----------

  /**
   * 每日调度末尾统一判定一次预算耗尽（DESIGN-G05 §6.1）。
   *
   * - active = phase ∉ {LAUNCHED, CANCELLED}，含暂停项目；终态项目排除。
   * - 判据 remainingCapCents <= 0（含等号）；按当日已入账的预算三元组重算。
   * - 触发效果（§6.2 原子效果）：isPaused=true、budgetExhausted=true、phase 保持原值、
   *   加入 'budget_exhausted' 风险标记、追加 ProjectBudgetExhausted 事件与 changeLog；
   *   研发产出由 applyProjectWork 的 isPaused 门控自下日起停止，既有工资/合同义务继续；
   *   不自动取消（自动取消是 D-01 的 60 天逻辑）；暂停天数由 applyPauseTimeout 自然累计。
   * - 幂等：事件 id = event:budget_exhausted:{projectId}:{resumeSeq}，同一恢复周期内至多一次；
   *   恢复使 resumeSeq+1 后可再次触发（DESIGN-G05 §7.1 GDR R2 D-G05-R2-01）。
   */
  private applyBudgetExhaustion(state: WorldState, dayIndex: number): WorldState {
    const events: DomainEvent[] = []
    let triggered = false

    const projects = state.projects.map((project) => {
      // 终态项目不再产生成本，排除判定；暂停项目仍参与（§6.1）
      if (isTerminalProjectPhase(project.phase) || project.developmentPlan) return project

      const remainingCapCents =
        project.budgetTotalCapCents - project.budgetCommittedCents - project.budgetSpentCents
      if (remainingCapCents > 0) return project // 判据为 <=0（含等号）

      const resumeSeq = project.resumeSeq ?? 0
      const idempotencyKey = budgetExhaustedEventKey(project.id, resumeSeq)

      // 同周期内已标记耗尽，或该幂等键事件已存在，均不再触发（幂等）
      if (project.budgetExhausted || state.events.some((e) => e.id === idempotencyKey)) {
        return project
      }

      triggered = true
      events.push(createBudgetExhaustedEvent(idempotencyKey, project.id, dayIndex, remainingCapCents))

      return {
        ...project,
        isPaused: true,
        budgetExhausted: true,
        pauseReason: 'budget_exhausted' as const,
        riskFlags: project.riskFlags.includes('budget_exhausted')
          ? project.riskFlags
          : [...project.riskFlags, 'budget_exhausted'],
        changeLog: [
          ...project.changeLog,
          {
            id: uuid(),
            type: 'update' as const,
            timestampDay: dayIndex,
            details: { event: 'ProjectBudgetExhausted', remainingCapCents, resumeSeq },
          },
        ],
        version: project.version + 1,
        updatedAt: dayIndex,
      }
    })

    if (!triggered) return state
    return {
      ...state,
      projects,
      events: [...state.events, ...events],
    }
  }

  /**
   * 每日现金派发（R7 / CRT-01）：**先识别第二写入者，再按账本回写**，不静默修正。
   *
   * 调度期间所有现金变动都经唯一入口 `FinanceService`（账本求和），但它只把余额回写到
   * **被操作的那一个对象**上；而 `executeDay` 各步骤会重建相当一部分公司对象
   * （`applyBankruptcyCheck` / `applyRestructuringClock` / `applyDissolutionCheck` / `applyClearanceMode`），
   * 破产检查本身又直接读账本余额。因此本步的职责是：把账本余额**派发**到当前世界状态的公司对象上。
   *
   * 但"无条件覆盖"会把任何被篡改的 `cashBalanceCents` 悄悄修回去，使"第二写入者 ⇒ fail-loud"
   * 在运行期永不触发。故用**基线值**识别：
   *  - 有基线且对象现金 == 基线 ⇒ 对象仍是上次账本回写的值（账本此后可能因交易变化），直接派发新值；
   *  - 有基线但对象现金 != 基线 ⇒ 有人在账本之外改了它（第二写入者）⇒ 断言并 fail-loud；
   *  - 无基线（新建公司 / 读档 / AI 入场等桥接路径）⇒ 必须先账实一致，否则 fail-loud，
   *    一致才接管并登记基线。
   *
   * 因此"篡改一个已由账本回写过的公司对象"会在本步当场抛 `FIN_CASH_MISMATCH`（A3 运行时反证）。
   * 基线按公司 id 记录，故步骤重建对象（`{ ...c }`）不会丢失判定能力。
   */
  private syncCompanyCash(state: WorldState): WorldState {
    const companies = state.companies.map((c) => {
      // 已解散公司是终态：账本不再接受其任何交易，`cashBalanceCents` 已被清算置 0，
      // 是一个冻结的展示值，不再参与 INV-1（否则"解散即归零"必然与账本求和冲突）。
      if (c.status === 'dissolved') return c
      const baseline = this.deps.finance.getSyncedCash(c.id)
      if (baseline === undefined || c.cashBalanceCents !== baseline) {
        // 桥接路径（无基线）或第二写入者：都必须账实一致，否则抛 FIN_CASH_MISMATCH（不静默对齐）。
        this.deps.finance.assertCashConsistent(c)
      }
      const balance = this.deps.finance.getCashBalance(c.id)
      this.deps.finance.rememberSyncedCash(c.id, balance)
      return balance === c.cashBalanceCents ? c : { ...c, cashBalanceCents: balance }
    })
    return { ...state, companies }
  }

  /**
   * 破产检查与自救恢复（DESIGN-OI-21 §2.3/§2.4，修订见 DECISION-M3-P0-BANKRUPTCY-CLOSURE-001）：
   *
   * - 唯一检查时点：每日调度末尾、syncCompanyCash 之后执行一次。
   * - 破产判据：status==='active' 且 balance < cashBankruptThresholdCents（默认 0）
   *   → status='bankrupt' + CompanyBankrupted。
   * - 恢复判据：status==='bankrupt' 且 balance >= cashRecoveryThresholdCents（$6,000 = 600_000 cents，
   *   ADJ-2026-11-23-18 §3 / FIN V0.2 §6.4 F-06 真实滞后带，唯一源在 finance-tuning.ts）
   *   → status='active' + CompanyRecovered；0 ~ $6,000 为滞回区间，不来回切换。
   * - 幂等：只对对应前置状态的公司在同一日内触发一次，已终态（dissolved）不参与。
   */
  private applyBankruptcyCheck(state: WorldState, dayIndex: number): WorldState {
    const bankruptAt = TUNING.finance.cashBankruptThresholdCents
    const events: DomainEvent[] = []
    let changed = false

    const companies = state.companies.map((c) => {
      if (c.status === 'dissolved') return c
      const balance = this.deps.finance.getCashBalance(c.id)
      if (c.status === 'active' && balance < bankruptAt) {
        changed = true
        events.push(createCompanyBankruptedEvent(uuid(), c.id, dayIndex, balance))
        return {
          ...c,
          status: 'bankrupt' as const,
          bankruptSinceDay: dayIndex,
          bankruptcyPhase: 'restructuring' as const,
          restructuringStartedDay: dayIndex,
          restructuringDeadlineDay: dayIndex + 90,
          restructuringExtended: false,
          restructuringStartCashCents: balance,
          restructuringStartFixedCents: c.monthlyFixedExpenseCents,
          assetSales: [],
          version: c.version + 1,
          updatedAt: dayIndex,
        }
      }
      if (c.status === 'bankrupt') {
        const recoveryLine = this.computeRecoveryLine(c, state.projects)
        if (balance >= recoveryLine && this.hasPositiveOperatingCashFlow(c.id, dayIndex, 30)) {
          changed = true
          events.push(createCompanyRecoveredEvent(uuid(), c.id, dayIndex, balance))
          const revived: Company = {
            ...c,
            status: 'active' as const,
            version: c.version + 1,
            updatedAt: dayIndex,
          }
          delete revived.bankruptSinceDay
          delete revived.bankruptcyPhase
          delete revived.restructuringStartedDay
          delete revived.restructuringDeadlineDay
          delete revived.restructuringExtended
          delete revived.restructuringStartCashCents
          return revived
        }
      }
      return c
    })

    if (!changed) return state
    return {
      ...state,
      companies,
      events: [...state.events, ...events],
    }
  }
  /** 破产/恢复时切换清仓价：重整 40%，winddown 50%，恢复后清除。 */
  private applyClearanceMode(state: WorldState): WorldState {
    const byId = new Map(state.companies.map((c) => [c.id, c]))
    let changed = false
    const products = state.products.map((p) => {
      if (p.status !== 'active') return p
      const company = byId.get(p.companyId)
      if (!company) return p
      if (company.status === 'active' && p.clearanceDiscountRatePercent !== undefined) {
        changed = true
        const next = { ...p }
        delete next.clearanceDiscountRatePercent
        return next
      }
      if (company.status === 'bankrupt') {
        const target = company.bankruptcyPhase === 'winddown' ? 50 : 40
        if (p.clearanceDiscountRatePercent !== target) {
          changed = true
          return { ...p, clearanceDiscountRatePercent: target }
        }
      }
      return p
    })
    return changed ? { ...state, products } : state
  }

  /** 恢复线 = max($6,000 = 600_000 cents, 6 × 缩减后固定月支出 + 保留项目月 burn)；P0-2 v2.2 §2.2 / ADJ-18 §3。 */
  computeRecoveryLine(c: Company, projects: readonly Project[]): number {
    const fixed = Math.max(0, c.monthlyFixedExpenseCents ?? 0)
    const retainedBurn = projects
      .filter((p) => p.companyId === c.id && p.phase !== 'CANCELLED' && p.phase !== 'LAUNCHED')
      .reduce((sum, p) => {
        const remaining = Math.max(0, p.budgetTotalCapCents - p.budgetSpentCents)
        const start = p.actualStartDay ?? p.plannedStartDay
        const days = Math.max(1, p.plannedLaunchDay - start)
        return sum + Math.round(remaining / (days / 30))
      }, 0)
    return Math.max(
      TUNING.finance.cashRecoveryThresholdCents,
      6 * (fixed + retainedBurn),
    )
  }

  /** 经营现金流窗口是否非负：用已入账流水近似“连续 30 天经营现金流≥0”。 */
  private hasPositiveOperatingCashFlow(companyId: string, dayIndex: number, days: number): boolean {
    const txs = this.deps.finance.getTransactionsByCompany(companyId, {
      fromDay: Math.max(0, dayIndex - days + 1),
      toDay: dayIndex,
    })
    const net = txs
      .filter((t) => t.status === 'posted')
      .reduce((sum, t) => sum + t.amountCents, 0)
    return net >= 0
  }

  /**
   * 重整 90/180 天状态机（P0-2 v2.2 §2.4/§2.5）：
   * - 到 90 天未恢复，满足条件可延长一次到 180 天；
   * - 到 180 天转 winddown，只清仓/收款/处置；
   * - 360 天由 applyDissolutionCheck 解散。
   */
  private applyRestructuringClock(state: WorldState, dayIndex: number): WorldState {
    if (state.companies.every((c) => c.status !== 'bankrupt')) return state
    const events: DomainEvent[] = []
    let changed = false
    const companies = state.companies.map((c) => {
      if (c.status !== 'bankrupt') return c
      const since = c.bankruptSinceDay ?? dayIndex
      const phase = c.bankruptcyPhase ?? 'restructuring'
      if (phase === 'restructuring') {
        const deadline = c.restructuringDeadlineDay ?? since + 90
        if (dayIndex < deadline) return c
        if (!c.restructuringExtended) {
          const startCash = c.restructuringStartCashCents ?? c.cashBalanceCents
          const positiveWindows =
            this.hasPositiveOperatingCashFlow(c.id, deadline - 31, 30) &&
            this.hasPositiveOperatingCashFlow(c.id, deadline - 61, 30)
          const cashImproved = this.deps.finance.getCashBalance(c.id) > startCash
          const startFixed = c.restructuringStartFixedCents
          const reduced =
            (startFixed !== undefined &&
              (c.monthlyFixedExpenseCents ?? 0) <= startFixed * 0.9) ||
            state.projects.some(
              (p) => p.companyId === c.id && p.cancellationReason === 'restructuring',
            )
          if (positiveWindows && cashImproved && reduced) {
            changed = true
            events.push(
              createCompanyRestructuringExtendedEvent(
                uuid(), c.id, dayIndex, deadline, deadline + 90,
              ),
            )
            return {
              ...c,
              restructuringExtended: true,
              restructuringDeadlineDay: deadline + 90,
              version: c.version + 1,
              updatedAt: dayIndex,
            }
          }
        }
        changed = true
        events.push(createCompanyWinddownStartedEvent(uuid(), c.id, dayIndex))
        return {
          ...c,
          bankruptcyPhase: 'winddown' as const,
          restructuringDeadlineDay: since + 360,
          version: c.version + 1,
          updatedAt: dayIndex,
        }
      }
      if (phase === 'winddown') return c
      return c
    })
    return changed ? { ...state, companies, events: [...state.events, ...events] } : state
  }

  /**
   * 终局检查（DECISION-M3-P0-ENDGAME-002）：
   *
   * - 仅月末执行一次，且在所有结算与破产检查之后。
   * - 条件：status==='bankrupt' 且 bankruptSinceDay + 360 ≤ 当日，且余额仍 < 恢复线。
   * - 清算：产品 retired、合同 terminated、项目 CANCELLED、员工 fired（不付遣散费），不新增交易。
   * - 终态：status='dissolved'，写 CompanyDissolved；再次执行不重复触发。
   */
  private applyDissolutionCheck(state: WorldState, dayIndex: number): WorldState {
    const g = dayIndexToGregorian(dayIndex)
    if (g.day !== daysInMonth(g.year, g.month)) return state
    const graceDays = TUNING.ai.dissolutionGraceDays
    const doomed = new Set<string>()
    const events: DomainEvent[] = []
    const companies = state.companies.map((c) => {
      if (c.status !== 'bankrupt') return c
      const since = c.bankruptSinceDay ?? dayIndex
      const balance = this.deps.finance.getCashBalance(c.id)
      if (dayIndex - since < graceDays) return c
      doomed.add(c.id)
      events.push(
        createCompanyDissolvedEvent(
          uuid(),
          c.id,
          dayIndex,
          balance,
          dayIndex - c.foundingDay,
        ),
      )
      const dissolved: Company = {
        ...c,
        status: 'dissolved' as const,
        cashBalanceCents: 0,
        version: c.version + 1,
        updatedAt: dayIndex,
      }
      delete dissolved.bankruptSinceDay
      return dissolved
    })

    if (doomed.size === 0) return state

    const doomedProducts = new Set(
      state.products.filter((p) => doomed.has(p.companyId)).map((p) => p.id),
    )
    const products = state.products.map((p) => {
      if (!doomed.has(p.companyId)) return p
      const next = { ...p, status: 'retired' as const, version: p.version + 1, updatedAt: dayIndex }
      delete next.clearanceDiscountRatePercent
      return next
    })
    const campaigns = state.marketingCampaigns.map((campaign) =>
      doomedProducts.has(campaign.productId) && campaign.status === 'active'
        ? { ...campaign, status: 'ended' as const, version: campaign.version + 1, updatedAt: dayIndex }
        : campaign,
    )
    const contracts = state.publishingContracts.map((c) =>
      doomedProducts.has(c.productId) && c.status === 'active'
        ? { ...c, status: 'terminated' as const, version: c.version + 1, updatedAt: dayIndex }
        : c,
    )
    const projects = state.projects.map((p) =>
      doomed.has(p.companyId) && p.phase !== 'CANCELLED'
        ? {
            ...p,
            phase: 'CANCELLED' as const,
            cancellationReason: 'company_dissolved' as const,
            version: p.version + 1,
            updatedAt: dayIndex,
          }
        : p,
    )
    const employees = state.employees.map((e) =>
      doomed.has(e.companyId) && e.status === 'hired'
        ? { ...e, status: 'fired' as const, version: e.version + 1, updatedAt: dayIndex }
        : e,
    )
    // CODE-06：清算同步终止 occupying Employment 并停付薪资承诺（不产生遣散、不新增交易——
    // commit/取消承诺均不改现金，BR-3；当月薪资已由本日月初的②流水线结算）。
    let employments = state.employments
    if (employments !== undefined) {
      const effectiveMonth = cancelEffectiveMonthFor(dayIndex)
      employments = employments.map((emp) => {
        if (!doomed.has(emp.companyId) || !emp.occupiesPerson) return emp
        this.deps.finance.getLedger().releaseCommitment(emp.companyId, emp.salaryCommitmentId, effectiveMonth)
        return {
          ...emp,
          status: 'terminated' as const,
          occupiesPerson: false,
          endDay: dayIndex,
          terminationKind: 'terminated' as const,
          version: emp.version + 1,
          updatedAt: dayIndex,
        }
      })
    }

    const next: WorldState = {
      ...state,
      companies,
      products,
      publishingContracts: contracts,
      projects,
      employees,
      marketingCampaigns: campaigns,
      events: [...state.events, ...events],
    }
    if (employments !== undefined) next.employments = employments
    return next
  }
}

function daysInMonth(year: number, month: number): number {
  if (month === 2) {
    const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0
    return leap ? 29 : 28
  }
  return [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1] ?? 30
}
