import React from 'react'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { ConceptPrototype, type PrototypeKind } from '@ui/components/concept-prototype'
import { DEFAULT_CONCEPT, type StudioConcept } from '@domain/entities/studio-concept'
import { useGameStore } from '@ui/state/game-store'

const WON_TEXT = '样机目标达成。'

function conceptFor(loop: 'timing' | 'pressure'): StudioConcept {
  return { ...DEFAULT_CONCEPT, loop }
}

describe('concept prototype as a preview (C §5)', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    useGameStore.getState().setLocale('zh-CN')
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('no hidden turn-based beats and opponent cue visible on screen', () => {
    const source = readFileSync(resolve(process.cwd(), 'src/ui/components/concept-prototype.tsx'), 'utf8')
    expect(source).not.toMatch(/turn\s*%\s*3/)
    expect(source).not.toMatch(/turn\s*%\s*4/)

    render(<ConceptPrototype kind="duel" concept={conceptFor('timing')} />)
    const cue = screen.getByTestId('opponent-cue')
    expect(cue.textContent).toContain('下一动作')
    expect(cue.textContent).toContain('节拍')
    expect(screen.getByRole('status').textContent).toBe('对手露出空档。')
    fireEvent.click(screen.getByRole('button', { name: /攻击/ }))
    expect(screen.getByTestId('opponent-cue').textContent).toContain('节拍 1')
    expect(screen.getByRole('status').textContent).toBe('对手准备出招。')
  })

  it('default demo sequence yields visible feedback across core option combinations', () => {
    const kinds: PrototypeKind[] = ['duel', 'shooter', 'puzzle']
    const loops = ['timing', 'pressure'] as const
    const arts = ['pixel', 'silhouette'] as const
    const musics = ['pulse', 'melody'] as const
    const effects = ['clean', 'impact'] as const

    for (const kind of kinds) {
      for (const loop of loops) {
        for (const art of arts) {
          for (const music of musics) {
            for (const effect of effects) {
              const concept: StudioConcept = { ...DEFAULT_CONCEPT, loop, art, music, effects: effect }
              const { unmount } = render(<ConceptPrototype kind={kind} concept={concept} />)
              fireEvent.click(screen.getByRole('button', { name: '重放同一段操作' }))
              let sawFeedback = false
              for (let step = 0; step < 14; step += 1) {
                act(() => { vi.advanceTimersByTime(420) })
                const stage = screen.getByLabelText(/样机画面/)
                if (stage.getAttribute('data-flash') === 'true') sawFeedback = true
              }
              expect(sawFeedback, `${kind}/${loop}/${art}/${music}/${effect}`).toBe(true)
              unmount()
            }
          }
        }
      }
    }
  })

  it('reset button stays disabled while replaying', () => {
    render(<ConceptPrototype kind="duel" concept={conceptFor('timing')} />)
    const reset = screen.getByRole('button', { name: '重开' }) as HTMLButtonElement
    expect(reset.disabled).toBe(false)
    fireEvent.click(screen.getByRole('button', { name: '重放同一段操作' }))
    expect(reset.disabled).toBe(true)
    act(() => { vi.advanceTimersByTime(420 * 12) })
    expect(reset.disabled).toBe(false)
  })

  it('demo never renders won state', () => {
    for (const kind of ['duel', 'shooter', 'puzzle'] as PrototypeKind[]) {
      for (const loop of ['timing', 'pressure'] as const) {
        const { unmount } = render(<ConceptPrototype kind={kind} concept={conceptFor(loop)} />)
        fireEvent.click(screen.getByRole('button', { name: '重放同一段操作' }))
        for (let step = 0; step < 14; step += 1) {
          act(() => { vi.advanceTimersByTime(420) })
          expect(document.body.textContent).not.toContain(WON_TEXT)
        }
        expect(document.body.textContent).not.toContain('本局结束，可以重试。')
        unmount()
      }
    }
  })
})
