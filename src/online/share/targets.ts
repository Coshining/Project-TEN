import type { Game } from '../../game/rules.js'
import type { Session } from '../../session/index.js'

export type ResultTarget = { game: Game; valid: () => boolean }

export function resultTarget(
  session: Session,
  available: boolean,
  competitive: boolean,
  replaying: boolean,
  kind: 'arena' | 'rescue',
): ResultTarget | undefined {
  if (!available || competitive || replaying) return
  const final = session.history[session.history.length - 1]
  const targetKind = session.phase === 'result' && session.game.count === 10 && final?.stage === 10
    ? final.battle.result === '胜利' ? 'arena' : 'rescue'
    : undefined
  if (targetKind !== kind) return
  const { game } = session
  return {
    game,
    valid: () => session.game === game && session.phase === 'result' &&
      !competitive && !replaying,
  }
}
