import { version, type Game } from '../../game/rules.js'
import { cleared } from '../../collection/state.js'
import { reserveRunId, type Session } from '../../session/index.js'
import type { Modal } from '../../ui/modal.js'
import { call, enabled } from '../client.js'
import type { Ticket } from '../platform/backup.js'
import type { CloudProgress } from '../platform/sync.js'
import { pasteCode } from '../platform/wechat.js'
import type { Challenge, ChallengeKind, DailyConfig, DuelResult, Match } from '../protocol.js'
import { showFriends, showOffer } from '../share/cards.js'
import { cardLines } from './labels.js'
import { showCodeEntry } from './code-entry.js'
import { fetchReport, showRecords, showReport } from './history.js'
import { showInvitation } from './invitation.js'
import { showDaily } from './standings.js'
import { beginCloudWait, type CloudWait } from '../wait.js'

type Actions = { label: string; run: () => void }[]
type Navigation = {
  competitive: () => boolean
  ticket: () => Ticket | undefined
  start: (runId: string, ticket: Ticket) => void
  leave: () => void
  replay: (result: DuelResult, back: () => void) => void
  restore: (game: Game) => void
  resume: () => void
  restart: () => void
}

function compatible(config: Challenge | DailyConfig): void {
  if (config.version !== version) throw new Error('规则版本不兼容，请更新游戏。')
  if (!Number.isInteger(config.seed) || config.seed < 1 || config.seed > 0xffffffff) {
    throw new Error('云端题目无效，未更改当前对局。')
  }
}

export class Lobby {
  private generation = 0
  private waiting = false

  constructor(
    private readonly session: Session,
    private readonly modal: Modal,
    private readonly sync: CloudProgress,
    private readonly navigation: Navigation,
  ) {}

  cancel(): void {
    this.generation++
    this.waiting = false
  }

  checkClosed(): void {
    if (this.waiting && !this.modal.visible) this.cancel()
  }

  private request<Value>(
    work: (current?: () => boolean) => Promise<Value>, accept: (value: Value) => void, onError?: (message: string) => void,
    notice = '正在连接云端，关闭可取消等待。', actions: Actions = [],
  ): void {
    const token = ++this.generation
    const runId = this.session.game.id
    this.waiting = true
    let active: () => boolean
    let wait: CloudWait
    const showWaiting = (lines: string[], buttons: Actions) => {
      this.modal.show('正在连接', lines, buttons)
      active = this.modal.currentPage()
    }
    const cancel = { label: '取消等待', run: () => {
      wait.cancel()
    } }
    const cancelToLobby = () => {
      if (token !== this.generation) return
      this.cancel()
      this.show(this.navigation.ticket())
    }
    showWaiting([notice], [cancel, ...actions])
    const current = () => token === this.generation && runId === this.session.game.id && active()
    wait = beginCloudWait({
      current,
      onSlow: () => showWaiting([notice, '仍在连接，请稍候…'], [cancel, ...actions]),
      onLong: () => showWaiting(['连接时间较长，云端可能尚未确认。'], [
        { label: '重试', run: () => this.request(work, accept, onError, notice, actions) },
        { label: '返回大厅', run: cancelToLobby },
      ]),
      onCancel: cancelToLobby,
    })
    void work(current).then(value => {
      if (!current()) return
      wait.finish()
      this.waiting = false
      accept(value)
    }).catch(error => {
      if (!current()) return
      wait.finish()
      this.waiting = false
      const message = error instanceof Error ? error.message : '请检查网络后重试。'
      if (onError) return onError(message)
      this.modal.show('暂时无法完成', [message], [
        { label: '重试', run: () => this.request(work, accept, onError, notice, actions) },
        { label: '返回大厅', run: cancelToLobby },
      ])
    })
  }

  private newRun(): void {
    this.modal.show('普通新局', ['将替换普通冒险进度，并退出当前竞技局。'], [
      { label: '确认换十只', run: this.navigation.restart },
    ])
  }

  readyForFinals(ticket: Ticket): boolean {
    const { game, phase } = this.session
    const duel = ticket.kind === 'blind' || ticket.kind === 'arena'
    return game.count === 10 && phase === (duel ? 'battle' : 'result')
  }

  private returnToOriginal(ticket: Ticket): void {
    if (this.readyForFinals(ticket)) return this.navigation.leave()
    this.modal.show('退出挑战，返回原局？', [
      `挑战进度：${this.session.game.count}/10`,
      '退出后无法继续本次挑战。普通冒险进度已保留，将恢复到挑战前。',
    ], [
      { label: '继续挑战', run: this.navigation.resume },
      { label: '确认返回', run: this.navigation.leave },
    ])
  }

  show(ticket = this.navigation.ticket()): void {
    this.cancel()
    const actions: Actions = []
    if (ticket) actions.push({ label: '返回原局', run: () => this.returnToOriginal(ticket) })
    if (!enabled) {
      actions.push({ label: '普通新局', run: () => this.newRun() })
      this.modal.show('云服务未启用', ['无法确认挑战或成绩。可继续普通冒险。'], actions)
      return
    }
    const lines = ticket
      ? ticket.kind === 'daily' ? [ticket.config.date, ticket.config.rule] : cardLines(ticket)
      : ['收到好友邀请？输入短码即可查看。']
    const game = this.session.game
    actions.push(
      { label: '输入短码', run: () => this.inputCode(() => this.show(ticket)) },
      { label: '对战记录', run: () => this.records() },
    )
    if (!ticket) {
      if (game.phase === 'result') actions.push({ label: '发起好友挑战', run: () => this.friends(game) })
      else lines.push('普通冒险结算后，可到挑战大厅发起好友挑战。')
      if (this.sync.warning) lines.push(`进度尚未同步：${this.sync.warning}`)
      actions.push({ label: '云存档', run: () => this.cloud(game) })
    }
    this.modal.show('更多', lines, actions)
  }

