import React from 'react'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { createGameWorld } from '@application/factories/create-game-world'
import { NewProject } from '@ui/pages/new-project'
import { ProjectDetail } from '@ui/pages/project-detail'
import { Projects } from '@ui/pages/projects'
import { Review } from '@ui/pages/review'
import { t, useGameStore } from '@ui/state/game-store'
import { defaultDesignOptions, RELEASE_DESIGNS } from '@content/release-design'
import { TUNING } from '@content/tuning'
import { developmentBaselineCents, quoteDevelopment } from '@simulation/systems/development-plan'
import { GameCalendar } from '@simulation/services/game-calendar'

it('玩家暂停项目超过 60 天可继续，取消需确认', () => {
  const world = createGameWorld(42)
  world.createCompany({ name: '暂停核对', cityId: 'san_francisco', openingScenario: 'free', startingMarketId: 'north_america' })
  const start = world.createExecutionProject({
    name: '保护项目进度', genreId: 'action', fixedDevelopmentCosts: true, designOptionIds: defaultDesignOptions(),
    targetPlatformIds: ['arcade_pre_1975'], audienceSegmentIds: ['arcade_enthusiasts'], hrb: 0.45, budgetCapacityCents: 2_000_000,
  }).result!
  world.advanceSimulation(10)
  const getProject = () => world.world.projects.find(project => project.id === start.developmentProjectId)!
  const spent = getProject().budgetSpentCents
  world.toggleProjectPause(getProject().id)
  world.advanceSimulation(61)
  expect(getProject()).toMatchObject({ phase: 'PRODUCTION', isPaused: true, budgetSpentCents: spent })
  world.toggleProjectPause(getProject().id)
  world.advanceSimulation(1)
  expect(getProject().budgetSpentCents).toBeGreaterThan(spent)
  useGameStore.setState({ game: world })
  useGameStore.getState().refresh()
  render(<Projects onNavigate={() => undefined} />)
  expect(screen.queryByRole('button', { name: t('project.actions.advancePhase') })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: t('project.abort.action') }))
  expect(getProject().phase).toBe('PRODUCTION')
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: t('project.abort.keep') }))
  expect(getProject().phase).toBe('PRODUCTION')
  fireEvent.click(screen.getByRole('button', { name: t('project.abort.action') }))
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: t('project.abort.confirm') }))
  expect(getProject().phase).toBe('CANCELLED')
})

it('开发期间原平台退市时，保留项目并可改用运营中的平台发售', () => {
  const world = createGameWorld(42)
  world.createCompany({ name: '平台核对', cityId: 'san_francisco', openingScenario: 'free', startingMarketId: 'north_america' })
  const state = world.serialize()
  state.currentDayIndex = GameCalendar.toDayIndex(1975, 12, 10)
  world.restore(state)
  const id = world.createExecutionProject({
    name: '仍可发售', genreId: 'action', fixedDevelopmentCosts: true, designOptionIds: defaultDesignOptions(),
    targetPlatformIds: ['arcade_pre_1975'], audienceSegmentIds: ['arcade_enthusiasts'], hrb: 0.45, budgetCapacityCents: 2_000_000,
  }).result!.developmentProjectId
  world.advanceSimulation(60)
  const getProject = () => world.world.projects.find(project => project.id === id)!
  const baseline = getProject().developmentPlan
  expect(getProject().phase).toBe('READY_TO_LAUNCH')
  expect(world.launchProject(id)).toMatchObject({ success: false, errorCode: 'PRJ_PLATFORM_RETIRED' })
  expect(world.replaceRetiredProjectPlatform(id, 'arcade_pre_1975').success).toBe(false)
  expect(world.replaceRetiredProjectPlatform(id, 'arcade_classic').success).toBe(true)
  expect(getProject().developmentPlan).toBe(baseline)
  const released = world.launchProject(id, 28).result!
  expect(released.supportedPlatformIds).toEqual(['arcade_classic'])
  world.advanceSimulation(2)
  const sales = world.world.products.find(product => product.id === released.id)!.salesByPeriod
  expect(sales.some(day => day.platformId === 'arcade_classic' && day.grossUnits > 0)).toBe(true)
})

