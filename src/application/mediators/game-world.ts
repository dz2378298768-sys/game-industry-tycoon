import {PARTNER_SHARE} from '@content/distribution'
import {syncHistoryLog} from '@content/industry-history'
import {CHANNEL_BUILD_COST_CENTS,CHANNEL_BUILD_DAYS,productMarketIds,releaseMarketEntry} from '@content/distribution'
import {PORT_AWARENESS_SPILL,portBase,portQuote,portTargets,type PortOrder} from '@content/ports'
import {projectWork} from '@content/project-work'
import {triggerDecision,applyDecision} from '@content/development-decisions'
import {trendChoice} from '@content/industry-history'
import {question} from '@content/storyboard'
import {publishReview,wordOfMouth} from '@content/product-critics'
import {STACK_VERSION,capability,deviceTargets,targetDevice,defaultDevice,versionSnapshot,baseSnapshot,engineChoices,technicalPlan,requestedCapabilities,presentationChoices,type Presentation,type TechnicalPlan} from '@content/platform-tech'
import {effect,audit,operations} from '@content/capital'
import {runOffice} from '@content/office'
import {resolveRivals,willingness,strategicPitch,recordPitch} from '@content/rivalry'
import {partner,enter,settleCircuit} from '@content/circuit'
import {backing,watchSupply,scarcity,watchAudience,settleBacking,opportunity,book} from '@content/following'
import {hotHardware,trend,eventEffect,recordLaunch,settleSeason,recordUnits} from '@content/season'
import {stamp,assess,followContract,toolkitEffect,machineEffect,sold as recordAudience} from '@content/house'
import {bindNew,mature,hardwareBrand,engineBrand} from '@content/imprint'
import {settleHistory,pitch,migration} from '@content/chronicle'
import {settleLegacy,spotlight,valid,measure,lastDay,effects,newLegacy,themes} from '@content/legacy'
import {signature,verifyPrototypes,assets,directions,projectHistory,done as invention} from '@content/innovation'
import {newLab, engineering, engineTools, buyerProfile, marketTool, marketRate, term, labTotals, engineStrategy, engineStrategies, engineResearchStaff, type EngineStrategy} from '@content/engine-business'
import {gameplayName,advancedFor,discovery,discoveries,studyQuote,hasTheme} from '@content/company-research'
import {themes as gameThemes,themeOf} from '@content/theme-market'
import { createEmptyWorld, type WorldState } from '@simulation/services/world-state'
import { GameCalendar } from '@simulation/services/game-calendar'
import { FinanceService } from '@simulation/services/finance-service'
import { UnifiedLedger } from '@domain/entities/finance'
import { EmployeeService } from '@simulation/services/employee-service'
import { ProjectService } from '@simulation/services/project-service'
import { RandomService } from '@simulation/services/random-service'
import { MarketSimulationService } from '@simulation/services/market-simulation-service'
import { NULL_MARKET_INPUT_PROVIDER } from '@simulation/services/sales-types'
import type { MarketInputProvider } from '@simulation/services/sales-types'
import { MARKET_PROFILE, isMarketOpen, seedInitialAwareness } from '@content/market-inputs'
import { createLoanPlan, loanPayables, canBridge, combineLoans } from '@domain/value-objects/game-loan'
import type { GameLoan } from '@domain/value-objects/game-loan'
import { OPENING_DAY, RESCUE_STARTING_CASH_CENTS, TUTORIAL_CASH_RESERVE_CENTS } from '@content/opening-scenarios'
import type { OpeningScenario } from '@content/opening-scenarios'
import { awarenessByScopeOf } from '@simulation/services/product-awareness'
import { dayIndexToGregorian } from '@domain/value-objects/day-index'
import { computeAvailableCash, computeRunwayMonths, annotateCommitmentsForRunway, computeCashForecast } from '@domain/value-objects/finance-formulas'
import { evaluateRuntimeDeliveryGate } from './delivery-gate-context'
import { DEFAULT_FINANCE_TUNING } from '@domain/value-objects/finance-tuning'
import { reasonCodesForSignals } from '@domain/value-objects/finance-crisis'
import {
  createProjectExecution,
  setupBudgetCommitment,
  estimateCost,
  planRework,
  beginRework,
  submitDelivery,
} from '@domain/value-objects/project-execution-engine'
import type { ProjectExecutionState } from '@domain/value-objects/project-execution-engine'
import {
  computeChangeWorkUnits,
  computeReworkCostBreakdown,
  estimateReworkCostRange,
  type ReworkAffectedItemInput,
} from '@domain/value-objects/project-execution-rework'
import { DEFAULT_PROJECT_FORMULA_PARAMS, DISCIPLINE_ORDER } from '@domain/value-objects/project-execution-tuning'
import { ProjectError } from '@domain/entities/project-execution'
import type { ReworkCategory, ReworkMode, Discipline as ExecutionDiscipline } from '@domain/entities/project-execution'
import type { CrisisLevel } from '@domain/entities/finance'
import {
  createCompanyAssetSoldEvent,
  createProductLifecycleChangedEvent,
} from '@domain/events'
import { studioWork, integrationValue } from '@content/studio-work'
import { monthlyRent } from '@content/rent'
import {activeDepartments,activeProjectPeople,busyTaskPeople,businessUnit,canOperate,departmentCost,departmentEligible,departmentPeople,departmentSpec,newOrganization,ownGames,projectInProgress,runningTasks,staffForBusiness,taskBonus,type Business} from '@content/organization'
import { industry, INDUSTRY_VERSION } from '@content/industry-reference'
import { createAiCompany, AI_COMPANIES, R03_AI_COMPANIES, createAiStaff, findAiSpec, seedDueAiCompanies } from '@content/ai-companies'
import { P1_UI_TUNING } from '@content/p1-ui-tuning'
import genreSegmentAffinity from '@content/genre-segment-affinity.json'
import genresContent from '@content/genres.json'
import { planAiMonth, suggestedStartBudget, type AiCompanyView, type AiPlan } from '@simulation/ai/ai-planner'
import { projectMonthlyBurnCents } from '@simulation/ai/ai-runway'
import { computeMarketingLift } from '@simulation/services/demand-pool'
import { MARKETING_BUDGET_MAX_CENTS, MARKETING_BUDGET_MIN_CENTS } from '@domain/value-objects/marketing-response'
import { DailyScheduler } from '@simulation/phase/daily-scheduler'
import { PersonnelService, D03_SCHEMA_VERSION } from '@simulation/services/personnel-service'
import { migrateEmployees } from '@domain/value-objects/personnel-migration'
import { DEFAULT_PERSONNEL_PARAMS, createPersonnelSnapshot } from '@domain/value-objects/personnel-tuning'
import { RefundService, type PlayerRefundRequest, type RefundRequestResult } from '@simulation/services/refund-service'
import {
  ProductPricingService,
  type PricingResult,
  type SetPriceCmd,
  type ApplyDiscountCmd,
  type RetireProductCmd,
} from '@simulation/services/product-pricing-service'
import { MarketingService } from '@simulation/services/marketing-service'
import type { MarketingChannel } from '@domain/value-objects/marketing-response'
import { hasFullControl, estimateContractProceeds, type ContractEstimate } from '@simulation/services/contract-estimate'
import { ContractService } from '@simulation/services/contract-service'
import { uuid } from '@domain/types'
import { createNewCompany } from '@domain/entities/company'
import { TUNING } from '@content/tuning'
import {
  citySalaryMultiplier,
  isPlatformAvailable,
  isSegmentAvailable,
  yearOfDay,
} from '@content/queries'
import { completionRatio, isQaComplete } from '@simulation/systems/project-progress'
import { developmentBaselineCents, quoteDevelopment } from '@simulation/systems/development-plan'
import { scopeFor,prototypeChoice } from '@content/production-scope'
import { referencePriceCents, platformAvailability,platformMarketShare,platformInstallBaseUnits } from '@content/c1-content'
import { resolveReleaseDesign } from '@content/release-design'
import { isTerminalProjectPhase } from '@simulation/systems/phase-rules'
import { defectLevelOf } from '@simulation/systems/qa-quality'
import type { Company } from '@domain/entities/company'
import type { Employee } from '@domain/entities/employee'
import type { DevelopmentPlan, Project } from '@domain/entities/project'
import type { Product } from '@domain/entities/product'
import type { DomainEvent } from '@domain/events'
import type { EmployeeRole, Discipline, ProjectRole } from '@domain/enums'
import type { TeamAssignment } from '@domain/value-objects'
import { topUpIdempotencyKey, createTopUpChangeLogEntry } from '@domain/value-objects'

export interface CommandOutcome<T = undefined> {
  success: boolean
  result?: T | undefined
  errorCode?: string | undefined
  message?: string | undefined
  /** 命中幂等键时为 true（非错误） */
  idempotent?: boolean | undefined
}

/** 预算追加命令（DESIGN-G05 §9 / TASK-M1.1-G05-001-D） */
export interface TopUpBudgetCmd {
  projectId: string
  amountCents: number
  seq: number
  reason: string
}

/** CODE-07A：公司级财务派生视图（UI 只读投影）。 */
export interface GameFinancialOverview {
  dayIndex: number
  cashBalanceCents: number
  availableCashCents: number
  committedCents: number
  runwayMonths: number
  crisisLevel: CrisisLevel
  reasonCodes: ReturnType<typeof reasonCodesForSignals>
}

/** P-05：招聘影响预览（可用现金/跑道 前→后，同源领域公式派生，不写回）。 */
export interface RecruitImpactPreview {
  before: GameFinancialOverview
  after: GameFinancialOverview
  feeCents: number
  salaryMonthlyCents: number
}

/** CODE-07B P-02：市场调研结果卡（ADJ-16 R-6 竞品档案条数 + 需求方向标签）。 */
export interface MarketResearchResult {
  txId: string
  costCents: number
  competitorCount: number
  /** 方向档仅为内容亲和度的定性换算（数值机会模型 OPEN，P2），不展示数值。 */
  directionTags: Array<{ genreId: string; displayName: string; band: 'high' | 'medium' | 'low' }>
}

/** P-04：立项预览（内核同源派生；Cost_est=+∞ 时 costEstCents=null，UI 显示"暂不可估"）。 */
export interface ExecutionProjectPreview {
  budgetCapCents: number
  costEstCents: number | null
  costEstInfinite: boolean
  ratio: number
  verdict: import('@domain/entities/project-execution').HrbVerdict
  reasoning: string[]
  workPackages: Array<{ workPackageId: string; discipline: string; baselineWorkUnits: number; dependsOn: readonly string[] }>
}

/** P-06：研发推进摘要（WP/Cap_d 瓶颈/Cost_est ratio verdict，内核同源派生）。 */
export interface ExecutionSummary {
  costEstCents: number | null
  costEstInfinite: boolean
  ratio: number
  verdict: import('@domain/entities/project-execution').HrbVerdict
  budgetCapCents: number
  workPackages: Array<{ workPackageId: string; discipline: string; state: string; kind: string; baselineWorkUnits: number; remainingWorkUnits: number }>
  capacityByDiscipline: Record<string, number>
  bottleneckDiscipline: string | null
}

/**
 * CODE-07B REVISION / U4：返工预估只读投影。全部字段由内核纯函数
 * （`computeReworkCostBreakdown` / `estimateReworkCostRange` / `estimateCost`）同源派生，
 * application 层不造数；`available=false` 时 UI 必须 fail-closed。
 */
export interface ReworkEstimate {
  projectId: string
  category: ReworkCategory
  /** δ 档位（内核 breakdown.mode）。 */
  mode: ReworkMode
  /** δ = W_change / max(ε, W_total)。 */
  changeRatio: number
  /** 返工工作量按学科分列（与 planRework 分摊同口径）。 */
  disciplineUnits: Array<{ discipline: ExecutionDiscipline; workUnits: number }>
  /** 返工总工作量（记账基数）。 */
  reworkWorkUnits: number
  /** 沉没工作量（已投入中不可复用部分）。 */
  sunkWorkUnits: number
  /** 成本区间（分）；+∞ 时置 null，以 costInfinite 标识，禁止 UI 显示 Infinity。 */
  costLowCents: number | null
  costHighCents: number | null
  costInfinite: boolean
  /** 延长天数区间（内核 durationExtension）。 */
  delayLowDays: number
  delayHighDays: number
  /** 内核是否可评估（false ⇒ UI 显示不可用原因，不伪造数字）。 */
  available: boolean
  unavailableReason: string | null
}

/**
 * 07B REVISION2：交付闸门评估只读视图（P-09 UI 接线，fail-closed）。
 *
 * 内核当前不产出 D-02 QualityAssessment 快照（OPEN-D02-WIRING）；本视图由编排层把
 * `evaluateDeliveryGate` 的真实判定结果登记后暴露给 UI。缺快照 / 项目非可交付态一律
 * `available=false, pass=false`，绝不伪造 pass=true（ADJ-21 §2.3）。
 */
export interface DeliveryGateEvaluation {
  /** 是否存在可用的真实 D-02 判定快照。 */
  available: boolean
  /** 闸门是否 PASS；仅当 available=true 且真实判定 PASS 且无 E 级违规时为 true。 */
  pass: boolean
  /** 可直接传给 submitDeliveryForProject 的 gate（与内核 evaluateGate 语义一致）。 */
  gate: { pass: boolean; violations: ReadonlyArray<{ code: string; severity: string }> }
  /** 失败 / 不可用原因码，逐条供 UI fail-closed 展示（U3 不回退）。 */
  reasonCodes: readonly string[]
  /** 不可用的结构化原因；可用时为 null。 */
  unavailableReason: string | null
  /** 判定来源（'d02-evaluateDeliveryGate' | 'unavailable'）。 */
  source: string
  checkedAt: number | null
}

/** 由 evaluateDeliveryGate 真实判定产物转换的登记入参（编排 / 测试入口，UI 不调用）。 */
export interface DeliveryGateEvaluationInput {
  pass: boolean
  violations: ReadonlyArray<{ code: string; severity: string }>
  reasonCodes?: readonly string[]
  checkedAt?: number
  source?: string
}

import {blueprint,quoteConsole,eraParts,consoles,considerConsole,consoleDemand,family,asDevice} from '@content/console-design'
import {saleStart,weekEnd,openingUnits} from '@content/industry-history'
import {DESIGN_SLOTS as studioSlots,RELEASE_DESIGNS as studioDesigns} from '@content/release-design'
import {launchWindow,offer,scouting,journal,standing,rightsFee,regionalDevice,checkDemo,focus,channelCosts,channelNames} from '@content/publishing'
import {festivalPool,enrollment,openCommunity,platformDecision,tickPlatform,announce} from '@content/platform-ecosystem'
import {qualificationsCount} from '@content/industry-network'
import {type Order,type Venture,availableDeal,commission,dealBoost,completedTeam,delivered,deviceOf,investment,isSector,launchDays,live,supply,unitCost,ventures} from '@content/industry-network'
export class GameWorld {
  public world: WorldState
  public calendar: GameCalendar
  public finance: FinanceService
  public employees: EmployeeService
  /** CODE-06：D-03 人才与组织服务（Person/Employment 权威；Employee 为派生视图，双轨） */
  public personnel: PersonnelService
  public projects: ProjectService
  public rng: RandomService
  public sales: MarketSimulationService
  public refunds: RefundService
  public pricing: ProductPricingService
  public marketing: MarketingService
  public contracts: ContractService
  public scheduler: DailyScheduler
  private readonly salesInputs: MarketInputProvider
  /** P-03/P-04：ExecutionProject 状态（内存暂存；存档序列化未包含 → OPEN-PROJ-EXEC-PERSIST） */
  private readonly executionProjects = new Map<string, ProjectExecutionState>()
  /**
   * 07B REVISION2：D-02 交付闸门评估判定快照（key=projectId::form）。
   * 仅供只读视图消费；不参与 submitDeliveryForProject / evaluateGate 判定，内核提交语义零改动。
   */
  private readonly deliveryGateEvaluations = new Map<string, DeliveryGateEvaluationInput>()

  /** AI 竞争开关：默认关闭，M3-A2 决策器接入后由生产工厂显式开启（避免既有 Tests 世界被 AI 公司污染） */
  private readonly aiCompetitionEnabled: boolean

  /**
   * B-01a：参与模拟判定（hash01 离职判定）的实体 ID 生成器。
   * 由 seed + 递增序号派生，同 seed 同操作序列必得同 ID；读档时按存档中已有的
   * `emp-<seed>-<seq>` 还原序号，避免续跑后 ID 碰撞。事件/会话/展示 ID 仍用 uuid()。
   */
  private employmentSeq = 0
  private startStackVersion?:2

  constructor(
    seed = 42,
    salesInputs: MarketInputProvider = NULL_MARKET_INPUT_PROVIDER,
    options: { aiCompetition?: boolean; startDay?: number; stackVersion?:2 } = {},
  ) {
    this.aiCompetitionEnabled = options.aiCompetition === true
    if(options.stackVersion)this.startStackVersion=options.stackVersion
    this.world = createEmptyWorld(seed)
    const startDay=options.startDay??0
    this.world.currentDayIndex=startDay
    this.calendar = new GameCalendar(startDay)
    this.rng = new RandomService(seed)
    this.rng.setCurrentDayIndex(startDay)
    // A-1：账本唯一——FinanceService 只是它的委托层，二者共享同一实例。
    this.finance = new FinanceService(new UnifiedLedger())
    this.salesInputs = salesInputs
    this.personnel = new PersonnelService({
      finance: this.finance,
      nextEmploymentId: () => this.nextEmploymentId(),
    })
    this.employees = new EmployeeService({
      getAssignmentsByCompany: (companyId) => {
        const all: TeamAssignment[] = []
        for (const p of this.world.projects) {
          if (p.companyId === companyId) all.push(...p.teamAssignments)
        }
        return all
      },
    })
    this.projects = new ProjectService({
      hasProductForProject: (projectId) => this.world.products.some((x) => x.sourceProjectId === projectId),
      isPlatformAvailable,
      getCompanyStatus: (companyId) => this.world.companies.find((c) => c.id === companyId)?.status ?? null,
    })
    this.sales = new MarketSimulationService({
      finance: this.finance,
      rng: this.rng,
      inputs: this.salesInputs,
      demandMode: true,
    })
    this.refunds = this.createRefundService()
    this.pricing = new ProductPricingService()
    this.marketing = new MarketingService({ finance: this.finance, tuning: TUNING.sales })
    this.contracts = new ContractService(this.finance)
    this.scheduler = new DailyScheduler({
      finance: this.finance,
      sales: this.sales,
      refunds: this.refunds,
      pricing: this.pricing,
      marketing: this.marketing,
      contracts: this.contracts,
      personnelTick: this.personnelTick,
    })
  }

  /**
   * B-01a：下一个确定性 employmentId = `emp-<saveSeed>-<seq>`。
   * 同 seed + 同招聘操作序列 ⇒ 同 ID ⇒ hash01(employmentId, day) 离职判定可复现（R9 / DP-3）。
   */
  private nextEmploymentId(): string {
    this.employmentSeq += 1
    return `emp-${this.world.saveSeed}-${this.employmentSeq}`
  }

  /** B-01a：读档后从已有实体 ID 还原递增序号，避免续跑新招员工与存档 ID 碰撞。 */
  private restoreEmploymentSeq(state: WorldState): void {
    const marker = `emp-${state.saveSeed}-`
    let max = 0
    const consider = (id: string | undefined): void => {
      if (!id?.startsWith(marker)) return
      const seq = Number(id.slice(marker.length))
      if (Number.isInteger(seq) && seq > max) max = seq
    }
    for (const e of state.employees ?? []) consider(e.id)
    for (const e of state.employments ?? []) consider(e.employmentId)
    this.employmentSeq = max
  }

  private createRefundService(): RefundService {
    return new RefundService({
      finance: this.finance,
      // 当前 TUNING 只影响"无快照"的新请求（Q10 回退口径），历史批次一律按 refundDayIndex
      refundWindowDays: TUNING.sales.refundWindowDays,
      isCompanyRegistered: (companyId) =>
        this.world.companies.some((c) => c.id === companyId),
    })
  }

  private get dayIndex(): number {
    return this.calendar.currentDayIndex
  }

  /** 把 world 项目同步进 ProjectService，执行操作，再写回 world */
  private withProjects<T>(fn: () => T): T {
    this.projects.reset(this.world.projects)
    try {
      return fn()
    } finally {
      this.world.projects = this.projects.listAll()
    }
  }

  private syncEmployeesFromWorld(): void {
    this.employees.reset(this.world.employees)
  }

  // ===== CODE-06：D-03 人才层（双轨桥） =====

  /**
   * 人才层命令作用域：命令前从 WorldState 切片接管，命令后回写（与 withProjects 同构）。
   * world.employees 保持 legacy 派生视图；world.persons/employments 为 D-03 权威。
   */
  private withPersonnel<T>(fn: () => T): T {
    this.ensurePersonnelLayer()
    this.personnel.adopt({
      persons: this.world.persons ?? [],
      employments: this.world.employments ?? [],
      candidates: this.world.candidates ?? [],
      personEvents: this.world.personEvents ?? [],
    }, this.world.personnelFormulaSnapshot)
    try {
      return fn()
    } finally {
      const slice = this.personnel.toSlice()
      this.world.persons = slice.persons
      this.world.employments = slice.employments
      this.world.candidates = slice.candidates
      this.world.personEvents = slice.personEvents
      this.world.personnelFormulaSnapshot = slice.snapshot
      this.world.d03SchemaVersion = slice.d03SchemaVersion
    }
  }

  /**
   * 懒引导（§15.3）：world 只有 legacy employees（手工构造/旧路径注入）且从未建立人才层时，
   * 按 §15.3 就地迁移（含 Step3 承诺注册 / Step4 校验），保证人事命令与薪资结算可用。
   * 判据 = 有 legacy employees 但无 Person 层（employments 为 undefined **或空数组**均可——
   * personnelTick 的 toSlice 会先写回空切片，不能因此跳过迁移）。
   */
  private ensurePersonnelLayer(): void {
    if ((this.world.persons?.length ?? 0) > 0) return
    if (this.world.employees.length === 0) return
    this.migrateLegacyEmployeesInto(this.world)
  }

  /** §15.3 就地迁移：employees → Person+Employment + 承诺注册 + 校验修复（写入传入 state）。 */
  private migrateLegacyEmployeesInto(state: WorldState): void {
    const migration = migrateEmployees({
      employees: state.employees,
      day: state.currentDayIndex,
      params: DEFAULT_PERSONNEL_PARAMS,
      regionOf: () => 'default',
    })
    for (const log of migration.logs) console.info(`[d03-migrate] ${log.legacyId}: ${log.message}`)
    for (const repair of migration.repairs) console.info(`[d03-repair] ${repair.code}: ${repair.message}`)
    for (const c of migration.salaryCommitments) this.finance.getLedger().registerCommitment(c)
    state.persons = migration.persons
    state.employments = migration.employments
    state.personEvents = migration.personEvents
    state.candidates = []
    state.d03SchemaVersion = D03_SCHEMA_VERSION
    state.personnelFormulaSnapshot = createPersonnelSnapshot(state.currentDayIndex)
  }

  /** 派生 Employee 视图与 Employment 状态对齐（双轨一致性；morale/fatigue 等 legacy 字段不动）。 */
  private reconcileEmployeeView(): void {
    this.personnel.adopt({
      persons: this.world.persons ?? [],
      employments: this.world.employments ?? [],
      candidates: this.world.candidates ?? [],
      personEvents: this.world.personEvents ?? [],
    }, this.world.personnelFormulaSnapshot)
    this.world.employees = this.personnel.reconcileEmployeeView(this.world.employees)
  }

  /** §6.7 市场月薪基准（P1：defaultStartingSalaryCents × 城市系数；P2 接 baseSalary 表）。 */
  private marketSalaryForCity(cityId: string | undefined): number {
    return Math.round(
      TUNING.employee.defaultStartingSalaryCents *
        citySalaryMultiplier(cityId ?? 'san_francisco'),
    )
  }

  /** ORD-01 人事每日 tick（调度器钩子）：候选池刷新（S5-1）→ dailyTick → 派生视图同步。 */
  private personnelTick = (state: WorldState, dayIndex: number): WorldState => {
    // §15.3 懒引导：legacy world（手工构造/旧存档）首次人事 tick 时就地迁移，
    // 否则 toSlice 会把空 employments 切片写回，迁移窗口永久丢失。
    if (state.employees.length > 0 && (state.persons?.length ?? 0) === 0) {
      this.migrateLegacyEmployeesInto(state)
    }
    this.personnel.adopt({
      persons: state.persons ?? [],
      employments: state.employments ?? [],
      candidates: state.candidates ?? [],
      personEvents: state.personEvents ?? [],
    }, state.personnelFormulaSnapshot)
    // S5-1：候选池每游戏日刷新一次（§12）
    const playerCompany = state.companies.find((c) => c.isPlayer)
    if (playerCompany !== undefined) {
      this.personnel.refreshCandidatePool(
        dayIndex,
        () => this.marketSalaryForCity(playerCompany.cityId),
        'default',
      )
    }
    const activeEmploymentIds = new Set<string>()
    let anyProjectInProduction = false
    for (const p of state.projects) {
      if (p.isPaused || isTerminalProjectPhase(p.phase)) continue
      anyProjectInProduction = true
      for (const a of p.teamAssignments) activeEmploymentIds.add(a.employeeId)
    }
    if(playerCompany?.openingScenario){
      for(const id of busyTaskPeople(playerCompany))activeEmploymentIds.add(id)
      const team=studioWork(playerCompany,state.employees,state.products,dayIndex)
      // Ongoing mandates, device support and storefront operations count as work.
      const operating=ventures(playerCompany).filter(v=>v.closed===undefined)
      for(const dept of activeDepartments(playerCompany)){
        const business=departmentSpec(dept.type)?.business
        if(!business||business==='shared')continue
        const working=business==='game'?!!playerCompany.research||state.projects.some(p=>p.companyId===playerCompany.id&&!p.isPaused&&!isTerminalProjectPhase(p.phase))
          :business==='engine'?playerCompany.engineLab?.deals.some(d=>d.until>dayIndex)
          :operating.some(v=>v.kind===business&&(business!=='hardware'||dayIndex<v.ready||v.stock>0||dayIndex-v.lastDay<30))
        if(working)for(const id of departmentPeople(dept))activeEmploymentIds.add(id)
      }
      const building=playerCompany.engineLab?.build
      for(const [index,e] of team.engineStaff.entries()){
        if((building && dayIndex<=building.finish)||!playerCompany.organization&&team.recent.length||index*3<team.installed)
          activeEmploymentIds.add(e.id)
      }
      if(playerCompany.organization&&team.recent.length)for(const e of team.creative)activeEmploymentIds.add(e.id)
    }
    this.personnel.dailyTick({
      day: dayIndex,
      activeEmploymentIds,
      anyProjectInProduction,
      ...(playerCompany?.openingScenario?{playerOffice:{id:playerCompany.id,working:state.projects.some(p=>
        p.companyId===playerCompany.id&&!p.isPaused&&!isTerminalProjectPhase(p.phase))}}:{}),
      marketSalaryOf: (companyId) => {
        const c = state.companies.find((x) => x.id === companyId)
        return this.marketSalaryForCity(c?.cityId)
      },
    })
    const slice = this.personnel.toSlice()
    return {
      ...state,
      persons: slice.persons,
      employments: slice.employments,
      candidates: slice.candidates,
      personEvents: slice.personEvents,
      personnelFormulaSnapshot: slice.snapshot,
      d03SchemaVersion: slice.d03SchemaVersion,
      employees: this.personnel.reconcileEmployeeView(state.employees),
    }
  }

  /**
   * A-2：`Company.cashBalanceCents` 是**派生只读兼容字段**（F-10）。
   * 全仓库只有这里（运行时单点回写）与 `restore` 的读档 hydrate 会写它，且每次都从账本派生；
   * 写完立即做 A-3 一致性断言（fail-loud，不静默对齐）。
   */
  private syncCash(company: Company): void {
    this.finance.syncCash(company)
    this.finance.assertCashConsistent(company)
  }

  // ----- Company -----

  createCompany(params: { name: string; cityId: string; startingMarketId?: string; openingScenario?: OpeningScenario; engineFounder?:boolean; founder?:Business; organizationRules?:boolean }): Company {
    const dayIndex = this.dayIndex
    if (params.startingMarketId !== undefined && !isMarketOpen(params.startingMarketId, dayIndex)) {
      throw new RangeError('Opening market is unavailable')
    }
    const company = createNewCompany({
      id: uuid(),
      name: params.name,
      cityId: params.cityId,
      ...(params.startingMarketId ? { startingMarketId: params.startingMarketId } : {}),
      foundingDay: dayIndex,
      cashCents: 0,
      brand: TUNING.company.startingBrand,
      technologyCapacity: TUNING.company.startingTechnologyCapacity,
      managementCapacity: TUNING.company.managementCapacity,
      monthlyFixedExpenseCents: 0,
    })
    if (params.openingScenario) {
      company.openingScenario = params.openingScenario
      company.studioEstablished = params.openingScenario === 'rescue'
      if(params.organizationRules)company.organization=newOrganization(params.founder??(params.engineFounder?'engine':'game'),company.studioEstablished)
    }
    this.world.companies.push(company)

    // 初始余额 0；启动资金只能由这一笔 advance 交易入账（幂等）
    this.finance.registerCompany(company.id)
    this.finance.postTransaction({
      idempotencyKey: `init:${company.id}:opening-cash`,
      companyId: company.id,
      day: dayIndex,
      category: 'advance',
      amountCents: params.openingScenario === 'rescue' ? RESCUE_STARTING_CASH_CENTS : TUNING.company.startingCashCents,
      description: '公司启动资金',
    })
    this.syncCash(company)
    if(params.openingScenario&&(params.engineFounder||params.founder==='engine'))company.engineLab=newLab(company.name,true)
    if(params.openingScenario && dayIndex>=OPENING_DAY){
      company.industryVersion=INDUSTRY_VERSION
      if(this.startStackVersion)company.stackVersion=this.startStackVersion
      this.seedAiCompanies(dayIndex)
      this.seed1980OpeningCatalog(company.startingMarketId??'north_america',params.openingScenario==='competition')
      if(company.stackVersion===STACK_VERSION)this.seedEarlyToolVendors()
      if(params.openingScenario==='rescue')this.seedRescueBaggage(company)
    }else if (params.openingScenario === 'competition') this.seedOpeningCompetitor()
    else if(company.engineLab)this.seedAiCompanies(this.dayIndex)
    return company
  }

  readReport(id:string){
    const c=this.getPlayerCompany()
    if(c && this.world.products.some(g=>g.id===id && g.companyId===c.id&&this.dayIndex>g.launchDay))c.lastReviewId=id
  }

  saveConcept(id:string,options:string[],reason?:string,evidence?:string){
    const c=this.getPlayerCompany()
    const g=this.world.products.find(p=>p.id===id&&p.companyId===c?.id)
    if(!c||!g||c.lastReviewId!==id||!resolveReleaseDesign(g.genreId,options)||options.join()===g.designOptionIds?.join())return false
    c.nextConcept={source:id,options:[...options],...(reason?{reason}:{}),...(evidence?{evidence}:{})}
    c.learnedFromReview=true
    return true
  }