  friends(original: Game): void {
    this.cancel()
    const finished = original.phase === 'result'
    const passed = cleared(original)
    showFriends(this.modal, () => this.inputCode(() => this.friends(original)),
      finished && passed ? () => this.create('blind', original) : undefined,
      finished && passed ? () => this.create('arena', original) : undefined,
      finished && !passed ? () => this.create('rescue', original) : undefined)
  }

  private inputCode(back: () => void, initial = '', error?: string): void {
    this.cancel()
    showCodeEntry(this.modal, {
      initial, error, back, paste: pasteCode,
      submit: code => this.lookup(code, message => this.inputCode(back, code, message)),
    })
  }

  records(): void {
    this.request(() => call<'history'>({ action: 'history' }), rows => {
      showRecords(this.modal, rows, (match, back) => this.report(match, back))
    })
  }

  private report(match: Match, back: () => void): void {
    const returnToList = { label: '返回记录', run: () => {
      this.cancel()
      back()
    } }
    this.request(() => fetchReport(match), result => {
      showReport(this.modal, result, back, this.navigation.replay)
    }, message => {
      this.modal.show('暂时无法查看战报', [message], [
        { label: '重试', run: () => this.report(match, back) }, returnToList,
      ])
    }, '正在读取云端战报…', [returnToList])
  }

  private cloud(game: Game): void {
    this.modal.show('普通冒险云存档', [`当前进度：${game.count} / 10`], [
      { label: '上传本局', run: () => this.request(() => this.sync.push(game), () => {
        this.modal.show('上传成功', ['云端已确认当前进度。'])
      }) },
      { label: '查看云端', run: () => this.request(() => this.sync.latest(), saved => {
        const progress = saved.game
        this.modal.show('恢复云存档', [
          `云端进度：${progress.count} / 10`, `保存时间：${new Date(saved.savedAt).toLocaleString()}`,
          '恢复会替换当前普通冒险。',
        ], [{ label: '确认恢复', run: () => this.navigation.restore(progress) }])
      }) },
    ])
  }

  shareResult(game: Game, kind: 'arena' | 'rescue'): void {
    if (this.waiting && this.modal.visible) return
    if (!enabled) return this.modal.show('暂时无法分享', ['微信云服务未启用，本局结算已保留。'])
    this.create(kind, game, true)
  }

  private create(kind: ChallengeKind, game: Game, direct = false): void {
    this.request(async (current = () => true) => {
      await this.sync.push(game)
      if (!current || !current()) throw new Error('请求已取消。')
      return call<'create'>({ action: 'create', kind, game })
    }, card => {
      compatible(card)
      if (card.kind !== kind || card.seed !== game.seed || !card.id || !/^[0-9A-F]{8}$/i.test(card.code)) {
        throw new Error('邀请信息与本局不符，请重试。')
      }
      const token = ++this.generation
      this.waiting = true
      showInvitation(this.modal, card, game.id, direct, () => this.generation === token)
    }, message => {
      this.modal.show('暂未确认邀请', [message, '本局结算已保留。'], [
        { label: '重试', run: () => this.create(kind, game, direct) },
      ])
    }, '正在生成挑战短码和邀请卡…')
  }

  daily(): void {
    this.request(() => call<'daily'>({ action: 'daily' }), config => {
      compatible(config)
      showDaily(this.modal, config, () => {
        const start = () => this.bind({ kind: 'daily', config })
        if (!this.navigation.competitive() || this.session.phase === 'result') return start()
        this.modal.show('替换当前挑战？', ['本次挑战进度将被替换，普通冒险仍会保留。'], [
          { label: '继续当前局', run: this.navigation.resume }, { label: '进入今日题', run: start },
        ])
      })
    })
  }

  retryDaily(config: DailyConfig): void {
    this.bind({ kind: 'daily', config })
  }

  lookup(key: string, onError?: (message: string) => void): void {
    if (!enabled) return this.show()
    this.request(() => call<'lookup'>({ action: 'lookup', key }), card => {
      compatible(card)
      showOffer(this.modal, card, this.navigation.resume, () => this.bind(card), this.navigation.competitive())
    }, onError)
  }

  startRescue(ticket: Extract<Challenge, { kind: 'rescue' }>): void {
    try {
      this.navigation.start(`rescue-${reserveRunId()}`, ticket)
    } catch {
      this.modal.show('无法开始破局', ['未能备份原局，请检查本地存储后重试。'], [
        { label: '重试', run: () => this.startRescue(ticket) },
      ])
    }
  }

  private bind(ticket: Ticket): void {
    if (ticket.kind === 'rescue') return this.startRescue(ticket)
    const runId = reserveRunId()
    this.request(async (): Promise<Ticket> => {
      if (ticket.kind === 'daily') {
        const config = await call<'enroll'>({ action: 'enroll', runId, date: ticket.config.date })
        compatible(config)
        if (config.date !== ticket.config.date || config.seed !== ticket.config.seed || config.rule !== ticket.config.rule) {
          throw new Error('题目已更新，请重新获取。')
        }
        return { kind: 'daily', config }
      }
      const revision = ticket.kind === 'arena' ? ticket.revision : undefined
      const card = await call<'start'>({ action: 'start', runId, key: ticket.id, revision })
      compatible(card)
      if (card.id !== ticket.id || card.seed !== ticket.seed || card.kind !== ticket.kind ||
        (card.kind === 'arena' && card.revision !== revision)) throw new Error('挑战已更新，请重新进入。')
      return card
    }, bound => this.navigation.start(runId, bound))
  }
}