it('玩法锁定后确定基准成本，读档继续制作并按进度支付到完整成本', () => {
  const world = createGameWorld(42)
  const company = world.createCompany({ name: '基准成本试玩', cityId: 'san_francisco', openingScenario: 'free', startingMarketId: 'north_america' })
  useGameStore.setState({ game: world, speed: 'paused' })
  useGameStore.getState().refresh()
  const view = render(<NewProject onNavigate={() => undefined} />)
  expect(view.queryByRole('radio')).toBeNull()
  fireEvent.change(view.getByTestId('product-name'), { target: { value: '固定成本' } })
  expect((within(view.getByTestId('segment-multiselect')).getAllByRole('checkbox',{hidden:true})[0]! as HTMLInputElement).checked).toBe(true)
  expect(view.queryByTestId('lock-snapshot')).toBeNull()
  expect(view.queryByTestId('budget-capacity')).toBeNull()
  const baseline = developmentBaselineCents(quoteDevelopment(1))
  expect(developmentBaselineCents(quoteDevelopment(1.15))).toBeGreaterThan(baseline)
  fireEvent.click(view.getByTestId('confirm-create'))
  const projectId = world.world.projects.find(project => project.companyId === company.id)!.id
  expect(world.finance.getLedger().getCommitments(company.id).some(entry => entry.sourceType === 'project_budget')).toBe(false)
  act(() => useGameStore.getState().advanceDays(4))
  const resumed = createGameWorld(42)
  resumed.restore(JSON.parse(JSON.stringify(world.serialize())))
  const partial = resumed.world.projects.find(project => project.id === projectId)!
  expect(partial.budgetSpentCents).toBeGreaterThan(0)
  expect(partial.budgetSpentCents).toBeLessThan(baseline)
  expect(developmentBaselineCents(partial.developmentPlan!)).toBe(baseline)
  resumed.advanceSimulation(100)
  const finished = resumed.world.projects.find(project => project.id === projectId)!
  expect(finished).toMatchObject({ phase: 'READY_TO_LAUNCH', isPaused: false, budgetExhausted: false, budgetSpentCents: baseline })
  const directCosts = resumed.finance.getTransactionsByCompany(company.id)
    .filter(transaction => transaction.category === 'project_expense' && transaction.referenceId === projectId)
    .reduce((sum, entry) => sum - entry.amountCents, 0)
  expect(directCosts).toBe(baseline)
})

it('已有开局存档的未开工项目可从开发页一键开工', () => {
  const world = createGameWorld(42)
  world.createCompany({ name: '独立工作室', cityId: 'san_francisco', openingScenario: 'free', startingMarketId: 'north_america' })
  const created = world.createExecutionProject({
    name: '待开发作品', genreId: 'action', hrb: 0.45, budgetCapacityCents: 2_000_000,
    targetPlatformIds: ['arcade_pre_1975'], audienceSegmentIds: ['arcade_enthusiasts'], founderLed: true,
  })
  expect(created.success).toBe(true)
  const resumed = createGameWorld(42)
  resumed.restore(JSON.parse(JSON.stringify(world.serialize())))
  useGameStore.setState({ game: resumed, speed: 'paused' })
  useGameStore.getState().refresh()
  const projectId = created.result!.developmentProjectId
  render(<ProjectDetail projectId={projectId} onNavigate={() => undefined} />)
  expect(screen.queryByRole('button', { name: t('project.actions.advancePhase') })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: t('development.start') }))
  expect(useGameStore.getState().speed).toBe('normal')
  act(() => useGameStore.getState().advanceDays(1))
  expect(resumed.world.projects.find(project => project.id === projectId)).toMatchObject({ phase: 'PRODUCTION', budgetSpentCents: TUNING.project.founderDailyExpenseCents })
})

