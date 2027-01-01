import type { AudioBus } from '../audio/index.js'
import type { Game } from '../game/rules.js'
import { track, trackGame } from '../ops/index.js'
import type { Session } from '../session/index.js'
import type { View } from '../ui/kit.js'
import type { Modal } from '../ui/modal.js'
import { enabled } from './client.js'
import { preserve, readEntry, type Entry, type Ticket } from './platform/backup.js'
import { ShareName } from './platform/share-name.js'
import { CloudProgress } from './platform/sync.js'
import { invitations, onBackground } from './platform/wechat.js'
import { DuelPlayback } from './playback.js'
import type { DuelResult, VictoryResult } from './protocol.js'
import { Finals } from './screens/finals.js'
import { blindTitle } from './screens/labels.js'
import { Lobby } from './screens/lobby.js'
import { drawRescue } from './screens/rescue.js'
import { showVictoryBoard } from './victory/screen.js'

export class Online {
  private readonly sync = new CloudProgress()
  private readonly lobby: Lobby
  private entry?: Entry
  private finals?: Finals
  private playback?: DuelPlayback
  private fresh = false
  private currentId: string
  private resumeOriginal?: () => void
  private uncertain = false
  private readonly shareName = new ShareName()
  onEnter?: () => void

  constructor(
    private readonly session: Session,
    private readonly modal: Modal,
    private readonly audio: AudioBus,
  ) {
    this.currentId = session.game.id
    this.lobby = new Lobby(session, modal, this.sync, {
      competitive: () => this.competitive,
      start: (runId, ticket) => this.start(runId, ticket),
      leave: () => this.leave(),
      replay: (result, back) => this.watch(result, back),
      restore: game => this.restore(game),
      resume: () => {
        this.modal.close()
        this.playback = undefined
        this.onEnter?.()
      },
      restart: () => this.restart(),
    })
    this.loadEntry()
    const ticket = this.entry?.ticket
    if (enabled) onBackground(() => this.flush())
    invitations(key => {
      if (this.available()) this.lobby.lookup(key)
    }, ticket && ticket.kind !== 'daily' ? ticket.id : undefined)
  }

  private restart(): void {
    this.session.restart(false)
    this.onEnter?.()
  }

  private loadEntry(): void {
    try {
      const { game } = this.session
      const entry = readEntry(game)
      if (game.id.startsWith('rescue-') && entry?.ticket.kind !== 'rescue') throw new Error('破局备份缺失')
      this.reset(entry)
    } catch {
      this.uncertain = this.session.game.start === '原班再试'
      if (this.uncertain) this.available()
    }
  }

  available(): boolean {
    if (!this.uncertain) return true
    this.modal.show('无法读取竞技备份', ['无法确认对局来源，已暂停上传和结算。请检查本地存储后重试。'], [
      { label: '重新读取', run: () => {
        this.modal.close()
        this.loadEntry()
      } },
      { label: '普通新局', run: () => this.modal.show('放弃存疑进度？', ['重新开始将替换当前进度。'], [
        { label: '确认重开', run: () => this.restart() },
      ]) },
    ])
    return false
  }

  get competitive(): boolean {
    return this.uncertain || this.entry?.runId === this.session.game.id
  }

  get original(): Game {
    return this.entry?.original ?? this.session.game
  }

  get replaying(): boolean {
    return Boolean(this.playback)
  }

  get challenge(): string | undefined {
    switch (this.entry?.ticket.kind) {
      case 'daily': return '每日十只'
      case 'blind': return blindTitle
      case 'arena': return '擂台挑战'
      case 'rescue': return '好友破局'
    }
  }

  pause(): void {
    this.shareName.cancel()
    this.lobby.cancel()
    this.playback = undefined
    this.finals?.pause()
  }

  public pausePlayback(): void {
    this.playback?.pause()
    this.finals?.pause()
  }

  checkClosed(): void {
    this.shareName.checkClosed()
    this.lobby.checkClosed()
  }

  daily(): void {
    this.lobby.daily()
  }

  history(): void {
    this.lobby.records()
  }