  getOpeningTutorialProgress() {
    const company = this.getRawPlayerCompany()
    if (!company?.openingScenario || company.openingScenario === 'free') return null
    const inherited = this.world.products.find(p=>p.companyId===company.id&&p.launchDay<company.foundingDay)
    const hasProject = this.world.projects.some(p=>p.companyId===company.id&&p.phase!=='CANCELLED'&&p.id!==inherited?.sourceProjectId)
    const releases=this.world.products.filter(p=>p.companyId===company.id&&p.launchDay>=company.foundingDay)
    const released = releases.length>0
    const madeSale = releases.some(p=>p.salesByPeriod.length>0)
    const hasReserve = (this.getFinancialOverview()?.availableCashCents ?? 0) >= TUTORIAL_CASH_RESERVE_CENTS
    const settled=releases.some(g=>this.dayIndex>g.launchDay&&g.id===company.lastReviewId)
    const k=company.organization?.founder
    if(isSector(k)){
      const rows=ventures(company).filter(v=>v.kind===k),sold=rows.some(v=>v.income>0)
      return {scenario:company.openingScenario,hasProject:!!rows.length,released:rows.some(v=>v.mandate?v.mandate.launched!==undefined:v.ready<=this.dayIndex),madeSale:sold,hasReserve,ready:sold&&(company.openingScenario==='rescue'?hasReserve:qualificationsCount(company,k)>=(company.openingScenario==='competition'?2:1)),completed:company.tutorialCompletedDay!==undefined}
    }
    if(company.engineLab?.founder){
      const lab=company.engineLab
      const ready=!!lab.deals.length&&(company.openingScenario==='competition'?
        new Set(lab.deals.map(d=>d.buyer)).size>=2:company.openingScenario==='rescue'?hasReserve:labTotals(lab).net>0&&(
          lab.deals.every(d=>!d.snapshot)||projectHistory(this.world).some(p=>p.companyId!==company.id&&p.phase!=='CANCELLED'&&p.technicalPlan?.engine.origin==='license'&&p.technicalPlan.engine.seller===company.id)))
      return {scenario:company.openingScenario,hasProject:!!lab.build||!!lab.releases.length,released:!!lab.releases.length,
        madeSale:!!lab.deals.length,hasReserve,ready,completed:company.tutorialCompletedDay!==undefined}
    }
    const ready = settled && Boolean(company.lastReviewId) && (company.openingScenario === 'competition' ||
      (hasReserve && (company.openingScenario==='rescue' || !!company.learnedFromReview)))
    return { scenario: company.openingScenario, hasProject, released, madeSale, hasReserve, ready, completed: company.tutorialCompletedDay !== undefined }
  }

  completeOpeningTutorial(): boolean {
    const company = this.getPlayerCompany()
    const progress = this.getOpeningTutorialProgress()
    if (!company || !progress?.ready) return false
    if (company.tutorialCompletedDay === undefined) company.tutorialCompletedDay = this.dayIndex
    return true
  }

  canEstablishStudio(): boolean {
    const company = this.getPlayerCompany()
    if (!company || company.studioEstablished !== false) return false
    if(ventures(company).some(v=>v.income>v.cost))return true
    if(company.engineLab&&labTotals(company.engineLab).net>0)return true
    const transactions = this.finance.getTransactionsByCompany(company.id)
    return this.world.products.some(product => {
      if (product.companyId !== company.id || product.salesByPeriod.length === 0) return false
      const project = this.world.projects.find(candidate => candidate.id === product.sourceProjectId)
      if (!project) return false
      const revenue = product.salesByPeriod.reduce((sum, row) => sum + row.netSalesRevenueCents, 0)
      const refunds = transactions.filter(tx => tx.referenceId === product.id && (tx.category==='customer_refund'||(tx.category==='platform_fee'&&tx.amountCents>0)))
        .reduce((sum, tx) => sum + tx.amountCents, 0)
      return revenue + refunds > project.budgetSpentCents
    })
  }

  establishStudio(): boolean {
    const company = this.getPlayerCompany()
    if (!company || !this.canEstablishStudio()) return false
    company.studioEstablished = true
    if(company.organization){company.organization.stage=1;company.growthStage='small_studio'}
    return true
  }

  distributionPartners(){
    return this.world.companies.filter(c=>!c.isPlayer&&c.status==='active').slice(0,3)
  }
  industryOrder(o:Order){
    const c=this.getPlayerCompany(),day=this.dayIndex,k=o.kind
    const fail=(message:string)=>({success:false,message})
    if(this.getRawPlayerCompany()?.status==='bankrupt')return fail('公司正在重组，暂不能追加投入。请到财务页查看还款与周转贷款。')
    if(!c?.organization||c.status!=='active'||c.archivedDay!==undefined||!isSector(k)||!canOperate(c,k))return fail('该业务尚未开放。')
    const all=ventures(c),unit=businessUnit(c,k)
    const devices=deviceTargets(day,c.startingMarketId,c)
    const target=devices.find(d=>d.id===o.target)
    const game=this.world.products.find(p=>p.id===o.target&&p.companyId!==c.id&&p.status==='active')
    const tier=o.tier??0
    if(![0,1,2].includes(tier))return fail('请选择有效档位。')
    const row=all.find(x=>x.id===o.id&&x.kind===k&&!x.closed)
    const investing=k==='publishing'&&o.action==='invest'
    const start=o.action==='start'||investing
    if(!start&&(!row||!row.mandate&&!live(row,day)))return fail('尚未投入运营。')
    const v:Venture=row??{id:uuid(),name:o.name?.trim().slice(0,28)||'',kind:k,devices:[],start:day,ready:day+launchDays(k,tier),cost:0,income:0,stock:0,units:0,users:0,price:0,tier,games:[],region:c.startingMarketId??'north_america',last:'',lastDay:day,...(unit?{unitId:unit.id}:{})}
    const e=k==='platform'&&!start?v.community??(v.community=openCommunity(v,day)):undefined
    const policy=e&&platformDecision(o,e,day)
    let recipient:Company|undefined
    const price=o.price??0
    const validPrice=Number.isInteger(price)&&(k==='hardware'?price>=3000&&price<=100000:price>=5&&price<=25)
    let cost=0,message='',apply=()=>{}
    if(start){
      if(row||!investing&&all.some(x=>x.kind===k&&!x.closed&&!x.mandate&&x.ready>day))return fail('请先完成当前筹备。')
      if(all.filter(x=>x.kind===k&&!x.closed).length>=2+(c.organization.stage*2))return fail('经营容量已满。可结束旧项目或晋升企业。')
      if(k==='hardware'&&o.design){
        const parsed=blueprint.safeParse(o.design),bucket=family(day)
        if(!parsed.success||!bucket||!v.name||!validPrice||all.some(x=>x.kind===k&&x.name===v.name))return fail('请检查主机名称、售价和架构。')
        const b=parsed.data,prior=consoles(c).find(x=>x.id===b.previous)
        if(!eraParts(day).media[b.media]||b.previous&&!prior||b.backward&&!prior)return fail('介质或上代机型不可用。')
        const q=quoteConsole(day,b)
        v.devices=[v.id];v.price=price;v.ready=day+q.days
        v.console={...b,bucket,generation:1+(prior?.console?.generation??0),performance:q.performance,cost:q.cost,support:0,automatic:false,fees:0,copies:0,feedback:[]}
        cost=q.investment
        message='独立架构研发中。验证完成后生产首批主机即可上市。'
      }else if(investing){
        const p=scouting(all,this.world.projects,this.world.companies).find(x=>x.id===o.target)
        if(!p)return fail('该项目已签约、停止开发或已经上市。')
        const terms=offer(all,p,tier,day)
        const rate=o.price??terms.limit
        if(!Number.isInteger(rate)||rate<10||rate>terms.limit)return fail('工作室希望保留更多收入，当前最高接受 '+terms.limit+'%。')
        recipient=this.world.companies.find(x=>x.id===p.companyId)!
        const machine=consoles(c).find(x=>x.id===p.technicalPlan?.deviceId)
        const source=all.find(x=>x.id===o.origin&&x.mandate?.rights&&x.mandate.studio===p.companyId&&x.mandate.genre===p.genreId)
        if(o.origin&&(!source||!source.games[0]||p.predecessorProductId))return fail('续作需要同一工作室、同一类型的原创项目与已购买的系列权利。')
        v.name=source?source.name+' · 续篇 '+(2+all.filter(t=>t.mandate?.origin===source.games[0]).length):p.name
        v.region=machine?.region??c.startingMarketId??'north_america'
        v.devices=[regionalDevice(p)];v.price=rate
        v.ready=Math.max(day+1,p.plannedLaunchDay)
        cost=terms.advance
        v.mandate={project:p.id,studio:p.companyId,genre:p.genreId,advance:cost,slot:v.ready,channel:0,demo:0,campaign:false,concession:rate<=terms.limit-3,rights:false,partnerUntil:0,
          origin:source?.games[0],opening:0,rivals:0,buzz:0,gross:0,events:['已付研发预付款。项目取消时投资无法收回。']}
        apply=()=>{if(source){p.name=v.name;p.productName=v.name;p.predecessorProductId=source.games[0]!}}
        message='已投资《'+v.name+'》。可调整首发计划，开发完成后自动发行。'
      }else if(k==='publishing'){
        if(!game||game.publisher&&game.publisher.until>=day||game.publisher?.owner===c.id)return fail('请选择尚未代理的在售游戏。')
        v.name=game.name;v.region=game.launchMarketId??v.region;v.devices=[deviceOf(game)];v.games=[game.id];v.price=Math.round(commission(tier)*100)
        apply=()=>{game.publisher={owner:c.id,name:c.name,venture:v.id,rate:commission(tier),from:v.ready,boost:dealBoost(tier),until:v.ready+179}}
        message='签下《'+game.name+'》，推广准备中，合同至上线后 180 天。'
      }else{
        if(!target||k==='hardware'&&target.maker||!v.name||!validPrice)return fail('请检查产品名称、兼容设备与价格。')
        if(all.some(x=>x.kind===k&&x.name===v.name))return fail('请为新一代产品起一个新名称。')
        v.devices=[target.id];v.price=price
        message=k==='platform'?'平台筹建中。上线后邀请作品入驻。':'样机研发中。通过验证后可投产。'
      }
      if(k==='platform')v.community=openCommunity(v,v.ready)
      if(!investing)cost=Math.round((cost||investment(k,tier))*taskBonus(c,k,day))
      if(k==='publishing'&&!investing)v.agencyThreshold=cost*4
    }else if(v.mandate&&o.action!=='promote'){
      const m=v.mandate
      const p=this.world.projects.find(x=>x.id===m.project)
      const studio=this.world.companies.find(x=>x.id===m.studio&&x.status==='active')
      if(!p||!studio)return fail('工作室已退出或项目不存在。')
      if(m.launched!==undefined){
        if(o.action==='rights'&&!m.rights){
          cost=rightsFee(v);recipient=studio
          apply=()=>{m.rights=true};message='已获得系列续作权，可在原工作室的同类型新项目上使用。'
        }else if(o.action==='partnership'&&standing(all,studio.id,day).trust>=1&&!standing(all,studio.id,day).partner){
          cost=65000;recipient=studio
          apply=()=>{m.partnerUntil=day+730};message='签订两年合作，后续预付降低 20%，可谈分成提高 3 个百分点。'
        }else return fail('该项合作当前不可用。')
      }else if(o.action==='schedule'){
        const market=o.region??v.region,slot=o.slot??m.slot,channel=o.channel??m.channel
        const fixed=consoles(c).find(x=>x.id===p.technicalPlan?.deviceId)
        if(!MARKET_PROFILE[market]||!isMarketOpen(market,day)||fixed&&fixed.region!==market)return fail('该地区暂不可发行。')
        const window=launchWindow(v.start,p.plannedLaunchDay,day,m)
        if(!Number.isInteger(slot)||slot<window.first||slot>window.last)return fail('档期已不可用，请重新查看首发计划。')
        if(!Number.isInteger(channel)||channel<m.channel||channel>2)return fail('已支付的渠道不能降档。')
        if(market!==v.region&&(m.demo||m.campaign||m.channel))return fail('已在当地开展推广或铺货，不能更换地区。')
        cost=channelCosts[channel]!-channelCosts[m.channel]!
        apply=()=>{
          if(m.slot<=day){m.missedSlot=m.slot;journal(m,'错过首发后重新排期，发行权期限保持不变。')}
          v.region=market;v.ready=m.slot=slot;m.channel=channel
        }
        message='首发计划已更新，采用'+channelNames[channel]+'。未按期完成将顺延。'
      }else if(o.action==='demo'&&!m.demo){
        const result=checkDemo(p,this.world.products,v.region)
        cost=18000;apply=()=>{m.demo=result}
        message=(['CONCEPT','PRE_PRODUCTION'].includes(p.phase)?'早期概念试玩，仅供参考。':'按当前版本试玩。')+(result===2?'玩家反响热烈，专业渠道更有效。':'反响一般，可扩大铺货或避开同类新作。')
      }else if(o.action==='press'&&!m.campaign){
        cost=42000;apply=()=>{m.campaign=true;m.pressDay=day};message='已启动预热，宣传满 30 天可获得完整宣传效果。'
      }else return fail('合约尚在履行，请等待发售。')
    }else if(v.mandate&&v.mandate.launched===undefined){
      return fail('尚未发售，请使用发售前预热。')
    }else if(e&&policy){
      if(o.action==='festival'&&!this.world.products.some(p=>p.status==='active'&&(p.technicalPlan?.store===v.id||availableDeal(p.storefront,day)?.venture===v.id)))return fail('请先签下至少一款在售作品。')
      cost=policy.cost;message=policy.message;apply=policy.apply
    }else if(v.console&&o.action==='rate'&&Number.isInteger(price)&&price>=0&&price<=30){
      apply=()=>{v.console!.rate=price};message='新项目按新抽成签约，旧作和在研项目沿用原条款。'
    }else if(v.console&&o.action==='support'&&v.console.support<3){
      cost=(v.console.support+1)*85000;apply=()=>{v.console!.support++};message='开发套件已升级，接入成本下降。'
    }else if(v.console&&o.action==='automatic'&&v.console.released!==undefined){
      apply=()=>{v.console!.automatic=!v.console!.automatic};message=v.console.automatic?'已暂停补货。':'库存低于 50 台时每周自动补充 100 台。'
    }else if(o.action==='close'){
      if(e&&e.campaignUntil>=day)return fail('促销尚未结束，需先完成补贴结算。')
      if(v.console&&this.world.projects.some(p=>p.technicalPlan?.deviceId===v.id&&projectInProgress(p)))return fail('有开发商正在制作本机游戏，暂不能停产。')
      if(k==='publishing'&&day<=v.ready+179&&this.world.products.find(p=>p.id===v.games[0])?.status==='active')return fail('履约期间不能撤销。')
      if(e&&e.campaignBudget>0)return fail('尚有游戏节补贴待结算，请在活动结束后再关闭平台。')
      if(k==='platform'&&this.world.products.some(p=>p.status==='active'&&p.technicalPlan?.store===v.id))return fail('仍有自家作品在平台销售。')
      if(k==='platform'&&this.world.projects.some(p=>p.technicalPlan?.store===v.id&&projectInProgress(p)))return fail('有在研游戏依赖此平台。')
      if(k==='platform'&&this.world.products.some(p=>p.storefront?.venture===v.id&&p.storefront.until>=day&&p.status==='active'))return fail('仍有平台合约在履行。')
      apply=()=>{v.closed=day};message='结束经营，剩余存货已核销。'
    }else if(o.action==='produce'&&k==='hardware'){
      const n=o.batch??0
      if(![10,50,100,200].includes(n)||v.stock+n>500||!v.console&&!devices.some(d=>v.devices.includes(d.id)))return fail('检查库存上限或设备是否已退市。')
      cost=n*(v.console?.cost??unitCost(v.tier));apply=()=>{v.stock+=n;if(v.console)v.console.released??=day};message=(v.console&&v.console.released===undefined?'主机上市 · ':'')+'完成生产 '+n+' 台，下周结算销售。'
    }else if(o.action==='price'&&k!=='publishing'&&validPrice){
      apply=()=>{v.price=price};message=k==='hardware'?'新售价已生效。':'新费率仅用于后续入驻。'
    }else if(o.action==='port'&&k==='platform'&&target&&!v.devices.includes(target.id)){
      cost=55000;apply=()=>{v.devices.push(target.id)};message='新增兼容 '+target.label
    }else if((o.action==='invite'||o.action==='exclusive')&&e){
      if(!game)return fail('作品已停售或不存在。')
      const offer=enrollment(v,game,day)
      const exclusive=o.action==='exclusive'
      if(!offer.eligible)return fail('作品不兼容或已有平台合约。')
      if(v.price>offer.limit)return fail('对方能接受的最高抽成为 '+offer.limit+'%，请降低报价或提升社区吸引力。')
      const inbound=e.applications.includes(game.id)
      if(exclusive){
        recipient=this.world.companies.find(x=>x.id===game.companyId&&x.status==='active')
        if(!recipient)return fail('原开发商已停止经营。')
        if((o.price??0)<offer.bid)return fail('对方要求保底 $'+(offer.bid/100).toFixed(2)+'，未签约。')
      }
      cost=exclusive?offer.bid:inbound?0:10000
      apply=()=>{
        if(!v.games.includes(game.id))v.games.push(game.id)
        e.applications=e.applications.filter(id=>id!==game.id)
        game.storefront={owner:c.id,name:v.name,venture:v.id,rate:v.price/100,from:day,boost:0,until:day+180,...(exclusive?{exclusiveUntil:day+90}:{})}
      }
      message='《'+game.name+'》签约 180 天，明日起生效。'+(exclusive?'前 90 天独占，保底款已付给开发商。':'')
    }else if(o.action==='promote'&&k==='publishing'){
      const d=this.world.products.find(p=>p.id===v.games[0]&&p.status==='active')?.publisher
      if(!d||d.venture!==v.id||d.until<=day||d.boost>=1)return fail('推广已满或合同结束。')
      cost=24000;apply=()=>{d.boost+=.2;v.officePromotion=true};message='追加宣传，市场触达提升。'
    }else return fail('无效的经营指令。')
    if(cost){
      if((this.getFinancialOverview()?.availableCashCents??0)<cost)return fail('可用现金不足。')
      const owner=c.organization.units.find(x=>x.id===v.unitId&&x.closed===undefined)??unit
      if(owner&&owner.spent+cost>owner.budget)return fail('请先在企业管理页为业务单位分配经费。')
      const key='venture:'+uuid()
      const out={idempotencyKey:key,referenceId:v.id,companyId:c.id,day,category:'project_expense' as const,amountCents:-cost,description:v.name+' · '+message}
      const tx=recipient?this.finance.bulkPostTransactions([out,{...out,companyId:recipient.id,idempotencyKey:key+':studio',category:'contract_payment',amountCents:cost}]):this.finance.postTransaction(out)
      if(!tx.success)return fail('扣款失败。')
      if(recipient)this.syncCash(recipient)
      // Only consumed rebates are expenses. Unused funds stay reserved until settlement.
      if(e)e.current.expenses+=cost-(o.action==='festival'?festivalPool:0)
      if(owner)owner.spent+=cost
      v.cost+=cost;this.syncCash(c)
    }
    apply()
    if(v.mandate&&!start)journal(v.mandate,message)
    if(e)announce(e,message)
    if(start){
      c.organization.ventures=[...all,v]
      stamp(c,k,v.id,v.name,day)
    }
    if(start||o.action==='produce'&&v.console?.released===day)bindNew(this.world,c,k,day,v.id)
    v.last=message;v.lastDay=day;c.version++
    return {success:true,message}
  }

  private settleNetwork(){
    const c=this.getRawPlayerCompany(),day=this.dayIndex
    if(!c?.organization||c.archivedDay!==undefined)return
    const all=ventures(c)
    if(!all.length)return
    const products=this.world.products
    const operating=all.filter(v=>live(v,day)&&(!v.mandate||v.mandate.launched!==undefined))
    const machines=consoles(c)
    for(const v of machines){
      const x=v.console!
      for(const p of products){
        if(p.technicalPlan?.deviceId!==v.id)continue
        if(!v.games.includes(p.id))v.games.push(p.id)
        for(let i=p.salesByPeriod.length-1;i>=0;i--){
        const r=p.salesByPeriod[i]!
        if(r.dayIndex!==day)break
        x.copies+=r.grossUnits
        const fee=p.companyId===c.id?0:Math.floor(r.grossRevenueCents*p.technicalPlan.channelRate)
        x.fees+=fee;v.income+=fee
        }
      }
      if(day%7===0&&!v.closed&&x.automatic&&v.stock<50){
        const result=this.industryOrder({kind:'hardware',id:v.id,action:'produce',batch:100})
        if(!result.success){x.automatic=false;v.last='补货停止 · '+result.message;v.lastDay=day}
      }
    }
    if(!operating.length){if(machines.length)this.syncCash(c);return}
    const devices=deviceTargets(day,c.startingMarketId,c)
    const installed=(bucket:string,region:string)=>Math.floor(platformInstallBaseUnits(bucket,day)*platformMarketShare(bucket,region,day))
    for(const v of operating){
      if(!v.mandate&&day===v.ready){v.lastDay=day;v.last=v.kind==='hardware'?'样机通过验证，可以投产。':v.kind==='platform'?'平台上线，等待作品入驻。':'宣传上线，开始结算分成。'}
      if(v.kind==='hardware')continue
      if(v.kind==='platform'){
        tickPlatform(v,day,products,c.id,(amount,reason)=>{
          const tx=this.finance.postTransaction({idempotencyKey:'platform:'+v.id+':'+day+':'+reason,companyId:c.id,day,referenceId:v.id,category:amount>0?'contract_payment':'project_expense',amountCents:amount,description:v.name+' · '+reason},{allowNegativeBalance:true})
          if(!tx.success)throw new Error('平台月结失败')
        },signature(invention(c,'platform',v.id,day),day),(p,n)=>{recordAudience(c,v,n,p,day,this.world);recordUnits(c,'platform',day,n)})
        continue
      }
      let cash=0,units=0,active=0
      for(const id of v.games){
        const g=products.find(p=>p.id===id)
        if(!g||availableDeal(g.publisher,day)?.venture!==v.id)continue
        if(g.status==='active')active++
        for(let i=g.salesByPeriod.length-1;i>=0;i--){
          const r=g.salesByPeriod[i]!
          if(r.dayIndex!==day)break
          cash+=Math.floor(r.grossRevenueCents*g.publisher!.rate);units+=r.grossUnits
          recordAudience(c,v,r.grossUnits,g,day,this.world);recordUnits(c,'publishing',day,r.grossUnits)
          if(v.mandate){v.mandate.gross+=r.grossRevenueCents;if(day>=saleStart(g)&&day<=weekEnd(g))v.mandate.opening+=r.grossUnits}
        }
      }
      v.units+=units;v.income+=cash
      if(cash||units){v.lastDay=day;v.last='今日成交 '+units+' 笔，分成 $'+(cash/100).toFixed(2)}
      if(v.agencyThreshold&&v.income>=v.agencyThreshold&&active&&day<v.ready+179){
        const deal=products.find(p=>p.id===v.games[0])?.publisher
        if(deal?.venture===v.id&&v.price===Math.round(commission(v.tier)*100)){
          v.price/=2
          deal.rate=v.price/100
          v.last+=' 达到签约回款线，次日起按 '+v.price+'% 分成。'
        }
      }
      if(v.kind==='publishing'&&(!active||day>=v.ready+179)){v.closed=day;v.lastDay=day;v.last=active?'合约到期':'合作作品已停售'}
    }
    if(day%7===0){
      const stocked=operating.filter(x=>x.kind==='hardware'&&x.stock>0)
      for(const v of stocked){
        const compatible=products.filter(p=>p.status==='active'&&v.devices.includes(deviceOf(p)))
        const competition=stocked.filter(x=>x.devices[0]===v.devices[0]).length
        const support=operating.some(x=>x.kind==='platform'&&x.devices.includes(v.devices[0]!)&&x.users>0)
        const device=devices.find(d=>v.devices.includes(d.id))
        const base=device?installed(device.bucket,v.region):0
        const saturated=operating.filter(x=>x.kind==='hardware'&&x.devices.some(id=>devices.some(d=>d.id===id&&d.bucket===device?.bucket))).reduce((n,x)=>n+x.users,0)
        const demand=device?Math.min(1.6,.85+Math.sqrt(base/1000000))*(5+v.tier*3+Math.min(12,compatible.length*2)+(support?3:0))*Math.max(0,2.3-v.price/unitCost(v.tier))*Math.max(.1,1-(day-v.ready)/800)/Math.max(1,competition):0
        const brandFactor=backing(c,'hardware',v.id,day)*effect(c,'hardware',day,v.price>1.6*(v.console?.cost??unitCost(v.tier)))*hotHardware(c,this.world,v.id,day)*eventEffect(c,'hardware',day,v.price>1.6*(v.console?.cost??unitCost(v.tier)))*machineEffect(c,v)*hardwareBrand(c,v.id,day,v.price,v.console?.cost??unitCost(v.tier))
        const own=v.console?consoleDemand(v,day,machines,products,
          this.world.projects.filter(p=>projectInProgress(p)&&p.technicalPlan?.deviceId===v.id&&p.plannedLaunchDay>=day).length,invention(c,'hardware',v.id,day),spotlight(c,'hardware',v.id,day),brandFactor):undefined
        const sold=own?.sold??Math.min(v.stock,Math.max(0,base-saturated),Math.floor(demand*brandFactor))
        v.lastDay=day;v.last=sold?'本周售出 '+sold+' 台，兼容在售作品 '+(own?.library??compatible.length)+' 款。':'本周零成交，请检查售价、机龄或设备退市情况。'
        if(own&&!own.library)v.last+=own.pipeline?' '+own.pipeline+' 款按期在研，期待只能短期带动销量。':' 尚无按期在研作品，尝鲜需求正在消退。'
        if(own)v.last+=' 同区活跃竞品设备 '+own.rivals+' 种。'+(own.orders>sold?' 缺货错过 '+(own.orders-sold)+' 台。':'')
        if(!sold)continue
        const amount=sold*v.price
        if(!this.finance.postTransaction({idempotencyKey:'machine:'+v.id+':'+day,companyId:c.id,day,referenceId:v.id,category:'sales_revenue',amountCents:amount,description:v.name+' · 售出 '+sold+' 台'}).success)throw new Error('硬件结算失败')
        recordAudience(c,v,sold);recordUnits(c,'hardware',day,sold)
        v.units+=sold;v.users+=sold;v.stock-=sold;v.income+=amount
      }
    }
    this.syncCash(c)
  }


  organizationProgress() {
    const c=this.getRawPlayerCompany()
    if(!c?.organization)return null
    const org=c.organization, day=this.dayIndex
    const staff=this.world.employees.filter(e=>e.companyId===c.id&&e.status==='hired')
    const transactions=this.finance.getTransactionsByCompany(c.id)
    const games=ownGames(c,this.world.products,this.world.projects)
    const sold=games.filter(g=>g.salesByPeriod.some(r=>r.grossUnits>0))
    const adjusted=new Map<string,number>()
    for(const t of transactions)if(t.referenceId&&(t.category==='customer_refund'||(t.category==='platform_fee'&&t.amountCents>0))){
      adjusted.set(t.referenceId,(adjusted.get(t.referenceId)??0)+t.amountCents)
    }
    const profitable=sold.filter(g=>{
      const cost=this.world.projects.find(p=>p.id===g.sourceProjectId)?.budgetSpentCents??Infinity
      const net=g.salesByPeriod.reduce((n,r)=>n+r.netSalesRevenueCents,0)+(adjusted.get(g.id)??0)
      return net>cost
    })
    const adopted=projectHistory(this.world).filter(p=>p.companyId!==c.id&&p.phase!=='CANCELLED'&&p.technicalPlan?.engine.seller===c.id&&p.technicalPlan.engine.origin==='license')
    const launched=adopted.filter(p=>p.phase==='LAUNCHED')
    const actualClients=new Set(adopted.map(p=>p.companyId)).size
    const renewed=(c.engineLab?.deals??[]).some(d=>adopted.some(p=>p.companyId===d.buyer&&p.createdAt<d.start))
    const monthly=monthlyRent(c)+staff.reduce((n,e)=>n+e.salaryMonthlyCents,0)
    const reserve=(months:number,extra=0)=>{
      const debt=c.loan?.installments.filter(i=>i.paidDay===undefined&&i.dueDay<=day+months*31).reduce((n,i)=>n+i.amountCents,0)??0
      const cash=this.finance.getCashBalance(c.id)
      const available=this.getFinancialOverview()?.availableCashCents??0
      return available>=extra&&cash>=months*monthly+debt+extra&&available+Math.min(monthly,Math.max(0,cash-available))>=monthly*months+extra
    }
    const cashYear=transactions.filter(t=>t.day>day-365&&!['advance','loan_proceeds','loan_repayment','asset_sale'].includes(t.category)).reduce((n,t)=>n+t.amountCents,0)
    const tasks=org.tasks.filter(t=>t.finished!==undefined&&!t.cancelled&&t.leader!=='founder')
    const distinctUnits=activeDepartments(c).filter(d=>d.leader!=='founder'&&departmentSpec(d.type)?.business!=='shared'&&org.tasks.some(t=>t.department===d.id&&t.finished!==undefined&&!t.cancelled))
    const gameReady=sold.length>=2&&profitable.length>=1
    const engineReady=adopted.length>=2&&launched.length>=1
    const matureGame=profitable.length>=3||profitable.some(g=>profitable.some(p=>p.id===g.predecessorProductId))
    const matureEngine=launched.length>=3&&(renewed||actualClients>=2)
    const checks=org.stage===0?[{label:'本业首次实际回本',ok:this.canEstablishStudio()}]:
       org.stage===1?[{label:'本业累计交付',ok:org.businesses.some(b=>isSector(b)?qualificationsCount(c,b)>=2:b==='game'?gameReady:engineReady)},{label:'至少一名对应专业人员',ok:staff.some(e=>org.businesses.some(b=>isSector(b)?(departmentSpec(b+'_ops')!.roles as readonly string[]).includes(e.role):b==='game'?['designer','artist','producer','qa','programmer'].includes(e.role):['programmer','qa','producer'].includes(e.role)))},{label:'至少三个月周转资金',ok:reserve(3,departmentCost*3)}]:
       org.stage===2?[{label:'本业成熟业绩',ok:org.businesses.some(b=>isSector(b)?qualificationsCount(c,b)>=4:b==='game'?matureGame:matureEngine)},{label:'过去一年净经营现金为正',ok:day-c.foundingDay>=365&&cashYear>0},{label:'至少六个月周转资金',ok:reserve(6)},{label:'员工负责人完成两项任务',ok:tasks.length>=2}]:
       org.stage===3?[{label:'两个负责人独立交付的业务团队',ok:distinctUnits.length>=2},{label:'集团六个月周转资金',ok:reserve(6,120000)}]:[]
    const internalEngine=activeDepartments(c).some(d=>d.type==='engine_research')
    const internalGame=activeDepartments(c).some(d=>d.type==='game_production')
    const engineValidated=games.some(g=>g.technicalPlan?.engine.origin==='own'&&g.technicalPlan.engine.seller===c.id&&g.technicalPlan.engine.capabilities.length>0)
    const prototype=this.world.projects.find(p=>p.companyId===c.id&&p.phase==='READY_TO_LAUNCH')
    return {org,staff,sold:sold.length,profitable:profitable.length,adopted:adopted.length,launched:launched.length,monthly,cashYear,checks,ready:checks.length>0&&checks.every(k=>k.ok),internalEngine,internalGame,engineValidated,prototype,distinctUnits}
  }

