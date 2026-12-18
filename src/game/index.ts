import { generate } from './growth.js'
import { allocate, begin, settle, type Game, type Run } from './rules.js'
import { archive, read, save } from './storage.js'

export type { Game } from './rules.js'
export { preview } from './growth.js'
export { interest } from './storage.js'

function create(seed: number, start: Run['start']): Game {
  const startedAt = Date.now()
  const id = `${startedAt}-${Math.random().toString(36).slice(2)}`
  return begin({ id, startedAt, seed, start })
}

export function load(): { game: Game; notice?: string } {
  const previous = read()
  if ('game' in previous) return previous
  const game = create(1, '开局')
  if (!save(game)) return { game, notice: '无法保存进度，刷新后本局可能丢失。' }
  return { game, ...previous }
}

export function restart(game: Game, same: boolean): Game {
  let seed = game.seed
  if (!same) {
    do {
      seed = 2 + Math.floor(Math.random() * 0xfffffffe)
    } while (generate(seed).every((kind, index) => game.deck[index] === kind))
  }
  const next = create(seed, same ? '原班再试' : '换十只')
  archive(game)
  save(next)
  return next
}

function commit(game: Game, next: Game): Game {
  if (next !== game) save(next)
  return next
}

export function assign(game: Game, index: number, target: number): Game {
  return commit(game, allocate(game, index, target))
}

export function finish(game: Game, summary: string): Game {
  return commit(game, settle(game, summary))
}
