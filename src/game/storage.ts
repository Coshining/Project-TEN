import { allocate, begin, mode, settle, version, type Game, type Run } from './rules.js'

const key = 'ten:prototype:game'

type Save = Run & Pick<Game, 'version' | 'mode' | 'phase' | 'events'>

function encode(game: Game): string {
  const { id, seed, start, startedAt, version, mode, phase, events } = game
  const save: Save = { id, seed, start, startedAt, version, mode, phase, events }
  return JSON.stringify(save)
}

function write(name: string, value: string): boolean {
  try {
    localStorage.setItem(name, value)
    return true
  } catch {
    return false
  }
}

export function save(game: Game): boolean {
  return write(key, encode(game))
}

export function archive(game: Game): void {
  write(`${key}:history:${game.id}`, encode(game))
}

export function interest(game: Game): void {
  if (game.tutorial || game.phase !== 'result') return
  const at = Date.now()
  const event = { id: game.id, mode, version, seed: game.seed, action: '模拟入口点击', at }
  write(`${key}:interest:${game.id}:${at}`, JSON.stringify(event))
}

function replay(game: Game, event: unknown): Game | undefined {
  if (!event || typeof event !== 'object' || !('action' in event)) return
  if (event.action === '加入' || event.action === '融合') {
    if (!('index' in event) || event.index !== game.count) return
    if (!('target' in event) || typeof event.target !== 'number') return
    const join = event.action === '加入'
    if (join ? event.target !== game.count + 1 : event.target === 0) return
    return allocate(game, game.count, join ? 0 : event.target)
  }
  if (!('stage' in event) || event.stage !== game.count) return
  if (event.action !== (game.count === 10 ? '结算' : '试炼')) return
  if (!('summary' in event) || typeof event.summary !== 'string') return
  return settle(game, event.summary)
}

function restore(data: unknown): Game | undefined {
  if (!data || typeof data !== 'object') return
  if (!('id' in data) || typeof data.id !== 'string' || !data.id) return
  if (!('startedAt' in data) || typeof data.startedAt !== 'number' || !Number.isSafeInteger(data.startedAt)) return
  if (!('seed' in data) || typeof data.seed !== 'number' || !Number.isInteger(data.seed)) return
  if (data.seed < 1 || data.seed > 0xffffffff) return
  if (!('start' in data) || (data.start !== '开局' && data.start !== '原班再试' && data.start !== '换十只')) return
  if (data.start === '开局' && data.seed !== 1) return
  if (!('events' in data) || !Array.isArray(data.events) || data.events.length > 13) return
  let game = begin({ id: data.id, startedAt: data.startedAt, seed: data.seed, start: data.start })
  const events: unknown[] = data.events
  for (const event of events) {
    const next = replay(game, event)
    if (!next || next === game) return
    game = next
  }
  if ('phase' in data && game.phase === data.phase) return game
}

type ReadResult = { game: Game } | { notice?: string }

export function read(): ReadResult {
  let raw: string | null
  try {
    raw = localStorage.getItem(key)
  } catch {
    return { notice: '本地存储不可用，刷新后进度可能丢失。' }
  }
  if (raw === null) return {}
  const notice = '存档损坏，已开启新局。'
  try {
    const data: unknown = JSON.parse(raw)
    if (data && typeof data === 'object' && 'version' in data && data.version !== version) {
      return { notice: '存档规则版本不兼容，已开启新局。' }
    }
    if (!data || typeof data !== 'object' || !('version' in data) || !('mode' in data) || data.mode !== mode) {
      return { notice }
    }
    const game = restore(data)
    return game ? { game } : { notice }
  } catch {
    return { notice }
  }
}