  public victoryBoard(adventure?: () => void): void {
    if (!this.available()) return
    this.lobby.cancel()
    const options = adventure ? { invitations: () => this.lobby.friends(this.original), adventure } : undefined
    showVictoryBoard(this.modal, this.original, this.save, options, (result, done) => {
      this.watch(result, () => {
        const { result: verdict } = result.battle
        if (verdict !== '平局') this.audio.play(verdict === '胜利' ? 'win' : 'lose')
        done()
      }, '跳过战斗')
    })
  }

  private shareTarget(): { game: Game; kind: 'arena' | 'rescue' } | undefined {
    if (!this.available() || this.competitive || this.replaying) return
    const { game, history, phase } = this.session
    const final = history[history.length - 1]
    if (phase !== 'result' || game.count !== 10 || final?.stage !== 10) return
    const kind = final.battle.result === '胜利' ? 'arena' : 'rescue'
    return { game, kind }
  }

  public shareResult(): void {
    const target = this.shareTarget()
    if (!target) return
    if (target.kind !== 'arena') return this.lobby.shareResult(target.game, 'rescue')
    const valid = () => this.session.game === target.game && this.session.phase === 'result' &&
      !this.competitive && !this.replaying && !this.modal.visible
    const share = () => this.lobby.shareResult(target.game, 'arena')
    if (!this.shareName.needsName()) return this.shareName.authorize(valid, share)
    this.modal.show('公开微信昵称？', [
      '授权后，挑战榜会显示你的微信昵称，方便好友认出你的守擂队伍。',
      '不授权也能继续分享，榜单会改用你的游戏称号。',
    ], [
      { label: '授权昵称', run: () => {
        this.modal.close()
        this.shareName.authorize(valid, share)
      } },
      { label: '暂不授权', run: () => {
        this.modal.close()
        this.shareName.decline(share)
      } },
    ])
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
    if (this.uncertain) return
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
    if (game.id.startsWith('rescue-') || game.id === this.entry?.runId) {
      return Promise.reject(new Error('竞技局不能保存为普通冒险。'))
    }
    return this.sync.push(game)
  }

  private flush(): void {
    if (!enabled || this.competitive) return
    const { game } = this.session
    if (game.events.length) void this.sync.push(game)
  }

  draw(view: View, timeMs: number, reducedMotion: boolean): boolean {
    const { game } = this.session
    if (game.id !== this.currentId) {
      this.reset()
      this.currentId = game.id
    }
    if (this.playback) {
      this.playback.draw(view, timeMs, reducedMotion, this.modal.visible)
      return true
    }
    if (this.uncertain) {
      view.block()
      view.button('检查竞技备份', 60, view.bottom - 80, view.width - 120, 52, () => this.available())
      return true
    }
    const ticket = this.entry?.ticket
    if (ticket?.kind === 'rescue' && this.session.phase === 'result') {
      drawRescue(view, this.session, this.modal, reducedMotion ? 0 : timeMs, {
        retry: () => this.lobby.startRescue(ticket),
        leave: () => this.leave(),
      })
      return true
    }
    if (ticket && ticket.kind !== 'rescue' && !this.finals && this.lobby.readyForFinals(ticket)) {
      this.finals = this.screen()
      this.finals.confirm(game, ticket, this.fresh)
    }
    if (!this.finals) return false
    this.finals.draw(view, timeMs, reducedMotion)
    return true
  }

  private screen(): Finals {
    return new Finals(this.modal, this.audio, {
      leave: () => this.leave(),
      rematch: key => {
        if (key) return this.lobby.lookup(key)
        const ticket = this.entry?.ticket
        if (ticket?.kind === 'daily') this.lobby.retryDaily(ticket.config)
      },
      menu: () => this.menu(),
    })
  }

  private watch(result: DuelResult | VictoryResult, done: () => void, skipLabel?: string): void {
    this.modal.close()
    this.finals?.pause()
    this.playback = new DuelPlayback(result, () => {
      this.playback = undefined
      done()
    }, skipLabel)
  }

  private reset(entry?: Entry): void {
    this.shareName.cancel()
    this.lobby.cancel()
    this.playback = undefined
    this.finals = undefined
    this.fresh = false
    this.uncertain = false
    this.entry = entry
    if (!entry) this.resumeOriginal = undefined
    const kind = entry?.ticket.kind
    this.session.duelRunId = kind === 'blind' || kind === 'arena' ? entry?.runId : undefined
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