  advanceOrganization(unitDepartments?:string[]):boolean {
    const c=this.getPlayerCompany(),progress=this.organizationProgress()
    if(!c?.organization||c.archivedDay!==undefined||!progress?.ready||c.organization.stage===1)return false
    if(c.organization.stage===0)return this.establishStudio()
    const selected=unitDepartments?[...new Set(unitDepartments)]:progress.distinctUnits.slice(0,2).map(d=>d.id)
    if(c.organization.stage===3&&(selected.length<2||selected.some(id=>!progress.distinctUnits.some(d=>d.id===id))))return false
    c.organization.stage++
    c.growthStage=c.organization.stage===3?'mid_publisher':'mature'
    if(c.organization.stage===4){
      for(const d of progress.distinctUnits.filter(d=>selected.includes(d.id))){
        c.organization.units.push({id:uuid(),department:d.id,name:departmentSpec(d.type)!.name,budget:0,spent:0})
      }
    }
    c.version++
    return true
  }

  configureDepartment(type:string,leader:string,member:string,id?:string):CommandOutcome {
    const c=this.getPlayerCompany(),p=this.organizationProgress()
    const fail=(message:string)=>({success:false,message})
    if(!c?.organization||!p||c.archivedDay!==undefined)return fail('当前公司无法调整部门。')
    const org=c.organization,spec=departmentSpec(type)
    const opening=org.stage===1
    if(!spec||!departmentEligible(c,type,opening?2:org.stage)||opening&&!p.ready)return fail('尚未达到部门开放条件。')
    const existing=id?activeDepartments(c).find(d=>d.id===id&&d.type===type):undefined
    if(id&&!existing)return fail('部门不存在。')
    if(!id&&activeDepartments(c).some(d=>d.type===type))return fail('该部门已经成立。')
    const used=new Set(activeDepartments(c).filter(d=>d.id!==id).flatMap(departmentPeople))
    const active=activeProjectPeople(this.world.projects,c.id)
    const reserved=busyTaskPeople(c)
    if(c.engineLab?.build||runningTasks(c).some(t=>t.department===id||t.partner===id))return fail('请先完成正在进行的研发或部门任务。')
    const memberRow=p.staff.find(e=>e.id===member)
    const leaderRow=p.staff.find(e=>e.id===leader)
    if(!memberRow||leader===member||(!leaderRow&&leader!=='founder')||[member,leader].some(k=>used.has(k)||active.has(k)||reserved.has(k)))return fail('请选择两名未被占用的人员，负责人可由创始人担任。')
    if(leader==='founder'&&activeDepartments(c).some(d=>d.id!==id&&d.leader==='founder'))return fail('创始人已负责另一部门。')
    if(![memberRow,leaderRow].some(e=>e&&(spec.roles as readonly EmployeeRole[]).includes(e.role)))return fail('团队至少需要一名对应专业人员。')
    if(!existing&&(this.getFinancialOverview()?.availableCashCents??0)<3*(p.monthly+departmentCost))return fail('需要预留三个月部门运行现金。')
    if(existing){existing.leader=leader;existing.members=[member]}
    else{
      org.departments.push({id:uuid(),type,leader,members:[member],created:this.dayIndex})
      if(opening){org.stage=2;c.growthStage='growing_dev'}
    }
    c.version++
    return {success:true,message:spec.name+' 已配置。'}
  }

  closeDepartment(id:string):boolean {
    const c=this.getPlayerCompany(),d=c&&activeDepartments(c).find(d=>d.id===id)
    if(!c?.organization||!d||c.archivedDay!==undefined||c.engineLab?.build||runningTasks(c).some(t=>t.department===id||t.partner===id))return false
    if(departmentPeople(d).some(k=>activeProjectPeople(this.world.projects,c.id).has(k)))return false
    d.closed=this.dayIndex
    for(const unit of c.organization.units.filter(u=>u.department===id))unit.closed=this.dayIndex
    c.version++
    return true
  }

  startDepartmentTask(id:string,partnerId?:string):CommandOutcome {
    const c=this.getPlayerCompany()
    const d=c&&activeDepartments(c).find(x=>x.id===id)
    const partner=partnerId&&c?activeDepartments(c).find(x=>x.id===partnerId&&x.id!==id):undefined
    const spec=d&&departmentSpec(d.type)
    if(!c?.organization||!d||!spec||c.archivedDay!==undefined||partnerId&&!partner)return {success:false,message:'请选择有效部门。'}
    const people=[...new Set([...departmentPeople(d),...(partner?departmentPeople(partner):[])])]
    const active=activeProjectPeople(this.world.projects,c.id),busy=busyTaskPeople(c)
    const researchPeople=c.engineLab?.build?new Set(staffForBusiness(c,this.world.employees,'engine').map(e=>e.id)):new Set<string>()
    if(people.some(k=>!this.world.employees.some(e=>e.companyId===c.id&&e.status==='hired'&&e.id===k)||active.has(k)||busy.has(k)||researchPeople.has(k)))return {success:false,message:'人员正在执行项目、研发或其他任务，请调整排期。'}
    const cost=spec.days*2000+(partner?20000:0)
    const unit=c.organization.units.find(u=>u.department===id&&u.closed===undefined)
    if(unit&&unit.spent+cost>unit.budget)return {success:false,message:'请先为业务单位分配经费。'}
    if((this.getFinancialOverview()?.availableCashCents??0)<cost)return {success:false,message:'可用现金不足。'}
    const taskId=uuid()
    const payment=this.finance.postTransaction({idempotencyKey:'department:'+taskId,referenceId:taskId,companyId:c.id,day:this.dayIndex,category:'project_expense',amountCents:-cost,description:spec.name+' · '+spec.task})
    if(!payment.success)return {success:false,message:'任务扣费失败。'}
    this.syncCash(c)
    if(unit)unit.spent+=cost
    c.organization.tasks.push({id:taskId,department:id,...(partner?{partner:partner.id}:{}),people,leader:d.leader,started:this.dayIndex,remaining:spec.days,cost})
    return {success:true,message:'任务已开始，预计 '+spec.days+' 天完成。'}
  }

  private advanceDepartmentTasks():void {
    const c=this.getRawPlayerCompany()
    if(!c?.organization||c.status!=='active')return
    for(const task of runningTasks(c)){
      if(task.people.some(id=>!this.world.employees.some(e=>e.id===id&&e.status==='hired'))){task.cancelled=true;task.result='人员离职，任务终止。';continue}
      if(--task.remaining>0)continue
      const p=this.organizationProgress(),d=c.organization.departments.find(x=>x.id===task.department),spec=departmentSpec(d?.type??'')
      task.finished=this.dayIndex
      const games=ownGames(c,this.world.products,this.world.projects)
      const latest=games.at(-1)
      const devices=deviceTargets(this.dayIndex,c.startingMarketId)
      const prospects=spec?.business==='engine'?this.engineProspects():[]
      const nextClient=prospects.filter(x=>!x.live&&x.focus&&x.cap>0).sort((a,b)=>b.cap-a.cap)[0]
      const latestProject=this.world.projects.filter(q=>q.companyId===c.id).at(-1)
      if(spec&&isSector(spec.business))task.result='已完成'+spec.task+'，半年内新项目筹备费降低 2%，累计至多 8%。当前盈利项目 '+delivered(c,spec.business).length+' 个。'
      else switch(spec?.id){
        case 'game_production':task.result=latest?'制作复盘《'+latest.name+'》，当前同类项目可复用既有流程。近半年方案降低下一作基础工作量。':'已完成首个内部制作方案，下一作可使用。';break
        case 'art':task.result=latest?'整理《'+latest.name+'》的画面实现与设备表现，近期可减少相同流程的重复工作。':'已整理基础视觉制作规范。';break
        case 'market':task.result='目前可发行设备 '+devices.length+' 种，活跃同类产品 '+this.world.products.filter(g=>g.status==='active'&&g.genreId===(latest?.genreId??'action')).length+' 款。候选设备 '+devices.slice(0,4).map(x=>x.label).join('、')+'。';break
        case 'series':task.result=latest?'《'+latest.name+'》累计成交 '+latest.salesByPeriod.reduce((n,r)=>n+r.grossUnits,0)+'，购买者评分 '+(wordOfMouth(latest)??'待积累')+'，可进入续作或移植规划。':'尚无已上市作品可复盘。';break
        case 'engine_research':task.result='整理自有技术 '+(c.technicalKnowledge?.length??0)+' 项，已发布 '+(c.engineLab?.releases.length??0)+' 次，近期技术方案降低研发成本。';break
        case 'platform':task.result='已发布兼容设备 '+new Set(c.engineLab?.releases.map(r=>r.deviceId)).size+' 种；当期开放 '+devices.length+' 种。可优先评估 '+devices.slice(-3).map(x=>x.label).join('、')+'。';break
        case 'support':task.result='已实际采用 '+p?.adopted+' 项、上市 '+p?.launched+' 款。当前有 '+prospects.filter(x=>x.live&&!x.applied).length+' 家待接入，需追踪其立项。';break
        case 'licensing':task.result=nextClient?'当前报价机会 '+nextClient.name+' · '+(nextClient.device?.label??'设备待定')+'；可按需求提供 '+nextClient.fit.map(id=>capability(id)?.tech??id).join('、')+'。':'暂时没有可成交的兼容客户，检查研发方向。';break
        case 'quality':task.result=latestProject?'复核《'+latestProject.name+'》 · '+latestProject.phase+'，缺陷估计 '+(latestProject.finalDefectLevel??latestProject.initialDefectLevel??'待实际测试')+'。':'目前还没有进入验证的项目。';break
        case 'operations':task.result='可用员工 '+p?.staff.length+' 名，当前游戏项目 '+this.world.projects.filter(q=>q.companyId===c.id&&projectInProgress(q)).length+' 项，正在执行部门任务 '+runningTasks(c).length+' 个。';break
        case 'talent':{
          const disciplines={designer:'design',programmer:'code',artist:'art',qa:'qa'} as const
          let trained=0,levels=0
          this.withPersonnel(()=>{
            for(const id of task.people){
              const role=p?.staff.find(e=>e.id===id)?.role
              const discipline=disciplines[role as keyof typeof disciplines]
              if(!discipline)continue
              const outcome=this.personnel.recordWorkPackageCompletion(id,discipline,this.dayIndex)
              if(outcome.ok){trained++;if(outcome.value?.leveledUp)levels++}
            }
          })
          task.result='完成 '+trained+' 名专业员工的训练，技能升级 '+levels+' 人。'
          break
        }
        case 'game_division':task.result='制作业务回顾：成交 '+p?.sold+' 款、回本 '+p?.profitable+' 款。';break
        case 'engine_division':task.result='技术业务回顾：实际采用 '+p?.adopted+' 项、上市 '+p?.launched+' 款。';break
        case 'investment':task.result='业务单位剩余任务经费 $'+Math.round(c.organization.units.reduce((n,u)=>n+u.budget-u.spent,0)/100)+'。可依据现金储备重新分配。';break
        case 'shared':task.result='集团已有 '+(c.technicalKnowledge?.length??0)+' 项自有知识，'+activeDepartments(c).length+' 个活跃部门。可组织联合任务复用成果。';break
        default:task.result='月固定支出 $'+Math.round((p?.monthly??0)/100)+'，近一年净经营流水 $'+Math.round((p?.cashYear??0)/100)+'。'
      }
    }
  }

  assignUnitCapital(id:string,budget:number):boolean{
    const c=this.getPlayerCompany(),unit=c?.organization?.units.find(u=>u.id===id)
    if(!c?.organization||!unit||unit.closed!==undefined||c.archivedDay!==undefined||!Number.isSafeInteger(budget)||budget<unit.spent)return false
    const other=c.organization.units.filter(u=>u.id!==id&&u.closed===undefined).reduce((n,u)=>n+u.budget-u.spent,0)
    if(budget-unit.spent+other>(this.getFinancialOverview()?.availableCashCents??0))return false
    unit.budget=budget
    return true
  }

  selectBusinessUnit(id:string):boolean{
    const c=this.getPlayerCompany(),unit=c?.organization?.units.find(u=>u.id===id&&u.closed===undefined)
    const spec=departmentSpec(c?.organization?.departments.find(d=>d.id===unit?.department)?.type??'')
    if(!c?.organization||!unit||!spec||spec.business==='shared'||c.archivedDay!==undefined)return false
    c.organization.activeUnits={...c.organization.activeUnits,[spec.business]:id}
    return true
  }

  createBusinessUnit(departmentId:string):boolean{
    const c=this.getPlayerCompany(),p=this.organizationProgress()
    const d=p?.distinctUnits.find(x=>x.id===departmentId)
    if(!c?.organization||!p||!d||c.organization.stage!==4||c.archivedDay!==undefined||c.organization.units.some(u=>u.department===departmentId&&u.closed===undefined))return false
    if((this.getFinancialOverview()?.availableCashCents??0)<6*(p.monthly+10000))return false
    c.organization.units.push({id:uuid(),department:d.id,name:departmentSpec(d.type)!.name,budget:0,spent:0})
    return true
  }

  unlockBusiness(business:Business):boolean {
    const c=this.getPlayerCompany(),p=this.organizationProgress()
    if(!c?.organization||!p||c.status!=='active'||c.archivedDay!==undefined||canOperate(c,business)||c.organization.stage<2)return false
    if(isSector(business)?!completedTeam(c,business):business==='engine'?!(p.internalEngine&&p.engineValidated):!(p.internalGame&&p.prototype))return false
    c.organization.businesses.push(business)
    c.version++
    return true
  }

  /** Initialize a fictional catalog from reviewed R03 works, with modeled prices.
   *  A regional edition retains its stable evidence reference; past sales stay empty. */
  /** 救援开局：老作品、差口碑与到期债务，让「救回来」有真实包袱 */
  private seedRescueBaggage(company:Company):void{
    company.brand=18
    company.trust=32
    company.loan=createLoanPlan('rescue-debt:'+company.id,this.dayIndex,600_000,TUNING.finance.smallLoan.feeRate,6)
    const launchDay=this.dayIndex-45
    const created=this.withProjects(()=>this.projects.create({
      name:'失控机库',companyId:company.id,genreId:'action',targetPlatformIds:['arcade_classic'],
      audienceSegmentIds:['arcade_enthusiasts'],budgetTotalCapCents:500_000,
      plannedStartDay:launchDay-75,plannedLaunchDay:launchDay,
    })).result
    if(!created)return
    created.phase='READY_TO_LAUNCH'
    const released=this.withProjects(()=>this.projects.launch(created.id,launchDay,28)).result
    if(!released)return
    const p=released.product
    p.qualityProfile={gameplay:40,technical:38,content:42,art:45,innovation:36}
    p.defectLevel=28
    p.finalQualityScore=42
    p.sceneVersion=2
    if(company.startingMarketId)p.launchMarketId=company.startingMarketId
    publishReview(p,this.world.products)
    p.awarenessByMarket=seedInitialAwareness(company.brand,this.dayIndex,p.launchMarketId??'north_america')
    p.awarenessByScope=awarenessByScopeOf(p)
    this.world.products.push(p)
    company.notebook={entries:{[created.id]:{
      question:'上一款《'+p.name+'》口碑不佳，还背着旧债，这次要改什么？',
      evidence:'旧作媒体 '+((p.reviewScore??0)/10).toFixed(1)+'/10 · 遗留贷款 $6,000',day:this.dayIndex,
    }}}
  }

  private seed1980OpeningCatalog(market:string,competition:boolean):void {
    for(const entry of industry.openingGames){
      if(entry.competitionOnly&&!competition)continue
      const rival=this.world.companies.find(c=>c.id===entry.companyId)
      if(!rival||platformAvailability(entry.platform,this.dayIndex)<=0)continue
      const launchDay=entry.segment==='pc_gamers'?this.dayIndex:this.dayIndex-30
      const source=industry.opening.works.find(w=>w.ref===entry.ref)
      const deviceRef=industry.devices.find(d=>d.localId===source?.system)?.ref
      const device=deviceRef?targetDevice(deviceRef+(source?.format.includes('矢量')?':vector':''),this.dayIndex,entry.region):undefined
      const stack=rival.stackVersion===STACK_VERSION&&device?technicalPlan(rival,device,baseSnapshot(rival,device)):undefined
      const created=this.withProjects(()=>this.projects.create({
        name:entry.name,companyId:rival.id,genreId:entry.genre,targetPlatformIds:[entry.platform],
        ...(stack?{technicalPlan:stack}:{}),
        audienceSegmentIds:[entry.segment],budgetTotalCapCents:900_000,plannedStartDay:launchDay,plannedLaunchDay:launchDay
      })).result
      if(!created)throw new Error('Failed to initialize opening catalog: '+entry.name)
      created.phase='READY_TO_LAUNCH'
      const result=this.withProjects(()=>this.projects.launch(created.id,launchDay,entry.priceCents)).result
      if(!result)throw new Error('Failed to initialize opening release: '+entry.name)
      const product=result.product
      product.industryRef=entry.ref
      product.launchMarketId=entry.competitionOnly?market:entry.region
      publishReview(product,this.world.products)
      product.awarenessByMarket=seedInitialAwareness(rival.brand,this.dayIndex,product.launchMarketId)
      product.awarenessByScope=awarenessByScopeOf(product)
      this.world.products.push(product)
    }
  }

  private seedEarlyToolVendors():void {
    const examples=[
      {ref:'co_atari',target:'atari_vcs',cap:'sprite_animation'},
      {ref:'r03_firms_adams',target:'trs80',cap:'script_runtime'},
      {ref:'r03_firms_automated',target:'trs80',cap:'portability'},
      {ref:'co_taito',target:'jp_arc',cap:'collision_physics'},
      {ref:'co_sega',target:'jp_arc',cap:'input_mapping'}
    ]
    for(const example of examples){
      const supplier=this.world.companies.find(c=>c.industryRef===example.ref)
      const ref=industry.devices.find(d=>d.localId===example.target)?.ref
      if(!supplier||!ref||!targetDevice(ref,this.dayIndex,supplier.startingMarketId))continue
      const lab=newLab(supplier.name)
      lab.name=supplier.name+' 开发工具'
      lab.releases.push({module:example.cap,deviceId:ref,started:this.dayIndex,finish:this.dayIndex,published:this.dayIndex,cost:0})
      supplier.engineLab=lab
      supplier.technicalKnowledge=[example.cap]
    }
  }

  private seedOpeningCompetitor(): void {
    this.seedAiCompanies(this.dayIndex)
    const rival = this.world.companies.find(company => company.id === 'ai-lunar_lark')
    if (!rival) return
    // 场景初始时已公开销售的作品。后续沿用正常销售和 AI 决策。
    const project = this.withProjects(() => this.projects.create({
      name: '街机先锋', companyId: rival.id, genreId: 'action',
      targetPlatformIds: ['arcade_pre_1975'], audienceSegmentIds: ['arcade_enthusiasts'],
      budgetTotalCapCents: 900_000, plannedStartDay: this.dayIndex, plannedLaunchDay: this.dayIndex,
    })).result
    if (!project) throw new Error('Failed to set up the opening competitor')
    project.phase = 'READY_TO_LAUNCH'
    const setup = this.withProjects(() => this.projects.launch(project.id, this.dayIndex, 28))
    if (!setup.result) throw new Error('Failed to release the opening competitor')
    const product = setup.result.product
    product.launchMarketId=this.getRawPlayerCompany()?.startingMarketId??'north_america'
    publishReview(product,this.world.products)
    product.awarenessByMarket = seedInitialAwareness(rival.brand, this.dayIndex,product.launchMarketId)
    product.awarenessByScope = awarenessByScopeOf(product)
    this.world.products.push(product)
  }

  getPlayerCompany(): Company | undefined {
    return this.world.companies.find((c) => c.isPlayer && c.status === 'active')
  }

  buildDistribution(market:string){
    const c=this.getPlayerCompany()
    if(!c?.studioEstablished||!c.openingScenario||!isMarketOpen(market,this.dayIndex)||c.startingMarketId===market||c.distribution?.[market]!==undefined)return false
    if((this.getFinancialOverview()?.availableCashCents??0)<CHANNEL_BUILD_COST_CENTS)return false
    const ref='channel:'+market
    const payment=this.finance.postTransaction({idempotencyKey:ref,referenceId:ref,companyId:c.id,day:this.dayIndex,
      category:'marketing',amountCents:-CHANNEL_BUILD_COST_CENTS,description:'自建发行渠道'})
    if(!payment.success)return false
    this.syncCash(c)
    c.distribution={...c.distribution,[market]:this.dayIndex+CHANNEL_BUILD_DAYS}
    return true
  }

  /**
   * 3.14 移植：把已上市作品付费移植到另一台仍在运营的设备。
   * 不另开项目、不占正作编号；预付适配费，到期日当天在新平台上线并继续与原平台并行销售。
   */
  portProduct(productId: string, platformId: string): CommandOutcome<PortOrder> {
    const company = this.getPlayerCompany()
    if (!company?.openingScenario || company.status !== 'active') return {success:false,errorCode:'NO_COMPANY',message:'当前公司无法进行移植。'}
    if (!canOperate(company,'game') && !activeDepartments(company).some(d=>d.type==='game_production')) {
      return {success:false,message:'需要先能经营游戏业务，才能把作品移植到其他设备。'}
    }
    const product = this.world.products.find(p => p.id === productId && p.companyId === company.id)
    if (!product) return {success:false,errorCode:'PRD_NOT_FOUND',message:'只能移植自己已发售的作品。'}
    if (product.status !== 'active' || product.lifecycleStage === 'retired') return {success:false,message:'停售的作品不能再移植。'}
    if (product.technicalPlan?.consoleOwner) return {success:false,message:'自有主机独占作品只在本机销售，不移植到其他设备。'}
    if (company.ports?.some(job => job.productId === product.id)) return {success:false,message:'这部作品已有一项移植正在进行，请等它完成。'}
    const target = portTargets(product, deviceTargets(this.dayIndex, company.startingMarketId, this.getRawPlayerCompany()), this.dayIndex)
      .find(device => device.id === platformId || device.bucket === platformId)
    if (!target) return {success:false,errorCode:'PRJ_PLATFORM_UNAVAILABLE',message:'该平台已是本作发行平台，或当前无法适配。'}
    const project = this.world.projects.find(p => p.id === product.sourceProjectId && p.companyId === company.id)
    const base = portBase(product, project)
    const quote = portQuote({product, target, day: this.dayIndex, baseCostCents: base.costCents, baseDays: base.days})
    if (platformAvailability(target.bucket, quote.readyDay) <= 0) {
      return {success:false,errorCode:'PRJ_PLATFORM_UNAVAILABLE',message:'这台设备会在移植完成前退市，请换一台仍在运营的设备。'}
    }
    const cash = this.getFinancialOverview()?.availableCashCents ?? 0
    if (cash < quote.costCents) {
      return {success:false,errorCode:'PRJ_BUDGET_CAPACITY_EXCEEDS_CASH',message:`移植需要 $${(quote.costCents/100).toLocaleString()}，可用现金 $${(cash/100).toLocaleString()} 不足。`}
    }
    const key = 'port:' + product.id + ':' + target.bucket
    const payment = this.finance.postTransaction({idempotencyKey:key,referenceId:product.id,companyId:company.id,day:this.dayIndex,category:'project_expense',amountCents:-quote.costCents,description:'移植《'+product.name+'》到 '+target.label})
    if (!payment.success) return {success:false,message:'移植费用未支付。'}
    this.syncCash(company)
    const job: PortOrder = {id:key,productId:product.id,platformId:target.bucket,deviceId:target.id,deviceLabel:target.label,costCents:quote.costCents,days:quote.days,startDay:this.dayIndex,readyDay:quote.readyDay}
    company.ports = [...(company.ports ?? []), job]
    company.version++
    company.updatedAt = this.dayIndex
    return {success:true,result:job,message:`已预付 $${(quote.costCents/100).toLocaleString()}，预计 ${quote.days} 天后在 ${target.label} 上线。`}
  }

  /** 3.14：到期移植完工——同一作品新增平台版本，并为新平台的每个市场×受众播种首发认知度。 */
  private completePorts(day: number): void {
    const owner = this.getRawPlayerCompany()
    if (!owner?.ports?.length) return
    const done = owner.ports.filter(job => job.readyDay <= day)
    if (!done.length) return
    const remaining = owner.ports.filter(job => job.readyDay > day)
    const products = this.world.products.map(product => {
      const jobs = done.filter(job => job.productId === product.id)
      if (!jobs.length) return product
      const supportedPlatformIds = [...product.supportedPlatformIds]
      const portedPlatforms = [...(product.portedPlatforms ?? [])]
      const platformPricesCents = {...(product.platformPricesCents ?? {})}
      const awarenessByScope = awarenessByScopeOf(product)
      const awarenessByMarket = {...product.awarenessByMarket}
      const derived = productMarketIds(product) ?? Object.keys(product.awarenessByMarket)
      const markets = derived.length ? derived : [owner.startingMarketId ?? 'north_america']
      let changed = false
      for (const job of jobs) {
        if (supportedPlatformIds.includes(job.platformId)) continue
        changed = true
        supportedPlatformIds.push(job.platformId)
        const ratesByMarket=Object.fromEntries((product.releaseMarkets??[]).map(entry=>{
          const target=targetDevice(job.deviceId,day,entry.marketId,owner)
          // Keep the signed regional deal, substitute the new device's rate.
          const rate=entry.channel==='own'?0:(entry.channel==='partner'?PARTNER_SHARE:0)+(target?.channelRate??0)
          return [entry.marketId,rate]
        }))
        portedPlatforms.push({...((product.releaseMarkets??[]).some(m=>ratesByMarket[m.marketId]!==m.rate)?{ratesByMarket}:{}),platformId: job.platformId, deviceId: job.deviceId, deviceLabel: job.deviceLabel, launchDay: day, costCents: job.costCents})
        // 新平台版本按目标平台的参考价挂牌，不沿用原平台（如街机按局计费）的价格
        if (platformPricesCents[job.platformId] === undefined) {
          const listPrice = referencePriceCents(product.genreId, job.platformId, product.audienceSegmentIds[0] ?? '')
          if (listPrice > 0) platformPricesCents[job.platformId] = listPrice
        }
        for (const market of markets) {
          const brandSeed = seedInitialAwareness(owner.brand, day, market)[market] ?? 0
          const spill = Math.max(brandSeed, (product.awarenessByMarket[market] ?? 0) * PORT_AWARENESS_SPILL)
          for (const segmentId of product.audienceSegmentIds) {
            awarenessByScope[`${market}:${job.platformId}:${segmentId}`] = spill / Math.max(1, product.audienceSegmentIds.length)
          }
          awarenessByMarket[market] = Math.max(awarenessByMarket[market] ?? 0, spill)
        }
      }
      if (!changed) return product
      return {...product, supportedPlatformIds, portedPlatforms, platformPricesCents, awarenessByScope, awarenessByMarket, version: product.version + 1, updatedAt: day}
    })
    this.world = {
      ...this.world,
      products,
      companies: this.world.companies.map(company => company.id === owner.id ? {...company, ports: remaining, version: company.version + 1, updatedAt: day} : company),
    }
  }

  estimateOpeningSales(genreId: string, platformId: string, segmentIds: string[], estimate?: { excludeProductId?:string;marketId?:string;releaseDay: number; projectedQuality: number; techId?:string; themeId?: string; predecessorProductId?:string; designOptionIds?: string[]; priceCents?: number;deviceId?:string;publisherId?:string;network?:TechnicalPlan }) {
    const company = this.getPlayerCompany()
    if (!company?.startingMarketId || !platformId || segmentIds.length === 0) return null
    const market=estimate?.marketId??company.startingMarketId
    const partner=market!==company.startingMarketId&&(company.distribution?.[market]??Infinity)>this.dayIndex
    if(partner&&!company.studioEstablished)return null
    const rank=estimate?.publisherId?this.distributionPartners().findIndex(p=>p.id===estimate.publisherId):-1
    const links=ventures(company).filter(v=>!v.closed&&(v.id===estimate?.network?.store||v.id===estimate?.network?.machine))
    const channel=estimate?.network?.channelRate??(estimate?.deviceId?targetDevice(estimate.deviceId,this.dayIndex,market)?.channelRate??0:0)
    return this.sales.estimateOpeningSales(this.world, {
      selfHosted:!!estimate?.network?.store||!!estimate?.network?.consoleOwner,
      distributionBoost:(rank>=0?dealBoost(rank):0)+Math.min(.35,Math.max(0,...links.map(v=>v.users))/2000),
      partnerRate:(rank>=0?commission(rank):partner?.15:0)+channel,
      companyId: company.id, marketId: company.startingMarketId, genreId, platformId, segmentIds, ...estimate,
    })
  }

  pinLegacy(kind:Business,award:boolean){
    const c=this.getRawPlayerCompany()
    if(!c?.organization?.businesses.includes(kind)||c.archivedDay!==undefined||c.status!=='active')return false
    const log=c.legacy??(c.legacy=newLegacy(this.dayIndex))
    log.pin=kind+(award?'_award':'')
    return true
  }

  readLegacy(){
    const c=this.getRawPlayerCompany()
    if(c?.legacy&&c.archivedDay===undefined)c.legacy.seen=this.dayIndex
  }

  joinCircuit(k:import('@content/organization').Business,id:string,mine?:string,other?:string){
    const c=this.getRawPlayerCompany()
    return !!c&&enter(this.world,c,k,this.dayIndex,id,mine,other)
  }
  answerLetter(index:number,reply:'local'|'tour'|'pass'){
    const c=this.getRawPlayerCompany(),day=this.dayIndex
    const x=c?.legacy?.letters[index]
    if(!x||!c?.organization||c.status!=='active'||c.archivedDay!==undefined||x.reply||day>lastDay(x)||!['local','tour','pass'].includes(reply))
      return '来信已经失效或处理完毕。'
    if(reply!=='pass'&&(!valid(this.world,c,x)||!canOperate(c,x.kind)))return '合作对象已退出，无法再参加。'
    if(reply==='tour'){
      const cost=effects[x.kind][2]*100
      if((this.getFinancialOverview()?.availableCashCents??0)<cost)return '可用资金不足，仍可免费参与。'
      const v=ventures(c).find(v=>v.id===x.target)
      const unit=c.organization.units.find(u=>u.id===v?.unitId&&u.closed===undefined)??businessUnit(c,x.kind)
      if(unit&&unit.spent+cost>unit.budget)return '业务单位经费不足。'
      const key='letter:'+c.id+':'+x.day+':'+x.kind
      const tx=this.finance.postTransaction({idempotencyKey:key,companyId:c.id,day,category:'project_expense',referenceId:v?.id??key,
         amountCents:-cost,description:'行业来信 · '+themes[x.kind][x.variant]+' · '+x.title})
      if(!tx.success)return '款项未支付，来信仍可处理。'
      if(unit)unit.spent+=cost
      if(v){v.cost+=cost;if(v.community)v.community.current.expenses+=cost}
      this.syncCash(c)
    }
    x.base=measure(this.world,c,x)
    x.reply=reply;x.answered=day
    c.version++;c.updatedAt=day
    return ''
  }

