import type { Game } from '../../game/rules.js'
import { call } from '../client.js'
import type { CloudSave } from '../protocol.js'

export class CloudProgress {
  private last?: CloudSave
  private pending: Promise<void> = Promise.resolve()
  warning = ''

  push(game: Game): Promise<void> {
    const write = this.pending.then(async () => {
      if (this.last?.game.id !== game.id) {
        this.last = await call<'load'>({ action: 'load', runId: game.id }) ?? undefined
      }
      const revision = this.last?.revision ?? 0
      this.last = await call<'save'>({ action: 'save', game, revision })
      this.warning = ''
    })
    this.pending = write.catch(error => {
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
