import React from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Product } from '@domain/entities/product'
import { ProductDetail } from '@ui/pages/product-detail'
import { useGameStore } from '@ui/state/game-store'
import { createGameWorld } from '@application/factories/create-game-world'

/**
 * TASK-BRAND-NUMERIC-001 §5 #10 / §3.4-1：产品详情页新增「各客群件数」展示。
 *
 * 口径：`latestMarketFeedback.bySegment` 是**件数**（该客群当日可触达 / 已售出单位），
 * **不是口碑分、不判强弱**；与 `brandMemoryBySegment`（0–100 记忆强度）不同量纲。
 * 同时验证归因以存档字段为唯一来源（§3.2：会话缓存 fallback 已移除）。
 */
function makeProduct(overrides: Partial<Product> = {}): Product {
  return {
    id: 'P-1', sourceProjectId: 'PRJ-1', companyId: 'C-1', name: 'Test Game',
    genreId: 'action', audienceSegmentIds: ['arcade_enthusiasts'], supportedPlatformIds: ['home_console_g2'],
    launchDay: 100, launchPriceCents: 2000, pricePerUnitCents: 2000, discountRatePercent: 0,
    qualityProfile: { gameplay: 60, technical: 60, content: 60, art: 60, innovation: 60 },
    defectLevel: 10, finalQualityScore: 90, reviewScore: 88, brandImpact: 0,
    lifecycleStage: 'launch', awarenessByMarket: {},
    salesByPeriod: [],
    latestMarketFeedback: {
      dayIndex: 120, addressableUnits: 300, purchaseIntentReductionUnits: 40, allocationReductionUnits: 30,
      marketingAddedIntentUnits: 0, soldUnits: 230,
      bySegment: {
        arcade_enthusiasts: { addressableUnits: 180, soldUnits: 150 },
        home_players: { addressableUnits: 120, soldUnits: 80 },
      },
    },
    status: 'active', version: 1, createdAt: 100, updatedAt: 120,
    ...overrides,
  }
}

