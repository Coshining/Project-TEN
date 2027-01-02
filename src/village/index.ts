import type { Collection, MaterialPayout, ProfileRequest, ProfileResponse, VillageAction } from '../collection/protocol.js'
import type { Game } from '../game/rules.js'
import { call, enabled } from '../online/client.js'
import type { View } from '../ui/kit.js'
import type { Modal } from '../ui/modal.js'
import { localChange, localProfile } from './local.js'
import { Panel } from './panel.js'

type Snapshot = ReturnType<typeof localProfile>
export type Settlement =
  | { status: 'pending' }
  | { status: 'paid'; payout?: MaterialPayout }
  | { status: 'failed'; retry: () => void }

async function profile(game?: Game): Promise<Snapshot> {
  if (!enabled) return localProfile(game)
  const request: ProfileRequest = game ? { action: 'profile', runId: game.id } : { action: 'profile' }
  const response: ProfileResponse = await call<'profile'>(request)
  if (game && (!response.ledger?.base || response.ledger.runId !== game.id)) {
    throw new Error('云端尚未确认本局基础材料。')
  }
  return { collection: response.collection, payout: response.ledger?.payout }
}

async function changeVillage(change: VillageAction): Promise<Snapshot> {
  if (!enabled) return { collection: localChange(change) }
  return call<'decorate'>({ action: 'decorate', change })
}

export class Village {
  private panel?: Panel
  private collection?: Collection
  private game?: Game
  private settlement?: Settlement
  private pending = 0
  private error = ''
  private queue = Promise.resolve()

  constructor(private readonly modal: Modal) {}

  get snapshot(): Collection | undefined {
    return this.collection
  }

  get visible(): boolean {
    return this.panel !== undefined
  }

  private request(work: () => Promise<Snapshot>, game?: Game): void {
    if (game) this.settlement = { status: 'pending' }
    this.pending++
    this.error = ''
    this.queue = this.queue.then(async () => {
      try {
        const { collection, payout } = await work()
        this.collection = collection
        if (game && game === this.game) this.settlement = { status: 'paid', payout }
        this.error = ''
      } catch (error) {
        if (game && game !== this.game) return
        if (game) {
          this.settlement = { status: 'failed', retry: () => {
            if (game === this.game && this.settlement?.status === 'failed') this.settle(game)
          } }
        }
        this.error = error instanceof Error ? error.message : '收藏暂未保存，请重试。'
      } finally {
        this.pending--
      }
    })
  }

  commit(game: Game): void {
    if (this.game === game) return
    if (this.game) this.close()
    if (this.settlement?.status === 'failed') this.error = ''
    this.settlement = undefined
    this.game = game
    if (game.phase === 'result') this.settle(game)
  }

  private settle(game: Game): void {
    this.request(async () => {
      if (enabled) {
        const { reward, profile: current } = await call<'settle'>({ action: 'settle', game })
        if (reward.runId !== game.id || current.ledger?.runId !== game.id) {
          throw new Error('结算局号不一致，请重试。')
        }
        return { collection: current.collection, payout: current.ledger?.payout }
      }
      return profile(game)
    }, game)
  }

  refresh(): void {
    this.request(() => profile())
  }

  settlementFor(game: Game): Settlement | undefined {
    return this.game === game ? this.settlement : undefined
  }

  ready(game: Game): boolean {
    return this.settlementFor(game)?.status === 'paid' && !this.pending && !this.error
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
          if (this.settlement?.status === 'failed') this.settlement.retry()
          else this.refresh()
        })
      }
      view.button('返回', center - 142, middle + 14, 136, 46, close, '#ffe6ad')
    }
    return true
  }
}
