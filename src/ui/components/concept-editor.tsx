import { useState } from 'react'
import { CONCEPT_OPTIONS, type StudioConcept } from '@domain/entities/studio-concept'
import type { EstimateBundle } from '@domain/entities/product-blueprint'
import type { BrandHint } from '@application/queries/concept-brand-hint'
import { conceptWork } from '@content/studio-concepts'
import { t, useGameStore } from '@ui/state/game-store'
import { ConceptPrototype, type PrototypeKind } from './concept-prototype'
import './concept-editor.css'

const primaryOptions = ['loop', 'art', 'music', 'effects'] as const
const advancedOptions = ['scope', 'soundtrack'] as const
const cardOptions = ['art', 'music', 'effects', 'scope', 'soundtrack'] as const

export function ConceptCard({ concept, kind, name }: { concept: StudioConcept; kind: PrototypeKind; name?: string | undefined }) {
  const locale = useGameStore((store) => store.locale)
  const list = new Intl.ListFormat(locale)
  return <div className="concept-card" data-art={concept.art} data-kind={kind}>
    <div className="concept-card-art" aria-hidden="true"><i className="concept-sprite player" /><i className="concept-sprite rival" /></div>
    <div>
      <strong>{name?.trim() || t('editor.concept')}</strong>
      <p>{t(`editor.pitch.${kind}.${concept.loop}`)}</p>
      <small>{list.format(cardOptions.map((key) => t(`editor.option.${concept[key]}`)))}</small>
    </div>
  </div>
}

interface Props {
  kind: PrototypeKind
  name: string
  concept: StudioConcept
  requirements: string[]
  audience: string[]
  marketPreference?: string | undefined
  work?: Record<string, number> | undefined
  estimates?: EstimateBundle | undefined
  lockedEstimates?: EstimateBundle | undefined
  brandHint?: BrandHint | undefined
  segmentLabels?: Record<string, string> | undefined
  /**
   * TASK-BRAND-NUMERIC-001 §6 #7：目标客群标签**全部无消费者客群映射**时为 true，
   * 此时不显示延续度数值 0，而显示显式「无可映射客群」文案（不得静默显示 0）。
   */
  noMappedSegments?: boolean | undefined
  canAdoptReference?: ((candidate: StudioConcept) => boolean) | undefined
  previewWork: (concept: StudioConcept) => Record<string, number> | undefined
  onChange: (value: StudioConcept) => void
}

function replaceAll(template: string, values: Record<string, string>): string {
  return Object.entries(values).reduce((text, [key, value]) => text.replaceAll(`{${key}}`, value), template)
}

/**
 * 延续度展示守卫：旧档/旧夹具可能给出 `undefined`（类型是必填 `number`），
 * 直接 `.toFixed()` 会 TypeError（N2）。这里统一夹逼到 [0,1]，非有限值按 0。
 */
function carryoverDisplay(value: number | undefined): string {
  const safe = typeof value === 'number' && Number.isFinite(value) ? value : 0
  return Math.min(1, Math.max(0, safe)).toFixed(2)
}