it('独立开发者通过立项、制作和测试发售首作并产生销售收入', () => {
  const world = createGameWorld(42)
  const company = world.createCompany({ name: '独立开发者', cityId: 'san_francisco', startingMarketId: 'japan' })
  useGameStore.setState({ game: world, speed: 'paused' })
  useGameStore.getState().refresh()
  const wizard = render(<NewProject onNavigate={() => undefined} />)
  fireEvent.change(wizard.getByTestId('product-name'), { target: { value: '晨星' } })
  fireEvent.click(within(wizard.getByTestId('segment-multiselect')).getAllByRole('checkbox')[0]!)
  fireEvent.click(wizard.getByTestId('lock-snapshot'))
  fireEvent.click(wizard.getByTestId('confirm-create'))
  const project = useGameStore.getState().projects[0]!
  expect(project.name).toBe('晨星')
  expect(project.founderLed).toBe(true)
  expect(project.phase).toBe('PRODUCTION')
  expect(project.actualStartDay).toBe(world.calendar.currentDayIndex)
  wizard.unmount()

  render(<ProjectDetail projectId={project.id} onNavigate={() => undefined} />)
  act(() => {
    useGameStore.getState().setSpeed('fast')
    useGameStore.getState().advanceDays(150)
  })
  expect(useGameStore.getState().speed).toBe('paused')
  expect(world.calendar.currentDayIndex).toBeLessThan(150)
  fireEvent.click(screen.getByRole('button', { name: t('project.actions.launch') }))
  const released = useGameStore.getState().products.find(product => product.sourceProjectId === project.id)
  expect(released).toMatchObject({ name: '晨星', supportedPlatformIds: ['arcade_pre_1975'] })
  expect(released?.launchPriceCents).toBeGreaterThan(0)
  act(() => useGameStore.getState().advanceDays(7))
  const sold = useGameStore.getState().products.find(product => product.id === released!.id)!
  expect(sold.salesByPeriod.length).toBeGreaterThan(0)
  expect([...new Set(sold.salesByPeriod.map(row => row.marketId))]).toEqual(['japan'])
  expect(world.finance.getTransactionsByCompany(company.id).some(tx => tx.category === 'sales_revenue')).toBe(true)
  const developmentExpense = world.finance.getTransactionsByCompany(company.id)
    .filter(tx => tx.referenceId === project.id && tx.category === 'project_expense')
    .reduce((total, tx) => total - tx.amountCents, 0)
  expect(developmentExpense).toBeGreaterThan(0)
  expect(useGameStore.getState().projects.find(current => current.id === project.id)?.budgetSpentCents).toBe(developmentExpense)
  expect(world.finance.getLedger().getCommitments(company.id).some(c => c.sourceType === 'project_budget' && c.state !== 'cancelled')).toBe(false)
  expect(useGameStore.getState().employees.filter(employee => employee.companyId === company.id)).toHaveLength(0)
  const navigate = vi.fn()
  const review = render(<Review onNavigate={navigate} />)
  const releaseReport = within(review.getByTestId('latest-release-review'))
  expect(releaseReport.getByRole('heading', { name: '晨星' })).toBeTruthy()
  expect(releaseReport.queryByText(t('p12.release.noSales'))).toBeNull()
  expect(releaseReport.getByText(t('p12.release.salesAfterFeesAndRefunds'))).toBeTruthy()
  fireEvent.click(releaseReport.getByRole('button', { name: t('p12.release.startSequel') }))
  expect(navigate).toHaveBeenLastCalledWith('sequel', released?.id)
  review.unmount()

  const sequelWizard = render(<NewProject onNavigate={navigate} predecessorProductId={released!.id} />)
  expect(sequelWizard.getByTestId('product-name')).toHaveProperty('value', '晨星 II')
  fireEvent.click(sequelWizard.getByTestId('lock-snapshot'))
  fireEvent.click(sequelWizard.getByTestId('confirm-create'))
  const sequel = useGameStore.getState().projects.find(item => item.predecessorProductId === released!.id)!
  expect(sequel).toMatchObject({
    name: '晨星 II',
    productName: '晨星 II',
    targetPlatformIds: project.targetPlatformIds,
    audienceSegmentIds: project.audienceSegmentIds,
  })
  expect(sequel.phase).toBe('PRODUCTION')
  act(() => useGameStore.getState().advanceDays(150))
  const nextRelease = world.launchProject(sequel.id, 999)
  expect(nextRelease.success).toBe(true)
  expect(nextRelease.result?.predecessorProductId).toBe(released!.id)
  const resumed = createGameWorld(42)
  resumed.restore(JSON.parse(JSON.stringify(world.serialize())))
  expect(resumed.getPlayerCompany()?.startingMarketId).toBe('japan')
  resumed.advanceSimulation(3)
  const continued = resumed.world.products.find(product => product.id === nextRelease.result!.id)!
  expect(continued.salesByPeriod.length).toBeGreaterThan(0)
  expect([...new Set(continued.salesByPeriod.map(row => row.marketId))]).toEqual(['japan'])
})