describe('产品详情页逐客群件数文案（TASK-BRAND-NUMERIC-001）', () => {
  beforeEach(() => {
    const gw = createGameWorld(42)
    gw.createCompany({ name: 'Acme', cityId: 'san_francisco' })
    const company = gw.world.companies.find((c) => c.isPlayer) ?? gw.world.companies[0]!
    useGameStore.getState().setLocale('zh-CN')
    useGameStore.setState({
      game: gw,
      company,
      products: [makeProduct({ companyId: company.id })],
      refundBatches: [],
      marketingCampaigns: [],
      publishingContracts: [],
      transactions: [],
    } as never)
  })

  function renderDetail() {
    return render(<ProductDetail productId="P-1" onNavigate={vi.fn()} />)
  }

  it('已上市询价只读显示条款白名单，且变更后立即失效', () => {
    const world = useGameStore.getState().game!
    const product = makeProduct({ companyId: useGameStore.getState().company!.id, launchDay: 0, salesByPeriod: [{
      id: 'SALE-1', productId: 'P-1', dayIndex: 110, marketId: 'japan', platformId: 'home_console_g2',
      grossUnits: 20, unitPriceAtSaleCents: 2000, grossRevenueCents: 40000,
      netSalesRevenueCents: 36000, platformFeeCents: 4000,
      estimatedRefundUnits: 0, actualRefundUnits: 0,
    }] })
    useGameStore.setState({ products: [product] } as never)
    world.world.products.push(product)
    world.world.publishingContracts = []
    const before = JSON.stringify({
      world: world.serialize(),
      playerCash: world.getPlayerCompany()?.cashBalanceCents,
      transactions: world.finance.getAllTransactions(),
      contracts: world.world.publishingContracts,
      events: world.world.events,
      dayIndex: world.calendar.currentDayIndex,
    })
    renderDetail()
    fireEvent.change(screen.getByLabelText('模板'), { target: { value: 'channel' } })
    fireEvent.change(screen.getByLabelText('发行商'), { target: { value: 'nippon-soft' } })
    fireEvent.change(screen.getByLabelText('模板分成比例（%）'), { target: { value: '25' } })
    fireEvent.change(screen.getByLabelText('模板期限（天）'), { target: { value: '30' } })
    fireEvent.change(screen.getByLabelText('市场范围（逗号分隔）'), { target: { value: 'japan' } })
    fireEvent.change(screen.getByPlaceholderText('平台范围（逗号分隔）'), { target: { value: 'home_console_g2' } })
    fireEvent.click(screen.getByText('向发行商询价'))

    const card = screen.getByTestId('publisher-quote-comparison')
    expect(card.textContent).toContain('发行条款比较（未签署）')
    expect(card.textContent).toContain('Nippon Soft')
    expect(card.textContent).toContain('报价回包玩家分成：23%')
    expect(card.textContent).not.toContain('质量门槛')
    expect(card.textContent).not.toMatch(/预计|毛额|退款|平台费|净额|\$\d/)
    expect(JSON.stringify({
      world: world.serialize(),
      playerCash: world.getPlayerCompany()?.cashBalanceCents,
      transactions: world.finance.getAllTransactions(),
      contracts: world.world.publishingContracts,
      events: world.world.events,
      dayIndex: world.calendar.currentDayIndex,
    })).toBe(before)

    fireEvent.change(screen.getByLabelText('模板期限（天）'), { target: { value: '60' } })
    expect(screen.queryByTestId('publisher-quote-comparison')).toBeNull()
    expect(screen.getByTestId('publisher-quote-stale').textContent).toContain('报价待刷新')
    fireEvent.change(screen.getByLabelText('模板期限（天）'), { target: { value: '30' } })
    expect(screen.queryByTestId('publisher-quote-comparison')).toBeNull()
    expect(screen.getByTestId('publisher-quote-stale').textContent).toContain('报价待刷新')
  })

  it('channel 未知平台拒绝比较且不展示共用无关预付', () => {
    const world = useGameStore.getState().game!
    const product = makeProduct({ companyId: useGameStore.getState().company!.id })
    useGameStore.setState({ products: [product] } as never)
    world.world.products.push(product)
    renderDetail()
    fireEvent.change(screen.getByLabelText('模板'), { target: { value: 'channel' } })
    fireEvent.change(screen.getByLabelText('发行商'), { target: { value: 'nippon-soft' } })
    fireEvent.change(screen.getByLabelText('模板分成比例（%）'), { target: { value: '25' } })
    fireEvent.change(screen.getByPlaceholderText('平台范围（逗号分隔）'), { target: { value: 'home_console_g2,unknown_platform' } })
    fireEvent.click(screen.getByText('向发行商询价'))
    expect(screen.queryByTestId('publisher-quote-comparison')).toBeNull()
    expect(screen.getByTestId('publisher-quote-status').textContent).toContain('范围未获准')
    expect(screen.queryByTestId('publisher-quote-comparison')).toBeNull()
  })

  it('segment units labelled as counts not reputation, no strength verdict', () => {
    // 归档优先：会话缓存里没有该产品的反馈（冷读档），仍能显示逐客群件数
    expect(useGameStore.getState().game!.sales.getLatestDemandFeedback('P-1')).toBeUndefined()
    const { container } = renderDetail()

    const panel = screen.getByTestId('p10-segment-units')
    expect(panel.textContent).toContain('各客群件数')
    // 逐客群行：消费者客群 id → 可读标签（不显示原始 id、不静默丢弃）
    expect(screen.getByTestId('p10-segment-units-arcade_enthusiasts').textContent).toContain('街机爱好者')
    expect(screen.getByTestId('p10-segment-units-arcade_enthusiasts').textContent).toContain('180')
    expect(screen.getByTestId('p10-segment-units-arcade_enthusiasts').textContent).toContain('150')
    expect(screen.getByTestId('p10-segment-units-home_players').textContent).toContain('家用机玩家')
    expect(screen.getByTestId('p10-segment-units-home_players').textContent).toContain('80')
    // 表头是件数口径，不是评分口径
    expect(panel.textContent).toContain('可触达件数')
    expect(panel.textContent).toContain('已售件数')

    // 显式声明：件数不是口碑分、不判强弱
    const hint = screen.getByTestId('p10-segment-units-hint').textContent ?? ''
    expect(hint).toContain('件数不是口碑分，不判强弱')
    expect(hint).toContain('不同量纲')
    // 不得给出强弱裁决 / 评分措辞
    expect(panel.textContent).not.toMatch(/最强|最弱|口碑分\s*[0-9]|评分\s*[0-9]/)
    expect(container.textContent).not.toMatch(/综合|总评|加权平均/)
  })
})
