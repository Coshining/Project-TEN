import type { AudioBus } from '../audio/index.js'
import type { Game } from '../game/rules.js'
import { track, trackGame } from '../ops/index.js'
import type { Session } from '../session/index.js'
import type { View } from '../ui/kit.js'
import type { Modal } from '../ui/modal.js'
import { enabled } from './client.js'
import { preserve, readEntry, type Entry, type Ticket } from './platform/backup.js'
import { CloudProgress } from './platform/sync.js'
import { invitations, onBackground } from './platform/wechat.js'
import type { DuelResult } from './protocol.js'
import { Finals } from './screens/finals.js'
import { Lobby } from './screens/lobby.js'

export class Online {
  private readonly sync = new CloudProgress()
  private readonly lobby: Lobby
  private entry?: Entry
  private finals?: Finals
  private replay?: Finals
  private fresh = false
  private currentId: string
  private resumeOriginal?: () => void
  onEnter?: () => void

  constructor(
    private readonly session: Session,
    private readonly modal: Modal,
    private readonly audio: AudioBus,
  ) {
    this.currentId = session.game.id
    this.lobby = new Lobby(session, modal, this.sync, {
      start: (runId, ticket) => this.start(runId, ticket),
      leave: () => this.leave(),
      replay: result => this.watch(result),
      restore: game => this.restore(game),
      resume: () => {
        this.modal.close()
        this.replay = undefined
        this.onEnter?.()
      },
      restart: () => {
        this.session.restart(false)
        this.onEnter?.()
      },
    })
    try {
      this.reset(readEntry(session.game))
    } catch {
      this.modal.show('无法读取竞技备份', ['请检查本地存储，确认对局来源后再继续。'])
    }
    const ticket = this.entry?.ticket
    if (enabled) onBackground(() => this.flush())
    invitations(key => this.lobby.lookup(key), ticket && ticket.kind !== 'daily' ? ticket.id : undefined)
  }

  get competitive(): boolean {
    return this.entry?.runId === this.session.game.id
  }

  get original(): Game {
    return this.entry?.original ?? this.session.game
  }

  get replaying(): boolean {
    return Boolean(this.replay)
  }

  get challenge(): string | undefined {
    switch (this.entry?.ticket.kind) {
      case 'daily': return '每日十只'
      case 'blind': return '好友盲战'
      case 'arena': return '擂台挑战'
    }
  }

  pause(): void {
    this.lobby.cancel()
    this.replay = undefined
    this.finals?.pause()
  }

  checkClosed(): void {
    this.lobby.checkClosed()
  }

  daily(): void {
    this.lobby.daily()
  }

  friends(): void {
    this.lobby.friends(this.original)
  }

  history(): void {
    this.lobby.records()
  }

  menu(): void {
    this.lobby.show(this.entry?.ticket)
  }

  commit(game: Game): void {
    if (game !== this.session.game) return
    if (game.id !== this.currentId) {
      this.reset()
      this.currentId = game.id
    }
    if (this.entry) {
      this.fresh = true
      trackGame(game, this.entry.ticket.kind)
      return
    }
    const latest = game.events[game.events.length - 1]
    if (enabled && latest && 'stage' in latest) void this.sync.push(game)
  }

  readonly save = (game: Game): Promise<void> => {
    if (!enabled) return Promise.reject(new Error('云服务未启用，无法确认存档。'))
    if (game.id === this.entry?.runId) return Promise.reject(new Error('竞技局不能保存为普通冒险。'))
    return this.sync.push(game)
  }

  private flush(): void {
    if (!enabled || this.entry) return
    const { game } = this.session
    if (game.events.length) void this.sync.push(game)
  }

  draw(view: View, timeMs: number, reducedMotion: boolean): boolean {
    const { game, phase } = this.session
    if (game.id !== this.currentId) {
      this.reset()
      this.currentId = game.id
    }
    const ticket = this.entry?.ticket
    if (!this.replay && ticket && !this.finals && game.count === 10) {
      const ready = ticket.kind === 'daily' ? phase === 'result' : phase === 'battle'
      if (ready) {
        this.finals = this.screen(() => this.leave())
        this.finals.confirm(game, ticket, this.fresh)
      }
    }
    const screen = this.replay ?? this.finals
    if (!screen) return false
    screen.draw(view, timeMs, reducedMotion)
    return true
  }

  private screen(leave: () => void): Finals {
    return new Finals(this.modal, this.audio, {
      leave,
      rematch: key => key ? this.lobby.lookup(key) : this.lobby.daily(),
      menu: () => this.menu(),
    })
  }

  private watch(result: DuelResult): void {
    this.modal.close()
    this.finals?.pause()
    this.replay = this.screen(() => { this.replay = undefined })
    this.replay.replay(result)
  }

  private reset(entry?: Entry): void {
    this.lobby.cancel()
    this.finals = undefined
    this.replay = undefined
    this.fresh = false
    this.entry = entry
    if (!entry) this.resumeOriginal = undefined
    this.session.duelRunId = entry && entry.ticket.kind !== 'daily' ? entry.runId : undefined
  }

  private start(runId: string, ticket: Ticket): void {
    const original = this.original
    const entry = { runId, ticket, original }
    preserve(entry)
    this.flush()
    if (!this.entry) this.resumeOriginal = this.session.suspend()
    this.reset(entry)
    this.currentId = runId
    const seed = ticket.kind === 'daily' ? ticket.config.seed : ticket.seed
    this.session.startSeed(seed, runId)
    if (this.session.game.id === runId) {
      this.onEnter?.()
      track(ticket.kind === 'daily' ? '每日进入' : '挑战进入', runId, ticket.kind)
    }
  }

  leave(): void {
    if (!this.entry) return
    const resume = this.resumeOriginal
    if (!resume) return this.restore(this.entry.original)
    this.currentId = this.entry.original.id
    this.reset()
    resume()
    this.onEnter?.()
  }

  private restore(game: Game): void {
    if (!this.session.resume(game)) return
    this.reset()
    this.currentId = game.id
    this.onEnter?.()
  }
}
