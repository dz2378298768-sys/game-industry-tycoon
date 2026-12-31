import {tradeText,received} from '@content/edition-ledger'
import {score} from '@ui/state/schedule'
import {tradeUnit} from '@content/audience-economy'
import React from 'react'
import {Jacket} from './game-jacket'
import {PortDesk} from './port-desk'
import {formatDay} from '@ui/state/game-store'
import { useGameStore, t, formatMoney, getI18nLocale } from '@ui/state/game-store'
import { displayPriceCents } from '@ui/components/product-metrics'
import type { MarketingChannel } from '@domain/value-objects/marketing-response'
import { PUBLISHERS } from '@content/publishers'
import { TUNING } from '@content/tuning'
import { SEED_SEGMENT_TAGS } from '@content/d04-vocabulary'
import { DESIGN_SLOTS, getReleaseDesignLabels } from '@content/release-design'

interface Props { productId: string; onNavigate: (route: string, param?: string) => void }

const CHANNELS: MarketingChannel[] = ['social', 'expo', 'ads']

export const ProductDetail: React.FC<Props> = ({ productId, onNavigate }) => {
  const store = useGameStore()
  const {
    products, refundBatches, marketingCampaigns, publishingContracts,
    setProductPrice, applyProductDiscount, retireProduct, setMarketingBudget,
    signRevenueShare, signMilestone, signContractTemplate, estimateContract, toast, dayIndex,
  } = store
  const product = products.find((p) => p.id === productId)
  const simpleRelease = store.company?.openingScenario !== undefined

  const [priceYuan, setPriceYuan] = React.useState('')
  const [discountRate, setDiscountRate] = React.useState('')
  const [budgets, setBudgets] = React.useState<Record<MarketingChannel, string>>({ social: '', expo: '', ads: '' })
  const [ratePercent, setRatePercent] = React.useState('10')
  const [durationDays, setDurationDays] = React.useState('0')
  const [thresholdYuan, setThresholdYuan] = React.useState('')
  const [payoutYuan, setPayoutYuan] = React.useState('')
  const [tpl, setTpl] = React.useState<'channel' | 'co_marketing' | 'advance'>('channel')
  const [partnerId, setPartnerId] = React.useState('pub-global')
  const [prepayYuan, setPrepayYuan] = React.useState('')
  const [commitmentYuan, setCommitmentYuan] = React.useState('')
  const [quality, setQuality] = React.useState('60')
  const [deliveryDay, setDeliveryDay] = React.useState('')
  const [marketScope, setMarketScope] = React.useState('')
  const [platformScope, setPlatformScope] = React.useState('')
  const [estimate, setEstimate] = React.useState<import('@simulation/services/contract-estimate').ContractEstimate | null>(null)

  /**
   * ADJ-12 S10-3 / A-29：模拟按日推进、UI 按周聚合。
   * Hook 必须在任何 early return 之前调用（rules-of-hooks），产品缺失时返回空表。
   */
  const salesByWeek = React.useMemo(() => {
    const map = new Map<number, { units: number; gross: number; net: number }>()
    for (const record of product?.salesByPeriod ?? []) {
      const week = Math.floor(record.dayIndex / 7)
      const acc = map.get(week) ?? { units: 0, gross: 0, net: 0 }
      acc.units += record.grossUnits
      acc.gross += record.grossRevenueCents
      acc.net += record.netSalesRevenueCents
      map.set(week, acc)
    }
    return [...map.entries()]
      .sort((a, b) => b[0] - a[0])
      .map(([week, agg]) => ({ week, startDay: week * 7, endDay: week * 7 + 6, ...agg }))
  }, [product,dayIndex])

  /** 退款按周聚合（仅金额；退款"原因"明细 G1 不落，S-02 显式化）。 */
  const refundsByWeek = React.useMemo(() => {
    const map = new Map<number, number>()
    for (const batch of refundBatches.filter((b) => b.productId === productId && b.status === 'posted')) {
      const week = Math.floor(batch.refundDayIndex / 7)
      map.set(week, (map.get(week) ?? 0) + batch.refundAmountCents)
    }
    return [...map.entries()].sort((a, b) => b[0] - a[0])
      .map(([week, amountCents]) => ({ week, startDay: week * 7, endDay: week * 7 + 6, amountCents }))
  }, [refundBatches, productId])

  if (!product) {
    return <div className="panel">{t('product.missingRecord')}</div>
  }

  const retired = product.status === 'retired'
  const isBankrupt = store.company?.status === 'bankrupt'
  const price = displayPriceCents(product)
  const postedRefunds = refundBatches.filter((b) => b.productId === product.id && b.status === 'posted')
  const pendingRefunds = refundBatches.filter((b) => b.productId === product.id && b.status === 'pending')

  const parseYuan = (value: string): number | null => {
    const n = Number(value)
    if (!Number.isFinite(n) || n <= 0) return null
    return Math.round(n * 100)
  }

  const submitPrice = () => {
    const cents = parseYuan(priceYuan)
    if (cents === null) return toast(t('error.priceRange'), 'error')
    const r = setProductPrice(product.id, cents)
    toast(r.message ?? '', r.success ? 'success' : 'error')
  }

  const submitDiscount = () => {
    const rate = Number(discountRate === '' ? 0 : discountRate)
    if (!Number.isInteger(rate)) return toast(t('error.priceDiscountRange'), 'error')
    const r = applyProductDiscount(product.id, rate)
    toast(r.message ?? '', r.success ? 'success' : 'error')
  }

  const submitBudget = (channel: MarketingChannel) => {
    const raw = budgets[channel]
    const yuan = raw === '' ? 0 : Number(raw)
    if (!Number.isFinite(yuan) || yuan < 0) return toast(t('error.marketingBudgetOutOfRange'), 'error')
    const r = setMarketingBudget(product.id, channel, Math.round(yuan * 100))
    toast(r.message ?? '', r.success ? 'success' : 'error')
  }

  const submitRevenue = () => {
    const days = Number(durationDays || '0')
    const r = signRevenueShare(product.id, Number(ratePercent), days === 0 ? null : days)
    toast(r.message ?? '', r.success ? 'success' : 'error')
  }

  const submitMilestone = () => {
    const threshold = parseYuan(thresholdYuan)
    const payout = parseYuan(payoutYuan)
    if (threshold === null || payout === null) return toast(t('error.contractThresholdOutOfRange'), 'error')
    const days = Number(durationDays || '0')
    const r = signMilestone(product.id, threshold, payout, days === 0 ? null : days)
    toast(r.message ?? '', r.success ? 'success' : 'error')
  }

  const templateCmd = () => {
    const days = Number(durationDays || '0')
    return {
      productId: product.id,
      template: tpl,
      ratePercent: Number(ratePercent),
      durationDays: days === 0 ? null : days,
      partnerId,
      ...(marketScope.trim() === '' ? {} : { marketScope: marketScope.split(',').map((x) => x.trim()).filter(Boolean) }),
      ...(platformScope.trim() === '' ? {} : { platformScope: platformScope.split(',').map((x) => x.trim()).filter(Boolean) }),
      ...(tpl === 'advance' ? { prepaymentCents: parseYuan(prepayYuan) ?? 0 } : {}),
      ...(tpl === 'co_marketing' ? { marketingCommitmentCents: parseYuan(commitmentYuan) ?? 0 } : {}),
      ...(tpl === 'advance' ? { qualityThreshold: Number(quality) || 60 } : {}),
      ...(tpl === 'advance' && deliveryDay !== '' ? { deliveryDay: Number(deliveryDay) } : {}),
    }
  }

  const runEstimate = () => {
    const est = estimateContract(templateCmd())
    if (est === null) return toast(t('error.noCompany'), 'error')
    setEstimate(est)
    toast(t('contract.estimateDone'), 'info')
  }

  const submitTemplate = () => {
    const r = signContractTemplate({
      ...templateCmd(),
    })
    toast(r.message ?? '', r.success ? 'success' : 'error')
  }

  if(simpleRelease&&store.locale==='zh-CN'){
    const sales=product.salesByPeriod??[]
    const mixed=new Set(product.supportedPlatformIds.map(tradeUnit)).size>1
    const gross=sales.reduce((n,t)=>n+t.grossRevenueCents,0)
    const net=received(sales)
    const refunded=postedRefunds.reduce((n,t)=>n+t.refundAmountCents,0)
    const date=(d:number)=>formatDay(d).split(' ')[0]
    const chart=Array.from({length:12},(_,j)=>{
      const week=Math.floor(dayIndex/7)-(11-j),end=Math.min(dayIndex,week*7+6)
      const w=salesByWeek.find(w=>w.week===week)
      const v=mixed?Math.round((w?.gross??0)/100):w?.units??0
      return {end,v}
    })
    const peak=Math.max(1,...chart.map(t=>t.v))
    return <section className="lo-review">
    <header><button className="btn btn-secondary" onClick={()=>onNavigate('products')}>← 返回产品列表</button>
    <b>作品回顾　/　{date(product.launchDay)} 发售</b>
    <button className="btn btn-secondary" onClick={()=>onNavigate('projectDetail',product.sourceProjectId)}>发售报告</button>
    <button className="btn" onClick={()=>onNavigate('sequel',product.id)}>立项续作</button></header>
    <div className="lo-spread">
    <aside><Jacket id={product.themeId} title={product.name}/><h2>{product.reviewScore==null?'等待评分':'媒体评分　'+score(product.reviewScore)}</h2>
    <p>{retired?'已停售':'在售'}　·　累计 {tradeText(sales,tradeUnit(product.supportedPlatformIds[0]??''))}成交</p>
    <p>累计流水　{formatMoney(gross)}</p><p>销售净收入　{formatMoney(net)}</p>
    <small>已扣除退款净额 · 已退 {formatMoney(refunded)}，待处理 {pendingRefunds.length} 笔</small>
    {product.designOptionIds?.length?<p>{DESIGN_SLOTS.map((slot,j)=>getReleaseDesignLabels(product.genreId,getI18nLocale())?.[slot]?.[product.designOptionIds![j]?.endsWith('-advanced')?1:0]).filter(Boolean).join(' · ')}</p>:null}
    </aside>
    <article><h2>近 12 周{mixed?'流水（美元）':'成交'}</h2>
    <div className="lo-graph">{chart.map(t=><div key={t.end} title={date(t.end)+'  当周截至当天 · '+t.v+' '+(mixed?'美元':tradeUnit(product.supportedPlatformIds[0]??''))}>
    <small>{t.v?t.v.toLocaleString():''}</small><i style={{height:t.v?Math.max(2,94*t.v/peak)+'px':'1px'}}/><small>{date(t.end)?.slice(5)}</small></div>)}</div>
    <h3>周销售明细</h3>
    <div className="lo-weeks">{!salesByWeek.length&&<p>首笔成交后将在这里记录。</p>}
    {salesByWeek.map(w=><div key={w.startDay}><span>{date(Math.max(w.startDay,product.launchDay))} — {date(Math.min(dayIndex,w.endDay))}</span><b>{tradeText(sales.filter(x=>x.dayIndex>=w.startDay&&x.dayIndex<=w.endDay),tradeUnit(product.supportedPlatformIds[0]??''))}</b><span>流水 {formatMoney(w.gross)}</span><span>到账 {formatMoney(received(sales.filter(x=>x.dayIndex>=w.startDay&&x.dayIndex<=w.endDay)))}</span></div>)}</div>
    <details><summary>退款记录（{postedRefunds.length} 笔已退）</summary>{refundsByWeek.map(w=><p key={w.week}>{date(w.startDay)} 当周　{formatMoney(w.amountCents)}</p>)}</details>
    </article></div>
    <PortDesk product={product}/>
    </section>
  }

  return (
    <div>
      <button className="btn btn-secondary btn-small" onClick={() => onNavigate('products')}>{t('product.back')}</button>
      <h2>{product.name}</h2>
      {simpleRelease && <button className="btn btn-secondary" onClick={() => onNavigate('sequel', product.id)}>{t('p12.release.startSequel')}</button>}

      <div className="panel">
        <h3>{t('product.overview')}</h3>
        <div>{t('product.stage')}: {t(`stage.${product.lifecycleStage}`)} · {t('product.launchDay')}: {product.launchDay === null ? '—' : product.launchDay}</div>
        <div>{t('product.launchPrice')}: {product.launchPriceCents === null ? t('product.noPrice') : formatMoney(product.launchPriceCents)} · {t('product.currentPrice')}: {price === null ? t('product.noPrice') : formatMoney(price)} · {t('product.discount')}: {product.discountRatePercent ?? 0}%</div>
        {product.designOptionIds && (
          <ul className="release-design-profile">
            {DESIGN_SLOTS.map((slot, index) => {
              const labels = getReleaseDesignLabels(product.genreId, getI18nLocale())?.[slot]
              return labels ? <li key={slot}>{t(`newProject.design.${slot}`)} · {labels[product.designOptionIds![index]?.endsWith('-advanced') ? 1 : 0]}</li> : null
            })}
          </ul>
        )}
        {!simpleRelease && <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
          <input placeholder={t('product.setPrice')} value={priceYuan} onChange={(e) => setPriceYuan(e.target.value)} disabled={retired} />
          <button className="btn btn-small" onClick={submitPrice} disabled={retired}>{t('product.setPrice')}</button>
          <input placeholder="%" value={discountRate} onChange={(e) => setDiscountRate(e.target.value)} disabled={retired || isBankrupt} />
          <button
            className="btn btn-small"
            onClick={submitDiscount}
            disabled={retired || isBankrupt}
            aria-disabled={retired || isBankrupt}
            title={isBankrupt ? t('finance.bankrupt.blocked.salesActions') : undefined}
          >{t('product.applyDiscount')}</button>
          <button className="btn btn-secondary btn-small" onClick={() => { const r = retireProduct(product.id); toast(r.message ?? '', r.success ? 'success' : 'error') }} disabled={retired}>{t('product.retire')}</button>
        </div>}
      </div>

      {/* A-29：周聚合销量表（周序号 + 起止日；逐日明细不入 P1 UI） */}
      <div className="panel" data-testid="p10-sales-weekly">
        <h3>{t('sales.title')} · {t('p10.weekly')}</h3>
        {salesByWeek.length === 0 ? <div>{t('sales.empty')}</div> : (
          <table className="table">
            <thead>
              <tr>
                <th>{t('p10.week')}</th>
                <th>{t('p10.weekRange')}</th>
                <th>{t('sales.units')}</th>
                <th>{t('sales.gross')}</th>
                <th>{t('sales.net')}</th>
              </tr>
            </thead>
            <tbody>
              {salesByWeek.map((w) => (
                <tr key={w.week} data-testid={`p10-week-row-${w.week}`}>
                  <td>{w.week + 1}</td>
                  <td>Day {w.startDay}–{w.endDay}</td>
                  <td>{w.units}</td>
                  <td>{formatMoney(w.gross)}</td>
                  <td>{formatMoney(w.net)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <div style={{ fontSize: 12, opacity: 0.8, marginTop: 4 }}>{t('sales.netHint')}</div>
      </div>

      {/* R-2 / ADJ-16 R-2：口碑档内核无产出 → "暂无评价"，禁止前端由 reviewScore 推算档位（OPEN-P10-REPUTATION-WIRING） */}
      <div className="panel" data-testid="p10-reputation">
        <h3>{t('p10.reputation.title')}</h3>
        <span className="badge badge-muted" data-testid="p10-reputation-band">{t('p10.reputation.none')}</span>
        <p className="muted" style={{ fontSize: 11 }}>{t('p10.reputation.hint')}</p>
      </div>

      {/* A-28 CONDITIONAL：定位差异锚点结构可见（广谱/窄众标签 + 切片列结构），不依赖未定值销量公式 */}
      <div className="panel" data-testid="p10-positioning">
        <h3>{t('p10.positioning.title')}</h3>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }} data-testid="p10-positioning-tags">
          {(product.audienceSegmentIds ?? []).length === 0 && <span className="muted">{t('p10.positioning.noSegments')}</span>}
          {SEED_SEGMENT_TAGS.filter((tag) => (product.audienceSegmentIds ?? []).includes(tag.tagId)).map((tag) => (
            <span key={tag.tagId} className={`badge ${tag.granularity === 'broad' ? '' : 'paused'}`} title={`${tag.tagId} · ${tag.granularity}`}>
              {tag.displayName}
            </span>
          ))}
        </div>
        <table className="table" style={{ marginTop: 8 }} data-testid="p10-positioning-slices">
          <thead><tr><th>{t('p10.positioning.segment')}</th><th>{t('p10.positioning.platform')}</th><th>{t('sales.units')}</th></tr></thead>
          <tbody>
            {product.salesByPeriod.length === 0 ? (
              <tr><td colSpan={3}>{t('p10.positioning.noSlices')}</td></tr>
            ) : (
              product.salesByPeriod.map((record) => (
                <tr key={record.id}>
                  <td>{record.marketId}</td>
                  <td>{record.platformId}</td>
                  <td>{record.grossUnits}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
        <p className="muted" style={{ fontSize: 11 }}>{t('p10.positioning.hint')}</p>
      </div>

      {/* 表现原因归因：内核无支撑原因数据 → fail-closed 不出现归因行（≤3 条上限保留结构） */}
      <div className="panel" data-testid="p10-attribution">
        <h3>{t('p10.attribution.title')}</h3>
        <p className="muted" style={{ fontSize: 12 }}>{t('p10.attribution.empty')}</p>
      </div>

      <div className="panel">
        <h3>{t('refund.title')}</h3>
        {refundBatches.filter((b) => b.productId === product.id).length === 0 ? <div>{t('refund.empty')}</div> : (
          <table className="table">
            <thead><tr><th>{t('refund.day')}</th><th>{t('refund.amount')}</th><th>{t('refund.source')}</th><th>{t('refund.status')}</th></tr></thead>
            <tbody>
              {refundBatches.filter((b) => b.productId === product.id).map((b) => {
                const record = product.salesByPeriod.find((r) => r.id === b.salesRecordId)
                return (
                  <tr key={b.id}>
                    <td>{b.refundDayIndex}{record === undefined ? ` · ${t('product.missingRecord')}` : ''}</td>
                    <td>{formatMoney(b.refundAmountCents)}</td>
                    <td>{t(b.source === 'auto_window' ? 'refund.auto' : 'refund.player')}</td>
                    <td>{t(b.status === 'posted' ? 'refund.posted' : 'refund.pending')}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
        <div style={{ fontSize: 12, opacity: 0.8, marginTop: 4 }}>
          {t('refund.pendingHint')} · {t('refund.posted')}: {postedRefunds.length} · {t('refund.pending')}: {pendingRefunds.length}
        </div>
        {/* S10-2：退款率取 TUNING 常数（不做条件触发）；S10-3：金额按周聚合；原因明细 DEFER（S-02） */}
        <div style={{ fontSize: 12, marginTop: 6 }} data-testid="p10-refund-summary">
          {t('p10.refund.rate')}: {(TUNING.sales.refundRate * 100).toFixed(0)}% · {t('p10.refund.weekly')}
          {refundsByWeek.length === 0
            ? ` ${t('p10.refund.none')}`
            : (
              <ul>
                {refundsByWeek.map((w) => (
                  <li key={w.week}>
                    {t('p10.week')} {w.week + 1} (Day {w.startDay}–{w.endDay}): {formatMoney(w.amountCents)}
                  </li>
                ))}
              </ul>
            )}
        </div>
        <p className="muted" style={{ fontSize: 11 }}>{t('p10.refund.hint')}</p>
      </div>

      {!simpleRelease && <><div className="panel">
        <h3>{t('marketing.title')} · Day {dayIndex}</h3>
        {CHANNELS.map((channel) => {
          const campaign = marketingCampaigns.find((c) => c.productId === product.id && c.channel === channel)
          return (
            <div key={channel} style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 6 }}>
              <span style={{ width: 80 }}>{t(`marketing.channel.${channel}`)}</span>
              <span style={{ fontSize: 12, opacity: 0.8 }}>{t('marketing.current')}: {campaign ? formatMoney(campaign.dailyBudgetCents) : '—'} ({campaign?.status ?? 'ended'})</span>
              <input placeholder={t('marketing.budget')} value={budgets[channel]} onChange={(e) => setBudgets({ ...budgets, [channel]: e.target.value })} style={{ width: 110 }} disabled={retired || isBankrupt} />
              <button
                className="btn btn-small"
                onClick={() => submitBudget(channel)}
                disabled={retired || isBankrupt}
                aria-disabled={retired || isBankrupt}
                title={isBankrupt ? t('finance.bankrupt.blocked.salesActions') : undefined}
              >{t('marketing.apply')}</button>
            </div>
          )
        })}
      </div>

      <div className="panel">
        <h3>{t('contract.title')}</h3>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
          <input placeholder={t('contract.rate')} value={ratePercent} onChange={(e) => setRatePercent(e.target.value)} style={{ width: 110 }} />
          <input placeholder={t('contract.duration')} value={durationDays} onChange={(e) => setDurationDays(e.target.value)} style={{ width: 110 }} />
          <button className="btn btn-small" onClick={submitRevenue}>{t('contract.signRevenue')}</button>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
          <select value={tpl} onChange={(e) => setTpl(e.target.value as typeof tpl)}>
            <option value="channel">{t('contract.template.channel')}</option>
            <option value="co_marketing">{t('contract.template.co_marketing')}</option>
            <option value="advance">{t('contract.template.advance')}</option>
          </select>
          <select value={partnerId} onChange={(e) => setPartnerId(e.target.value)}>
            {PUBLISHERS.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <input placeholder={t('contract.marketScope')} value={marketScope} onChange={(e) => setMarketScope(e.target.value)} style={{ width: 120 }} />
          <input placeholder={t('contract.platformScope')} value={platformScope} onChange={(e) => setPlatformScope(e.target.value)} style={{ width: 130 }} />
          {tpl === 'advance' ? <input placeholder={t('contract.prepay')} value={prepayYuan} onChange={(e) => setPrepayYuan(e.target.value)} style={{ width: 130 }} /> : null}
          {tpl === 'co_marketing' ? <input placeholder={t('contract.commitment')} value={commitmentYuan} onChange={(e) => setCommitmentYuan(e.target.value)} style={{ width: 130 }} /> : null}
          {tpl === 'advance' ? <input placeholder={t('contract.quality')} value={quality} onChange={(e) => setQuality(e.target.value)} style={{ width: 90 }} /> : null}
          {tpl === 'advance' ? <input placeholder={t('contract.deliveryDay')} value={deliveryDay} onChange={(e) => setDeliveryDay(e.target.value)} style={{ width: 100 }} /> : null}
          <button className="btn btn-secondary btn-small" onClick={runEstimate}>{t('contract.estimate')}</button>
          <button className="btn btn-small" onClick={submitTemplate}>{t('contract.signTemplate')}</button>
        </div>
        {estimate === null ? null : (
          <div style={{ fontSize: 12, marginBottom: 8 }}>
            {t('contract.projectedNet')}: {formatMoney(estimate.projectedNetCents)} · {t('contract.projectedProceeds')}: {formatMoney(estimate.projectedPlayerProceedsCents)} · {t('contract.worstNet')}: {formatMoney(estimate.worstNetCents)} · {t('contract.worstProceeds')}: {formatMoney(estimate.worstPlayerProceedsCents)}
          </div>
        )}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
          <input placeholder={t('contract.threshold')} value={thresholdYuan} onChange={(e) => setThresholdYuan(e.target.value)} style={{ width: 140 }} />
          <input placeholder={t('contract.payout')} value={payoutYuan} onChange={(e) => setPayoutYuan(e.target.value)} style={{ width: 110 }} />
          <button className="btn btn-small" onClick={submitMilestone}>{t('contract.signMilestone')}</button>
        </div>
        {publishingContracts.filter((c) => c.productId === product.id).length === 0 ? <div>{t('contract.empty')}</div> : (
          <table className="table">
            <thead><tr><th>{t('products.col.name')}</th><th>{t('contract.template')}</th><th>{t('contract.rate')}</th><th>{t('contract.settled')}</th><th>{t('contract.recouped')}</th><th>{t('contract.status')}</th></tr></thead>
            <tbody>
              {publishingContracts.filter((c) => c.productId === product.id).map((c) => (
                <tr key={c.id}>
                  <td>{t(`contract.type.${c.type}`)}</td>
                  <td>{c.template === undefined ? '—' : t(`contract.template.${c.template}`)}</td>
                  <td>{c.type === 'revenue_share' ? `${c.ratePercent}%` : `${formatMoney(c.thresholdNetRevenueCents ?? 0)} → ${formatMoney(c.payoutCents ?? 0)}`}</td>
                  <td>{formatMoney(c.settledCents)}</td>
                  <td>{c.prepaymentCents === undefined ? '—' : `${formatMoney(c.recoupedCents ?? 0)} / ${formatMoney(c.prepaymentCents)}`}</td>
                  <td>{t(`contract.status.${c.status}`)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div></>}
    </div>
  )
}
