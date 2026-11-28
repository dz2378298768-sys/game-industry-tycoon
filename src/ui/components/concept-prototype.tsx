import { useEffect, useRef, useState } from 'react'
import type { StudioConcept } from '@domain/entities/studio-concept'
import { t } from '@ui/state/game-store'

export type PrototypeKind = 'duel' | 'shooter' | 'puzzle'
type Move = 'left' | 'right' | 'up' | 'down' | 'attack' | 'guard'
type Intent = 'incoming' | 'opening' | 'target' | 'shield' | 'getKey' | 'exit'
type PrototypeState = {
  turn: number
  player: number
  opponent: number
  hits: number
  health: number
  point: number
  flash: boolean
  intent: Intent
  hasKey: boolean
}

const walls = [6, 8, 16, 18]
const notes = {
  pulse: [110, 110, 165, 110, 147, 110, 196, 147],
  melody: [262, 330, 392, 330, 294, 349, 440, 392],
}

function initialState(kind: PrototypeKind, concept: StudioConcept): PrototypeState {
  const intent: Intent = kind === 'duel' ? 'opening'
    : kind === 'shooter' ? 'target'
      : concept.loop === 'pressure' ? 'getKey' : 'exit'
  return { turn: 0, player: 12, opponent: kind === 'duel' ? 14 : 2, hits: 0, health: 3, point: 0, flash: false, intent, hasKey: false }
}

function nextIntent(state: PrototypeState, kind: PrototypeKind, concept: StudioConcept): Intent {
  if (kind === 'duel') return state.intent === 'incoming' ? 'opening' : 'incoming'
  if (kind === 'shooter') {
    if (concept.loop === 'pressure') return 'target'
    return state.intent === 'shield' ? 'target' : 'shield'
  }
  return concept.loop === 'pressure' && !state.hasKey ? 'getKey' : 'exit'
}

function movePrototype(state: PrototypeState, kind: PrototypeKind, concept: StudioConcept, move: Move): PrototypeState {
  const pressure = concept.loop === 'pressure'
  const next = { ...state, turn: state.turn + 1, flash: false }
  const currentIntent = state.intent

  if (kind === 'puzzle') {
    const destination = move === 'left' && state.player % 5 > 0 ? state.player - 1
      : move === 'right' && state.player % 5 < 4 ? state.player + 1
        : move === 'up' && state.player >= 5 ? state.player - 5
          : move === 'down' && state.player < 20 ? state.player + 5 : state.player
    if (!walls.includes(destination)) next.player = destination
    const reachedKey = next.player === 4
    const reachedExit = next.player === 24
    next.hasKey = state.hasKey || reachedKey
    const exitReady = !pressure || next.hasKey
    next.flash = reachedKey || (reachedExit && exitReady)
    next.point = state.point || Number(reachedExit && exitReady)
    next.hits = state.hits + Number(reachedKey && pressure)
  } else if (kind === 'shooter') {
    if (move === 'left' && state.player % 5 > 0) next.player--
    if (move === 'right' && state.player % 5 < 4) next.player++
    next.flash = move === 'attack' && state.player % 5 === state.opponent % 5 && (pressure || currentIntent !== 'shield')
    next.hits = state.hits + Number(next.flash)
    next.opponent = (state.opponent + (pressure ? 2 : 1)) % 5
  } else {
    const incoming = currentIntent === 'incoming'
    next.flash = pressure ? move === 'attack' && !incoming : move === 'guard' && incoming
    next.hits = state.hits + Number(next.flash)
    next.opponent = incoming ? 13 : 14
  }
  next.intent = nextIntent(next, kind, concept)
  return next
}

/** 序列播完即结束；每一条默认序列在核心 4 维各配置下至少给一次可见反馈，且不制造终局态。 */
function demoSequence(kind: PrototypeKind): Move[] {
  if (kind === 'duel') return ['guard', 'guard', 'attack', 'attack', 'guard']
  if (kind === 'shooter') return ['attack', 'left', 'left', 'left', 'right']
  return ['left', 'left', 'up', 'up', 'right', 'right', 'right', 'right']
}

