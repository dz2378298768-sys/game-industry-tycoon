import React from 'react'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NewProject } from '@ui/pages/new-project'
import { createGameWorld } from '@application/factories/create-game-world'
import { useGameStore } from '@ui/state/game-store'
import { ConceptEditor } from '@ui/components/concept-editor'
import { DEFAULT_CONCEPT } from '@domain/entities/studio-concept'
import type { EstimateBundle } from '@domain/entities/product-blueprint'
import type { BrandHint } from '@application/queries/concept-brand-hint'

function boot() {
  const gw = createGameWorld(42)
  gw.createCompany({ name: 'Acme', cityId: 'san_francisco' })
  useGameStore.setState({ game: gw } as never)
  useGameStore.getState().refresh()
  return gw
}

function openWorkbench() {
  render(<NewProject onNavigate={vi.fn()} initialGenreId="fighting" />)
  fireEvent.change(screen.getByTestId('product-name'), { target: { value: 'Readout Quest' } })
  fireEvent.click(screen.getByTestId('segment-multiselect').querySelector('input')!)
  return within(screen.getByRole('region', { name: '游戏设计台' }))
}

class FakeAudioContext {
  currentTime = 0
  destination = {}
  createOscillator() {
    return {
      type: '',
      frequency: { value: 0 },
      connect: (target: unknown) => target,
      start: () => undefined,
      stop: () => undefined,
      onended: null as null | (() => void),
    }
  }
  createGain() {
    return {
      gain: { setValueAtTime: () => undefined, exponentialRampToValueAtTime: () => undefined },
      connect: (target: unknown) => target,
    }
  }
  close() { return Promise.resolve() }
}

