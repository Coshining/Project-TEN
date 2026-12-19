import { fuse, generate } from './growth.js'
import type { Member, Species, Stage } from './model.js'

export const version = '0.3.0'
export const mode = '普通单人'

export type Run = {
  id: string
  seed: number
  start: '开局' | '原班再试' | '换十只'
  startedAt: number
}

type GameEvent =
  | { action: '加入' | '融合'; index: number; target: number; form?: Member['form'] }
  | { action: '试炼' | '结算'; stage: Stage; summary: string }

export type Game = Run & {
  mode: typeof mode
  version: typeof version
  team: Member[]
  deck: Species[]
  count: number
  phase: 'box' | 'draft' | 'battle' | 'result'
  tutorial: boolean
  events: GameEvent[]
  summary?: string
}

export function begin(run: Run): Game {
  const { id, seed, start, startedAt } = run
  return {
    id, seed, start, startedAt, version, mode, team: [], deck: generate(seed), count: 0,
    phase: 'box', tutorial: start === '开局', events: [],
  }
}

function isStage(count: number): count is Stage {
  return count === 3 || count === 6 || count === 10
}

export function allocate(game: Game, index: number, target: number): Game {
  if (index !== game.count || index >= 10) return game
  if (game.phase !== (index === 0 ? 'box' : 'draft')) return game
  const kind = game.deck[index]
  if (!kind || (index === 0 && target !== 0)) return game

  const count = index + 1
  const team = game.team.slice()
  let event: GameEvent
  if (target === 0) {
    team.push({ id: count, kind, level: 1, innate: 1, traits: {} })
    event = { action: '加入', index, target: count }
  } else {
    const position = team.findIndex(member => member.id === target)
    const member = team[position]
    if (!member) return game
    const next = fuse(member, kind)
    team[position] = next
    event = { action: '融合', index, target }
    if (next.form && !member.form) event.form = next.form
  }

  return {
    ...game, count, team, phase: isStage(count) ? 'battle' : 'draft',
    events: [...game.events, event],
  }
}

export function settle(game: Game, summary: string): Game {
  const stage = game.count
  if (game.phase !== 'battle' || !isStage(stage) || typeof summary !== 'string') return game
  const final = stage === 10
  const event: GameEvent = { action: final ? '结算' : '试炼', stage, summary }
  return {
    ...game, summary, phase: final ? 'result' : 'draft', events: [...game.events, event],
  }
}