export function ConceptPrototype({ kind, concept }: { kind: PrototypeKind; concept: StudioConcept }) {
  const [state, setState] = useState<PrototypeState>(() => initialState(kind, concept))
  const audio = useRef<AudioContext | null>(null)
  const replay = useRef<ReturnType<typeof setInterval> | undefined>()
  const [listening, setListening] = useState(false)
  const [replaying, setReplaying] = useState(false)
  const [audioError, setAudioError] = useState(false)
  const finished = state.hits >= 3 || state.point > 0
  const controls: Move[] = kind === 'duel' ? ['attack', 'guard']
    : kind === 'shooter' ? ['left', 'right', 'attack'] : ['left', 'up', 'down', 'right']
  const clue = state.intent
  useEffect(() => () => {
    clearInterval(replay.current)
    void audio.current?.close()
  }, [])

  function playMusic() {
    setAudioError(false)
    if (audio.current) {
      const context = audio.current
      audio.current = null
      void context.close()
      setListening(false)
      return
    }
    try {
      const context = new AudioContext()
      audio.current = context
      const tense = state.health < 3 || state.hits >= 2 || state.point > 0
      const adaptive = concept.soundtrack === 'adaptive' && tense
      const beat = (concept.music === 'pulse' ? 0.18 : 0.31) * (adaptive ? 0.72 : 1)
      const phrase = notes[concept.music].map((note) => adaptive ? note * 1.5 : note)
      const start = context.currentTime + 0.03
      for (const [index, note] of phrase.entries()) {
        const voice = context.createOscillator()
        const volume = context.createGain()
        const time = start + index * beat
        voice.type = concept.music === 'pulse' ? 'square' : 'triangle'
        voice.frequency.value = note
        volume.gain.setValueAtTime(0.035, time)
        volume.gain.exponentialRampToValueAtTime(0.001, time + beat * 0.85)
        voice.connect(volume).connect(context.destination)
        voice.start(time)
        voice.stop(time + beat * 0.9)
        if (index === phrase.length - 1) voice.onended = () => {
          if (audio.current !== context) return
          audio.current = null
          setListening(false)
          void context.close()
        }
      }
      setListening(true)
    } catch {
      void audio.current?.close()
      audio.current = null
      setListening(false)
      setAudioError(true)
    }
  }

  const step = (move: Move) => {
    if (!finished && !replaying) setState((prior) => movePrototype(prior, kind, concept, move))
  }
  const restart = () => {
    clearInterval(replay.current)
    setReplaying(false)
    setState(initialState(kind, concept))
  }
  const playDemo = () => {
    restart()
    setReplaying(true)
    const sequence = demoSequence(kind)
    let index = 0
    replay.current = setInterval(() => {
      const move = sequence[index++]
      if (move) setState((prior) => movePrototype(prior, kind, concept, move))
      if (index >= sequence.length) {
        clearInterval(replay.current)
        setReplaying(false)
      }
    }, 420)
  }

  return <div className="concept-machine">
    <div className="concept-screen" data-art={concept.art} data-scope={concept.scope} data-kind={kind}
      data-pose={state.flash ? 'strike' : state.intent === 'incoming' ? 'windup' : 'idle'}
      data-flash={state.flash} tabIndex={0} aria-label={t('editor.stage')}
      onKeyDown={(event) => {
        const keys: Record<string, Move> = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', z: 'attack', x: 'guard' }
        const move = keys[event.key]
        if (move && controls.includes(move)) { event.preventDefault(); step(move) }
      }}>
      <div className="concept-hud"><span>{t(`editor.kind.${kind}`)}</span><span>{kind !== 'puzzle' && `${state.hits}/3 · ${'♥'.repeat(state.health)}`}</span></div>
      <div className={kind === 'duel' ? 'concept-arena duel' : 'concept-arena'}>
        {Array.from({ length: 25 }, (_, index) => <div key={index} className="concept-cell" data-wall={kind === 'puzzle' && walls.includes(index)}>
          {state.player === index && <i className="concept-sprite player" />}
          {kind !== 'puzzle' && state.opponent === index && <i className={state.flash ? 'concept-sprite rival hit' : 'concept-sprite rival'} />}
          {kind === 'puzzle' && index === 4 && <span>▣</span>}
          {kind === 'puzzle' && index === 24 && pressureGoal(concept) && !state.point && <span>◆</span>}
        </div>)}
      </div>
      <p data-testid="opponent-cue" data-beat={state.turn}>{t('editor.nextAction')
        .replace('{action}', t(`editor.clue.${clue}`))
        .replace('{beat}', String(state.turn))}</p>
      <p role="status" className="concept-status">{t(`editor.clue.${finished ? state.point > 0 ? 'won' : 'lost' : clue}`)}</p>
    </div>
    <div className="concept-controls">
      {controls.map((move) => <button className="btn btn-secondary" type="button" key={move} disabled={finished || replaying} onClick={() => step(move)}>{t(`editor.move.${move}`)}</button>)}
      <button className="btn btn-secondary" type="button" disabled={replaying} onClick={restart}>{t('editor.reset')}</button>
      <button className="btn btn-secondary" type="button" disabled={replaying} onClick={playDemo}>{t('editor.replay')}</button>
      <button className="btn btn-secondary" type="button" onClick={playMusic}>{t(listening ? 'editor.stop' : 'editor.listen')}</button>
    </div>
    {audioError && <p role="alert">{t('editor.audioError')}</p>}
  </div>
}

function pressureGoal(concept: StudioConcept): boolean {
  return concept.loop === 'pressure'
}