  startInnovation(business:Business,target:string,path:0|1,label:string,choice?:0|1){
    const c=this.getRawPlayerCompany(),start=this.dayIndex
    const fail=(message:string)=>({success:false,message})
    if(!c||c.status!=='active'||c.archivedDay!==undefined||!c.organization||!canOperate(c,business))return fail('当前无法开展这项业务。')
    const asset=assets(this.world,c,business,start).find(a=>a.id===target)
    if(!asset||(path!==0&&path!==1)||(choice!==undefined&&choice!==0&&choice!==1))return fail('产品已失效，请重新选择。')
    const history=c.innovations??[]
    if(history.some(x=>x.business===business&&x.target===target))return fail('这款产品已有改进方案。')
    if(history.some(x=>x.ready>start))return fail('请先完成手中的创新项目。')
    const [theme,,price,days]=directions[business][path]
    const cost=price*100,ready=start+days,name=label.trim().slice(0,24)||theme
    const v=ventures(c).find(v=>v.id===target)
    if(v?.kind==='publishing'&&v.games.length){
      const end=this.world.products.find(p=>p.publisher?.venture===target)?.publisher?.until
      if(!end||end<ready)return fail('合约将在改进完成前到期。')
    }
    const unit=c.organization.units.find(x=>x.id===v?.unitId&&x.closed===undefined)??businessUnit(c,business)
    if(unit&&unit.spent+cost>unit.budget)return fail('业务单位剩余经费不足。')
    if((this.getFinancialOverview()?.availableCashCents??0)<cost)return fail('可用现金不足。')
    const id='innovation:'+c.id+':'+business+':'+target
    const tx=this.finance.postTransaction({idempotencyKey:id,companyId:c.id,day:start,category:'project_expense',
      referenceId:v?.id??id,amountCents:-cost,description:'创新工坊 · '+asset.title+' · '+name})
    if(!tx.success)return fail('未能支付改进费。')
    if(unit)unit.spent+=cost
    if(v){v.cost+=cost;if(v.community)v.community.current.expenses+=cost}
    if(business==='engine'&&c.engineLab)c.engineLab.improvementCost=(c.engineLab.improvementCost??0)+cost
    c.innovations=[...history,{business,target,title:asset.title,name,start,ready,cost,path,...(choice===undefined?{}:{prototype:{choice,progress:0}})}]
    c.version++;c.updatedAt=start
    this.syncCash(c)
    return {success:true,message:name+' 已启动。'}
  }

  engineProspects() {
    const player=this.getRawPlayerCompany()
    if(!player?.openingScenario)return []
    const lab=player.engineLab??newLab(player.name)
    const team=studioWork(player,this.world.employees,this.world.products,this.dayIndex)
    return this.world.companies.filter(c=>!c.isPlayer&&c.status==='active').map(c=>{
      const project=this.world.projects.find(p=>p.companyId===c.id&&!['CANCELLED','LAUNCHED'].includes(p.phase))
      const last=this.world.products.filter(g=>g.companyId===c.id).at(-1)
      const legacy=buyerProfile(c,lab,this.dayIndex,project?.genreId??last?.genreId)
      const modern=player.stackVersion===STACK_VERSION
      const device=modern?(targetDevice(project?.technicalPlan?.deviceId??last?.technicalPlan?.deviceId??'',this.dayIndex,c.startingMarketId,this.getRawPlayerCompany())??defaultDevice(last?.supportedPlatformIds[0]??(c.industryRef==='co_activision'?'home_console_g2':c.persona==='indie'?'pc_pre_ibm':'arcade_classic'),this.dayIndex,c.startingMarketId)):undefined
      const release=device?versionSnapshot(player,device.id):undefined
      const needs=device?requestedCapabilities(project?.genreId??last?.genreId??(c.persona==='indie'?'adventure':'action'),device):legacy.needs
      const fit=device?needs.filter(id=>release?.capabilities.includes(id)):legacy.fit
      const focus=fit[0]
      const level=focus?release?.levels[focus]??legacy.level:0
      const marketReleases=modern?[...new Set(c.engineLab?.releases.flatMap(r=>r.deviceId&&targetDevice(r.deviceId,this.dayIndex,c.startingMarketId,this.getRawPlayerCompany())?[r.deviceId]:[])??[])].flatMap(id=>{const v=versionSnapshot(c,id);return v?[v]:[]}):[]
      const marketRelease=marketReleases[0]
      const capBase=modern&&device?(focus?Math.round((c.persona==='indie'?130000:190000)+fit.length*95000+Math.min(6,level)*50000):0):legacy.cap
      const profile=modern?{...legacy,needs,fit,focus,level,cap:capBase,target:needs[0]??'input_mapping'}:legacy

      const view=this.buildAiView(c)
      const spare=Math.max(0,view.cashCents-(view.monthlyPayrollCents??0)-(view.accountsPayableCents??0)-(view.existingProjectMonthlyBurnCents??0))
      const applied=profile.previous&&this.world.projects.find(p=>p.companyId===c.id&&p.createdAt>=profile.previous!.start&&p.createdAt<profile.previous!.until&&p.phase!=='CANCELLED'&&(profile.previous!.snapshot
        ?p.technicalPlan?.engine.origin==='license'&&p.technicalPlan.engine.seller===player.id&&p.technicalPlan.engine.id===profile.previous!.snapshot.id
        :p.techId===profile.previous!.focus))
      const own=device?versionSnapshot(c,device.id):undefined
      const alternative=needs.filter(id=>own?.capabilities.includes(id)).length
      const competing=device?this.world.companies.filter(r=>r.id!==player.id&&r.id!==c.id&&r.status==='active').map(r=>({name:r.name,version:versionSnapshot(r,device.id)})).filter(r=>r.version?.capabilities.some(id=>needs.includes(id))).sort((a,b)=>b.version!.capabilities.filter(id=>needs.includes(id)).length-a.version!.capabilities.filter(id=>needs.includes(id)).length)[0]:undefined
      const relationship=applied?1.12:profile.previous&&profile.previous.until<=this.dayIndex?.95:1
      const competitiveFit=competing?.version?.capabilities.filter(id=>needs.includes(id)).length??0
      const productStrategy=lab.releases.filter(r=>r.deviceId===device?.id).at(-1)?.strategy
      const upgrade=device&&focus?invention(player,'engine',device.id+'|'+focus,this.dayIndex):undefined
      const productValue=(engineStrategies.find(s=>s.id===productStrategy)?.value??1)*(upgrade?(upgrade.path?.9:1.18):1)
      const wave=trend(player,this.dayIndex)
      const buzz=wave&&wave.market===c.startingMarketId&&wave.genre===(project?.genreId??last?.genreId)?1.09:1
      const value=modern?profile.cap*backing(player,'engine',device?.id??'',this.dayIndex)*buzz*effect(player,'engine',this.dayIndex,c.persona!=='indie')*(1+willingness(player,c.id,this.dayIndex))*eventEffect(player,'engine',this.dayIndex,c.persona!=='indie')*toolkitEffect(player,c.persona==='indie',level,fit.length)*engineBrand(player,device?.id,this.dayIndex,c.persona==='indie')*productValue*(1+.12*partner(player,c.id,'engine',this.dayIndex))*spotlight(player,'engine',device?.id,this.dayIndex)*relationship*(alternative>=fit.length&&alternative>0?.76:1)*(competitiveFit>=fit.length&&fit.length>0?.9:1):profile.cap
      const funds=Math.floor(spare/100)*100
      const cap=Math.max(0,Math.min(Math.floor(value/100)*100,funds))
      const integration=profile.focus&&team.free&&player.studioEstablished&&(!player.organization||!player.engineLab?.build)?
        Math.min(Math.max(0,funds-cap),integrationValue(c,team.skills)):0
      const cautious=upgrade?.path!==1&&modern&&!!profile.previous&&!profile.live&&!applied&&this.dayIndex-profile.previous.until<term
      const bidLimit=cautious?Math.min(cap,Math.max(100,Math.floor(cap*((alternative||competitiveFit) ? .64 : .74)/100)*100)):cap
      return {...profile,id:c.id,name:c.name,upgrade,normalCap:cap,cap:bidLimit,cautious,integration,alternative,competitor:competing?.name,
        market:marketRelease?.capabilities[0]??marketTool(c),device,release,marketRelease,marketReleases,project:project?.name,applied:applied?.name}
    })
  }

  setEngineStrategy(strategy:EngineStrategy):boolean {
    const company=this.getRawPlayerCompany()
    if(!company||company.status!=='active'||company.archivedDay!==undefined||!engineStrategies.some(s=>s.id===strategy))return false
    if(!canOperate(company,'engine')&&!activeDepartments(company).some(d=>d.type==='engine_research'))return false
    const lab=company.engineLab??newLab(company.name)
    if(lab.build)return false
    lab.strategy=strategy
    company.engineLab=lab
    company.version++
    return true
  }

  archiveCareer(archive:boolean):boolean {
    const company=this.getRawPlayerCompany()
    if(!company?.openingScenario||company.status==='dissolved')return false
    if(archive){company.archivedDay=this.dayIndex;this.calendar.setSpeed('paused')}
    else delete company.archivedDay
    company.version++
    return true
  }

  engineAction(cmd:{kind:'build'|'publish'|'offer'|'buy';id:string;name?:string;fee?:number;integrate?:boolean;deviceId?:string}):CommandOutcome {
    const c=this.getRawPlayerCompany()
    const fail=(message:string)=>({success:false,message})
    if(!c?.openingScenario||c.status==='dissolved'||c.archivedDay!==undefined)return fail('当前公司无法开展引擎业务。')
    if(cmd.kind==='offer'&&!canOperate(c,'engine'))return fail('须先完成内部引擎验证并开放对外授权业务。')
    if((cmd.kind==='build'||cmd.kind==='publish')&&!canOperate(c,'engine')&&!activeDepartments(c).some(d=>d.type==='engine_research'))return fail('扩张期成立引擎研发部后才能自研工具。')
    if(c.status==='bankrupt'&&cmd.kind!=='offer'&&cmd.kind!=='publish')return fail('重组期间可继续交付现有版本及签约回款。恢复经营后可新增研发或采购。')
    const lab=c.engineLab??newLab(c.name)
    const modern=c.stackVersion===STACK_VERSION
    const day=this.dayIndex
    const done=(message:string)=>{
      lab.feedback=message;c.engineLab=lab;c.version++;c.updatedAt=day
      return {success:true,message}
    }
    if(cmd.kind==='build'){
      const part=modern?capability(cmd.id):discovery(cmd.id)
      const device=modern?targetDevice(cmd.deviceId??'',day,c.startingMarketId,this.getRawPlayerCompany()):undefined
      if(modern&&(!device||!part||!device.hardware.includes(capability(cmd.id)?.hardware??'')))return fail('该设备不支持此能力，请选择兼容设备。')
      if(!part||lab.build||c.research)return fail('请先完成当前研发。')
      const name=(cmd.name??lab.name).trim()
      if(!name||name.length>32)return fail('引擎名称请填写 1 至 32 个字。')
      const projectPeople=activeProjectPeople(this.world.projects,c.id)
      const staff=staffForBusiness(c,this.world.employees,'engine').filter(e=>!projectPeople.has(e.id)).length
      if(c.organization&&c.organization.founder!=='engine'&&staff===0)return fail('引擎研发部需要未被项目或任务占用的技术人员。')
      const quote=engineering(c,part.id,engineResearchStaff(lab,staff,day),device?.id)
      quote.cost=Math.round(quote.cost*taskBonus(c,'engine',day))
      const unit=businessUnit(c,'engine')
      if(unit&&unit.spent+quote.cost>unit.budget)return fail('技术业务单位经费不足，请在企业管理页分配资金。')
      if((this.getFinancialOverview()?.availableCashCents??0)<quote.cost)return fail('可用现金不足，未扣费。')
      if(quote.level>6)return fail('这项能力已达到当前版本上限。')
      const key='engine-build:'+c.id+':'+(lab.releases.length+1)
      const pay=this.finance.postTransaction({idempotencyKey:key,referenceId:key,companyId:c.id,day,
        category:'project_expense',amountCents:-quote.cost,description:'引擎研发 · '+name+' · '+part.tech})
      if(!pay.success)return fail('立项扣费失败。')
      this.syncCash(c)
      if(!lab.releases.length)lab.name=name
      lab.build={module:part.id,...(device?{deviceId:device.id}:{}),started:day,finish:day+quote.days,cost:quote.cost,...(modern?{strategy:engineStrategy(lab).id}:{}),...(unit?{unitId:unit.id}:{})}
      if(unit)unit.spent+=quote.cost
      return done(part.tech+' 已开工，推进时间即可完成研发。')
    }
    if(cmd.kind==='publish'){
      const job=lab.build
      if(!job||job.finish>day||job.module!==cmd.id)return fail('当前版本尚不能发布。')
      lab.releases.push({...job,published:day});delete lab.build
      stamp(c,'engine',String(lab.releases.length),lab.name+' v'+lab.releases.length,day)
      if(job.deviceId)bindNew(this.world,c,'engine',day,job.deviceId)
      if(modern)c.technicalKnowledge=[...new Set([...(c.technicalKnowledge??[]),job.module])]
      return done(lab.name+' v'+lab.releases.length+' 已发布。新签客户可使用本版，原有合同继续执行旧版。')
    }
    const ai=this.world.companies.find(x=>x.id===cmd.id&&!x.isPlayer&&x.status==='active')
    const prospect=this.engineProspects().find(x=>x.id===cmd.id)
    if(!ai||!prospect)return fail('该公司已停止营业。')
    const buy=cmd.kind==='buy'
    const offered=buy?(cmd.deviceId?prospect.marketReleases.find(v=>v.deviceId===cmd.deviceId):prospect.marketRelease):prospect.release
    if(modern&&!offered)return fail('当前没有可授权的兼容版本。')
    const focus=buy?(offered?.capabilities[0]??prospect.market):prospect.focus
    const fee=buy?marketRate(focus??prospect.market):cmd.fee??0
    if(!buy&&prospect.live)return fail('仍在授权期内，不能重复收费。')
    if(!focus)return fail('当前版本没有客户需要的能力。')
    if(!Number.isSafeInteger(fee)||fee<100)return fail('请填写有效的正数报价。')
    const integrate=!buy&&cmd.integrate===true
    if(integrate&&!prospect.integration)return fail('当前没有可用的接入服务名额，或客户无力承担服务费。')
    if(!buy&&fee>prospect.cap+(integrate?prospect.integration:0)){
      const reason=prospect.cap===0?'资金周转紧张，暂不采购。':prospect.cautious?'上期没有采用，客户只愿低价续签。':prospect.alternative?'客户已有部分自研能力，报价超过采购价值。':prospect.competitor?'客户有同行替代方案，报价偏高。':'报价偏高，可调低价格或增加客户需要的能力。'
      lab.feedback=ai.name+' 未签约。'+reason
      lab.decisions=[...(lab.decisions??[]),{buyer:ai.name,day,reason,fee}].slice(-100)
      c.engineLab=lab
      return fail(lab.feedback)
    }
    if(buy&&(modern?lab.purchased.some(p=>p.seller===ai.id&&p.until>day&&p.snapshot?.deviceId===offered?.deviceId):engineTools(c,day).includes(focus)))return fail('已有这项有效授权。')
    if(buy&&fee>(this.getFinancialOverview()?.availableCashCents??0))return fail('可用现金不足。')
    const buyer=buy?c:ai,seller=buy?ai:c
    const key='engine-license:'+seller.id+':'+buyer.id+':'+day+':'+focus+(offered?':'+offered.deviceId:'')
    const label=(buy?ai.name+' 工具包':lab.name+' v'+lab.releases.length)+' · '+(capability(focus)??discovery(focus))!.tech+(integrate?'（含接入服务）':'')
    const result=this.finance.bulkPostTransactions([buyer,seller].map((party,i)=>({
      companyId:party.id,day,category:'contract_payment' as const,idempotencyKey:key+':'+i,referenceId:key,
      amountCents:i?fee:-fee,description:(i?'授权给 '+buyer.name:'购自 '+seller.name)+' · '+label
    })))
    if(!result.success)return fail('交易未完成，未签约。')
    this.syncCash(ai);this.syncCash(c)
    const upgrade=!buy&&offered?invention(c,'engine',offered.deviceId+'|'+focus,day):undefined
    const snapshot=modern&&offered?{...offered,...(upgrade?{
      label:offered.label+' · '+upgrade.name,
      levels:{...offered.levels,[focus]:Math.min(6,(offered.levels[focus]??1)+(upgrade.path?0:1)+(signature(upgrade,day)===0?1:0))},
      validated:signature(upgrade,day)===1?[...offered.capabilities]:[...new Set([...(offered.validated??[]),focus])]
    }:{}),id:key,origin:'license' as const,licenseId:key}:undefined
    if(buy){
      lab.purchased.push({seller:ai.id,name:ai.name,start:day,until:day+term,fee,focus,...(snapshot?{snapshot}:{})})
      return done('已购入'+(capability(focus)??discovery(focus))!.tech+'，可在新游戏中选用。')
    }
    const unit=businessUnit(c,'engine')
    recordUnits(c,'engine',day,1)
    if(snapshot)followContract(c,ai.id,snapshot.id,day,day+term,toolkitEffect(c,ai.persona==='indie',prospect.level,prospect.fit.length)>1)
    lab.deals.push({buyer:ai.id,...(integrate?{integration:true}:{}),name:ai.name,start:day,until:day+term,version:lab.releases.length,fee,focus,...(snapshot?{snapshot}:{}),...(unit?{unitId:unit.id}:{})})
    return done(ai.name+(prospect.previous?' 已续签':' 签下首份合同')+'，授权费 $'+(fee/100).toLocaleString()+' 已到账。')
  }

  startResearch(id:string):CommandOutcome {
    const c=this.getPlayerCompany()
    if(!c?.openingScenario)return {success:false,message:'请先创建公司。'}
    return this.fundResearch(c,id)
  }

  private fundResearch(c:Company,id:string):CommandOutcome {
    if(c.status!=='active'||c.research||c.engineLab?.build||c.technologies?.includes(id))return {success:false,message:'目前不能重复研究。'}
    const q=studyQuote(c,id,this.world.products,this.world.employees)
    if(!q?.eligible)return {success:false,message:'需要相应的作品经验或专业人才。'}
    const available=c.isPlayer?this.getFinancialOverview()?.availableCashCents??0:this.finance.getCashBalance(c.id)
    if(available<q.cost)return {success:false,message:'可用资金不足，未扣费。'}
    const ref='research:'+c.id+':'+id
    const r=this.finance.postTransaction({idempotencyKey:ref,referenceId:ref,companyId:c.id,day:this.dayIndex,
      category:'project_expense',amountCents:-q.cost,description:(c.stackVersion===STACK_VERSION?'玩法研究 · '+gameplayName(id):'研发 · '+q.tech)})
    if(!r.success)return {success:false,message:r.errorMessage??'经费不足。'}
    // D-46：玩家研究占用一名未被项目占用的专业人员；无人手时由创始人兼任（不改报价工期，保护既有数值契约）
    let researcher:Employee|undefined
    if(c.isPlayer){
      const busy=new Set(this.world.projects.filter(p=>p.companyId===c.id&&p.phase!=='LAUNCHED'&&p.phase!=='CANCELLED').flatMap(p=>p.teamAssignments.map(a=>a.employeeId)))
      const pool=this.world.employees.filter(e=>e.companyId===c.id&&e.status==='hired'&&!busy.has(e.id))
      researcher=pool.find(e=>e.id===q.expert?.id)??pool.find(e=>e.role===q.role||e.role==='programmer'||e.role==='designer')
    }
    this.syncCash(c)
    c.research={id,started:this.dayIndex,finish:this.dayIndex+q.days,
      ...(researcher?{staffId:researcher.id,staffName:researcher.name}:c.isPlayer?{ownerNote:'没有可抽调的专业人员，由创始人兼任。'}:{})}
    c.version++
    c.updatedAt=this.dayIndex
    return {success:true}
  }

  private finishResearch(day:number){
    for(const company of this.world.companies){
      if(!company.isPlayer&&company.stackVersion===STACK_VERSION&&company.status==='active'&&company.engineLab?.build&&company.engineLab.build.finish<=day){
        const tool=company.engineLab.build
        company.engineLab.releases.push({...tool,published:day})
        company.technicalKnowledge=[...new Set([...(company.technicalKnowledge??[]),tool.module])]
        delete company.engineLab.build
        company.version++
      }
      const job=company.research
      if(!job||job.finish>day||company.status!=='active')continue
      if(job.staffId&&this.world.projects.some(p=>p.companyId===company.id&&p.phase!=='LAUNCHED'&&p.phase!=='CANCELLED'&&p.teamAssignments.some(a=>a.employeeId===job.staffId))){
        job.finish=day+1
        continue
      }
      company.technologies=[...(company.technologies??[]),job.id]
      company.technologyCapacity=Math.min(100,company.technologyCapacity+5)
      delete company.research
      company.updatedAt=day
      company.version++
    }
  }

  private aiToolResearch(c:Company,day:number){
    if(c.stackVersion!==STACK_VERSION||c.status!=='active'||c.research||c.engineLab?.build)return
    if((dayIndexToGregorian(day).month+c.id.length)%4!==0)return
    const product=this.world.products.filter(p=>p.companyId===c.id&&p.technicalPlan).at(-1)
    if(!product?.technicalPlan)return
    const target=targetDevice(product.technicalPlan.deviceId,day,c.startingMarketId,this.getRawPlayerCompany())
    if(!target)return
    const existing=versionSnapshot(c,target.id)
    const candidate=requestedCapabilities(product.genreId,target).find(id=>!existing?.capabilities.includes(id))
    if(!candidate)return
    const staff=this.world.employees.filter(e=>e.companyId===c.id&&e.status==='hired')
    const quote=engineering(c,candidate,staff.length,target.id)
    const costReserve=staff.reduce((sum,e)=>sum+e.salaryMonthlyCents,0)*2
    if(this.finance.getCashBalance(c.id)<quote.cost+costReserve)return
    const lab=c.engineLab??newLab(c.name)
    const ref='engine-build:'+c.id+':'+(lab.releases.length+1)
    if(!this.finance.postTransaction({idempotencyKey:ref,referenceId:ref,companyId:c.id,day,category:'project_expense',amountCents:-quote.cost,description:'同行研发 · '+capability(candidate)!.tech}).success)return
    lab.build={module:candidate,deviceId:target.id,started:day,finish:day+quote.days,cost:quote.cost}
    c.engineLab=lab
    this.syncCash(c)
  }

  private aiStudy(c:Company){
    if(c.research||c.status!=='active'||!this.getRawPlayerCompany()?.openingScenario)return
    const releases=this.world.products.filter(p=>p.companyId===c.id)
    if(!releases.length)return
    const candidate=discoveries.find(d=>!c.technologies?.includes(d.id)&&releases.some(p=>p.genreId===d.id))
    if(candidate && this.finance.getCashBalance(c.id)>=candidate.cost*5)this.fundResearch(c,candidate.id)
  }

  private aiDesign(c:Company,genre:string){
    if(!this.getRawPlayerCompany()?.openingScenario)return {}
    const previous=this.world.products.filter(p=>p.companyId===c.id).at(-1)
    const sequel=advancedFor(previous?.themeId)
    // One stable design per pitch. Studio identity and past choices influence style, never the grade itself.
    const style=[...c.name+genre+(previous?.name??'')].reduce((s,x)=>(31*s+x.charCodeAt(0))>>>0,17)
    const design=c.stackVersion===2&&Object.hasOwn(studioDesigns,genre)?{designOptionIds:studioSlots.map((slot,i)=>slot+((style>>i)&1?'-advanced':'-basic'))}:{}
    const theme=sequel?.match.includes(genre)?sequel:gameThemes.find(x=>x.match.includes(genre))
    const contract=this.getRawPlayerCompany()?.engineLab?.deals.find(d=>d.buyer===c.id&&d.until>this.dayIndex)
    if(contract&&!contract.snapshot)return {...design,...(theme?{themeId:theme.id}:{}),techId:contract.focus}
    const techId=c.technologies?.find(id=>id===genre)??c.technologies?.at(-1)
    const owner=this.getRawPlayerCompany()
    const sample=owner?.innovations?.find(x=>x.business==='game'&&x.path===1&&x.ready<=this.dayIndex&&this.dayIndex-x.ready<180&&
      this.world.products.some(p=>p.id===x.target&&p.genreId===genre&&p.status==='active'&&p.designOptionIds?.length))
    const example=sample&&this.world.products.find(p=>p.id===sample.target)
    if(example&&design.designOptionIds&&style%3!==0&& !this.world.projects.some(p=>p.companyId===c.id&&p.inspirationId===example.id)){
      return {...design,designOptionIds:[example.designOptionIds![0]!,...design.designOptionIds.slice(1)],...(theme?{themeId:theme.id}:{}),...(techId?{techId}:{}),inspirationId:example.id}
    }
    const inspired=trendChoice(this.world.products,c.id,genre,c.technologies??[],this.dayIndex,techId)
    return {...design,...(theme?{themeId:theme.id}:{}),...(inspired?.techId?{techId:inspired.techId,inspirationId:inspired.id}:techId?{techId}:{})}
  }


  takeSmallLoan(principalCents: number): CommandOutcome<GameLoan> {
    const company = this.getRawPlayerCompany()
    if (!company || (company.status!=='active' && !(company.openingScenario && company.status==='bankrupt' && company.bankruptcyPhase==='restructuring'))) return { success: false, errorCode: 'LOAN_COMPANY_INACTIVE' }
    const terms = TUNING.finance.smallLoan
    if (!terms.principalOptionsCents.some(amount => amount === principalCents)) {
      return { success: false, errorCode: 'LOAN_INVALID_AMOUNT' }
    }
    const bridge = canBridge(company) && principalCents===terms.principalOptionsCents[0] ? company.loan : undefined
    if (!bridge && company.loan?.installments.some(installment => installment.paidDay === undefined)) {
      return { success: false, errorCode: 'LOAN_ALREADY_ACTIVE' }
    }
    const loan = createLoanPlan(uuid(), this.dayIndex, principalCents, terms.feeRate, terms.months)
    const payment = this.finance.postTransaction({
      idempotencyKey: `loan-proceeds:${loan.id}`,
      companyId: company.id, day: this.dayIndex, category: 'loan_proceeds',
      amountCents: loan.principalCents, referenceId: loan.id, description: 'Small business loan',
    })
    if (!payment.success) return { success: false, errorCode: payment.errorCode, message: payment.errorMessage }
    company.loan = bridge ? combineLoans(bridge,loan) : loan
    this.syncCash(company)
    return { success: true, result: company.loan }
  }

  /** 返回玩家公司不考虑 status（用于破产命令守卫） */
  private getRawPlayerCompany(): Company | undefined {
    return this.world.companies.find((c) => c.isPlayer)
  }

  /** 破产守卫：公司 status!=='active' 时返回 FIN_COMPANY_BANKRUPT 错误（DESIGN-OI-21 §2.2） */
  private assertCompanyActive(): Company | CommandOutcome<never> {
    const company = this.getRawPlayerCompany()
    if (!company) return { success: false, errorCode: 'NO_COMPANY', message: '公司未找到' }
    if(company.archivedDay!==undefined)return {success:false,message:'生涯已归档，请先恢复经营。'}
    if (company.status !== 'active') {
      return {
        success: false,
        errorCode: 'FIN_COMPANY_BANKRUPT',
        message: '公司已破产，无法执行此操作。',
      }
    }
    return company
  }

  isFinanciallyDistressed(company = this.getPlayerCompany()): boolean {
    return company !== undefined && this.finance.getCashBalance(company.id) < 0
  }

  /** D03 候选池只读视图（S5-1）：懒引导——空池时按当前日确定性补足（与每日 tick 同源同函数，§15.3 模式）。 */
  listCandidates(): import('@domain/entities/personnel').Candidate[] {
    const company = this.getPlayerCompany()
    if (!company) return []
    let list = this.withPersonnel(() => this.personnel.listCandidates())
    if (list.length === 0) {
      list = this.withPersonnel(() => {
        this.personnel.refreshCandidatePool(this.dayIndex, () => this.marketSalaryForCity(company.cityId), 'default')
        return this.personnel.listCandidates()
      })
    }
    return list
  }

  /** D03 候选池招聘转发（P-05）：playerOffer = 候选 askingSalary（§6.3 区间内），headcount 用管理容量。 */
  recruitFromCandidate(candidateId: string): CommandOutcome<{ feeCents: number; arrivalDay: number }> {
    const guard = this.assertCompanyActive()
    if (!('id' in guard)) return guard
    const company = guard as Company
    if (company.studioEstablished === false) return { success: false, errorCode: 'STUDIO_NOT_ESTABLISHED' }
    const candidate = this.withPersonnel(() =>
      this.personnel.listCandidates().find((c) => c.candidateId === candidateId),
    )
    if (candidate === undefined) {
      return { success: false, errorCode: 'D03_CANDIDATE_NOT_FOUND', message: '候选不存在或已被雇佣' }
    }
    const r = this.withPersonnel(() =>
      this.personnel.recruitFromCandidate(
        {
          candidateId,
          companyId: company.id,
          playerOfferCents: candidate.askingSalaryCents,
          day: this.dayIndex,
          headcountLimit: company.managementCapacity,
          employmentId: this.nextEmploymentId(),
        },
        () => this.marketSalaryForCity(company.cityId),
      ),
    )
    if (!r.ok || !r.value) {
      return { success: false, errorCode: r.error!.code, message: r.error!.message }
    }
    // 派生 Employee 视图同步（双轨桥，与 hireEmployee 同口径）：
    // 池招聘复用既有 Person（R-D03-1），legacy Employee 以 employmentId 为主键新建，
    // 使 reconcileEmployeeView 后续可按 id 对齐（reconcile 只更新已存在的行）。
    const employment = r.value.employment
    const legacyEmp: Employee = {
      id: employment.employmentId,
      companyId: employment.companyId,
      name: r.value.person.displayName,
      role: employment.role,
      primarySkill: 'gameplay',
      skillLevel: Math.max(1, Math.min(5, candidate.skillLevel)),
      salaryMonthlyCents: employment.salaryMonthlyCents,
      contractStartDay: employment.startDay,
      contractEndDay: employment.endDay,
      morale: r.value.person.baseMorale,
      fatigue: TUNING.employee.startingFatigue,
      experience: 0,
      status: 'hired',
      hireDay: employment.startDay,
      version: 1,
      createdAt: employment.startDay,
      updatedAt: employment.startDay,
    }
    this.world.employees.push(legacyEmp)
    this.world.employees = this.personnel.reconcileEmployeeView(this.world.employees)
    this.syncEmployeesFromWorld()
    this.syncCash(company)
    return { success: true, result: { feeCents: r.value.feeCents, arrivalDay: employment.startDay } }
  }

