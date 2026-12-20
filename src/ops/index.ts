import { version, type Game } from '../game/rules.js'
import { report } from './reporter.js'

type TrackAction =
  | '视频展示' | '视频关闭' | '狂欢资格到账'
  | '每日进入' | '每日确认' | '挑战进入' | '挑战完成' | '结算' | '分享发起'

export function track(action: TrackAction, runId: string, mode: string): void {
  report(action, runId, mode, version, 0)
}

export function trackGame(game: Game, mode: string): void {
  const emit = (action: string, position: number) => report(action, game.id, mode, game.version, position)
  const latest = game.events[game.events.length - 1]
  if (!latest) {
    if (game.phase !== 'box') return
    emit('开局', 0)
    if (game.start !== '开局') emit(game.start, 0)
    return
  }
  if ('stage' in latest) {
    emit(latest.action, latest.stage)
    return
  }
  const position = latest.index + 1
  emit(latest.action, position)
  if (latest.form && !game.events.slice(0, -1).some(event => 'form' in event && event.form === latest.form)) {
    emit('首次进化', position)
  }
}
