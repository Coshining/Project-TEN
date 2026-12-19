import type { Game } from '../../game/rules.js'
import { call } from '../client.js'
import type { CloudSave } from '../protocol.js'

export class CloudProgress {
  private last?: CloudSave
  private readonly writes = new WeakMap<Game, Promise<void>>()
  private pending: Promise<void> = Promise.resolve()
  warning = ''

  push(game: Game): Promise<void> {
    const existing = this.writes.get(game)
    if (existing) return existing
    const write = this.pending.then(async () => {
      if (this.last?.game.id !== game.id) {
        this.last = await call<'load'>({ action: 'load', runId: game.id }) ?? undefined
      }
      const revision = this.last?.revision ?? 0
      const saved = await call<'save'>({ action: 'save', game, revision })
      if (saved.game.id !== game.id || saved.game.phase !== game.phase || saved.game.seed !== game.seed ||
        saved.game.version !== game.version || saved.game.events.length !== game.events.length) {
        throw new Error('云端返回的存档与本次进度不一致，请重试。')
      }
      this.last = saved
      this.warning = ''
    })
    this.writes.set(game, write)
    this.pending = write.catch(error => {
      this.writes.delete(game)
      this.last = undefined
      this.warning = error instanceof Error ? error.message : '云存档未确认，请重试。'
    })
    return write
  }

  async latest(): Promise<CloudSave> {
    await this.pending
    const saved = await call<'load'>({ action: 'load' })
    if (!saved) throw new Error('暂时没有普通冒险云存档。')
    return saved
  }
}
