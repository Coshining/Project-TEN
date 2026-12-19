import type { Collection, ProfileRequest, ProfileResponse, VillageAction } from '../collection/protocol.js'
import type { Game } from '../game/rules.js'
import { call, enabled } from '../online/client.js'
import type { View } from '../ui/kit.js'
import type { Modal } from '../ui/modal.js'
import { localChange, localProfile } from './local.js'
import { Panel } from './panel.js'

async function profile(game?: Game): Promise<Collection> {
  if (!enabled) return localProfile(game)
  const request: ProfileRequest = game ? { action: 'profile', runId: game.id } : { action: 'profile' }
  const response: ProfileResponse = await call<'profile'>(request)
  if (game && (!response.ledger?.base || response.ledger.runId !== game.id)) {
    throw new Error('云端尚未确认本局基础材料。')
  }
  return response.collection
}

async function changeVillage(change: VillageAction): Promise<Collection> {
  if (!enabled) return localChange(change)
  const response: ProfileResponse = await call<'decorate'>({ action: 'decorate', change })
  return response.collection
}

export class Village {
  private panel?: Panel
  private collection?: Collection
  private game?: Game
  private confirmed?: string
  private pending = 0
  private error = ''
  private queue = Promise.resolve()

  constructor(private readonly modal: Modal, private readonly save: (game: Game) => Promise<void>) {}

  get snapshot(): Collection | undefined {
    return this.collection
  }

  get visible(): boolean {
    return this.panel !== undefined
  }

  private request(work: () => Promise<Collection>): void {
    this.pending++
    this.error = ''
    this.queue = this.queue.then(async () => {
      try {
        this.collection = await work()
        this.error = ''
      } catch (error) {
        this.error = error instanceof Error ? error.message : '收藏暂未保存，请重试。'
      } finally {
        this.pending--
      }
    })
  }

  commit(game: Game): void {
    if (this.game === game) return
    if (this.game) this.close()
    this.game = game
    if (game.phase === 'result') this.settle(game)
  }

  private settle(game: Game): void {
    this.request(async () => {
      if (enabled) {
        await this.save(game)
        const reward = await call<'reward'>({ action: 'reward', kind: 'base', runId: game.id })
        if (reward.runId !== game.id) throw new Error('奖励局号不一致，请重试。')
      }
      const collection = await profile(game)
      this.confirmed = game.id
      return collection
    })
  }

  refresh(): void {
    this.request(() => profile())
  }

  ready(game: Game): boolean {
    return this.confirmed === game.id && !this.pending && !this.error
  }

  open(book = false): void {
    this.panel = new Panel(this.modal, change => this.request(() => changeVillage(change)), book)
    if (!this.pending && !this.error) this.refresh()
  }

  close(): void {
    this.panel = undefined
  }

  button(view: View, left: number, top: number, width: number): void {
    const balance = this.collection ? ` · ${this.collection.materials} 材料` : '与图鉴'
    const label = this.pending ? '村庄同步中' : this.error ? '村庄 · 重试' : `动物村${balance}`
    view.button(label, left, top, width, 44, () => this.open(), '#fff6dc')
  }

  draw(view: View, game: Game, time = 0): boolean {
    if (this.game !== game) this.commit(game)
    if (!this.panel) return false
    const close = () => this.close()
    if (this.collection && !this.pending && !this.error) {
      this.panel.draw(view, this.collection, close, time)
    } else {
      const center = view.width / 2
      const middle = (view.top + 48 + view.bottom) / 2
      view.panel(12, middle - 84, view.width - 24, 168)
      view.text(this.pending ? '正在同步动物村…' : '未能同步动物村', center, middle - 52, 20)
      if (!this.pending) {
        view.text(this.error, center, middle - 16, 15, undefined, view.width - 48)
        view.button('重新同步', center + 6, middle + 14, 136, 46, () => {
          if (game.phase === 'result' && this.confirmed !== game.id) this.settle(game)
          else this.refresh()
        })
      }
      view.button('返回', center - 142, middle + 14, 136, 46, close, '#ffe6ad')
    }
    return true
  }
}
