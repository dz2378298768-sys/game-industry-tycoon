import React from 'react'
import { render, screen } from '@testing-library/react'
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