  /**
   * P-05 招聘影响预览（同源口径）：确认前展示 可用现金 前→后、跑道 前→后。
   * "后" = 追加候选的一次性中介费承诺 + 月薪承诺后用同一领域公式重算（ADJ-11 §5.4-6），
   * 不写回任何状态（纯派生，不造数）。
   */
  previewRecruitImpact(candidateId: string): RecruitImpactPreview | null {
    const company = this.getPlayerCompany()
    if (!company) return null
    const candidate = this.listCandidates().find((c) => c.candidateId === candidateId)
    if (candidate === undefined) return null
    const before = this.getFinancialOverview()
    if (!before) return null
    const tuning = DEFAULT_FINANCE_TUNING
    const salaryMonthlyCents = candidate.askingSalaryCents
    const feeCents = Math.round(salaryMonthlyCents * DEFAULT_PERSONNEL_PARAMS.recruitFeeMonths)
    const commitments = this.finance.getLedger().getCommitments(company.id)
    const month = monthKeyFromOffsetForRunway(dayIndexToGregorian(this.dayIndex))
    // 追加假设承诺：一次性中介费（当日兑现）+ 月薪承诺（当月起）
    const withHypothetical = [
      ...commitments,
      {
        commitmentId: 'preview-fee',
        companyId: company.id,
        sourceType: 'contract_obligation',
        sourceRef: candidateId,
        amountCents: feeCents,
        period: 'one_off',
        periodCount: 1,
        totalPlannedCents: feeCents,
        startAt: this.dayIndex,
        endAt: this.dayIndex,
        realizedCents: 0,
        state: 'committed',
        linkedTxIds: [],
        cancelEffectiveMonth: null,
        releasedPeriods: 0,
        releasedCents: 0,
        cancelledAtPeriods: null,
      } as import('@domain/entities/finance').BudgetCommitment,
      {
        commitmentId: 'preview-salary',
        companyId: company.id,
        sourceType: 'employment_salary',
        sourceRef: candidateId,
        amountCents: salaryMonthlyCents,
        period: 'monthly',
        periodCount: Math.max(1, tuning.horizonMonths),
        totalPlannedCents: salaryMonthlyCents * Math.max(1, tuning.horizonMonths),
        startAt: this.dayIndex,
        endAt: this.dayIndex + Math.round(tuning.horizonMonths * 30.44),
        realizedCents: 0,
        state: 'committed',
        linkedTxIds: [],
        cancelEffectiveMonth: null,
        releasedPeriods: 0,
        releasedCents: 0,
        cancelledAtPeriods: null,
      } as import('@domain/entities/finance').BudgetCommitment,
    ]
    const availableCashCents = computeAvailableCash(
      { cashBalanceCents: before.cashBalanceCents, commitments: withHypothetical, payables: [], receivables: [] },
      tuning,
    )
    const windowEnd = monthKeyFromOffsetForRunway(dayIndexToGregorian(this.dayIndex + Math.round(tuning.horizonMonths * 30.44)))
    const runwayMonths = computeRunwayMonths({
      cashBalanceCents: before.cashBalanceCents,
      commitments: annotateCommitmentsForRunway(withHypothetical, month, windowEnd),
      expectedInflowsByMonth: [],
      horizonMonths: tuning.horizonMonths,
      startMonth: month,
    })
    const after: GameFinancialOverview = {
      ...before,
      availableCashCents,
      committedCents: Math.max(0, before.cashBalanceCents - availableCashCents),
      runwayMonths,
    }
    return { before, after, feeCents, salaryMonthlyCents }
  }

  /** 月薪承诺合计（P-05 employees 页 KPI）：sourceType=employment_salary 且 active 的月度承诺之和。 */
  monthlySalaryCommitmentCents(): number {
    const company=this.getRawPlayerCompany()
    if(!company || company.status==='dissolved')return 0
    return this.world.employees.filter(e=>e.companyId===company.id && e.status==='hired')
      .reduce((sum,e)=>sum+e.salaryMonthlyCents,0)
  }

  get recoveryTargetCents(){
    const c=this.getRawPlayerCompany()
    return c ? this.scheduler.computeRecoveryLine(c,this.world.projects) : 0
  }

  // ===== P-03 / P-04 立项向导（S03+S04，批次 07A）=====

  /**
   * 立项预览（P-04）：内核同源派生 Budget_cap / Cost_est / ratio / verdict / WP 清单。
   * 零负载 + 空团队 → Cost_est=+∞（UI 显示"暂不可估"，禁止显示 Infinity）；
   * 模块词表缺种子（OPEN-CONTENT-MODULES）→ workload 全零 fail-closed。
   */
  previewExecutionProject(params: { hrb: number; budgetCapacityCents: number }): CommandOutcome<ExecutionProjectPreview> {
    const guard = this.assertCompanyActive()
    if (!('id' in guard)) return guard
    const company = guard as Company
    const availableCashCents = this.getFinancialOverview()?.availableCashCents ?? 0
    // ADJ-2026-11-24-30 §3.1：守卫校验对象是"承诺额"（hrb × 预算容量），不是整笔容量。
    // HRB 语义 = 玩家承诺现金的比例（new-project.tsx:57 budgetCapCents = round(hrb × capacity)），
    // 真正占用现金的是承诺额；纪律"承诺额 ≤ 可用现金"不变，只是对齐语义（非 weaken）。
    const commitmentCents = Math.round(params.hrb * params.budgetCapacityCents)
    if (commitmentCents > availableCashCents) {
      return {
        success: false,
        errorCode: 'PROJ_BUDGET_CAPACITY_EXCEEDS_CASH',
        message: `预算承诺额 $${(commitmentCents / 100).toLocaleString()} 超出可用现金 $${(availableCashCents / 100).toLocaleString()}（PROJ_BUDGET_CAPACITY_EXCEEDS_CASH）。`,
      }
    }
    try {
      const projectId = `preview-${uuid()}`
      const state = createProjectExecution(
        {
          projectId,
          companyId: company.id,
          studioId: company.id,
          versionId: `draft-${projectId}`,
          snapshotId: `draft-open-modules-${projectId}`,
          formulaVersion: 'open-content-modules',
          day: this.dayIndex,
          hrb: params.hrb,
          budgetCapacityCents: params.budgetCapacityCents,
          availableCashCents,
          decomposition: {
            projectId,
            snapshotId: `draft-open-modules-${projectId}`,
            workload: { design: 0, code: 0, art: 0, audio: 0, qa: 0 },
            instances: [],
            contentPacks: [],
            requireRules: [],
          },
        },
        DEFAULT_PROJECT_FORMULA_PARAMS,
      )
      const est = estimateCost(state, [], this.dayIndex, 0, 0, DEFAULT_PROJECT_FORMULA_PARAMS)
      // 规格（P1 清单 §二）：团队为 0 或 audio Cap=0 → Cost_est=+∞；UI 显示"暂不可估"禁止显示 Infinity。
      // 当前无团队 → 无论 workload 是否为零均按 +∞ 口径 fail-closed。
      const teamEmpty = true
      const infinite = teamEmpty || !Number.isFinite(est.costEstCents)
      return {
        success: true,
        result: {
          budgetCapCents: state.project.budgetCapCents,
          costEstCents: infinite ? null : est.costEstCents,
          costEstInfinite: infinite,
          ratio: est.ratio,
          verdict: est.verdict,
          reasoning: est.reasoning,
          workPackages: state.workPackages.map((wp) => ({
            workPackageId: wp.workPackageId,
            discipline: wp.discipline,
            baselineWorkUnits: wp.baselineWorkUnits,
            dependsOn: wp.sourceRef.instanceId ? [wp.sourceRef.instanceId] : [],
          })),
        },
      }
    } catch (error) {
      if (error instanceof ProjectError) {
        return { success: false, errorCode: error.code, message: error.message }
      }
      throw error
    }
  }

  /**
   * 立项确认（P-04）：预算承诺额（round(hrb × 预算容量)）≤ AvailableCash（PROJ_BUDGET_CAPACITY_EXCEEDS_CASH，ADJ-30 §3.1）；
   * 承诺登记 = one_off project_budget, amount = Budget_cap（内核 setupBudgetCommitment，C2/A-8）；
   * 失败整体回滚不留半成品（原子性）。ExecutionProject 状态入内存 Map（持久化 OPEN-PROJ-EXEC-PERSIST）。
   */
  createExecutionProject(params: {
    name: string
    genreId: string
    productName?: string
    founderLed?: boolean
    startImmediately?: boolean
    extensions?:number[]
    fixedDevelopmentCosts?: boolean
    deviceId?:string
    presentation?:Presentation
    machine?:string
    store?:string
    engineChoiceId?:string
    portFrom?:string
    techId?: string
    themeId?: string
    designOptionIds?: string[]
    predecessorProductId?: string
    targetPlatformIds?: string[]
    audienceSegmentIds?: string[]
    hrb: number
    budgetCapacityCents: number
  }): CommandOutcome<{ projectId: string; developmentProjectId: string }> {
    const guard = this.assertCompanyActive()
    if (!('id' in guard)) return guard
    const company = guard as Company
    if(!canOperate(company,'game')&&!activeDepartments(company).some(d=>d.type==='game_production'))return {success:false,message:'扩张期成立游戏制作部后才能制作内部原型。'}
    if(company.openingScenario&&params.targetPlatformIds?.includes('pinball'))return {success:false,errorCode:'PRJ_PLATFORM_UNAVAILABLE',message:'弹珠台属于场地竞争设备，不能发行普通电子游戏。'}
    if (params.predecessorProductId && !this.world.products.some(
      product => product.id === params.predecessorProductId && product.companyId === company.id,
    )) {
      return { success: false, errorCode: 'PRJ_PREDECESSOR_UNAVAILABLE', message: '只能为自己已发售的作品制作续作。' }
    }
    const hasActiveProject = this.world.projects.some(
      p => p.companyId === company.id && p.phase !== 'LAUNCHED' && p.phase !== 'CANCELLED',
    )
    if (hasActiveProject) {
      return {
        success: false,
        errorCode: 'PRJ_ACTIVE_PROJECT_EXISTS',
        message: '请先发售或取消当前项目，再开始下一款游戏。',
      }
    }
    const availableCashCents = this.getFinancialOverview()?.availableCashCents ?? 0
    if (params.fixedDevelopmentCosts) {
      const design = params.designOptionIds && resolveReleaseDesign(params.genreId, params.designOptionIds)
      if (!design) return { success: false, errorCode: 'PRJ_INVALID_DESIGN' }
      let stack:TechnicalPlan|undefined
      if(company.stackVersion===STACK_VERSION){
        const target=params.deviceId?targetDevice(params.deviceId,this.dayIndex,company.startingMarketId,this.getRawPlayerCompany()):defaultDevice(params.targetPlatformIds?.[0],this.dayIndex,company.startingMarketId)
        if(!target||params.targetPlatformIds?.[0]!==target.bucket)return {success:false,errorCode:'PRJ_PLATFORM_UNAVAILABLE',message:'请选择有效目标设备。'}
        const choices=engineChoices(company,target,this.dayIndex)
        const selected=params.engineChoiceId?choices.find(x=>x.id===params.engineChoiceId):choices[0]
        if(!selected)return {success:false,errorCode:'PRJ_INVALID_DESIGN',message:'所选引擎版本没有此设备兼容或授权已到期。'}
        if(params.portFrom){
          const original=this.world.products.find(p=>p.id===params.portFrom&&p.companyId===company.id)
          if(!original?.technicalPlan||original.technicalPlan.deviceId===target.id||original.genreId!==params.genreId||
            original.designOptionIds?.join()!==params.designOptionIds?.join()||original.themeId!==params.themeId||original.techId!==params.techId)
            return {success:false,errorCode:'PRJ_INVALID_DESIGN',message:'移植须为自有作品、更换目标设备并保留原作设计。'}
        }
        if(params.presentation&&!presentationChoices(target,selected).includes(params.presentation))return {success:false,errorCode:'PRJ_INVALID_DESIGN',message:'目标设备和引擎版本不支持所选画面方案。'}
        stack=technicalPlan(company,target,selected,params.portFrom,params.presentation)
        const hw=supply(company,'hardware',target.id,this.dayIndex).find(v=>v.id===params.machine)
        const shop=supply(company,'platform',target.id,this.dayIndex).find(v=>v.id===params.store)
        if(params.machine&&!hw||params.store&&!shop)return {success:false,message:'设备或平台不兼容。'}
        if(hw){stack.machine=hw.id;stack.machineTier=hw.tier}
        if(shop){stack.store=shop.id;stack.ecosystemId=shop.id;stack.serviceTier=shop.tier}
        if(hw||shop)stack.networkLabel=[hw?.name,shop?.name].filter(Boolean).join(' / ')
      }
      const multiplier=projectWork(company,this.world.products,this.dayIndex,params.genreId,params.themeId,params.designOptionIds,design.workloadMultiplier,stack,params.techId)
      const staff=staffForBusiness(company,this.world.employees,'game')
      if(!canOperate(company,'game')&&!staff.length)return {success:false,message:'原型制作需要未被占用的游戏制作人员。'}
      const scope=scopeFor(multiplier,params.extensions??[],dayIndexToGregorian(this.dayIndex).year,staff,!!company.studioEstablished)
      if(scope.issue)return {success:false,errorCode:'TEAM_CAPACITY',message:scope.issue}
      const developmentPlan = quoteDevelopment(multiplier,scope)
      const cost = developmentBaselineCents(developmentPlan)
      const unit=businessUnit(company,'game')
      if(unit&&unit.spent+cost>unit.budget)return {success:false,message:'制作业务单位经费不足，请在企业管理页分配资金。'}
      if (cost > availableCashCents) return { success: false, errorCode: 'PRJ_BUDGET_CAPACITY_EXCEEDS_CASH' }
      const created = this.createProject({
        ...params, founderLed: true, startImmediately: true, developmentPlan,...(stack?{technicalPlan:stack}:{}),
        budgetTotalCapCents: cost, plannedLaunchDay: this.dayIndex,
      })
      if (!created.success || !created.result) return { success: false, errorCode: created.errorCode, message: created.message }
      if(params.themeId&&params.designOptionIds){
        const b=company.notebook??(company.notebook={entries:{}})
        const prior=this.world.products.find(x=>x.companyId===company.id&&x.id===params.predecessorProductId)
        const evidence=prior??this.world.products.filter(x=>x.companyId===company.id&&x.genreId===params.genreId).at(-1)
        const opinion=evidence&&wordOfMouth(evidence)
        const idea=company.nextConcept
        const origin=idea&&prior&&idea.source===prior.id&&idea.options.join()===params.designOptionIds.join()?idea.evidence:undefined
        b.entries[created.result.id]={
          day:this.dayIndex,question:params.portFrom?'换一台设备，能否收回适配投入？':question(params.genreId,params.themeId,params.designOptionIds,prior),
          evidence:evidence?'《'+evidence.name+'》'+(origin?origin:opinion==null?'当时还没有买家样本':'当时口碑 '+opinion):'首次探索这个类型',
          ...(evidence?{reference:evidence.id}:{})
        }
        if(company.nextConcept?.source===prior?.id)delete company.nextConcept
        if(b.draft?.genre===params.genreId&&b.draft.theme===params.themeId&&b.draft.prior===prior?.id&&b.draft.options.join()===params.designOptionIds.join())delete b.draft
      }
      if(unit){unit.spent+=cost;created.result.organizationUnitId=unit.id}
      if(company.studioEstablished&&staff.length)this.assignStudioTeam(company.id,created.result.id)
      return { success: true, result: { projectId: created.result.id, developmentProjectId: created.result.id } }
    }
    // ADJ-2026-11-24-30 §3.1：校验承诺额（hrb × 预算容量）≤ 可用现金，非整笔容量；纪律不放宽。
    const commitmentCents = Math.round(params.hrb * params.budgetCapacityCents)
    if (company.studioEstablished === false && commitmentCents > TUNING.project.maxSoloProjectCommitmentCents) {
      return { success: false, errorCode: 'SOLO_PROJECT_TOO_LARGE', message: '独立开发阶段只开放小型项目。请降低项目预算上限。' }
    }
    if (commitmentCents > availableCashCents) {
      return {
        success: false,
        errorCode: 'PROJ_BUDGET_CAPACITY_EXCEEDS_CASH',
        message: `预算承诺额 $${(commitmentCents / 100).toLocaleString()} 超出可用现金 $${(availableCashCents / 100).toLocaleString()}（PROJ_BUDGET_CAPACITY_EXCEEDS_CASH）。`,
      }
    }
    // 立项 = 立约承诺登记（不改现金，A-7 红线）：承诺先行，失败即整体拒绝；
    // legacy Project 随后创建，其失败则回滚承诺（原子性）。
    const projectId = uuid()
    let execution: ProjectExecutionState
    try {
      execution = createProjectExecution(
        {
          projectId,
          companyId: company.id,
          studioId: company.id,
          versionId: `draft-${projectId}`,
          snapshotId: `draft-open-modules-${projectId}`,
          formulaVersion: 'open-content-modules',
          day: this.dayIndex,
          hrb: params.hrb,
          budgetCapacityCents: params.budgetCapacityCents,
          availableCashCents,
          plannedLaunchDay: this.dayIndex + TUNING.project.defaultLaunchHorizonDays,
          decomposition: {
            projectId,
            snapshotId: `draft-open-modules-${projectId}`,
            workload: { design: 0, code: 0, art: 0, audio: 0, qa: 0 },
            instances: [],
            contentPacks: [],
            requireRules: [],
          },
        },
        DEFAULT_PROJECT_FORMULA_PARAMS,
      )
      execution = setupBudgetCommitment(execution, { ledger: this.finance.getLedger(), day: this.dayIndex })
    } catch (error) {
      if (error instanceof ProjectError) {
        return { success: false, errorCode: error.code, message: error.message }
      }
      throw error
    }
    // legacy Project（现有列表/详情 UI 载体）——budgetTotalCapCents = Budget_cap 对齐展示
    const created = this.createProject({
      name: params.name,
      ...(params.productName ? { productName: params.productName } : {}),
      ...(params.founderLed ? { founderLed: true } : {}),
      ...(params.startImmediately ? { startImmediately: true } : {}),
      ...(params.techId ? {techId:params.techId} : {}),
      ...(params.themeId ? {themeId:params.themeId} : {}),
      ...(params.designOptionIds ? { designOptionIds: params.designOptionIds } : {}),
      ...(params.predecessorProductId ? { predecessorProductId: params.predecessorProductId } : {}),
      genreId: params.genreId,
      budgetTotalCapCents: execution.project.budgetCapCents,
      plannedLaunchDay: this.dayIndex + (params.founderLed ? 0 : TUNING.project.defaultLaunchHorizonDays),
      targetPlatformIds: params.targetPlatformIds ?? [],
      audienceSegmentIds: params.audienceSegmentIds ?? [],
    })
    if (!created.success || !created.result) {
      // 回滚承诺（不留半成品）：取消承诺，生效月 = 当月
      for (const cid of execution.project.commitmentIds) {
        this.finance.getLedger().releaseCommitment(
          company.id,
          cid,
          monthKeyFromOffsetForRunway(dayIndexToGregorian(this.dayIndex)),
        )
      }
      return { success: false, errorCode: created.errorCode, message: created.message }
    }
    this.executionProjects.set(projectId, execution)
    // 双索引：内核 projectId + legacy Project id（P-06 详情页按 legacy id 取 ExecutionProject）
    this.executionProjects.set(created.result.id, execution)
    return { success: true, result: { projectId, developmentProjectId: created.result.id } }
  }

  /** ExecutionProject 只读（P-06 后续接线；内存暂存）。 */
  getExecutionProject(projectId: string): ProjectExecutionState | undefined {
    return this.executionProjects.get(projectId)
  }

  /**
   * P-06：产能 Cap_d 与瓶颈学科（§5.3-2）+ Cost_est / ratio / verdict（内核 estimateCost 同源）。
   * ExecutionProject 未登记（旧项目/未走新向导）→ null（UI 显示缺省"按现有预算面板口径"）。
   */
  getExecutionSummary(projectId: string): ExecutionSummary | null {
    const execution = this.executionProjects.get(projectId)
    if (execution === undefined) return null
    const company = this.getPlayerCompany()
    const members = company === undefined ? [] : this.world.employees
      .filter((e) => e.companyId === company.id && e.status === 'hired')
      .map((e) => ({
        employmentId: e.id,
        salaryCentsPerMonth: e.salaryMonthlyCents,
        skillLevels: {},
      }))
    const est = estimateCost(execution, members, this.dayIndex, 0, 0, DEFAULT_PROJECT_FORMULA_PARAMS)
    const infinite = members.length === 0 || !Number.isFinite(est.costEstCents)
    // Cap_d（§5.3-2）：按学科在职员工数近似产能（D-06 技能档 P1 未接线 → 计数口径，不造数值）
    const capacityByDiscipline: Record<string, number> = { design: 0, code: 0, art: 0, audio: 0, qa: 0 }
    for (const e of this.world.employees) {
      if (e.companyId !== company?.id || e.status !== 'hired') continue
      if (e.role === 'designer') capacityByDiscipline['design'] = (capacityByDiscipline['design'] ?? 0) + e.skillLevel
      else if (e.role === 'programmer') capacityByDiscipline['code'] = (capacityByDiscipline['code'] ?? 0) + e.skillLevel
      else if (e.role === 'artist') capacityByDiscipline['art'] = (capacityByDiscipline['art'] ?? 0) + e.skillLevel
      else if (e.role === 'qa') capacityByDiscipline['qa'] = (capacityByDiscipline['qa'] ?? 0) + e.skillLevel
    }
    // 瓶颈 = 有 WP 工作量的学科中产能最小者；无 WP → null
    const disciplinesWithWork = new Set(execution.workPackages.filter((wp) => wp.state !== 'DEACTIVATED').map((wp) => wp.discipline))
    let bottleneckDiscipline: string | null = null
    let minCap = Number.POSITIVE_INFINITY
    for (const d of disciplinesWithWork) {
      const cap = capacityByDiscipline[d] ?? 0
      if (cap < minCap) { minCap = cap; bottleneckDiscipline = d }
    }
    return {
      costEstCents: infinite ? null : est.costEstCents,
      costEstInfinite: infinite,
      ratio: est.ratio,
      verdict: est.verdict,
      budgetCapCents: execution.project.budgetCapCents,
      workPackages: execution.workPackages.map((wp) => ({
        workPackageId: wp.workPackageId,
        discipline: wp.discipline,
        state: wp.state,
        kind: wp.kind,
        baselineWorkUnits: wp.baselineWorkUnits,
        remainingWorkUnits: wp.remainingWorkUnits,
      })),
      capacityByDiscipline,
      bottleneckDiscipline,
    }
  }

  // ===== CODE-07B REVISION / U4：返工预估 + 确认后执行（application 层接线内核纯函数） =====

  /**
   * 返工 scope 派生（预估与确认共用同一口径，零分叉）：从 ExecutionProject 的真实 WP 生成 affected，
   * 单位成本由 estimateCost 的 costPerWorkUnit 派生。δ 由玩家滑块 modulate W_d(new)。
   * 预览（无副作用）不校验 state/A 类——那些是 planRework 在「确认后执行」时强制的内核规则；
   * 预览仅在项目未登记 ExecutionProject 时 fail-closed。无 WP 时 breakdown 真值为 0（非造数）。
   */
  private reworkScopeFor(
    projectId: string,
    category: ReworkCategory,
    deltaPercent: number,
  ): {
    execution: ProjectExecutionState
    affected: ReworkAffectedItemInput[]
    costPerUnit: number[]
    baseTotal: number
  } | { reason: string } {
    const execution = this.executionProjects.get(projectId)
    if (execution === undefined) return { reason: '项目未登记 ExecutionProject（未走立项向导或旧档），返工预估不可用' }
    const company = this.getPlayerCompany()
    const members = company === undefined ? [] : this.world.employees
      .filter((e) => e.companyId === company.id && e.status === 'hired')
      .map((e) => ({ employmentId: e.id, salaryCentsPerMonth: e.salaryMonthlyCents, skillLevels: {} }))
    const est = estimateCost(execution, members, this.dayIndex, 0, 0, DEFAULT_PROJECT_FORMULA_PARAMS)
    const loaded = new Set(
      execution.workPackages
        .filter((wp) => wp.kind === 'NORMAL' && wp.state !== 'DEACTIVATED' && wp.baselineWorkUnits > 0)
        .map((wp) => wp.discipline),
    )
    const costPerUnit = DISCIPLINE_ORDER
      .filter((d) => loaded.has(d))
      .map((d) => est.costPerWorkUnit[d])
      .filter((c) => Number.isFinite(c) && c > 0)

    const baseTotal = execution.workPackages
      .filter((wp) => wp.kind === 'NORMAL' && wp.state !== 'DEACTIVATED')
      .reduce((s, wp) => s + wp.baselineWorkUnits, 0)
    const affected: ReworkAffectedItemInput[] = execution.workPackages
      .filter((wp) => wp.kind === 'NORMAL' && wp.state !== 'DEACTIVATED' && wp.baselineWorkUnits > 0)
      .map((wp) => {
        const oldWorkUnits = wp.baselineWorkUnits
        const ratio = Math.max(0, 1 + (category === 'B' ? -1 : 1) * deltaPercent / 100)
        return {
          instanceId: wp.workPackageId,
          discipline: wp.discipline,
          oldWorkUnits,
          deliveredWorkUnits: wp.deliveredWorkUnits,
          newWorkUnits: oldWorkUnits * ratio,
        }
      })
    // 无 WP（OPEN-CONTENT-MODULES）时 affected/baseTotal 为 0，downstream 纯函数给出真值 0，
    // 不做任何数值伪造；确认执行时 planRework 会以 PROJ_REWORK_SCOPE_UNKNOWN fail-closed。
    return { execution, affected, costPerUnit, baseTotal }
  }

  /**
   * U4：确认前的返工预估只读投影（零副作用，不建会话、不写状态）。
   * 数值全部来自内核纯函数；`available=false` 时 UI 显示不可用原因并禁用确认。
   */
  getReworkEstimate(projectId: string, category: ReworkCategory, deltaPercent: number): ReworkEstimate {
    const scope = this.reworkScopeFor(projectId, category, deltaPercent)
    if ('reason' in scope) {
      return {
        projectId, category, mode: 'minimal', changeRatio: 0, disciplineUnits: [],
        reworkWorkUnits: 0, sunkWorkUnits: 0,
        costLowCents: null, costHighCents: null, costInfinite: false,
        delayLowDays: 0, delayHighDays: 0, available: false, unavailableReason: scope.reason,
      }
    }
    const { affected, costPerUnit, baseTotal } = scope
    const params = DEFAULT_PROJECT_FORMULA_PARAMS
    const breakdown = computeReworkCostBreakdown({ category, affected, workTotal: baseTotal }, params)
    const range = estimateReworkCostRange(breakdown.reworkWorkUnits, costPerUnit, params)

    // 与 planRework 相同的逐项占比分摊，得到「按学科分列」的返工工作量（unit）。
    const perItem = affected.map((item) =>
      computeChangeWorkUnits({ category, affected: [item], workTotal: baseTotal }, params),
    )
    const changeSum = perItem.reduce((s, v) => s + v, 0)
    const byDiscipline = new Map<ExecutionDiscipline, number>()
    if (changeSum > 0) {
      affected.forEach((item, i) => {
        const share = (breakdown.reworkWorkUnits * perItem[i]!) / changeSum
        if (share <= 0) return
        byDiscipline.set(item.discipline, (byDiscipline.get(item.discipline) ?? 0) + share)
      })
    }
    const costInfinite = !Number.isFinite(range.lowCents) || !Number.isFinite(range.highCents)
    return {
      projectId,
      category,
      mode: breakdown.mode,
      changeRatio: breakdown.changeRatio,
      disciplineUnits: DISCIPLINE_ORDER
        .filter((d) => byDiscipline.has(d))
        .map((d) => ({ discipline: d, workUnits: byDiscipline.get(d)! })),
      reworkWorkUnits: breakdown.reworkWorkUnits,
      sunkWorkUnits: breakdown.sunkWorkUnits,
      costLowCents: costInfinite ? null : range.lowCents,
      costHighCents: costInfinite ? null : range.highCents,
      costInfinite,
      delayLowDays: breakdown.durationExtension.low,
      delayHighDays: breakdown.durationExtension.high,
      available: true,
      unavailableReason: null,
    }
  }

  /**
   * U4「确认后才执行」：经 planRework + beginRework 创建真实 ReworkSession 并并入执行态。
   * 预估不可用 / scope 未知 ⇒ fail-closed 返回错误，不建假会话。
   */
  confirmRework(
    projectId: string,
    category: ReworkCategory,
    deltaPercent: number,
  ): CommandOutcome<{ sessionId: string; reworkWorkUnits: number }> {
    const scope = this.reworkScopeFor(projectId, category, deltaPercent)
    if ('reason' in scope) {
      return { success: false, errorCode: 'PROJ_REWORK_SCOPE_UNKNOWN', message: scope.reason }
    }
    const { execution, affected, costPerUnit } = scope
    const sessionId = `rw-${uuid()}`
    const changeId = `chg-${sessionId}`
    try {
      const plan = planRework(
        execution,
        {
          sessionId,
          category,
          affected,
          targetDraftVersionId: execution.project.versionId,
          targetSnapshotId: execution.project.snapshotId,
          changes: [{ changeId, instanceIds: affected.map((a) => a.instanceId) }],
          day: this.dayIndex,
          costPerUnit,
        },
        DEFAULT_PROJECT_FORMULA_PARAMS,
      )
      const next = beginRework(execution, plan, this.dayIndex)
      // 双索引同步：内核 projectId + legacy Project id 两键都指向更新后的状态。
      for (const [key, value] of this.executionProjects) {
        if (value === execution) this.executionProjects.set(key, next)
      }
      this.executionProjects.set(projectId, next)
      return { success: true, result: { sessionId, reworkWorkUnits: plan.breakdown.reworkWorkUnits } }
    } catch (error) {
      if (error instanceof ProjectError) {
        return { success: false, errorCode: error.code, message: error.message }
      }
      throw error
    }
  }

  /**
   * 交付提交（内核 submitDelivery 单一入口，fail-closed）：PASS ⇒ COMPLETED + Build；
   * FAIL ⇒ 仅记录 deliveryFailures / lastDeliveryFailure，state 保持 READY_TO_DELIVER（R14）。
   */
  submitDeliveryForProject(
    projectId: string,
    gate: { pass: boolean; violations: ReadonlyArray<{ code: string; severity: string }> },
    deliveryForm: import('@domain/entities/project-execution').DeliveryForm = 'full',
  ): CommandOutcome<{ completed: boolean; buildId: string | null }> {
    const execution = this.executionProjects.get(projectId)
    if (execution === undefined) {
      return { success: false, errorCode: 'PROJ_NOT_FOUND', message: '项目未登记 ExecutionProject' }
    }
    try {
      const result = submitDelivery(execution, {
        day: this.dayIndex,
        gate,
        versionLabel: execution.project.versionId,
        deliveryForm,
        actualCostCents: 0,
        deliveredTier: 0,
      })
      this.executionProjects.set(projectId, result.state)
      for (const [key, value] of this.executionProjects) {
        if (value === execution && key !== projectId) this.executionProjects.set(key, result.state)
      }
      return {
        success: true,
        result: { completed: result.completed, buildId: result.build?.buildId ?? null },
      }
    } catch (error) {
      if (error instanceof ProjectError) {
        return { success: false, errorCode: error.code, message: error.message }
      }
      throw error
    }
  }

  // ----- 07B REVISION2：P-09 交付闸门评估只读视图（fail-closed） -----

  /**
   * 只读查询：把已登记的 `evaluateDeliveryGate` 真实判定结果暴露给 UI。
   * fail-closed：缺快照 / 项目非可交付态 / 快照非 PASS 一律返回 pass=false，
   * 并给出结构化原因，UI 据此禁用提交并展示原因，绝不伪造 pass=true。
   */
  getDeliveryGateEvaluation(
    projectId: string,
    form: import('@domain/entities/project-execution').DeliveryForm = 'full',
    disclosureProvided = false,
  ): DeliveryGateEvaluation {
    const fail = (unavailableReason: string): DeliveryGateEvaluation => ({
      available: false,
      pass: false,
      gate: { pass: false, violations: [] },
      reasonCodes: [],
      unavailableReason,
      source: 'unavailable',
      checkedAt: null,
    })

    const exec = this.executionProjects.get(projectId)
    if (exec === undefined) return fail('项目未登记 ExecutionProject')
    if (exec.project.state !== 'READY_TO_DELIVER') {
      return fail('项目未处于可交付态（READY_TO_DELIVER）')
    }

    // P2 SUP-01：生产路径真实求值 + 登记（非测试夹具）。项目处于可交付态时，
    // 每次查询都用真实 ExecutionProject + legacy Project + 已发布目录派生 EvaluationContext，
    // 交领域纯函数 evaluateDeliveryGate 判定后写入快照 Map；求值任一环节失败一律 fail-closed。
    try {
      this.refreshDeliveryGateEvaluation(projectId, form, disclosureProvided)
    } catch (error) {
      return fail(`D-02 交付闸门评估不可用：${error instanceof Error ? error.message : String(error)}`)
    }
    const snapshot = this.deliveryGateEvaluations.get(`${projectId}::${form}`)
    if (snapshot === undefined) return fail('D-02 交付闸门评估快照不可用')

    const violations = [...(snapshot.violations ?? [])]
    const eFree = violations.every((v) => v.severity !== 'E')
    const pass = snapshot.pass === true && eFree
    return {
      available: true,
      pass,
      gate: { pass, violations },
      reasonCodes: [...(snapshot.reasonCodes ?? [])],
      unavailableReason: null,
      source: snapshot.source ?? 'd02-evaluateDeliveryGate',
      checkedAt: snapshot.checkedAt ?? null,
    }
  }