export function ConceptEditor({
  kind, name, concept, requirements, audience, marketPreference, work, estimates, lockedEstimates,
  brandHint, segmentLabels, noMappedSegments, canAdoptReference, previewWork, onChange,
}: Props) {
  const locale = useGameStore((store) => store.locale)
  const [previous, setPrevious] = useState<StudioConcept>()
  const [reference, setReference] = useState<StudioConcept>()
  const [viewReference, setViewReference] = useState(false)
  const [changed, setChanged] = useState<keyof StudioConcept>()
  const shown = viewReference && reference ? reference : concept
  const referenceWork = reference && previewWork(reference)
  const hasFullComparison = work !== undefined && referenceWork !== undefined
  const comparison: Record<string, number> | undefined = hasFullComparison ? referenceWork : reference && conceptWork(reference)
  const extra = conceptWork(concept)
  const currentWork = hasFullComparison ? work : extra
  const shownWork = viewReference ? referenceWork : work
  const format = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 })
  const changeFormat = new Intl.NumberFormat(locale, { signDisplay: 'always', maximumFractionDigits: 1 })
  const list = new Intl.ListFormat(locale)

  const carryoverBySegment = estimates?.marketFit?.brandCarryoverBySegment ?? {}
  const carryoverSegments = Object.entries(carryoverBySegment)
    .map(([segmentId, value]) => ({ segmentId, value: carryoverDisplay(value) }))
    .sort((a, b) => a.segmentId.localeCompare(b.segmentId))
  const carryoverValue = carryoverDisplay(estimates?.marketFit?.brandCarryover01)
  const labelOf = (segmentId: string) => segmentLabels?.[segmentId] ?? segmentId

  /**
   * 读数④/⑤ 的口碑段落。
   *
   * - N1：延续度数值**并入既有 `editor.brand.*` 方向性提示段落**，不新增第二块近义文案；
   *   提示键为消费者客群 id 时（生产路径）逐客群把「延续度 x」拼进同一行。
   * - N5：延续度**不受** `genreFit > 0 || positioningFit > 0` 门控，否则某款两个 fit 都为 0
   *   但延续度 > 0 时新读数会被「暂无可比数据」吞掉。
   * - N2：`brandCarryover01` 运行时可能是 `undefined`（旧档/旧夹具），经 carryoverDisplay 兜底为 0.00 不抛错。
   */
  const renderBrandSection = (testId: string, options: { withCarryover?: boolean } = {}) => {
    const withCarryover = options.withCarryover === true
    const hintEntries = brandHint?.hasHistory ? Object.entries(brandHint.bySegment) : []
    if (!withCarryover && hintEntries.length === 0) return null
    const hintKeys = new Set(hintEntries.map(([segmentId]) => segmentId))
    const carryoverOnly = withCarryover ? carryoverSegments.filter((entry) => !hintKeys.has(entry.segmentId)) : []
    const carryoverText = estimates === undefined
      ? t('editor.readout.noData')
      : noMappedSegments === true
        ? t('editor.readout.noMappedSegments')
        : `${replaceAll(t('editor.readout.brandCarryover'), { value: carryoverValue })} · ${t('editor.readout.brandCarryoverTag')}`
    return <div data-testid={testId}>
      {withCarryover && <>
        <p data-testid="readout-brand-carryover">{carryoverText}</p>
        <p data-testid="readout-brand-carryover-note">{t('editor.readout.brandCarryoverNote')}</p>
      </>}
      {hintEntries.map(([segmentId, entry]) => {
        const segment = labelOf(segmentId)
        const own = carryoverBySegment[segmentId]
        return <div key={segmentId}>
          <p>{replaceAll(t('editor.readout.brandLine'), { segment })}</p>
          <p>
            {replaceAll(t(`editor.brand.${entry.rank}`), { segment })}
            {withCarryover && own !== undefined
              ? ` · ${replaceAll(t('editor.readout.brandCarryoverSegment'), { segment, value: carryoverDisplay(own) })}`
              : ''}
          </p>
        </div>
      })}
      {carryoverOnly.map((entry) => <p key={entry.segmentId}>
        {replaceAll(t('editor.readout.brandCarryoverSegment'), { segment: labelOf(entry.segmentId), value: entry.value })}
      </p>)}
    </div>
  }

  const peak = estimates
    ? Object.entries(estimates.skillDemand.peakFraction).sort((a, b) => b[1] - a[1])[0]
    : undefined
  const gates = estimates?.techRisk.gates ?? []
  const unsatisfied = estimates?.techRisk.unsatisfied.length ?? 0
  const riskText = gates.length === 0
    ? t('editor.readout.noGates')
    : `${replaceAll(t('editor.readout.riskLevel'), { level: estimates?.techRisk.riskLevel ?? '' })} · ${replaceAll(t('editor.readout.unsatisfied'), { count: String(unsatisfied) })}`

  const renderOption = (field: keyof StudioConcept) => <label key={field}>
    {t(`editor.field.${field}`)}
    <select value={concept[field]} onChange={(event) => {
      setPrevious(concept)
      setViewReference(false)
      setChanged(field)
      onChange({ ...concept, [field]: event.target.value })
    }}>
      {CONCEPT_OPTIONS[field].map((option) => <option value={option} key={option}>
        {t(field === 'loop' ? `editor.loop.${kind}.${option}` : `editor.option.${option}`)}
      </option>)}
    </select>
  </label>

  return <section className="concept-workbench" aria-label={t('editor.title')}>
    <div className="concept-toolbar">
      <h3>{t('editor.title')}</h3>
      <div className="concept-controls">
        <button type="button" className="btn btn-secondary btn-small" disabled={!previous} onClick={() => {
          if (!previous) return
          onChange(previous)
          setPrevious(undefined)
          setChanged(undefined)
          setViewReference(false)
        }}>{t('editor.undo')}</button>
        <button type="button" className="btn btn-secondary btn-small" onClick={() => { setReference({ ...concept }); setViewReference(false) }}>{t('editor.pin')}</button>
        {reference && <>
          <button type="button" className="btn btn-secondary btn-small" aria-pressed={viewReference} onClick={() => setViewReference(true)}>{t('editor.viewA')}</button>
          <button type="button" className="btn btn-secondary btn-small" aria-pressed={!viewReference} onClick={() => setViewReference(false)}>{t('editor.viewB')}</button>
          <button type="button" className="btn btn-secondary btn-small" disabled={!viewReference || (canAdoptReference?.(reference) === false)} onClick={() => {
            if (!viewReference || canAdoptReference?.(reference) === false) return
            setPrevious(concept)
            onChange({ ...reference })
            setChanged(undefined)
            setViewReference(false)
          }}>{t('editor.useA')}</button>
        </>}
      </div>
    </div>
    <div className="concept-layout">
      <div className="concept-options">
        {primaryOptions.map(renderOption)}
        <details><summary>{t('editor.advanced')}</summary>{advancedOptions.map(renderOption)}</details>
      </div>
      <div className="concept-preview">
        <ConceptPrototype key={JSON.stringify([kind, viewReference, shown])} kind={kind} concept={shown} />
        <ConceptCard concept={shown} kind={kind} name={name} />
      </div>
      <aside className="concept-feedback">
        <h4>{t('editor.feedback')}</h4>
        {changed && <p role="status">{t('editor.changed').replace('{field}', t(`editor.field.${changed}`))}</p>}
        <section className="concept-readouts" data-testid="concept-readouts">
          <h5>{t('editor.readout.heading')}</h5>
          <p data-testid="readout-work-units">
            {t('editor.readout.workUnits')}
            {estimates && estimates.workUnits.total > 0
              ? ` · ${format.format(estimates.workUnits.total)} · ${estimates.workUnits.drivers.slice(0, 3).join(' / ')}`
              : ` · ${t('editor.readout.noData')}`}
          </p>
          {lockedEstimates && <p data-testid="readout-locked-current">
            {replaceAll(t('editor.readout.locked'), { value: format.format(lockedEstimates.workUnits.total) })} · {' '}
            {replaceAll(t('editor.readout.current'), { value: format.format(estimates?.workUnits.total ?? 0) })}
          </p>}
          <p data-testid="readout-skill-demand">
            {t('editor.readout.skillDemand')}
            {peak
              ? ` · ${t(`newProject.modules.discipline.${peak[0]}`)} ${(peak[1] * 100).toFixed(1)}%`
              : ` · ${t('editor.readout.noData')}`}
          </p>
          <p data-testid="readout-tech-risk">
            {t('editor.readout.techRisk')}
            {` · ${riskText}`}
          </p>
          <div data-testid="readout-market-fit">
            <p>{t('editor.readout.marketFit')}{estimates && (estimates.marketFit.genreFit > 0 || estimates.marketFit.positioningFit > 0)
              ? ` · ${estimates.marketFit.positioningFitBand} · ${estimates.marketFit.genreFit.toFixed(2)} · ${estimates.marketFit.contentVolumeBand}`
              : ` · ${t('editor.readout.noData')}`}</p>
            {renderBrandSection('brand-hint-market-fit', { withCarryover: true })}
          </div>
          <div data-testid="readout-context">
            <p>{t('editor.readout.context')} · {audience.length > 0 ? list.format(audience) : t('editor.chooseAudience')}</p>
            {marketPreference && <p>{t('market.regional.preference').replace('{genre}', t(`genre.${marketPreference}`))}</p>}
            {renderBrandSection('brand-hint-context')}
          </div>
        </section>
        <p>{t(shownWork ? 'editor.totalWork' : 'editor.baseWork')}</p>
        <dl>{Object.entries(shownWork ?? conceptWork(shown)).map(([discipline, amount]) => <div key={discipline}>
          <dt>{t(`newProject.modules.discipline.${discipline}`)}</dt><dd>{format.format(amount)}</dd>
        </div>)}</dl>
        {comparison && <details open>
          <summary>{t(hasFullComparison ? 'editor.estimatedDifference' : 'editor.difference')}</summary>
          <ul>{Object.entries(currentWork).filter(([discipline, amount]) => amount !== comparison[discipline]).map(([discipline, amount]) =>
            <li key={discipline}>{t(`newProject.modules.discipline.${discipline}`)} {changeFormat.format(amount - (comparison[discipline] ?? 0))}</li>,
          )}</ul>
          {Object.entries(currentWork).every(([discipline, amount]) => amount === comparison[discipline]) && <p>{t('editor.sameWork')}</p>}
        </details>}
        {requirements.length > 0 && <div className="concept-requirements" data-testid="concept-requirements" role="status">
          <strong>{t('editor.requirements')}</strong>
          <ul>{requirements.map((key) => <li key={key}>{t(key)}</li>)}</ul>
        </div>}
      </aside>
    </div>
  </section>
}