describe('concept editor readouts (C §3)', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    window.localStorage.clear()
    useGameStore.getState().setLocale('zh-CN')
    boot()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('four channels plus one context hint render in parallel with no composite score', () => {
    const editor = openWorkbench()
    const readouts = [
      'readout-work-units',
      'readout-skill-demand',
      'readout-tech-risk',
      'readout-market-fit',
      'readout-context',
    ]
    for (const testId of readouts) {
      const node = editor.getByTestId(testId)
      expect(node.textContent ?? '').toContain('来源')
      expect(node.textContent ?? '').toMatch(/预计|可能/)
    }
    expect(editor.getByTestId('concept-readouts').textContent).toContain('四个评分通道')
    expect(editor.getByTestId('concept-readouts').textContent).toContain('一项上下文提示')
    const html = editor.getByTestId('concept-readouts').innerHTML
    expect(html).not.toMatch(/compositeScore|designValue|score/i)
    expect(editor.getByTestId('concept-readouts').textContent).not.toMatch(/1\s*[–-]\s*10/)
    expect(editor.getByTestId('concept-readouts').textContent).not.toContain('总分')
  })

  it('listen toggles and audio error renders on AudioContext failure', () => {
    vi.stubGlobal('AudioContext', FakeAudioContext)
    const editor = openWorkbench()
    fireEvent.click(editor.getByRole('button', { name: '试听配乐' }))
    expect(editor.getByRole('button', { name: '停止试听' })).toBeTruthy()
    fireEvent.click(editor.getByRole('button', { name: '停止试听' }))
    expect(editor.getByRole('button', { name: '试听配乐' })).toBeTruthy()

    vi.unstubAllGlobals()
    vi.stubGlobal('AudioContext', class {
      constructor() { throw new Error('audio unavailable') }
    })
    fireEvent.click(editor.getByRole('button', { name: '试听配乐' }))
    expect(editor.getByRole('alert').textContent).toContain('此设备无法播放样机配乐。')
    expect(editor.getByLabelText(/样机画面/)).toBeTruthy()
  })

  it('A/B multi-round comparison preserves independent prototype states', () => {
    const editor = openWorkbench()
    fireEvent.click(editor.getByRole('button', { name: '保存为方案 A' }))
    fireEvent.change(editor.getByLabelText('画风'), { target: { value: 'silhouette' } })
    fireEvent.click(editor.getByRole('button', { name: /攻击/ }))
    fireEvent.click(editor.getByRole('button', { name: /防守/ }))
    expect(editor.getByLabelText(/样机画面/).getAttribute('data-art')).toBe('silhouette')
    expect(editor.getByText(/1\/3/)).toBeTruthy()

    fireEvent.click(editor.getByRole('button', { name: '试玩 A' }))
    expect(editor.getByLabelText(/样机画面/).getAttribute('data-art')).toBe('pixel')
    expect(editor.queryByText(/1\/3/)).toBeNull()

    fireEvent.click(editor.getByRole('button', { name: '试玩 B' }))
    expect(editor.getByLabelText(/样机画面/).getAttribute('data-art')).toBe('silhouette')
    expect(editor.queryByText(/1\/3/)).toBeNull()

    fireEvent.click(editor.getByRole('button', { name: '试玩 A' }))
    fireEvent.click(editor.getByRole('button', { name: /攻击/ }))
    fireEvent.click(editor.getByRole('button', { name: /防守/ }))
    expect(editor.getByText(/1\/3/)).toBeTruthy()
    fireEvent.click(editor.getByRole('button', { name: '试玩 B' }))
    expect(editor.queryByText(/1\/3/)).toBeNull()

    fireEvent.click(editor.getByRole('button', { name: '试玩 A' }))
    fireEvent.click(editor.getByRole('button', { name: '采用 A' }))
    expect(editor.getByLabelText(/样机画面/).getAttribute('data-art')).toBe('pixel')
  })

  it('empty tech gate set masks the risk band instead of showing LOW', () => {
    const bundle = {
      workUnits: { byDiscipline: { design: 0, code: 0, art: 0, audio: 0, qa: 0 }, total: 0, ranges: {}, drivers: [] },
      skillDemand: { byDiscipline: { design: 0, code: 0, art: 0, audio: 0, qa: 0 }, total: 0, peakFraction: { design: 0, code: 0, art: 0, audio: 0, qa: 0 } },
      techRisk: { gates: [], unsatisfied: [], rTech: 0.8, rSynergy: 0, rScope: 0, maxRisk: 0.8, riskLevel: 'LOW' },
      marketFit: { affinity: {}, positioningFit: 0, positioningFitBand: 'low', genreFit: 0, uspSupported: {}, noveltyNote: '', contentVolumeBand: 'low' },
      formulaVersion: 'test',
    } as unknown as EstimateBundle
    render(<ConceptEditor kind="duel" name="" concept={DEFAULT_CONCEPT} requirements={[]} audience={[]}
      work={{}} estimates={bundle} brandHint={{ bySegment: {}, hasHistory: false }} previewWork={() => ({})} onChange={() => undefined} />)
    const risk = screen.getByTestId('readout-tech-risk').textContent ?? ''
    expect(risk).toContain('无门槛数据')
    expect(risk).not.toMatch(/LOW|MEDIUM|HIGH/)
    expect(screen.getByTestId('readout-work-units').textContent).toContain('暂无可比数据')
  })

  it('readout marks locked snapshot and recomputed current values side by side', () => {
    const current = {
      workUnits: { byDiscipline: { design: 1, code: 1, art: 1, audio: 1, qa: 1 }, total: 5, ranges: {}, drivers: [] },
      skillDemand: { byDiscipline: { design: 1, code: 1, art: 1, audio: 1, qa: 1 }, total: 5, peakFraction: { design: 0.2, code: 0.2, art: 0.2, audio: 0.2, qa: 0.2 } },
      techRisk: { gates: [{ gateId: 'g1', domainId: 'art', minCapabilityLevel: 1 }], unsatisfied: [], rTech: 0, rSynergy: 0, rScope: 0, maxRisk: 0, riskLevel: 'LOW' },
      marketFit: { affinity: {}, positioningFit: 0, positioningFitBand: 'low', genreFit: 0, uspSupported: {}, noveltyNote: '', contentVolumeBand: 'low' },
      formulaVersion: 'test',
    } as unknown as EstimateBundle
    const locked = { ...current, workUnits: { ...current.workUnits, total: 4 } } as EstimateBundle
    render(<ConceptEditor kind="duel" name="" concept={DEFAULT_CONCEPT} requirements={[]} audience={[]}
      work={{}} estimates={current} lockedEstimates={locked} previewWork={() => ({})} onChange={() => undefined} />)
    const text = screen.getByTestId('readout-locked-current').textContent ?? ''
    expect(text).toContain('锁定当时')
    expect(text).toContain('当前')
    expect(text).toContain('4')
    expect(text).toContain('5')
  })

  it('brand direction hints overlay readouts four and five without changing estimates', () => {
    const bundle = {
      workUnits: { byDiscipline: { design: 1, code: 1, art: 1, audio: 1, qa: 1 }, total: 5, ranges: {}, drivers: [] },
      skillDemand: { byDiscipline: { design: 1, code: 1, art: 1, audio: 1, qa: 1 }, total: 5, peakFraction: { design: 0.2, code: 0.2, art: 0.2, audio: 0.2, qa: 0.2 } },
      techRisk: { gates: [], unsatisfied: [], rTech: 0, rSynergy: 0, rScope: 0, maxRisk: 0, riskLevel: 'LOW' },
      marketFit: { affinity: {}, positioningFit: 0, positioningFitBand: 'low', genreFit: 0, uspSupported: {}, noveltyNote: '', contentVolumeBand: 'low' },
      formulaVersion: 'test',
    } as unknown as EstimateBundle
    const before = JSON.stringify(bundle)
    const brandHint: BrandHint = {
      bySegment: {
        'SEG-YOUTH': { memory: 8, rank: 'strongest' },
        'SEG-HARDCORE': { memory: 1, rank: 'weakest' },
      },
      hasHistory: true,
    }
    render(<ConceptEditor kind="duel" name="" concept={DEFAULT_CONCEPT} requirements={[]} audience={[]}
      work={{}} estimates={bundle} brandHint={brandHint} segmentLabels={{ 'SEG-YOUTH': '街机爱好者' }}
      previewWork={() => ({})} onChange={() => undefined} />)
    for (const testId of ['brand-hint-market-fit', 'brand-hint-context']) {
      const text = screen.getByTestId(testId).textContent ?? ''
      expect(text).toContain('非销量预测、非评分加成')
      expect(text).toContain('记忆最强')
      expect(text).toContain('记忆最弱')
    }
    expect(JSON.stringify(bundle)).toBe(before)
  })

  it('A/B adoption disabled for locked reference', () => {
    render(<ConceptEditor kind="duel" name="" concept={DEFAULT_CONCEPT} requirements={[]} audience={[]}
      work={{}} previewWork={() => ({})} canAdoptReference={() => false} onChange={() => undefined} />)
    fireEvent.click(screen.getByRole('button', { name: '保存为方案 A' }))
    fireEvent.click(screen.getByRole('button', { name: '试玩 A' }))
    expect((screen.getByRole('button', { name: '采用 A' }) as HTMLButtonElement).disabled).toBe(true)
  })
})