  /**
   * P2 SUP-01：生产路径求值入口（真玩家路径调用，非夹具、非 UI 直接注入）。
   * 从真实运行状态派生 EvaluationContext，调用领域 evaluateDeliveryGate，把真实判定登记为快照。
   * 返回值即登记产物，供测试断言"快照由真实内核计算"；不修改内核 submitDelivery 语义。
   */
  refreshDeliveryGateEvaluation(
    projectId: string,
    form: import('@domain/entities/project-execution').DeliveryForm = 'full',
    disclosureProvided = false,
  ): DeliveryGateEvaluationInput {
    const exec = this.executionProjects.get(projectId)
    if (exec === undefined) throw new Error('项目未登记 ExecutionProject')
    // 双索引：projectId 可能是 legacy id，find 时用任一 id 命中真实 Project。
    const project = this.world.projects.find((p) => p.id === projectId)
      ?? this.world.projects.find((p) => p.id === exec.project.projectId)
    if (project === undefined) throw new Error('legacy Project 不存在，无法派生 EvaluationContext')

    const evaluated = evaluateRuntimeDeliveryGate({
      execution: exec,
      project,
      dayIndex: this.dayIndex,
      disclosureProvided,
      form,
    })
    const { result } = evaluated
    const input: DeliveryGateEvaluationInput = {
      pass: result.gate === 'PASS',
      // FAIL 的五码均为闸门阻断，按 E 级映射，保证 UI pass 与内核 evaluateGate 同语义。
      violations: result.errorCodes.map((code) => ({ code, severity: 'E' })),
      reasonCodes: [...result.errorCodes],
      checkedAt: result.checkedAt,
      source: 'd02-evaluateDeliveryGate',
    }
    this.registerDeliveryGateEvaluation(projectId, form, input)
    return input
  }

  /**
   * 登记 D-02 判定快照（编排层在评估后写入，UI 不调用）。
   * 入参必须来自 `evaluateDeliveryGate` 的真实判定产物，不得手写 pass=true 绕过闸门。
   */
  registerDeliveryGateEvaluation(
    projectId: string,
    form: import('@domain/entities/project-execution').DeliveryForm,
    evaluation: DeliveryGateEvaluationInput,
  ): void {
    this.deliveryGateEvaluations.set(`${projectId}::${form}`, {
      pass: evaluation.pass === true,
      violations: [...(evaluation.violations ?? [])],
      reasonCodes: [...(evaluation.reasonCodes ?? [])],
      checkedAt: evaluation.checkedAt ?? this.dayIndex,
      source: evaluation.source ?? 'd02-evaluateDeliveryGate',
    })
  }

  // ----- Employee -----

  hireEmployee(params: {
    name: string
    role: EmployeeRole
    skillLevel: number
    salaryMonthlyCents: number
    primarySkill?: string
  }): CommandOutcome<Employee> {
    const guard = this.assertCompanyActive()
    if (!('id' in guard)) return guard
    const company = guard as Company
    if (company.studioEstablished === false) return { success: false, errorCode: 'STUDIO_NOT_ESTABLISHED' }

    // CODE-06（R3 口径变更声明）：headcount 判定改用 countOccupyingByCompany（含 probation/resigning，
    // 防"resigning 不占名额"超招）；迁移日志见实施报告。数值与旧 hired 计数在双轨下等价。
    this.withPersonnel(() => undefined)
    const activeCount = this.personnel.countOccupyingByCompany(company.id)
    if (activeCount >= company.managementCapacity) {
      return {
        success: false,
        errorCode: 'EMP_CAPACITY_FULL',
        message: `管理容量已满（${company.managementCapacity} 人），无法继续招聘。`,
      }
    }
    if (this.isFinanciallyDistressed(company)) {
      return {
        success: false,
        errorCode: 'FIN_DISTRESS',
        message: '公司现金为负（财务困难），无法招聘新员工。',
      }
    }

    // 薪资必须是有限的正整数美分（拒绝 NaN / Infinity / 0 / 负数 / 小数）
    if (
      !Number.isFinite(params.salaryMonthlyCents) ||
      !Number.isInteger(params.salaryMonthlyCents) ||
      params.salaryMonthlyCents <= 0
    ) {
      return {
        success: false,
        errorCode: 'EMP_INVALID_SALARY',
        message: '月薪必须是大于 0 的整数（美分）。',
      }
    }
    if (!Number.isFinite(params.skillLevel)) {
      return { success: false, errorCode: 'EMP_INVALID_SKILL', message: '技能等级必须是 1–5 的整数。' }
    }

    // 城市工资系数应用于基础薪资
    const effectiveSalary = Math.round(params.salaryMonthlyCents * citySalaryMultiplier(company.cityId))
    // 招聘一次性中介费（ADJ-2026-11-22-12 S5-3）：= negotiatedSalary × recruitFeeMonths（初值 ×1，TUNING）。
    // 经 one_off 承诺在 arrivalDay（=确认日）兑现，category=project_expense（§6.3/§7.2），不直改现金。
    const hireCostCents = Math.round(effectiveSalary * DEFAULT_PERSONNEL_PARAMS.recruitFeeMonths)
    if (this.finance.getCashBalance(company.id) < hireCostCents) {
      return {
        success: false,
        errorCode: 'FIN_INSUFFICIENT_CASH',
        message: `现金不足，入职成本需要 $${(hireCostCents / 100).toLocaleString()}。`,
      }
    }

    // B-01a：employmentId 必须由 seed + 递增序号确定性派生（R9 同 seed 可复现）。
    // 该 ID 同时作为 Employee.id 与 PersonnelService 的 employmentId，参与 hash01 离职判定。
    const empId = this.nextEmploymentId()
    this.syncEmployeesFromWorld()
    const result = this.employees.hire({
      id: empId,
      companyId: company.id,
      name: params.name,
      role: params.role,
      primarySkill: params.primarySkill ?? 'gameplay',
      skillLevel: Math.max(1, Math.min(5, params.skillLevel)),
      salaryMonthlyCents: effectiveSalary,
      contractStartDay: this.dayIndex,
      contractEndDay: null,
    })
    if (!result.success || !result.result) {
      return { success: false, errorCode: result.errorCode, message: result.errorMessage ?? '招聘失败' }
    }
    const emp = result.result

    // D-03 双轨：Person + Employment(probation) + 薪资承诺（§7.2）+ 招聘费承诺（one_off，S5-3）。
    // employmentId = emp.id（emp.id 即上面确定性派生的 empId，§15.1 #2）；财务失败则不提交。
    const hired = this.withPersonnel(() =>
      this.personnel.hire({
        companyId: company.id,
        employmentId: empId,
        name: params.name,
        role: params.role,
        skillLevel: Math.max(1, Math.min(5, params.skillLevel)),
        salaryMonthlyCents: effectiveSalary,
        day: this.dayIndex,
        headcountLimit: company.managementCapacity,
      }),
    )
    if (!hired.ok || !hired.value) {
      // 财务/人才层失败：回滚 EmployeeService 内部状态（以 world.employees 为准，R-005）
      this.syncEmployeesFromWorld()
      return {
        success: false,
        errorCode: hired.error?.code ?? 'EMP_HIRE_FAILED',
        message: hired.error?.message ?? '招聘失败（人才层）',
      }
    }

    this.world.employees.push(emp)
    this.syncEmployeesFromWorld()
    this.syncCash(company)
    return { success: true, result: emp }
  }

  fireEmployee(employeeId: string): CommandOutcome<Employee> {
    // 破产后仍可解雇（DESIGN-OI-21 §2.2 / T-FIX-1）：不考虑 status 取玩家公司
    const company = this.getRawPlayerCompany()
    if (!company) return { success: false, errorCode: 'NO_COMPANY', message: '公司未找到' }
    const emp = this.world.employees.find((e) => e.id === employeeId)
    if (!emp) return { success: false, errorCode: 'EMP_NOT_FOUND', message: '员工未找到' }
    if (emp.status !== 'hired' && emp.status !== 'on_leave') {
      return { success: false, errorCode: 'EMP_ALREADY_TERMINATED', message: '该员工已离职，无法重复解雇。' }
    }

    // D-03（RULE-11）：解雇 = 立即 terminated + cancelCommitment(次月停) + 遣散 one_off 承诺
    // 当日创建并兑现（§6.4，category=severance）。遣散不再直改现金（R-D03-3）。
    const fired = this.withPersonnel(() => this.personnel.fire(employeeId, this.dayIndex))
    if (!fired.ok || !fired.value) {
      return {
        success: false,
        errorCode: fired.error?.code ?? 'EMP_FIRE_FAILED',
        message: fired.error?.message ?? '解雇失败',
      }
    }

    // 从所有项目中移除
    this.withProjects(() => {
      for (const p of this.world.projects) {
        if (!p.teamAssignments.some((a) => a.employeeId === employeeId)) continue
        const remaining = p.teamAssignments.filter((a) => a.employeeId !== employeeId)
        const all: TeamAssignment[] = []
        for (const other of this.world.projects) {
          all.push(...(other.id === p.id ? remaining : other.teamAssignments))
        }
        this.projects.reassignTeam({
          projectId: p.id,
          assignments: remaining,
          allAssignmentsInCompany: all,
        })
      }
    })

    this.world.employees = this.world.employees.map((e) =>
      e.id === employeeId
        ? { ...e, status: 'fired' as const, version: e.version + 1, updatedAt: this.dayIndex }
        : e,
    )
    this.syncEmployeesFromWorld()
    this.syncCash(company)
    return { success: true, result: { ...emp, status: 'fired' as const } }
  }

  // ----- Project -----

  /** P0-7 旧路径：仅服务旧存档迁移与历史回归；新档统一走 createExecutionProject（projectWork + developmentPlan）。 */
  createProject(params: {
    name: string
    productName?: string
    founderLed?: boolean
    startImmediately?: boolean
    developmentPlan?: DevelopmentPlan
    technicalPlan?:TechnicalPlan
    techId?: string
    themeId?: string
    designOptionIds?: string[]
    predecessorProductId?: string
    genreId: string
    budgetTotalCapCents: number
    plannedLaunchDay: number
    audienceSegmentIds?: string[]
    targetPlatformIds?: string[]
  }): CommandOutcome<Project> {
    const guard = this.assertCompanyActive()
    if (!('id' in guard)) return guard
    const company = guard as Company
    if(!canOperate(company,'game')&&(!params.developmentPlan||!activeDepartments(company).some(d=>d.type==='game_production')))return {success:false,message:'未开放游戏制作业务。'}

    if (this.isFinanciallyDistressed(company)) {
      return { success: false, errorCode: 'FIN_DISTRESS', message: '公司现金为负（财务困难），无法创建新项目。' }
    }

    if(params.techId && (!discovery(params.techId)||!engineTools(company,this.dayIndex).includes(params.techId)))return {success:false,errorCode:'PRJ_INVALID_DESIGN',message:'公司尚未掌握这项技术。'}
    if(params.themeId && (!themeOf(params.themeId)||!hasTheme(params.themeId,company.id,this.world.products)))return {success:false,errorCode:'PRJ_INVALID_DESIGN',message:'请先完成对应的基础题材作品。'}
    const platformIds = params.targetPlatformIds ?? []
    for (const id of platformIds) {
      if (!isPlatformAvailable(id, this.dayIndex)) {
        return {
          success: false,
          errorCode: 'PRJ_PLATFORM_UNAVAILABLE',
          message: `目标平台在 ${yearOfDay(this.dayIndex)} 年尚不可用。`,
        }
      }
    }
    const segmentIds = params.audienceSegmentIds ?? []
    for (const id of segmentIds) {
      if (!isSegmentAvailable(id, this.dayIndex)) {
        return {
          success: false,
          errorCode: 'PRJ_SEGMENT_UNAVAILABLE',
          message: `目标受众在 ${yearOfDay(this.dayIndex)} 年尚未形成。`,
        }
      }
    }

    const result = this.withProjects(() =>
      this.projects.create({
        name: params.name,
        ...(params.productName ? { productName: params.productName } : {}),
        ...(params.founderLed ? { founderLed: true } : {}),
        ...(params.startImmediately ? { startImmediately: true } : {}),
        ...(params.developmentPlan ? { developmentPlan: params.developmentPlan } : {}),
        ...(params.technicalPlan?{technicalPlan:params.technicalPlan}:{}),
        ...(params.techId ? {techId:params.techId} : {}),
        ...(params.themeId ? {themeId:params.themeId} : {}),
        ...(params.designOptionIds ? { designOptionIds: params.designOptionIds } : {}),
        ...(params.predecessorProductId ? { predecessorProductId: params.predecessorProductId } : {}),
        companyId: company.id,
        genreId: params.genreId,
        audienceSegmentIds: segmentIds,
        targetPlatformIds: platformIds,
        budgetTotalCapCents: params.budgetTotalCapCents,
        plannedLaunchDay: params.plannedLaunchDay,
        plannedStartDay: this.dayIndex,
      }),
    )
    if (!result.success || !result.result) {
      return { success: false, errorCode: result.errorCode, message: result.errorMessage ?? '创建项目失败' }
    }
    return { success: true, result: result.result }
  }

  advanceProjectPhase(projectId: string): CommandOutcome<Project> {
    const project = this.world.projects.find((p) => p.id === projectId)
    if (!project) return { success: false, message: '项目未找到' }
    if (project.isPaused) return { success: false, message: '项目已暂停，请先恢复后再推进。' }

    this.syncEmployeesFromWorld()
    const result = this.withProjects(() => this.projects.advancePhaseGeneric(projectId, this.dayIndex))
    if (!result.success || !result.result) {
      return {
        success: false,
        errorCode: result.errorCode,
        message: this.describeProjectError(result.errorCode, result.errorMessage, project),
      }
    }
    return { success: true, result: result.result }
  }

  startDevelopment(projectId: string): CommandOutcome<Project> {
    const company = this.getPlayerCompany()
    const project = this.world.projects.find(candidate => candidate.id === projectId && candidate.companyId === company?.id)
    if (!project) return { success: false, errorCode: 'PRJ_NOT_FOUND', message: '项目未找到' }
    const result = this.withProjects(() => this.projects.startDevelopment(project.id, this.dayIndex))
    if (!result.success || !result.result) {
      return { success: false, errorCode: result.errorCode, message: this.describeProjectError(result.errorCode, result.errorMessage, project) }
    }
    return { success: true, result: result.result }
  }

  launchProject(projectId: string, launchPriceCents?: number, launchPlatformId?: string, region?:string,publisherId?:string,markets?:string[]): CommandOutcome<Product> {
    // 破产后仍可上市（DESIGN-OI-21 §2.2 / T-FIX-2）：不考虑 status 取玩家公司
    const company = this.getRawPlayerCompany()
    if (!company) return { success: false, errorCode: 'NO_COMPANY', message: '公司未找到' }
    if(!canOperate(company,'game'))return {success:false,message:'原型通过验证后，请在企业管理页申请游戏开发业务，再正式发售。'}

    const provider=this.distributionPartners().find(c=>c.id===publisherId)
    if(publisherId&&!provider)return {success:false,message:'发行商已退出市场。'}
    const before = this.world.projects.find((p) => p.id === projectId)
    const market=region??markets?.[0]??company.startingMarketId
    // D-18：一次发行可覆盖多个市场，每个市场按本公司可用渠道单独计分成。
    const requestedMarkets=[...new Set([market,...(markets??[])].filter((id): id is string => typeof id==='string'&&id.length>0))]
    for(const target of requestedMarkets){
      if(target!==company.startingMarketId&&(!company.studioEstablished||!isMarketOpen(target,this.dayIndex)))return {success:false,errorCode:'PRJ_REGION_UNAVAILABLE',message:'该市场尚未开放，或需要先成立工作室。'}
      if(before?.technicalPlan?.consoleOwner&&target!==company.startingMarketId)return {success:false,message:'原创主机当前只在本土市场销售。'}
      if(before?.technicalPlan&&!targetDevice(before.technicalPlan.deviceId,this.dayIndex,target,company))return {success:false,errorCode:'PRJ_PLATFORM_UNAVAILABLE',message:'当前作品已锁定目标设备，需完成适配才能覆盖这个市场。'}
    }
    if(before?.technicalPlan?.consoleOwner&&ventures(company).some(v=>v.id===before.technicalPlan?.deviceId&&v.console?.released===undefined))return {success:false,message:'请先在联合首发中生产首批主机，再发售游戏。'}
    if(before?.technicalPlan&&(launchPlatformId&&launchPlatformId!==before.technicalPlan.bucket))return {success:false,errorCode:'PRJ_PLATFORM_UNAVAILABLE',message:'当前作品已锁定目标设备，需完成适配才能更换发行平台。'}
    if (launchPlatformId !== undefined && (!before?.founderLed || before.companyId !== company.id || !company.openingScenario || launchPlatformId==='pinball' || platformAvailability(launchPlatformId,this.dayIndex)<=0)) {
      return { success:false, errorCode:'PRJ_PLATFORM_UNAVAILABLE' }
    }
    if (launchPlatformId === undefined && before?.founderLed && company.openingScenario && before.targetPlatformIds.some(id => platformAvailability(id, this.dayIndex) <= 0)) {
      return { success: false, errorCode: 'PRJ_PLATFORM_RETIRED' }
    }
    const result = this.withProjects(() => this.projects.launch(projectId, this.dayIndex, launchPriceCents, launchPlatformId))
    if (!result.success || !result.result) {
      return {
        success: false,
        errorCode: result.errorCode,
        message: before
          ? this.describeProjectError(result.errorCode, result.errorMessage, before)
          : (result.errorMessage ?? '上市失败'),
      }
    }

    const released = result.result.product
    if(company.notebook?.entries[released.sourceProjectId])released.sceneVersion=2
    released.firstSellingDay=this.dayIndex+1
    if (before?.developmentPlan && launchPriceCents && released.supportedPlatformIds[0]) {
      const prediction = this.estimateOpeningSales(released.genreId, released.supportedPlatformIds[0], released.audienceSegmentIds, {
        excludeProductId:released.id,...(market?{marketId:market}:{}),releaseDay:this.dayIndex, projectedQuality:released.finalQualityScore, priceCents:launchPriceCents,...(released.technicalPlan?{deviceId:released.technicalPlan.deviceId,network:released.technicalPlan}:{}),...(publisherId?{publisherId}:{}),
        ...(released.techId ? {techId:released.techId} : {}),
        ...(released.themeId ? {themeId:released.themeId} : {}),
        ...(released.predecessorProductId ? {predecessorProductId:released.predecessorProductId} : {}),
        ...(released.designOptionIds ? {designOptionIds:released.designOptionIds} : {}),
      })
      if (prediction?.response) released.reception=prediction.response
      if (prediction) released.openingForecast = {
        low:prediction.low, high:prediction.high, competitors:prediction.competitors, referenceCents:prediction.priceCents,
      }
    }
    if(market){
      released.launchMarketId=market
      const deviceRate=(id:string)=>id===market?(released.technicalPlan?.channelRate??0):(released.technicalPlan?targetDevice(released.technicalPlan.deviceId,this.dayIndex,id,company)?.channelRate??released.technicalPlan.channelRate:0)
      const entries=requestedMarkets.map(id=>releaseMarketEntry(company,id,this.dayIndex,deviceRate(id),!!provider))
      released.releaseMarkets=entries
      if(entries[0])released.partnerRate=entries[0].rate
    }
    if(provider){
      const rank=this.distributionPartners().indexOf(provider)
      released.publisher={owner:provider.id,venture:released.id,name:provider.name,rate:commission(rank),boost:dealBoost(rank),from:this.dayIndex,until:this.dayIndex+179}
    }
    for(const v of ventures(company))if(released.technicalPlan?.store===v.id||released.technicalPlan?.machine===v.id)v.games.push(released.id)
    if(company.openingScenario)publishReview(released,this.world.products)
    this.world.products.push(result.result.product)
    if(released.technicalPlan?.consoleOwner===company.id){
      released.technicalPlan.deviceLabel=released.technicalPlan.deviceLabel.replace('（内部样机）','')
    }
    recordLaunch(company,released,this.dayIndex)
    stamp(company,'game',result.result.product.id,result.result.product.name,this.dayIndex)
    bindNew(this.world,company,'game',this.dayIndex,result.result.product.id)
    const launched = this.world.projects.find((p) => p.id === projectId)
    if (launched) {
      company.brand = Math.max(0, Math.min(100, company.brand + result.result.product.brandImpact))
      this.releaseFounderProjectBudget(launched)
    }
    // M2-H §4.2：上市建立初始认知度（首发曝光），否则产品永远进不了任何市场
    const product = this.world.products.find((p) => p.sourceProjectId === projectId)
    if (product !== undefined && Object.keys(product.awarenessByMarket).length === 0) {
      const releaseIds=product.releaseMarkets?.map(entry=>entry.marketId)??[product.launchMarketId]
      for(const id of releaseIds)Object.assign(product.awarenessByMarket,seedInitialAwareness(company.brand,this.dayIndex,id))
      const predecessor = this.world.products.find(
        candidate => candidate.id === product.predecessorProductId && candidate.companyId === company.id,
      )
      if (predecessor) {
        for (const [marketId, awareness] of Object.entries(product.awarenessByMarket)) {
          const inherited = (predecessor.awarenessByMarket[marketId] ?? 0) * TUNING.project.sequelAwarenessShare
          product.awarenessByMarket[marketId] = Math.min(1, awareness + inherited)
        }
      }
    }
    if (product !== undefined && product.awarenessByScope === undefined) {
      product.awarenessByScope = awarenessByScopeOf(product)
    }
    this.syncCash(company)
    return { success: true, result: result.result.product }
  }

  replaceRetiredProjectPlatform(projectId: string, platformId: string): CommandOutcome<Project> {
    const player = this.getRawPlayerCompany()
    const project = this.world.projects.find(p => p.id === projectId && p.companyId === player?.id)
    if (!project || !project.founderLed || isTerminalProjectPhase(project.phase)) {
      return { success: false, errorCode: 'PRJ_NOT_FOUND' }
    }
    const deviceRetired=project.technicalPlan&&player&&!targetDevice(project.technicalPlan.deviceId,this.dayIndex,player.startingMarketId,player)
    if ((!deviceRetired&&!project.targetPlatformIds.some(id => platformAvailability(id, this.dayIndex) <= 0)) || (!project.technicalPlan&&platformAvailability(platformId, this.dayIndex) <= 0)) {
      return { success: false, errorCode: 'PRJ_PLATFORM_UNAVAILABLE' }
    }
    let adapted:TechnicalPlan|undefined
    if(project.technicalPlan&&player){
      const target=targetDevice(platformId,this.dayIndex,player.startingMarketId)??defaultDevice(platformId,this.dayIndex,player.startingMarketId)
      if(!target||target.bucket!==platformId&&target.id!==platformId)return {success:false,errorCode:'PRJ_PLATFORM_UNAVAILABLE'}
      adapted=technicalPlan(player,target,baseSnapshot(player,target))
      const cost=75000
      if((this.getFinancialOverview()?.availableCashCents??0)<cost)return {success:false,errorCode:'PRJ_BUDGET_CAPACITY_EXCEEDS_CASH',message:'更换退市设备需要 $750 适配费。'}
      const ref='device-retarget:'+project.id+':'+this.dayIndex
      if(!this.finance.postTransaction({idempotencyKey:ref,referenceId:project.id,companyId:player.id,day:this.dayIndex,category:'project_expense',amountCents:-cost,description:'退市设备适配'}).success)
        return {success:false,message:'适配费用未支付。'}
      this.syncCash(player)
      platformId=target.bucket
    }
    const next = { ...project, targetPlatformIds: [platformId], ...(adapted?{technicalPlan:adapted}:{}), updatedAt: this.dayIndex, version: project.version + 1 }
    this.world.projects = this.world.projects.map(p => p.id === projectId ? next : p)
    this.projects.reset(this.world.projects)
    return { success: true, result: next }
  }

  toggleProjectPause(projectId: string): CommandOutcome<Project> {
    const project = this.world.projects.find((p) => p.id === projectId)
    if (!project) return { success: false, message: '项目未找到' }
    const result = this.withProjects(() =>
      project.isPaused ? this.projects.resume(projectId) : this.projects.pause(projectId),
    )
    if (!result.success || !result.result) {
      return { success: false, errorCode: result.errorCode, message: result.errorMessage ?? '操作失败' }
    }
    return { success: true, result: result.result }
  }

  /**
   * 追加项目预算（TASK-M1.1-G05-001-D / DESIGN-G05 §9、G05-R9）。
   *
   * - 前置守卫：金额必须为正整数美分（BGT_INVALID_AMOUNT）；终态项目拒绝（PRJ_TERMINAL）。
   * - 幂等键 `budget:topup:{projectId}:{seq}`：同一 seq 重复调用返回既有结果，不重复加 totalCap。
   * - 效果：totalCap += amount，记录 changeLog（金额/原因/执行日/新 totalCap）。
   * - **不自动恢复**：isPaused / budgetExhausted / pausedDays 保持不变，
   *   玩家须显式执行 resumeProject（经 toggleProjectPause）后恢复。
   */
  /** P0-7 旧路径：仅服务无 developmentPlan 的旧存档项目。 */
  topUpBudget(cmd: TopUpBudgetCmd): CommandOutcome<Project> {
    const guard = this.assertCompanyActive()
    if (!('id' in guard)) return guard

    const project = this.world.projects.find((p) => p.id === cmd.projectId)
    if (!project) return { success: false, errorCode: 'PRJ_NOT_FOUND', message: '项目未找到' }
    if (project.developmentPlan) return { success: false, errorCode: 'PRJ_FIXED_DEVELOPMENT_COST' }

    if (
      !Number.isFinite(cmd.amountCents) ||
      !Number.isInteger(cmd.amountCents) ||
      cmd.amountCents <= 0
    ) {
      return {
        success: false,
        errorCode: 'BGT_INVALID_AMOUNT',
        message: '追加金额必须是大于 0 的整数（美分）。',
      }
    }

    if (project.phase === 'LAUNCHED' || project.phase === 'CANCELLED') {
      return { success: false, errorCode: 'PRJ_TERMINAL', message: '项目已结束，无法追加预算。' }
    }

    const idempotencyKey = topUpIdempotencyKey(cmd.projectId, cmd.seq)
    if (project.changeLog.some((entry) => entry.details?.idempotencyKey === idempotencyKey)) {
      return {
        success: true,
        result: project,
        idempotent: true,
        message: '该 seq 已追加过预算，返回既有结果。',
      }
    }

    const newTotalCapCents = project.budgetTotalCapCents + cmd.amountCents
    const next: Project = {
      ...project,
      budgetTotalCapCents: newTotalCapCents,
      changeLog: [
        ...project.changeLog,
        createTopUpChangeLogEntry({
          id: uuid(),
          projectId: cmd.projectId,
          seq: cmd.seq,
          amountCents: cmd.amountCents,
          reason: cmd.reason,
          newTotalCapCents,
          day: this.dayIndex,
        }),
      ],
      version: project.version + 1,
      updatedAt: this.dayIndex,
      // 不清除 isPaused / budgetExhausted / pausedDays：必须玩家显式 resume
    }
    this.world.projects = this.world.projects.map((p) => (p.id === cmd.projectId ? next : p))
    this.projects.reset(this.world.projects)
    return { success: true, result: next, message: '预算已追加，需手动恢复项目。' }
  }

  cancelProject(projectId: string): CommandOutcome<Project> {
    const result = this.withProjects(() =>
      this.projects.cancel(projectId, 'player_decision', this.calendar.currentDayIndex),
    )
    if (!result.success || !result.result) {
      return { success: false, errorCode: result.errorCode, message: result.errorMessage ?? '取消失败' }
    }
    this.releaseFounderProjectBudget(result.result)
    return { success: true, result: result.result }
  }

  private releaseFounderProjectBudget(project: Project): void {
    if (!project.founderLed) return
    const execution = this.executionProjects.get(project.id)
    if (!execution) return
    const ledger = this.finance.getLedger()
    const month = monthKeyFromOffsetForRunway(dayIndexToGregorian(this.dayIndex))
    for (const commitment of ledger.getCommitments(project.companyId, { sourceRef: execution.project.projectId })) {
      if (commitment.state !== 'cancelled' && commitment.sourceType === 'project_budget') {
        ledger.releaseCommitment(project.companyId, commitment.commitmentId, month)
      }
    }
  }

  /**
   * 砍范围 descope（DESIGN-C-01 §3.3）。
   * 破产守卫（DESIGN-OI-21 §2.2）：破产公司仍允许 descope（自救手段）。
   */
  /** P0-7 旧路径：仅服务无 developmentPlan 的旧存档项目。 */
  descopeProject(projectId: string, cutRatio: number): CommandOutcome<Project> {
    if (this.world.projects.some(project => project.id === projectId && project.developmentPlan)) {
      return { success: false, errorCode: 'PRJ_FIXED_DEVELOPMENT_COST' }
    }
    const result = this.withProjects(() =>
      this.projects.descope({ projectId, cutRatio, dayIndex: this.dayIndex }),
    )
    if (!result.success || !result.result) {
      return {
        success: false,
        errorCode: result.errorCode,
        message: result.errorMessage ?? '砍范围失败',
      }
    }
    return { success: true, result: result.result }
  }

  /**
   * 延期上市 delayLaunch（DESIGN-C-02 §3.3）。
   * 破产守卫（DESIGN-OI-21 §2.2）：破产公司仍允许延期（绝望操作）。
   */
  /** P0-7 旧路径：仅服务无 developmentPlan 的旧存档项目。 */
  delayLaunch(projectId: string, extraDays: number): CommandOutcome<Project> {
    const company = this.getRawPlayerCompany()
    if (!company) return { success: false, errorCode: 'NO_COMPANY', message: '公司未找到' }
    const target = this.world.projects.find((p) => p.id === projectId)
    if (target?.developmentPlan) return { success: false, errorCode: 'PRJ_FIXED_DEVELOPMENT_COST' }

    const result = this.withProjects(() =>
      this.projects.delayLaunch({ projectId, extraDays, dayIndex: this.dayIndex }),
    )
    if (!result.success || !result.result) {
      return {
        success: false,
        errorCode: result.errorCode,
        message: result.errorMessage ?? '延期上市失败',
      }
    }

    // 品牌惩罚（DESIGN-C-02 §2.2）——只在公司 active 时执行
    if (company.status === 'active') {
      company.brand = Math.max(0, company.brand - result.result.brandPenalty)
    }
    return { success: true, result: result.result.project }
  }