it('单人项目预算耗尽时停止快进和继续扣款，追加预算后可以恢复', () => {
  const world = createGameWorld(43)
  const company = world.createCompany({ name: '小预算工作室', cityId: 'san_francisco' })
  expect(world.createExecutionProject({
    name: '小预算项目', genreId: 'action', hrb: 0.45, budgetCapacityCents: 120_000,
    targetPlatformIds: ['arcade_pre_1975'], audienceSegmentIds: ['arcade_enthusiasts'], founderLed: true,
  }).success).toBe(true)
  const project = world.world.projects[0]!
  useGameStore.setState({ game: world, speed: 'paused' })
  const store = useGameStore.getState()
  store.refresh()
  expect(store.advanceProjectPhase(project.id).success).toBe(true)
  expect(store.advanceProjectPhase(project.id).success).toBe(true)
  store.setSpeed('fast')
  store.advanceDays(30)
  expect(world.calendar.currentDayIndex).toBeLessThan(30)
  expect(useGameStore.getState().speed).toBe('paused')
  expect(useGameStore.getState().projects[0]).toMatchObject({ budgetExhausted: true, budgetSpentCents: project.budgetTotalCapCents })
  const expenseCount = () => world.finance.getTransactionsByCompany(company.id)
    .filter(tx => tx.referenceId === project.id && tx.category === 'project_expense').length
  const before = expenseCount()
  store.advanceDays(2)
  expect(expenseCount()).toBe(before)
  expect(world.topUpBudget({ projectId: project.id, amountCents: 900_000, reason: '继续开发', seq: 1 }).success).toBe(true)
  expect(store.resumeProject(project.id).success).toBe(true)
  store.advanceDays(1)
  expect(expenseCount()).toBe(before + 1)
})

it.each(Object.keys(RELEASE_DESIGNS))('%s 可以采用默认方案完成制作并发售', (genreId) => {
  const game = createGameWorld(44)
  game.createCompany({ name: '内容检查', cityId: 'san_francisco', startingMarketId: 'north_america' })
  const designOptionIds = defaultDesignOptions()
  expect(game.createExecutionProject({
    name: genreId, genreId, designOptionIds, hrb: 0.45, budgetCapacityCents: 2_000_000, founderLed: true,
    targetPlatformIds: ['arcade_pre_1975'], audienceSegmentIds: ['arcade_enthusiasts'],
  }).success).toBe(true)
  const project = game.world.projects[0]!
  expect(game.advanceProjectPhase(project.id).success).toBe(true)
  expect(game.advanceProjectPhase(project.id).success).toBe(true)
  game.advanceSimulation(100)
  const release = game.launchProject(project.id, 999)
  expect(release.success).toBe(true)
  expect(release.result?.designOptionIds).toEqual(designOptionIds)
  game.advanceSimulation(7)
  const records = game.world.products.find(product => product.id === release.result?.id)?.salesByPeriod ?? []
  expect(records.length).toBeGreaterThan(0)
  expect([...new Set(records.map(record => record.marketId))]).toEqual(['north_america'])
})

