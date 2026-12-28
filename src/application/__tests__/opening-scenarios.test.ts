import { expect, it } from 'vitest'
import { createGameWorld } from '@application/factories/create-game-world'
import { OPENING_SCENARIOS, RESCUE_STARTING_CASH_CENTS } from '@content/opening-scenarios'
import { parseSave } from '@infrastructure/storage/save-schema'
import { defaultDesignOptions } from '@content/release-design'

it.each(OPENING_SCENARIOS)('%s 可发售、入账并连续经营', scenario => {
  const game = createGameWorld(45)
  const player = game.createCompany({
    name: '试玩工作室', cityId: 'san_francisco', startingMarketId: 'north_america', openingScenario: scenario,
  })
  expect(game.calendar.currentDayIndex).toBe(0)
  expect(game.completeOpeningTutorial()).toBe(false)
  if (scenario !== 'rescue') {
    expect(game.recruitFromCandidate('no-candidate').errorCode).toBe('STUDIO_NOT_ESTABLISHED')
    expect(game.establishStudio()).toBe(false)
  }
  if (scenario === 'competition') {
    expect(game.world.products.some(product => product.companyId !== player.id && product.launchPriceCents !== null)).toBe(true)
  }
  if (scenario === 'rescue') {
    expect(game.finance.getCashBalance(player.id)).toBe(RESCUE_STARTING_CASH_CENTS)
    expect(game.takeSmallLoan(1_000_000).success).toBe(true)
    expect(game.getFinancialOverview()!.availableCashCents).toBeGreaterThan(900_000)
  }
  const project = {
    name: '首作', genreId: 'action', fixedDevelopmentCosts:true, designOptionIds: defaultDesignOptions(),
    hrb: 0.45, budgetCapacityCents: 2_000_000, founderLed: true,
    targetPlatformIds: ['arcade_pre_1975'], audienceSegmentIds: ['arcade_enthusiasts'],
  }
  expect(game.createExecutionProject(project).success).toBe(true)
  const first = game.world.projects.find(item => item.companyId === player.id)!
  game.advanceSimulation(50)
  expect(game.launchProject(first.id, 28).success).toBe(true)
  game.advanceSimulation(36)
  expect(game.finance.getTransactionsByCompany(player.id).some(tx => tx.category === 'sales_revenue')).toBe(true)
  expect(game.completeOpeningTutorial()).toBe(false)
  const release=game.world.products.find(p=>p.companyId===player.id)!
  game.readReport(release.id)
  if(scenario==='founder'){
    expect(game.completeOpeningTutorial()).toBe(false)
    expect(game.saveConcept(release.id,['core-advanced',...defaultDesignOptions().slice(1)])).toBe(true)
  }
  if (scenario === 'free') expect(game.getOpeningTutorialProgress()).toBeNull()
  else expect(game.completeOpeningTutorial()).toBe(true)
  if (scenario !== 'rescue') {
    expect(game.canEstablishStudio()).toBe(true)
    if (scenario === 'founder') expect(game.establishStudio()).toBe(true)
  }

  const save = parseSave(JSON.parse(JSON.stringify(game.serialize())))
  if (!save.ok) throw new Error(save.errorMessage)
  const loaded = createGameWorld(45)
  loaded.restore(save.state)
  expect(loaded.getPlayerCompany()?.openingScenario).toBe(scenario)
  if (scenario !== 'free') expect(loaded.getOpeningTutorialProgress()?.completed).toBe(true)
  expect(loaded.createExecutionProject({ ...project, name: '下一款' }).success).toBe(true)
})