  assignEmployeeToProject(
    employeeId: string,
    projectId: string,
    allocationRatio: number,
    roleOnProject: ProjectRole,
  ): CommandOutcome {
    const employee = this.world.employees.find((e) => e.id === employeeId)
    const project = this.world.projects.find((p) => p.id === projectId)
    if (!employee || !project) return { success: false, message: '员工或项目未找到' }
    const company=this.world.companies.find(c=>c.id===employee.companyId)
    if(company?.organization&&!staffForBusiness(company,this.world.employees,'game').some(e=>e.id===employeeId))return {success:false,message:'员工正在执行其他业务或部门任务，请先调整人员。'}
    if (employee.status !== 'hired') return { success: false, message: '该员工已不在职，无法分配。' }
    if (employee.companyId !== project.companyId) {
      return { success: false, message: '员工不属于该公司，无法分配。' }
    }
    if (project.phase === 'LAUNCHED' || project.phase === 'CANCELLED') {
      return { success: false, message: '项目已结束，无法分配团队。' }
    }
    if (project.teamAssignments.some((a) => a.employeeId === employeeId)) {
      return { success: false, message: '该员工已在此项目中。' }
    }
    if (!Number.isFinite(allocationRatio) || allocationRatio <= 0 || allocationRatio > 1) {
      return { success: false, message: '投入比例必须是 1%–100% 之间的有效数值。' }
    }

    const existing: TeamAssignment[] = []
    for (const p of this.world.projects) existing.push(...p.teamAssignments)
    const newAssignment: TeamAssignment = {
      employeeId,
      projectId,
      allocationRatio,
      roleOnProject,
    }

    const result = this.withProjects(() =>
      this.projects.reassignTeam({
        projectId,
        assignments: [...project.teamAssignments, newAssignment],
        allAssignmentsInCompany: [...existing, newAssignment],
      }),
    )
    if (!result.success) {
      return { success: false, errorCode: result.errorCode, message: this.describeTeamError(result.errorCode) }
    }
    return { success: true }
  }

  unassignEmployeeFromProject(employeeId: string, projectId: string): CommandOutcome {
    const project = this.world.projects.find((p) => p.id === projectId)
    if (!project) return { success: false, message: '项目未找到' }
    if (project.phase === 'LAUNCHED' || project.phase === 'CANCELLED') {
      return { success: false, message: '项目已结束，无法调整团队。' }
    }
    const remaining = project.teamAssignments.filter((a) => a.employeeId !== employeeId)
    const all: TeamAssignment[] = []
    for (const p of this.world.projects) {
      all.push(...(p.id === projectId ? remaining : p.teamAssignments))
    }
    const result = this.withProjects(() =>
      this.projects.reassignTeam({ projectId, assignments: remaining, allAssignmentsInCompany: all }),
    )
    if (!result.success) {
      return { success: false, errorCode: result.errorCode, message: result.errorMessage ?? '取消分配失败' }
    }
    return { success: true }
  }

  // ----- Refund（M2-C） -----

  /** 玩家退款请求：窗口判定、上限判定、即时入账（DESIGN-M2-001-C §10.6） */
  requestPlayerRefund(cmd: PlayerRefundRequest): CommandOutcome<RefundRequestResult> {
    try {
      const result = this.refunds.requestPlayerRefund(this.world, cmd)
      this.world = result.world
      if(result.outcome==='posted'){
        for(const c of this.world.companies)this.finance.syncCash(c)
        this.world.transactions=this.finance.getAllTransactions()
      }
      if (result.errorCode !== undefined) {
        return { success: false, errorCode: result.errorCode, message: result.errorCode }
      }
      return { success: true, result }
    } catch (error) {
      if (error instanceof Error && 'code' in error) {
        const code = String((error as { code: unknown }).code)
        return { success: false, errorCode: code, message: error.message }
      }
      throw error
    }
  }

  // ----- Pricing / Lifecycle（M2-D） -----

  /** 首次定价 / 改价（DESIGN-M2-001-D §6.1） */
  setProductPrice(cmd: SetPriceCmd): CommandOutcome<PricingResult> {
    const blocked = this.controlLock(cmd.productId)
    if (blocked !== null) return blocked
    return this.runPricing((world) => this.pricing.setPrice(world, cmd, this.dayIndex))
  }

  /** 发行商 `controlLevel:'full'` 生效期内，玩家不能改价、折扣或改营销。 */
  private controlLock(productId: string): CommandOutcome<PricingResult> | null {
    if (!hasFullControl(this.world, productId)) return null
    return {
      success: false,
      errorCode: 'CONTRACT_CONTROL_LOCKED',
      message: '发行商持有全控制权：合同生效期内不能改价/折扣/营销',
    }
  }

  /** 折扣 / 取消折扣（§6.2） */
  applyProductDiscount(cmd: ApplyDiscountCmd): CommandOutcome<PricingResult> {
    const blocked = this.controlLock(cmd.productId)
    if (blocked !== null) return blocked
    return this.runPricing((world) => this.pricing.applyDiscount(world, cmd, this.dayIndex))
  }

  /** 手动退市（§6.4）；重复退市幂等成功 */
  retireProduct(cmd: RetireProductCmd): CommandOutcome<PricingResult> {
    return this.runPricing((world) => this.pricing.retire(world, cmd, this.dayIndex))
  }

  private runPricing(fn: (world: WorldState) => PricingResult): CommandOutcome<PricingResult> {
    const result = fn(this.world)
    this.world = result.world
    if (!result.ok) {
      return {
        success: false,
        errorCode: result.errorCode,
        message: result.errorMessage ?? result.errorCode ?? '定价操作失败',
      }
    }
    return { success: true, result }
  }

  // ----- Simulation -----

  /** 唯一推进入口：日历推进 + 统一调度器 */
  /** 按当日入场表补齐 AI 公司；幂等，且为每家补一笔初始资本流水（AI 与玩家同账本） */
  private seedAiCompanies(dayIndex: number): void {
    if (!this.hasAiCompetition()) return
    const specs=this.getRawPlayerCompany()?.industryVersion===INDUSTRY_VERSION?R03_AI_COMPANIES:AI_COMPANIES
    const { companies, seeded } = seedDueAiCompanies(this.world.companies, dayIndex,specs)
    // Admit at most one new studio per half-year when the active market is thin.
    const date=dayIndexToGregorian(dayIndex)
    const newcomers=new Map<string,typeof AI_COMPANIES[number]>()
    if(this.getRawPlayerCompany()?.openingScenario&&date.year>1970&&(date.month===1||date.month===7)&&date.day===1
        &&companies.filter(c=>!c.isPlayer&&c.status==='active'&&(dayIndex-c.foundingDay<730||
          this.world.products.some(p=>(p.originalStudio??p.companyId)===c.id&&dayIndex-p.launchDay<730))).length<4){
      const names=['远帆','极昼','赤狐','七弦','拓野','银铃','开拓者','星屿','纸袋','千叶','海盐','八方']
      const spec={...AI_COMPANIES.find(x=>x.persona==='genre_specialist')!,id:'wave_'+date.year+(date.month===7?'_mid':''),entryYear:date.year,
        name:names[date.year%names.length]!+(date.month===7?'数码':'')+['互动','工坊','游戏','创意'][Math.floor(date.year/12)%4]!}
      const entrant=createAiCompany(spec,dayIndex)
      if(!companies.some(c=>c.id===entrant.id)){
        companies.push(entrant);seeded.push(entrant);newcomers.set(entrant.id,spec)
      }
    }
    if (seeded.length === 0) return
    const staff: Employee[] = []
    for (const company of seeded) {
      this.finance.registerCompany(company.id)
      this.finance.postTransaction({
        idempotencyKey: `ai-capital:${company.id}`,
        companyId: company.id,
        day: dayIndex,
        category: 'advance',
        amountCents: company.cashBalanceCents,
        description: `${company.name} 初始资本`,
      })
      this.syncCash(company)
      const spec = findAiSpec(company.id,specs)??newcomers.get(company.id)
      if (spec !== undefined) staff.push(...createAiStaff(company, spec, dayIndex))
    }
    if(this.getRawPlayerCompany()?.stackVersion===STACK_VERSION)for(const company of seeded)company.stackVersion=STACK_VERSION
    this.world = { ...this.world, companies, employees: [...this.world.employees, ...staff] }
    // CODE-06（R15）：AI 公司员工与玩家共用同一迁移路径（Person+Employment+薪资承诺）；
    // AI 员工不进候选池（RULE-05 按 occupying 过滤已覆盖），不参与玩家人事命令。
    if (staff.length > 0) {
      this.withPersonnel(() => {
        const migration = migrateEmployees({
          employees: staff,
          day: dayIndex,
          params: this.personnel.tuning,
          regionOf: () => 'default',
        })
        this.personnel.mergeMigration(migration)
        for (const c of migration.salaryCommitments) {
          this.finance.getLedger().registerCommitment(c)
        }
        return undefined
      })
    }
  }

  /** AI 决策日志（内存态，FIFO 24 个月；A02/A03 审计用） */
  private aiDecisionLog: AiPlan[] = []

  getAiDecisions(): readonly AiPlan[] {
    return [...this.aiDecisionLog]
  }

  private buildAiView(company: Company): AiCompanyView {
    const staff = this.world.employees.filter(
      (e) => e.companyId === company.id && e.status === 'hired',
    )
    const activeProjects = this.world.projects
      .filter((p) => p.companyId === company.id && p.phase !== 'LAUNCHED' && p.phase !== 'CANCELLED')
      .sort((a, b) => Number(b.isPaused) - Number(a.isPaused) || a.id.localeCompare(b.id))
    const activeProject = activeProjects[0]
    const assignedFte = new Map<string, number>()
    for (const p of activeProjects) {
      for (const a of p.teamAssignments) {
        assignedFte.set(a.employeeId, (assignedFte.get(a.employeeId) ?? 0) + a.allocationRatio)
      }
    }
    const monthlyPayrollCents = staff.reduce((sum, e) => sum + e.salaryMonthlyCents, 0)
    const rentCents = monthlyRent(company)
    const corporateSalaryCents = staff.reduce((sum, e) => {
      const assigned = Math.min(1, Math.max(0, assignedFte.get(e.id) ?? 0))
      return sum + Math.round(e.salaryMonthlyCents * (1 - assigned))
    }, 0)
    let existingProjectMonthlyBurnCents = 0
    for (const p of activeProjects) {
      if (p.isPaused) continue
      const dev = p.developmentBudgetCents ?? p.budgetTotalCapCents
      existingProjectMonthlyBurnCents += projectMonthlyBurnCents(
        {
          isPaused: false,
          developmentRemainingCents: Math.max(0, dev - p.budgetSpentCents - p.budgetCommittedCents),
          plannedLaunchDay: p.plannedLaunchDay,
        },
        this.dayIndex,
      )
    }
    return {
      id: company.id,
      persona: company.persona ?? 'indie',
      status: company.status,
      cashCents: this.finance.getCashBalance(company.id),
      monthlyFixedExpenseCents: rentCents + corporateSalaryCents,
      monthlyPayrollCents,
      activeProjectCount: activeProjects.length,
      existingProjectMonthlyBurnCents,
      accountsPayableCents: activeProjects.reduce((sum, p) => sum + p.budgetCommittedCents, 0),
      brand: company.brand,
      project:
        activeProject === undefined
          ? null
          : {
              id: activeProject.id,
              phase: activeProject.phase,
              isPaused: activeProject.isPaused,
              plannedLaunchDay: activeProject.plannedLaunchDay,
              budgetRemainingCents: Math.max(
                0,
                (activeProject.developmentBudgetCents ?? activeProject.budgetTotalCapCents) -
                  activeProject.budgetSpentCents -
                  activeProject.budgetCommittedCents,
              ),
              monthlyBurnCents: Math.round(
                Math.max(
                  0,
                  (activeProject.developmentBudgetCents ?? activeProject.budgetTotalCapCents) -
                    activeProject.budgetSpentCents,
                ) / Math.max(1, (activeProject.plannedLaunchDay - this.dayIndex) / 30),
              ),
              launchMarketingReservedCents: activeProject.launchMarketingReservedCents ?? 0,
              launchMarketingSpentCents: activeProject.launchMarketingSpentCents ?? 0,
              qualityScore:
                Object.values(activeProject.qualityEstimate).reduce((a, b) => a + b, 0) /
                Math.max(1, Object.keys(activeProject.qualityEstimate).length),
              genreId: activeProject.genreId,
              platformIds: activeProject.targetPlatformIds,
              segmentIds: activeProject.audienceSegmentIds,
            },
      products: this.world.products
        .filter((p) => p.companyId === company.id)
        .map((p) => ({
          id: p.id,
          priceCents: p.pricePerUnitCents ?? p.launchPriceCents,
          status: p.status,
          launchDay: p.launchDay,
          genreId: p.genreId,
          qualityScore: p.finalQualityScore,
          supportedPlatformIds: p.supportedPlatformIds,
          audienceSegmentIds: p.audienceSegmentIds,
          activeCampaignCount: this.world.marketingCampaigns.filter(
            (c) => c.productId === p.id && c.status === 'active',
          ).length,
          launchMarketingReservedCents:
            this.world.projects.find((proj) => proj.id === p.sourceProjectId)
              ?.launchMarketingReservedCents ?? 0,
          launchMarketingSpentCents:
            this.world.projects.find((proj) => proj.id === p.sourceProjectId)
              ?.launchMarketingSpentCents ?? 0,
        })),
      lastMonthRevenueCents: this.finance
        .getTransactionsByCompany(company.id)
        .filter((t) => t.category === 'sales_revenue' && t.day >= this.dayIndex - 30)
        .reduce((sum, t) => sum + t.amountCents, 0),
      ...(company.bankruptcyPhase !== undefined ? { bankruptcyPhase: company.bankruptcyPhase } : {}),
      ...(company.restructuringDeadlineDay !== undefined
        ? { restructuringDeadlineDay: company.restructuringDeadlineDay }
        : {}),
      saleableAssets: this.listSaleableAssets(company),
      staffCount: this.world.employees.filter(
        (e) => e.companyId === company.id && e.status === 'hired',
      ).length,
    }
  }

  /** C1-T8：可处置资产清单（产品；保守估值，受“唯一收入来源”保护）。 */
  private listSaleableAssets(company: Company): { assetId: string; assetType: 'product'; minPriceCents: number }[] {
    const products = this.world.products.filter(
      (p) => p.companyId === company.id && p.status === 'active',
    )
    if (products.length === 0) return []
    const revenue12 = (productId: string): number =>
      this.finance
        .getTransactionsByCompany(company.id, { fromDay: this.dayIndex - 365, toDay: this.dayIndex })
        .filter((t) => t.category === 'sales_revenue' && t.referenceId === productId)
        .reduce((sum, t) => sum + t.amountCents, 0)
    const total12 = products.reduce((sum, p) => sum + revenue12(p.id), 0)
    return products
      .map((product) => {
        const rev = revenue12(product.id)
        const project = this.world.projects.find((p) => p.id === product.sourceProjectId)
        const book = project?.budgetTotalCapCents ?? 0
        const value = Math.max(Math.round(rev * 0.5), Math.round(book * 0.2), 100_000)
        return { product, value, dominant: total12 > 0 && rev / total12 > 0.5 }
      })
      .filter((entry, _i, all) => !entry.dominant || all.length === 1)
      .map((entry) => ({
        assetId: entry.product.id,
        assetType: 'product' as const,
        minPriceCents: entry.value,
      }))
      .sort((a, b) => a.minPriceCents - b.minPriceCents)
  }

  private applyPrelaunchAwareness(product: Product, project: Project): void {
    const spent = project.launchMarketingSpentCents ?? 0
    if (spent <= 0) return
    const base = project.developmentBudgetCents ?? project.budgetTotalCapCents
    const lift = computeMarketingLift(spent, Math.max(1, base))
    const boost = (map: Record<string, number>): Record<string, number> => {
      const out: Record<string, number> = {}
      for (const [marketId, value] of Object.entries(map)) {
        out[marketId] = Math.max(0, Math.min(0.6, value * lift))
      }
      return out
    }
    product.awarenessByMarket = boost(product.awarenessByMarket)
    if (product.awarenessByScope !== undefined) product.awarenessByScope = boost(product.awarenessByScope)
  }

  /** C1-T7：上市前 90 天按月启动项目投放，日预算 = 预留 / 90。 */
  private maybeStartAiPrelaunch(dayIndex: number): void {
    for (const project of this.world.projects) {
      const owner = this.world.companies.find((c) => c.id === project.companyId)
      if (owner === undefined || owner.isPlayer) continue
      if (project.phase === 'LAUNCHED' || project.phase === 'CANCELLED') continue
      const daysToLaunch = project.plannedLaunchDay - dayIndex
      if (daysToLaunch < 0 || daysToLaunch > 90) continue
      if (this.world.marketingCampaigns.some(
        (c) => c.prelaunch === true && c.projectId === project.id && c.status === 'active',
      )) {
        continue
      }
      const reserve = project.launchMarketingReservedCents ?? 0
      const spent = project.launchMarketingSpentCents ?? 0
      const remaining = reserve - spent
      if (remaining <= 0) continue
      const daily = Math.max(
        MARKETING_BUDGET_MIN_CENTS,
        Math.min(MARKETING_BUDGET_MAX_CENTS, Math.round(remaining / 90)),
      )
      const channels: MarketingChannel[] = ['social', 'expo', 'ads']
      const channel = channels[Math.abs(project.plannedLaunchDay + project.genreId.length) % 3]!
      const result = this.marketing.setPrelaunchBudget(
        this.world,
        { projectId: project.id, channel, dailyBudgetCents: daily },
        dayIndex,
      )
      if (result.ok) this.world = result.world
    }
  }

  private assignStudioTeam(companyId: string, projectId: string): void {
    const company=this.world.companies.find(c=>c.id===companyId)
    const staff = company?staffForBusiness(company,this.world.employees,'game'):[]
    if (staff.length === 0) return
    this.withProjects(() => {
      this.projects.reassignTeam({
        projectId,
        assignments: staff.map((e) => ({
          employeeId: e.id,
          projectId,
          allocationRatio: 1,
          roleOnProject: 'generalist' as const,
        })),
        allAssignmentsInCompany: this.world.projects.flatMap((p) => p.teamAssignments),
      })
    })
  }

  /** C1-T6：AI 裁员——按薪资从高到低，付一个月补偿，释放项目分配。 */
  /** C1-T8：出售产品资产。90 天窗口最多 1 次、episode 最多 3 次；买家须现金 ≥ 2× 价格。 */
  private sellAsset(company: Company, assetId: string, minPriceCents: number, dayIndex: number): void {
    const product = this.world.products.find(
      (p) => p.id === assetId && p.companyId === company.id && p.status === 'active',
    )
    if (product === undefined) return
    const since = company.bankruptSinceDay ?? dayIndex
    const windowStart = since + Math.floor((dayIndex - since) / 90) * 90
    const sales = (company.assetSales ?? []).filter((entry) => entry.day >= windowStart)
    if (sales.length >= 1 || (company.assetSales ?? []).length >= 3) return
    const buyers = this.world.companies
      .filter((c) => c.id !== company.id && c.status === 'active' && !(c.isPlayer&&c.stackVersion===STACK_VERSION))
      .sort((a, b) => this.finance.getCashBalance(b.id) - this.finance.getCashBalance(a.id))
    const buyer = buyers.find((c) => this.finance.getCashBalance(c.id) >= minPriceCents * 2)
    if (buyer === undefined) return
    const price = Math.min(minPriceCents, Math.floor(this.finance.getCashBalance(buyer.id) * 0.5))
    if (price <= 0) return
    const posted = this.finance.postTransaction(
      {
        idempotencyKey: `asset_sale:${assetId}:${dayIndex}`,
        companyId: company.id,
        day: dayIndex,
        category: 'asset_sale',
        amountCents: price,
        description: `资产出售：${product.name}`,
        referenceId: assetId,
      },
      { allowNegativeBalance: true },
    )
    if (!posted.success) return
    this.world = {
      ...this.world,
      companies: this.world.companies.map((c) =>
        c.id === company.id
          ? {
              ...c,
              // 日终按统一账本同步，避免出售后当日其他流水使中途快照失效。
              assetSales: [
                ...(c.assetSales ?? []),
                { assetId, buyerId: buyer.id, priceCents: price, day: dayIndex },
              ],
              version: c.version + 1,
              updatedAt: dayIndex,
            }
          : c,
      ),
      products: this.world.products.map((p) =>
        p.id === assetId
          ? { ...p, companyId: buyer.id, status: 'retired' as const, version: p.version + 1, updatedAt: dayIndex }
          : p,
      ),
      events: [
        ...this.world.events,
        createCompanyAssetSoldEvent(uuid(), {
          companyId: company.id,
          buyerId: buyer.id,
          assetId,
          assetType: 'product',
          priceCents: price,
          day: dayIndex,
        }),
      ],
    }
  }

  private cutAiStaff(company: Company, percent: number, dayIndex: number): void {
    const staff = this.world.employees
      .filter((e) => e.companyId === company.id && e.status === 'hired')
      .sort((a, b) => b.salaryMonthlyCents - a.salaryMonthlyCents || a.id.localeCompare(b.id))
    const keepAtLeast = 1
    const target = Math.max(
      1,
      Math.min(staff.length - keepAtLeast, Math.ceil((staff.length * percent) / 100)),
    )
    if (staff.length <= keepAtLeast || target <= 0) return
    const cut = staff.slice(0, target)
    const cutIds = new Set(cut.map((e) => e.id))
    for (const emp of cut) {
      this.finance.postTransaction(
        {
          idempotencyKey: `severance:${emp.id}`,
          companyId: company.id,
          day: dayIndex,
          category: 'severance',
          amountCents: -Math.round(emp.salaryMonthlyCents * TUNING.employee.severanceMonths),
          description: `解雇补偿：${emp.name}`,
          referenceId: emp.id,
        },
        { allowNegativeBalance: true },
      )
    }
    this.world = {
      ...this.world,
      employees: this.world.employees.map((e) =>
        cutIds.has(e.id) ? { ...e, status: 'fired' as const, version: e.version + 1 } : e,
      ),
      projects: this.world.projects.map((p) =>
        p.companyId === company.id && p.teamAssignments.some((a) => cutIds.has(a.employeeId))
          ? {
              ...p,
              teamAssignments: p.teamAssignments.filter((a) => !cutIds.has(a.employeeId)),
              version: p.version + 1,
              updatedAt: dayIndex,
            }
          : p,
      ),
    }
    company.monthlyFixedExpenseCents = Math.max(
      TUNING.company.baseMonthlyRentCents,
      company.monthlyFixedExpenseCents - cut.reduce((sum, e) => sum + e.salaryMonthlyCents, 0),
    )
    this.syncEmployeesFromWorld()
  }

  private releaseStudioGame(company:Company,projectId:string,dayIndex:number,priceCents:number,deal?:Venture){
    const launched = this.withProjects(() => this.projects.launch(projectId, dayIndex))
    if (launched.success && launched.result) {
      const origin=this.world.projects.find(x=>x.id===projectId)?.inspirationId
      if(origin)launched.result.product.inspirationId=origin
      if(this.getRawPlayerCompany()?.openingScenario){
        const p=launched.result.product
        const markets=Object.keys(MARKET_PROFILE).filter(id=>isMarketOpen(id,dayIndex))
        const idx=this.world.companies.indexOf(company)
        const machine=p.technicalPlan?.consoleOwner?consoles(this.getRawPlayerCompany()).find(v=>v.id===p.technicalPlan?.deviceId):undefined
        p.launchMarketId=machine?machine.region:company.industryRef&&company.startingMarketId&&isMarketOpen(company.startingMarketId,dayIndex)?company.startingMarketId:idx%2===0?this.getRawPlayerCompany()?.startingMarketId??'north_america':markets[idx%markets.length]??'north_america'
        p.firstSellingDay=dayIndex
        if(deal?.mandate){
          const m=deal.mandate
          const owner=this.getRawPlayerCompany()!
          const {rivals,buzz}=focus(deal,this.world.products,dayIndex)
          p.launchMarketId=deal.region
          p.publisher={owner:owner.id,name:owner.name,venture:deal.id,rate:deal.price/100,boost:buzz/100,from:dayIndex,until:dayIndex+179}
          m.launched=dayIndex;m.rivals=rivals;m.buzz=buzz
          deal.games=[p.id];deal.ready=dayIndex
          journal(m,(dayIndex>m.slot?'延期 '+(dayIndex-m.slot)+' 天，':'如期')+'发售。同区近四周同类新作 '+rivals+' 款。'+(rivals?'强作越新，越容易分走关注。':'档期无同类新作争夺关注。'))
        }
        publishReview(p,this.world.products)
      }
      this.world.products.push(launched.result.product)
      const product = this.world.products.find((p) => p.sourceProjectId === projectId)
      if (product !== undefined && Object.keys(product.awarenessByMarket).length === 0) {
        product.awarenessByMarket = seedInitialAwareness(company.brand, dayIndex,product.launchMarketId)
        product.awarenessByScope = awarenessByScopeOf(product)
      }
      company.brand = Math.max(0, Math.min(100, company.brand + launched.result.product.brandImpact))
      const launchedProject = this.world.projects.find((p) => p.id === projectId)
      if (product !== undefined && launchedProject !== undefined) {
        this.applyPrelaunchAwareness(product, launchedProject)
      }
      this.world = this.marketing.endPrelaunch(this.world, projectId, dayIndex)
      if (product !== undefined && priceCents > 0) {
        const priced = this.pricing.setPrice(
          this.world,
          { productId: product.id, priceCents: this.getRawPlayerCompany()?.openingScenario?
            referencePriceCents(product.genreId,product.supportedPlatformIds[0]!,product.audienceSegmentIds[0]!):priceCents },
          dayIndex,
        )
        if (priced.ok) this.world = priced.world
      }
    }
  }

  private followPublishing(day:number){
    for(const v of ventures(this.getRawPlayerCompany())){
      const m=v.mandate
      if(!m||v.closed||m.launched!==undefined)continue
      const p=this.world.projects.find(x=>x.id===m.project)
      const company=this.world.companies.find(c=>c.id===m.studio)
      if(!p||p.phase==='CANCELLED'||!company||company.status==='dissolved'||day>(m.missedSlot??m.slot)+365){
        v.closed=day;v.lastDay=day
        v.last=m.reason=day>(m.missedSlot??m.slot)+365?'超期一年，发行权失效':!company||company.status==='dissolved'?'工作室退出':'项目取消，投资损失'
        journal(m,v.last);continue
      }
      if(day<m.slot)continue
      if(p.phase==='READY_TO_LAUNCH'&&!p.isPaused&&day>=p.plannedLaunchDay)this.releaseStudioGame(company,p.id,day,1,v)
      if(m.launched===undefined&&day===m.slot)journal(m,'未赶上档期，待项目完成自动发售。')
    }
  }

