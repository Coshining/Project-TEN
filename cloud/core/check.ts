import type { ErrorCode } from '../../src/online/protocol.js'
import { reports, restoreGame } from '../../src/game/replay.js'
import { version, type Game } from '../../src/game/rules.js'

export class Refusal extends Error {
  constructor(readonly code: ErrorCode, message: string) {
    super(message)
  }
}

export function requireThat(condition: unknown, code: ErrorCode, message: string): asserts condition {
  if (!condition) throw new Refusal(code, message)
}

export function runId(value: unknown): string {
  requireThat(typeof value === 'string' && /^[A-Za-z0-9_-]{1,80}$/.test(value), 'INVALID', '局号无效')
  return value
}

export function rebuild(input: unknown) {
  requireThat(input && typeof input === 'object' && 'version' in input, 'INVALID', '缺少对局记录')
  requireThat(input.version === version, 'VERSION', '对局规则版本不兼容')
  const game = restoreGame(input)
  requireThat(game, 'INVALID', '无法重演对局')
  runId(game.id)
  const history = reports(game)
  let index = 0
  for (const event of game.events) {
    if (!('stage' in event)) continue
    const report = history[index++]
    requireThat(report?.stage === event.stage, 'INVALID', '缺少对应战报')
    event.summary = `${report.battle.result} · ${report.battle.fact}`
    game.summary = event.summary
  }
  return { game, history }
}

export function completed(input: unknown) {
  const { game, history } = rebuild(input)
  const final = history[2]
  requireThat(game.phase === 'result' && game.count === 10 && final?.stage === 10, 'INVALID', '需要十只正式结算')
  return { game, battle: final.battle }
}

export function extendsGame(next: Game, saved: Game): boolean {
  return saved.id === next.id && saved.seed === next.seed && saved.startedAt === next.startedAt &&
    saved.start === next.start && saved.version === next.version && saved.mode === next.mode &&
    saved.events.every((event, index) => JSON.stringify(event) === JSON.stringify(next.events[index]))
}
