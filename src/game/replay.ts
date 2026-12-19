import { simulate, type Battle } from '../combat/index.js'
import type { Stage } from './model.js'
import { allocate, begin, mode, settle, version, type Game, type Run } from './rules.js'

type Report = { stage: Stage; battle: Battle }

function readRun(saved: object): Run | undefined {
  if (!('id' in saved) || typeof saved.id !== 'string' || !saved.id.trim()) return
  if (!('startedAt' in saved) || typeof saved.startedAt !== 'number') return
  if (!Number.isSafeInteger(saved.startedAt) || saved.startedAt < 0) return
  if (!('seed' in saved) || typeof saved.seed !== 'number' || !Number.isInteger(saved.seed)) return
  if (saved.seed < 1 || saved.seed > 0xffffffff) return
  if (!('start' in saved)) return
  const { id, startedAt, seed, start } = saved
  if (start !== '开局' && start !== '原班再试' && start !== '换十只') return
  if (start === '开局' && seed !== 1) return
  if (start === '换十只' && seed === 1) return
  return { id, startedAt, seed, start }
}

function replayEvent(game: Game, event: unknown, history?: Report[]): Game | undefined {
  if (!event || typeof event !== 'object' || Array.isArray(event) || !('action' in event)) return
  if (event.action === '加入' || event.action === '融合') {
    if ('stage' in event || 'summary' in event) return
    if (!('index' in event) || event.index !== game.count) return
    if (!('target' in event) || typeof event.target !== 'number') return
    const target = event.action === '加入' ? 0 : event.target
    const next = allocate(game, game.count, target)
    if (next === game) return
    const committed = next.events[game.events.length]
    if (!committed || !('index' in committed) || committed.action !== event.action) return
    if (committed.target !== event.target) return
    if (committed.form !== ('form' in event ? event.form : undefined)) return
    return next
  }

  if ('index' in event || 'target' in event || 'form' in event) return
  if (!('stage' in event) || event.stage !== game.count) return
  if (!('summary' in event) || typeof event.summary !== 'string') return
  const next = settle(game, event.summary)
  if (next === game) return
  const committed = next.events[game.events.length]
  if (!committed || !('stage' in committed) || committed.action !== event.action) return
  const { stage } = committed
  history?.push({ stage, battle: simulate(game.team, stage, game.seed) })
  return next
}

function replay(run: Run, events: readonly unknown[], history?: Report[]): Game | undefined {
  if (events.length > 13) return
  let game = begin(run)
  for (const event of events) {
    const next = replayEvent(game, event, history)
    if (!next) return
    game = next
  }
  return game
}

export function restoreGame(saved: unknown): Game | undefined {
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return
  if (!('version' in saved) || saved.version !== version) return
  if (!('mode' in saved) || saved.mode !== mode) return
  if (!('phase' in saved) || !('events' in saved) || !Array.isArray(saved.events)) return
  const run = readRun(saved)
  if (!run) return
  const game = replay(run, saved.events)
  return game && game.phase === saved.phase ? game : undefined
}

export function reports(game: Game): Report[] {
  const history: Report[] = []
  const restored = replay(game, game.events, history)
  return restored?.phase === game.phase ? history : []
}