  private runAiMonthly(dayIndex: number): void {
    if (!this.hasAiCompetition()) return
    this.maybeStartAiPrelaunch(dayIndex)
    const aiCompanies = this.world.companies
      .filter((c) => !c.isPlayer && c.status !== 'dissolved')
      .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))

    for (const company of aiCompanies) {
      if(this.getRawPlayerCompany()?.openingScenario&&company.status==='active'){
        const delayed=this.world.projects.find(p=>p.companyId===company.id&&!['LAUNCHED','CANCELLED','READY_TO_LAUNCH'].includes(p.phase)&&dayIndex-p.createdAt>730)
        if(delayed)this.withProjects(()=>this.projects.cancel(delayed.id,'scope_became_unviable',dayIndex))
      }
      this.aiToolResearch(company,dayIndex)
      this.aiStudy(company)
      const plan = planAiMonth(this.buildAiView(company), dayIndex, this.world.saveSeed)
      const params = plan.params
      switch (params.action) {
        case 'START_PROJECT': {
          const budget = suggestedStartBudget(this.buildAiView(company), dayIndex, this.world.saveSeed, 120)
          if (budget.totalBudgetCents <= 0) break
          let segmentIds = params.segmentIds.length > 0 ? params.segmentIds : ['arcade_enthusiasts']
          const plannedPlatforms=params.platformIds.filter(id=>id!=='pinball'&&platformAvailability(id,dayIndex)>0)
          let platformIds = plannedPlatforms.length > 0 ? plannedPlatforms : [platformAvailability('arcade_pre_1975',dayIndex)>0?'arcade_pre_1975':'arcade_classic']
          let stack:TechnicalPlan|undefined
          let shift=''
          if(company.stackVersion===STACK_VERSION){
            const contract=this.getRawPlayerCompany()?.engineLab?.deals.find(d=>d.buyer===company.id&&d.until>dayIndex&&d.snapshot)
            const owner=this.getRawPlayerCompany()
            const options=consoles(owner).filter(v=>!v.closed)
            const proposals=options.map(v=>{
              const open=this.world.projects.filter(p=>p.technicalPlan?.deviceId===v.id&&projectInProgress(p)).length
              if(owner&&scarcity(owner,v.id,dayIndex)>=42&&!v.stock)return {v,accepted:false,score:-100,reason:'连续断货六周，等待恢复供货'}
              return {v,...considerConsole(v,dayIndex,company,open,options,invention(owner,'hardware',v.id,dayIndex)?.path===0,willingness(owner,company.id,dayIndex)*100+partner(owner,company.id,'hardware',dayIndex)*10+(signature(invention(owner,'hardware',v.id,dayIndex),dayIndex)===1?14:0))}
            }).sort((a,b)=>b.score-a.score)
            const pick=contract?.snapshot?undefined:proposals.find(row=>row.accepted)
            const base=defaultDevice(platformIds[0],dayIndex,company.startingMarketId)
            const alternative=pick||contract?.snapshot?base:migration(owner,company,base,dayIndex)
            if(alternative&&alternative.id!==base?.id)shift=company.name+(owner?.legacy?.chronicle?.issues[0]?.devices[0]?.id===base?.id?' 避开拥挤赛道，改选 ':' 跟进热度，改选 ')+alternative.label
            const target=pick&&owner?{...asDevice(pick.v,dayIndex),maker:owner.id}:(contract?.snapshot?targetDevice(contract.snapshot.deviceId,dayIndex,company.startingMarketId,this.getRawPlayerCompany()):undefined)??alternative
            for(const row of proposals){
              const x=row.v.console!
              const accepted=target?.id===row.v.id
              x.feedback=[{day:dayIndex,company:company.name,accepted,reason:accepted?'选用本机开发新作':contract?.snapshot?'沿用已购引擎的设备':row.accepted?'另一款主机更合适':row.reason},...x.feedback].slice(0,30)
            }
            if(target){
              const chosen=contract?.snapshot?.deviceId===target.id?contract.snapshot:versionSnapshot(company,target.id)??baseSnapshot(company,target)
              stack=technicalPlan(company,target,chosen)
              platformIds=[target.bucket]
              segmentIds=[target.bucket.startsWith('home_console')?'home_players':target.bucket.startsWith('arcade')?'arcade_enthusiasts':target.bucket.startsWith('mobile')?'mobile_gamers':'pc_gamers']
            }
          }
          const ledger=this.getRawPlayerCompany()
          const draft=pitch(ledger,company,params.genreId,dayIndex)
          const initialGenre=strategicPitch(ledger,company.id,draft)
          const signal=ledger&&initialGenre===params.genreId?opportunity(this.world,ledger,company,dayIndex,initialGenre,platformIds[0]??''):undefined
          const genre=signal?.chosen??initialGenre
          const created = this.withProjects(() =>
            this.projects.create({
              ...this.aiDesign(company,genre),...(stack?{technicalPlan:stack}:{}),
              name: this.getRawPlayerCompany()?.openingScenario?
                company.name+' · '+['晨光','极点','银翼','海风','星轨','奇旅','飞跃','新纪元'][dayIndex%8]+' '+(1+this.world.products.filter(p=>(p.originalStudio??p.companyId)===company.id).length):company.name+' 新作',
              companyId: company.id,
              genreId: genre,
              audienceSegmentIds: segmentIds,
              targetPlatformIds: this.getRawPlayerCompany()?.openingScenario?platformIds.slice(0,1):platformIds,
              budgetTotalCapCents: budget.totalBudgetCents,
              developmentBudgetCents: budget.developmentBudgetCents,
              launchMarketingReservedCents: budget.launchMarketingReservedCents,
              plannedStartDay: dayIndex,
              plannedLaunchDay: dayIndex + 120,
            }),
          )
          if (created.success && created.result) {
            if(signal&&ledger){
              const b=book(ledger,dayIndex)
              b.moves.unshift({actor:company.name,day:dayIndex,old:initialGenre,chosen:genre,project:created.result.name,why:signal.why})
              b.moves.length=Math.min(32,b.moves.length)
            }
            const journal=ledger?.legacy?.chronicle
            if(shift&&journal)(journal.ports??(journal.ports=[])).push(shift)
            recordPitch(ledger,company.id,genre)
            if(genre===draft&&genre!==params.genreId)ledger?.legacy?.chronicle?.moves.push(company.name+' · '+created.result.name)
            this.assignStudioTeam(company.id, created.result.id)
          }
          else if(stack?.consoleOwner){
            const fb=consoles(this.getRawPlayerCompany()).find(v=>v.id===stack?.deviceId)?.console?.feedback[0]
            if(fb&&fb.company===company.name){fb.accepted=false;fb.reason='有意采用，立项未通过'}
          }
          break
        }
        case 'ADVANCE_PHASE': {
          this.withProjects(() => this.projects.advancePhaseGeneric(params.projectId, dayIndex))
          break
        }
        case 'LAUNCH': {
          if(!ventures(this.getRawPlayerCompany()).some(v=>!v.closed&&v.mandate?.project===params.projectId)){
            this.releaseStudioGame(company,params.projectId,dayIndex,params.priceCents)
          }
          break
        }
        case 'SET_PRICE': {
          const priced = this.pricing.setPrice(
            this.world,
            { productId: params.productId, priceCents: params.priceCents },
            dayIndex,
          )
          if (priced.ok) this.world = priced.world
          break
        }
        case 'SET_MARKETING': {
          const result = this.marketing.setBudget(
            this.world,
            {
              productId: params.productId,
              channel: params.channel,
              dailyBudgetCents: params.dailyBudgetCents,
            },
            dayIndex,
          )
          if (result.ok) this.world = result.world
          break
        }
        case 'FUND_PROJECT': {
          this.withProjects(() => this.projects.fund(params.projectId, params.amountCents, dayIndex))
          break
        }
        case 'CANCEL_PROJECT': {
          this.withProjects(() =>
            this.projects.cancel(params.projectId, 'budget_exhausted', dayIndex),
          )
          break
        }
        case 'CUT_STAFF': {
          this.cutAiStaff(company, params.percent, dayIndex)
          break
        }
        case 'RESTRUCTURE': {
          this.cutAiStaff(company, Math.max(0, Math.min(30, params.cutStaffPercent)), dayIndex)
          for (const projectId of params.cancelProjectIds) {
            this.withProjects(() => this.projects.cancel(projectId, 'restructuring', dayIndex))
          }
          break
        }
        case 'SELL_ASSET': {
          this.sellAsset(company, params.assetId, params.minPriceCents, dayIndex)
          break
        }
        case 'CLEARANCE_PRICING': {
          const rate = Math.max(30, Math.min(50, params.discountRatePercent))
          const ids = new Set(params.productIds)
          this.world = {
            ...this.world,
            products: this.world.products.map((product) =>
              ids.has(product.id) && product.companyId === company.id && product.status === 'active'
                ? { ...product, clearanceDiscountRatePercent: rate, version: product.version + 1, updatedAt: dayIndex }
                : product,
            ),
          }
          break
        }
        default:
          break
      }
      this.aiDecisionLog.push(plan)
    }

    // FIFO 24 个月：按日切 30 天近似，保留最近 24 个窗口
    const window = 30
    const keepFrom = dayIndex - TUNING.ai.decisionRecordMonths * window
    this.aiDecisionLog = this.aiDecisionLog.filter((r) => r.day >= keepFrom)
  }

  chooseDirection(id:string,choice:'open'|'guided'){
    const p=this.world.projects.find(p=>p.id===id&&p.companyId===this.getPlayerCompany()?.id)
    if(!p||!prototypeChoice(p))return false
    p.developmentPlan={...p.developmentPlan!,direction:choice}
    return true
  }

  /** D-42：结算开发中的关键决策，把代价记入账本、把问题写入创作记录。 */
  resolveDevelopmentDecision(projectId:string,optionId:'a'|'b'|'keep'):{success:boolean;message?:string}{
    const company=this.getRawPlayerCompany()
    const project=this.world.projects.find(p=>p.id===projectId&&p.companyId===company?.id)
    if(!company||!project)return {success:false,message:'项目未找到'}
    const applied=applyDecision(project,company,optionId,this.dayIndex)
    if(!applied)return {success:false,message:'这个决定已经处理过了'}
    const extraCost=applied.project.budgetTotalCapCents-project.budgetTotalCapCents
    if(extraCost>0){
      const tx=this.finance.postTransaction({
        idempotencyKey:'decision:'+project.id+':'+optionId,
        referenceId:project.id,companyId:company.id,day:this.dayIndex,
        category:'project_expense',amountCents:-extraCost,
        description:'开发决定 · '+applied.outcome,
      },{allowNegativeBalance:true})
      if(!tx.success)return {success:false,message:'现金不足以承担这项投入'}
    }
    this.world.projects=this.world.projects.map(p=>p.id===projectId?applied.project:p)
    const prevEntry=company.notebook?.entries[project.id]
    const entries={
      ...(company.notebook?.entries??{}),
      [project.id]:{
        question:prevEntry?.question??applied.question,evidence:[prevEntry?.evidence,applied.evidence].filter(Boolean).join(' · '),day:prevEntry?.day??this.dayIndex,
        ...(prevEntry?.reference?{reference:prevEntry.reference}:{}),
      },
    }
    this.world.companies=this.world.companies.map(c=>c.isPlayer?{...c,notebook:c.notebook?{...c.notebook,entries}:{entries}}:c)
    const updatedCompany=this.getRawPlayerCompany()
    if(updatedCompany)this.syncCash(updatedCompany)
    return {success:true,message:applied.outcome}
  }

  advanceSimulation(days: number): { totalDays: number; events: DomainEvent[] } {
    const events: DomainEvent[] = []
    const startDay = this.calendar.currentDayIndex
    for (let i = 0; i < days; i++) {
      const owner=this.getRawPlayerCompany()
      if(owner?.archivedDay!==undefined||(owner?.status==='dissolved' && owner.openingScenario))break
      // D-42 的待决事件由 UI 逐日推进时暂停（game-store.advanceDays）；此处不阻断批量模拟与历史测试
      if(owner?.status==='active'&&this.world.projects.some(p=>p.companyId===owner.id&&prototypeChoice(p)))break
      this.calendar.advanceDay()
      this.rng.setCurrentDayIndex(this.calendar.currentDayIndex)
      const beforeEvents = this.world.events.length
      try {
        this.seedAiCompanies(this.calendar.currentDayIndex)
        this.finishResearch(this.calendar.currentDayIndex)
        if (this.hasAiCompetition()) {
          const g = dayIndexToGregorian(this.calendar.currentDayIndex)
          if (g.day === 1) this.runAiMonthly(this.calendar.currentDayIndex)
        }
        this.followPublishing(this.calendar.currentDayIndex)
        this.completePorts(this.calendar.currentDayIndex)
        this.world = this.scheduler.executeDay(this.world, this.calendar.currentDayIndex)
        this.settleNetwork()
        this.advanceDepartmentTasks()
        const applicant=this.getRawPlayerCompany()
        if(applicant?.openingScenario)operations(this,applicant,this.dayIndex)
        if(applicant?.capital?.length)audit(this,applicant,this.dayIndex)
        if(applicant?.office)runOffice(this,applicant,this.dayIndex)
        if(applicant)settleSeason(this.world,applicant,this.dayIndex)
        if(applicant?.stackVersion===2&&applicant.organization){
          watchSupply(applicant,this.dayIndex)
          watchAudience(this.world,applicant,this.dayIndex)
          settleBacking(this.world,applicant,this.dayIndex)
        }
        if(applicant?.house)assess(applicant,this.world,this.dayIndex)
        if(applicant?.imprints)mature(this.world,applicant,this.dayIndex)
        if(applicant?.innovations?.length)verifyPrototypes(this.world,applicant,this.dayIndex)
        if(applicant?.circuit?.length)settleCircuit(this.world,applicant,this.dayIndex)
        if(applicant?.openingScenario){resolveRivals(this.world,applicant,this.dayIndex);settleLegacy(this.world,applicant,this.dayIndex);settleHistory(this.world,applicant,this.dayIndex)}
        if(owner?.openingScenario)for(const g of this.world.products){
          if(!g.press||g.audienceImpact!==undefined||this.dayIndex<weekEnd(g))continue
          const response=wordOfMouth(g)
          if(response===undefined)continue
          const maker=this.world.companies.find(c=>c.id===g.companyId)
          if(!maker||maker.status==='dissolved')continue
          const reach=openingUnits(g)
          g.audienceImpact=Math.min(6,Math.floor(Math.log10(1+reach)))
          maker.brand=Math.min(100,maker.brand+g.audienceImpact)
          maker.trust=Math.min(100,Math.max(0,(maker.trust??50)+Math.round((response-65)/6)))
        }
      } catch (error) {
        // 单日结算失败：日历回退到本批起点，避免“日期前进但世界未推进”造成的跳日；
        // 错误继续上抛，由 UI 边界转成可见提示（M2-I）。
        this.calendar.rewindTo(startDay)
        this.rng.setCurrentDayIndex(startDay)
        this.projects.reset(this.world.projects)
        this.employees.reset(this.world.employees)
        throw error
      }
      // D-37/D-41：只追加年鉴事件与荣誉认定（按月结算，避免长局逐日全量重算）
      if(this.world.products.length&&this.dayIndex%30===0){
        this.world={...this.world,historyLog:syncHistoryLog(this.world)}
      }
      // D-42：开发中进度进入 20%–65% 时触发一次关键决策，暂停时间等待玩家选择
      const decideOwner=this.getRawPlayerCompany()
      if(decideOwner?.openingScenario&&this.world.projects.some(p=>p.companyId===decideOwner.id&&!p.decisionEvent&&p.phase==='PRODUCTION')){
        const projects=this.world.projects.map(p=>{
          if(p.companyId!==decideOwner.id||p.decisionEvent)return p
          const event=triggerDecision(p,this.dayIndex)
          return event?{...p,decisionEvent:event}:p
        })
        if(projects.some((p,i)=>p!==this.world.projects[i]))this.world={...this.world,projects}
      }
      if (this.world.events.length > beforeEvents) {
        const dailyEvents = this.world.events.slice(beforeEvents)
        events.push(...dailyEvents)
        for (const event of dailyEvents) {
          if (event.type !== 'ProjectCancelled') continue
          const project = this.world.projects.find(candidate => candidate.id === event.payload.projectId)
          if (project) this.releaseFounderProjectBudget(project)
        }
      }
    }
    // CRT-01 / P1-03：推进结束后对全部公司再断言一次"任意时刻一致"（fail-loud，不静默对齐）。
    // 已解散公司为终态：清算已把 cashBalanceCents 置 0 且不再接受交易，不参与 INV-1。
    if (days > 0) {
      for (const company of this.world.companies) {
        if (company.status === 'dissolved') continue
        this.finance.assertCashConsistent(company)
      }
    }
    this.projects.reset(this.world.projects)
    this.employees.reset(this.world.employees)
    // CODE-06：推进结束后把派生 Employee 视图与 Employment 状态对齐（双轨一致性）
    this.reconcileEmployeeView()
    this.employees.reset(this.world.employees)
    return { totalDays: this.calendar.currentDayIndex-startDay, events }
  }

  // ----- Messaging -----

  private describeProjectError(code: string | undefined, fallback: string | undefined, project: Project): string {
    const pct = (d: Discipline) => Math.round(completionRatio(project, d) * 100)
    switch (code) {
      case 'PRJ_QA_NOT_READY':
      case 'PRJ_PRODUCTION_NOT_COMPLETE':
        return `制作完成度不足 ${Math.round(TUNING.project.productionCompletionThreshold * 100)}%，暂时不能进入测试（当前：设计 ${pct('design')}% / 程序 ${pct('programming')}% / 美术 ${pct('art')}%）。`
      case 'PRJ_QA_INCOMPLETE':
        return `测试（QA）必须完成 100% 才能进入上市准备（当前 ${pct('qa')}%）。请分配 QA 员工并继续推进日期。`
      case 'PRJ_CANNOT_ADVANCE':
        return `当前阶段（${project.phase}）无法继续手动推进。`
      case 'PRJ_WRONG_PHASE':
        return `当前阶段不匹配，无法执行该操作（当前：${project.phase}）。`
      case 'PRJ_INVALID_TRANSITION':
        return '阶段转换不合法，已被拒绝。'
      case 'PRJ_NOT_READY':
        return '项目尚未进入「上市准备」阶段，无法上市。'
      case 'PRJ_PAUSED':
        return '项目已暂停，请先恢复。'
      case 'PRJ_LAUNCH_TOO_EARLY':
        return `还没到计划上市日期，无法提前上市（计划 Day ${project.plannedLaunchDay}）。`
      case 'PRJ_QA_INCOMPLETE_LAUNCH':
        return '测试未完成，无法上市。'
      case 'PRJ_PLATFORM_UNAVAILABLE':
        return '目标平台在当前年代不可用，无法上市。'
      case 'PRJ_COMPANY_INACTIVE':
        return '公司当前不处于正常经营状态，无法上市。'
      case 'PRJ_PRODUCT_EXISTS':
        return '该项目已经生成过产品，不能重复上市。'
      default:
        return fallback ?? '操作失败'
    }
  }

  private describeTeamError(code: string | undefined): string {
    if (code === 'EMP_ALLOCATION_EXCEEDS_100_PERCENT') {
      return '该员工在多个项目上的投入比例合计超过 100%，请降低分配比例。'
    }
    return '分配失败：不满足项目团队约束。'
  }

  // ----- M2-F：营销与发行合同命令 -----

  setMarketingBudget(cmd: {
    productId: string
    channel: MarketingChannel
    dailyBudgetCents: number
  }): { success: boolean; errorCode?: string | undefined; message: string; result?: unknown } {
    if (hasFullControl(this.world, cmd.productId)) {
      return { success: false, errorCode: 'CONTRACT_CONTROL_LOCKED', message: '发行商持有全控制权：合同生效期内不能改营销' }
    }
    const r = this.marketing.setBudget(this.world, cmd, this.dayIndex)
    if (!r.ok) return { success: false, errorCode: r.errorCode, message: r.errorMessage ?? '营销设置失败' }
    this.world = r.world
    return { success: true, message: r.ended === true ? '已停止投放' : '营销预算已更新', result: r.campaign }
  }

  signRevenueShareContract(cmd: {
    productId: string
    ratePercent: number
    durationDays: number | null
  }): { success: boolean; errorCode?: string | undefined; message: string; result?: unknown } {
    const r = this.contracts.signRevenueShare(this.world, cmd, this.dayIndex)
    if (!r.ok) return { success: false, errorCode: r.errorCode, message: r.errorMessage ?? '签约失败' }
    this.world = r.world
    return { success: true, message: '分成合同已签署', result: r.contract }
  }

  signMilestoneContract(cmd: {
    productId: string
    thresholdNetRevenueCents: number
    payoutCents: number
    durationDays: number | null
  }): { success: boolean; errorCode?: string | undefined; message: string; result?: unknown } {
    const r = this.contracts.signMilestone(this.world, cmd, this.dayIndex)
    if (!r.ok) return { success: false, errorCode: r.errorCode, message: r.errorMessage ?? '签约失败' }
    this.world = r.world
    return { success: true, message: '里程碑合同已签署', result: r.contract }
  }

  signContractTemplate(cmd: {
    productId: string
    template: 'channel' | 'co_marketing' | 'advance'
    ratePercent: number
    durationDays: number | null
    partnerId: string
    marketScope?: string[]
    platformScope?: string[]
    prepaymentCents?: number
    recoupRatePercent?: number
    marketingCommitmentCents?: number
    qualityThreshold?: number
    deliveryDay?: number
    controlLevel?: 'full' | 'shared' | 'none'
  }): { success: boolean; errorCode?: string | undefined; message: string; result?: unknown } {
    const r = this.contracts.signTemplate(this.world, cmd, this.dayIndex)
    if (!r.ok) return { success: false, errorCode: r.errorCode, message: r.errorMessage ?? '签约失败' }
    this.world = { ...r.world, transactions: this.finance.getAllTransactions() }
    return { success: true, message: '合同已签署', result: r.contract }
  }

  estimateContract(cmd: {
    productId: string
    template: 'channel' | 'co_marketing' | 'advance'
    ratePercent: number
    durationDays: number | null
    partnerId: string
    marketScope?: string[]
    platformScope?: string[]
    prepaymentCents?: number
    recoupRatePercent?: number
    marketingCommitmentCents?: number
    qualityThreshold?: number
    deliveryDay?: number
    controlLevel?: 'full' | 'shared' | 'none'
  }): ContractEstimate {
    return estimateContractProceeds(this.world, cmd, this.dayIndex)
  }

  // ----- Persistence -----

  serialize(): WorldState {
    return {
      ...this.world,
      currentDayIndex: this.calendar.currentDayIndex,
      // 财务流水以 FinanceService 为准（唯一现金记账处）
      transactions: this.finance.getAllTransactions(),
      // CODE-04：承诺集合由账本持久化（唯一来源），读档时随 replay 重放。
      commitments: this.world.companies.flatMap((c) => this.finance.getLedger().getCommitments(c.id)),
      aiDecisionLog: [...this.aiDecisionLog],
      // CODE-07B REVISION / U3（A-25）：ExecutionProject 双索引切片随档持久化。
      // 同一 state 在 Map 中以「内核 projectId + legacy Project id」两键登记，逐键落盘以完整还原索引。
      executionProjects: Array.from(this.executionProjects.entries()).map(([key, state]) => ({ key, state })),
      // DESIGN-G05 §7.3：写入预算权威公式快照，供读档一致性校验。
      // 快照在此处按权威公式即时重算，避免领域对象中的旧快照被写入存档。
      projects: this.world.projects.map((p) => ({
        ...p,
        remainingCapCents:
          p.budgetTotalCapCents - p.budgetCommittedCents - p.budgetSpentCents,
      })),
    }
  }

  restore(state: WorldState): void {
    // M2-H §4.3：旧档空认知度回填（只写认知度，不回补历史销量/现金），并留事件
    for (const product of state.products) {
      if (product.status === 'active' && product.awarenessByScope === undefined) {
        product.awarenessByScope = awarenessByScopeOf(product)
      }
      if (product.status !== 'active' || Object.keys(product.awarenessByMarket).length > 0) continue
      const company = state.companies.find((c) => c.id === product.companyId)
      product.awarenessByMarket = seedInitialAwareness(company?.brand ?? 0, state.currentDayIndex, product.launchMarketId)
      product.awarenessByScope = awarenessByScopeOf(product)
      state.events = [
        ...state.events,
        createProductLifecycleChangedEvent(`product-awareness-backfill:${product.id}`, {
          productId: product.id,
          from: product.lifecycleStage,
          to: product.lifecycleStage,
          day: state.currentDayIndex,
          reason: 'awareness_backfill',
        }),
      ]
    }
    // ENDGAME-002 §D6：旧档破产但无起算日 → 读档当日回填，宽限从读档起算，不得立即解散
    for (const company of state.companies) {
      if (company.status === 'bankrupt' && company.bankruptSinceDay === undefined) {
        company.bankruptSinceDay = state.currentDayIndex
      }
    }
    this.world = state
    // B-01a：从存档已有 emp-<seed>-<seq> 还原招聘序号，保证读档续跑的新 ID 仍唯一且确定性。
    this.restoreEmploymentSeq(state)
    // CODE-07B REVISION / U3（A-25）：先清空旧内存态再按存档重建双索引，
    // 避免同一 GameWorld 上 load() 残留旧档 ExecutionProject（含交付失败审计）。
    this.executionProjects.clear()
    for (const entry of state.executionProjects ?? []) {
      this.executionProjects.set(entry.key, entry.state as ProjectExecutionState)
    }
    this.aiDecisionLog = (state.aiDecisionLog ?? []) as AiPlan[]
    this.calendar = new GameCalendar(state.currentDayIndex)
    this.rng = new RandomService(state.saveSeed)
    this.rng.setCurrentDayIndex(state.currentDayIndex)

    // A-2：读档 hydrate 单点——新账本 → replay 重建（交易 + 承诺）→ 逐公司派生回写 + 断言。
    this.finance = new FinanceService(new UnifiedLedger())
    for (const company of state.companies) this.finance.registerCompany(company.id)
    // 读档重建：交易与承诺一并重放（承诺集合的唯一来源就是账本，不做第二份拷贝）。
    this.finance.replay(
      state.transactions,
      state.companies.map((c) => c.id),
      state.commitments ?? [],
    )
    for (const company of state.companies) {
      // 读档 hydrate：先按账本派生回写，再做 A-3 一致性断言（旧档 cash 字段与流水不符即拒绝读档）。
      if(company.status==='dissolved')continue
      this.finance.syncCash(company)
      this.finance.assertCashConsistent(company)
    }

    // 重建销售服务与 scheduler（finance/rng 实例已替换）；解释缓存随新实例清空
    // CODE-06：PersonnelService 同样持有 finance 引用（承诺注册/停付/遣散兑现），
    // 必须与账本一起重建，否则读档后人事命令会写到构造时的旧账本（silent fail）。
    this.personnel = new PersonnelService({
      finance: this.finance,
      nextEmploymentId: () => this.nextEmploymentId(),
    })
    this.sales = new MarketSimulationService({
      finance: this.finance,
      rng: this.rng,
      inputs: this.salesInputs,
      demandMode: true,
    })
    this.refunds = this.createRefundService()
    this.pricing = new ProductPricingService()
    this.marketing = new MarketingService({ finance: this.finance, tuning: TUNING.sales })
    this.contracts = new ContractService(this.finance)
    this.scheduler = new DailyScheduler({
      finance: this.finance,
      sales: this.sales,
      refunds: this.refunds,
      pricing: this.pricing,
      marketing: this.marketing,
      contracts: this.contracts,
      personnelTick: this.personnelTick,
    })

    this.projects.reset(state.projects)
    this.employees.reset(state.employees)

    // CODE-06：D-03 人才层恢复（§11 S1/S2 + §15.3 四步迁移）。
    // 新档（d03SchemaVersion=3）：直接采用已持久化切片（承诺已随 state.commitments replay）。
    // 旧档：employees → Person+Employment 两步迁移 + Step3 承诺注册 + Step4 校验（E4 修复不调 FIN）。
    if (state.employments !== undefined && state.employments.length > 0) {
      this.personnel.adopt({
        persons: state.persons ?? [],
        employments: state.employments,
        candidates: state.candidates ?? [],
        personEvents: state.personEvents ?? [],
      }, state.personnelFormulaSnapshot)
    } else if (state.employees.length > 0) {
      const migration = migrateEmployees({
        employees: state.employees,
        day: state.currentDayIndex,
        params: DEFAULT_PERSONNEL_PARAMS,
        regionOf: () => 'default',
      })
      state.persons = migration.persons
      state.employments = migration.employments
      state.personEvents = migration.personEvents
      state.candidates = []
      state.d03SchemaVersion = D03_SCHEMA_VERSION
      state.personnelFormulaSnapshot = createPersonnelSnapshot(state.currentDayIndex)
      for (const log of migration.logs) {
        console.info(`[d03-migrate] ${log.legacyId}: ${log.message}`)
      }
      for (const repair of migration.repairs) {
        console.info(`[d03-repair] ${repair.code}: ${repair.message}`)
      }
      // Step 3：为每条 occupying Employment 注册薪资承诺（读档后可兑现；历史流水不回算）。
      for (const c of migration.salaryCommitments) {
        this.finance.getLedger().registerCommitment(c)
      }
      this.personnel.adopt({
        persons: state.persons,
        employments: state.employments,
        candidates: state.candidates,
        personEvents: state.personEvents,
      }, state.personnelFormulaSnapshot)
    }
  }

  /** 项目缺陷等级（UI 只读） */
  getDefectLevel(project: Project): number {
    return defectLevelOf(project)
  }

  /** QA 是否完成（UI 只读） */
  isQaDone(project: Project): boolean {
    return isQaComplete(project)
  }

  /**
   * CODE-07B P-02（S02）：市场调研动作（ADJ-12 S2-1 / ADJ-16 R-4/R-6）。
   * 走账本 research 交易（复用 FIN 12 类 marketing，不扩枚举），失败不发结果卡；
   * 方向标签为内容亲和度的定性档（非数值，数值机会模型 OPEN-P2），竞品数取静态档案。
   */
  conductMarketResearch(): CommandOutcome<MarketResearchResult> {
    const guard = this.assertCompanyActive()
    if (!('id' in guard)) return guard
    const company = guard as Company
    const costCents = P1_UI_TUNING.market.researchCostCents
    const availableCashCents = this.getFinancialOverview()?.availableCashCents ?? 0
    if (availableCashCents < costCents) {
      return {
        success: false,
        errorCode: 'FIN_INSUFFICIENT_CASH',
        message: `可用现金不足，市场调研需要 $${(costCents / 100).toLocaleString()}。`,
      }
    }
    // 幂等键：同日多次调研按序号递增（一次性结果卡由 UI 持有，不持久化）
    const prior = this.finance
      .getTransactionsByCompany(company.id)
      .filter((tx) => tx.description === '市场调研').length
    const idempotencyKey = `market-research:${company.id}:${this.dayIndex}:${prior + 1}`
    const posted = this.finance.postTransaction({
      idempotencyKey,
      companyId: company.id,
      day: this.dayIndex,
      category: 'marketing',
      amountCents: -costCents,
      description: '市场调研',
    })
    if (!posted.success || !posted.result) {
      return { success: false, errorCode: posted.errorCode, message: posted.errorMessage }
    }
    this.syncCash(company)

    // 竞品档案条数（ADJ-12 S2-2 静态档案，真实 AI 公司归 P3+）
    const competitorCount = company.industryVersion===INDUSTRY_VERSION?this.world.companies.filter(c=>!c.isPlayer&&c.status==='active').length:AI_COMPANIES.length
    // 方向档：取每个类别跨群体的最大亲和度 → 定性档（阈值 >0.8 高 / ≥0.6 中 / 其余低），不展示数值
    const maxByGenre = new Map<string, number>()
    for (const row of genreSegmentAffinity) {
      maxByGenre.set(row.genreId, Math.max(maxByGenre.get(row.genreId) ?? 0, row.affinity))
    }
    const directionTags = genresContent
      .map((g) => {
        const max = maxByGenre.get(g.id) ?? 0
        return {
          genreId: g.id,
          displayName: g.displayNameZh,
          band: (max > 0.8 ? 'high' : max >= 0.6 ? 'medium' : 'low') as 'high' | 'medium' | 'low',
        }
      })
      .sort((a, b) => (maxByGenre.get(b.genreId) ?? 0) - (maxByGenre.get(a.genreId) ?? 0))
      .slice(0, 3)
    return {
      success: true,
      result: {
        txId: posted.result.id,
        costCents,
        competitorCount,
        directionTags,
      },
    }
  }

  /**
   * CODE-07A 全局层（G1）：公司级财务派生视图（UI 只读，不写回）。
   * 口径（FIN §6.1/§6.2，ADJ-11 修复后）：availableCash=computeAvailableCash，
   * runway=computeRunwayMonths（起点恒 CashBalance）；无应付/应收数据源时传空数组（fail-closed）。
   * crisisLevel 由派生信号即时归一（CrisisState 持久化未接线 → OPEN-FIN-CRISIS-WIRING，
   * 补救窗口剩余天数 UI 侧 fail-closed '—'）。
   */
  getFinancialOverview(): GameFinancialOverview | null {
    const company = this.getPlayerCompany()
    if (!company) return null
    const tuning = DEFAULT_FINANCE_TUNING
    const cashBalanceCents = this.finance.getCashBalance(company.id)
    const commitments = this.finance.getLedger().getCommitments(company.id)
    const payables = loanPayables(company.id, company.loan, this.dayIndex)
    const availableCashCents = computeAvailableCash(
      { cashBalanceCents, commitments, payables: payables.filter(payment => payment.dueDate <= this.dayIndex + 31), receivables: [] },
      tuning,
    )
    const today = this.dayIndex
    const month = monthKeyFromOffsetForRunway(dayIndexToGregorian(today))
    const windowEnd = monthKeyFromOffsetForRunway(dayIndexToGregorian(today + Math.round(tuning.horizonMonths * 30.44)))
    const annotated = annotateCommitmentsForRunway(commitments, month, windowEnd)
    const runwayMonths = computeRunwayMonths({
      cashBalanceCents,
      commitments: annotated,
      payables,
      expectedInflowsByMonth: [],
      horizonMonths: tuning.horizonMonths,
      startMonth: month,
    })
    const signals = {
      today,
      cashBalanceCents,
      availableCashCents,
      runwayMonths,
      hasOverduePayable: payables.some(payable => payable.state === 'overdue'),
      budgetOverrunRatio: 0,
      hasReworkSunk: false,
    }
    const reasonCodes = reasonCodesForSignals(signals, tuning)
    const crisisLevel: CrisisLevel = company.status === 'bankrupt'
      ? 'bankrupt'
      : cashBalanceCents < 0 || runwayMonths < tuning.runwayCriticalMonths
        ? 'critical'
        : cashBalanceCents < tuning.cashWarningThresholdCents
          ? 'warning'
          : runwayMonths < tuning.runwayWarningMonths
            ? 'watch'
            : 'healthy'
    return {
      dayIndex: today,
      cashBalanceCents,
      availableCashCents,
      committedCents: Math.max(0, cashBalanceCents - availableCashCents),
      runwayMonths,
      crisisLevel,
      reasonCodes,
    }
  }

  /**
   * P-11：现金流预测只读投影（FIN §6.1/§6.3，包装 finance-formulas.computeCashForecast）。
   * 无应付/应收/预计流入数据源时传空数组（fail-closed，不造数）；netCashByMonth 供财务页逐月净额表。
   */
  getCashForecast(): import('@domain/entities/finance').CashForecast | null {
    const company = this.getPlayerCompany()
    if (!company) return null
    const tuning = DEFAULT_FINANCE_TUNING
    const cashBalanceCents = this.finance.getCashBalance(company.id)
    const commitments = this.finance.getLedger().getCommitments(company.id)
    return computeCashForecast(
      {
        forecastId: `forecast-${company.id}-${this.dayIndex}`,
        companyId: company.id,
        asOfDay: this.dayIndex,
        cashBalanceCents,
        commitments,
        payables: loanPayables(company.id, company.loan, this.dayIndex),
        receivables: [],
        expectedInflowsByMonth: [],
      },
      tuning,
    )
  }

  private hasAiCompetition(): boolean {
    return this.aiCompetitionEnabled || this.getRawPlayerCompany()?.openingScenario !== undefined
  }
}

/** dayIndex → YYYY-MM（用于跑道窗口标注；复用内核日历换算）。 */
function monthKeyFromOffsetForRunway(g: { year: number; month: number }): string {
  return `${g.year}-${String(g.month).padStart(2, '0')}`
}