it('1975 年在开发页更换仍在售的首发平台，按实际平台结算并保留首日对照', () => {
  const world=createGameWorld(42)
  world.createCompany({name:'发行核对',cityId:'san_francisco',openingScenario:'free',startingMarketId:'north_america'})
  const state=world.serialize()
  state.currentDayIndex=GameCalendar.toDayIndex(1975,1,1)
  world.restore(state)
  const id=world.createExecutionProject({
    name:'双平台测试',genreId:'action',fixedDevelopmentCosts:true, designOptionIds:defaultDesignOptions(),
    targetPlatformIds:['arcade_pre_1975'],audienceSegmentIds:['arcade_enthusiasts'],hrb:.45,budgetCapacityCents:2000000,
  }).result!.developmentProjectId
  useGameStore.setState({game:world,speed:'paused'})
  useGameStore.getState().refresh()
  const view=render(<ProjectDetail projectId={id} onNavigate={vi.fn()}/>)
  expect(view.queryByText(/团队与项目设置/)).toBeNull()
  expect(view.getByText(/独立开发，无需分配人手/)).toBeTruthy()
  act(()=>useGameStore.getState().advanceDays(60))
  expect(view.getByTestId('development-decision')).toBeTruthy()
  fireEvent.click(view.getByRole('button',{name:'沿用原方案并快进'}))
  expect(view.queryByTestId('development-decision')).toBeNull()
  expect(world.launchProject(id,0,'arcade_classic').success).toBe(false)
  expect(world.world.projects.find(p=>p.id===id)?.targetPlatformIds).toEqual(['arcade_pre_1975'])
  fireEvent.click(view.getByRole('button',{name:/经典街机/}))
  fireEvent.click(view.getByRole('button',{name:/正式发售/}))
  expect(view.getByTestId('launch-report').textContent).toContain('媒体评分')
  fireEvent.click(view.getByRole('button',{name:/查看首日成绩/}))
  expect(view.getByTestId('launch-report').textContent).toContain('首日成交')
  const sold=useGameStore.getState().products.find(p=>p.sourceProjectId===id)!
  expect(sold.supportedPlatformIds).toEqual(['arcade_classic'])
  expect(sold.salesByPeriod[0]?.platformId).toBe('arcade_classic')
  expect(sold.openingForecast).toBeDefined()
  expect(view.getByTestId('launch-report').textContent).toContain('首日 '+sold.salesByPeriod[0]!.grossUnits.toLocaleString())
})

it('工作室可在开发页加入和调离员工，调离不解雇', () => {
  const world=createGameWorld(42)
  world.createCompany({name:'团队核对',cityId:'san_francisco',openingScenario:'rescue',startingMarketId:'north_america'})
  world.takeSmallLoan(1000000)
  const id=world.createExecutionProject({
    name:'团队测试',genreId:'action',fixedDevelopmentCosts:true,designOptionIds:defaultDesignOptions(),
    targetPlatformIds:['arcade_pre_1975'],audienceSegmentIds:['arcade_enthusiasts'],hrb:.45,budgetCapacityCents:2000000,
  }).result!.developmentProjectId
  const hire=world.hireEmployee({name:'林夕',role:'programmer',skillLevel:3,salaryMonthlyCents:100000})
  expect(hire.success).toBe(true)
  useGameStore.setState({game:world,speed:'paused'})
  useGameStore.getState().refresh()
  const view=render(<ProjectDetail projectId={id} onNavigate={vi.fn()}/>)
  fireEvent.click(view.getByRole('button',{name:'加入项目'}))
  const project=()=>useGameStore.getState().projects.find(p=>p.id===id)!
  expect(project().teamAssignments[0]?.allocationRatio).toBe(1)
  fireEvent.click(view.getByRole('button',{name:'调离项目'}))
  expect(project().teamAssignments).toHaveLength(0)
  expect(useGameStore.getState().employees.find(e=>e.name==='林夕')?.status).toBe('hired')
})
