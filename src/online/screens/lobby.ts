import { version, type Game } from '../../game/rules.js'
import { reserveRunId, type Session } from '../../session/index.js'
import type { Modal } from '../../ui/modal.js'
import { call, enabled } from '../client.js'
import type { Ticket } from '../platform/backup.js'
import type { CloudProgress } from '../platform/sync.js'
import { pasteCode } from '../platform/wechat.js'
import type { Challenge, ChallengeKind, DailyConfig, DuelResult, Match } from '../protocol.js'
import { blindTitle, cardLines, outcome, verdict } from './labels.js'
import { showCodeEntry } from './code-entry.js'
import { showInvitation } from './invitation.js'
import { showStandings } from './standings.js'

type Actions = { label: string; run: () => void }[]
type Navigation = {
  competitive: () => boolean
  start: (runId: string, ticket: Ticket) => void
  leave: () => void
  replay: (result: DuelResult) => void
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
    work: () => Promise<Value>, accept: (value: Value) => void, onError?: (message: string) => void,
    notice = '正在连接云端，关闭可取消等待。',
  ): void {
    const token = ++this.generation
    const runId = this.session.game.id
    this.waiting = true
    this.modal.show('同资源竞技', [notice])
    const active = this.modal.currentPage()
    const current = () => token === this.generation && runId === this.session.game.id && active()
    void work().then(value => {
      if (!current()) return
      this.waiting = false
      accept(value)
    }).catch(error => {
      if (!current()) return
      this.waiting = false
      const message = error instanceof Error ? error.message : '请检查网络后重试。'
      if (onError) return onError(message)
      this.modal.show('暂时无法完成', [message], [
        { label: '重试', run: () => this.request(work, accept) },
        { label: '普通新局', run: () => this.newRun() },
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

  show(ticket?: Ticket): void {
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
      { label: '每日十只', run: () => this.daily() },
      { label: '输入短码', run: () => this.inputCode(() => this.show(ticket)) },
      { label: '对战记录', run: () => this.records() },
    )
    if (!ticket) {
      if (game.phase === 'result') actions.push({ label: '好友约战', run: () => this.friends(game) })
      else lines.push('普通冒险结算后，可到对战大厅发起好友约战。')
      if (this.sync.warning) lines.push(`进度尚未同步：${this.sync.warning}`)
      actions.push({ label: '云存档', run: () => this.cloud(game) })
    }
    this.modal.show('同资源竞技', lines, actions)
  }

  friends(original: Game): void {
    this.cancel()
    const actions: Actions = [
      { label: '输入短码', run: () => this.inputCode(() => this.friends(original)) },
    ]
    const lines = [
      `${blindTitle}：同样十只，组完队再揭晓。`,
      '公开攻擂：先看擂主阵容，再组队。',
      '榜单挑战：用自己的通关队伍直接打。',
    ]
    if (original.phase === 'result') {
      actions.push(
        { label: blindTitle, run: () => this.create('blind', original) },
        { label: '开设擂台', run: () => this.create('arena', original) },
      )
    } else lines.push('普通冒险结算后可发起约战，现在可输入短码应战。')
    this.modal.show('好友约战', lines, actions)
  }

  private inputCode(back: () => void, initial = '', error?: string): void {
    this.cancel()
    showCodeEntry(this.modal, {
      initial, error, back, paste: pasteCode,
      submit: code => this.lookup(code, message => this.inputCode(back, code, message)),
    })
  }

  records(): void {
    this.request(() => call<'history'>({ action: 'history' }), rows => this.history(rows, 0))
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
    const publish = direct && kind === 'arena'
    this.request(async () => {
      await this.sync.push(game)
      if (publish) return call<'create'>({ action: 'create', kind, game, publish: true })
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
      const hint = publish ? '本局结算已保留。请到对战大厅查看是否已上榜。' : '本局结算已保留。'
      this.modal.show('暂未确认邀请', [message, hint], [
        { label: '重试', run: () => this.create(kind, game, direct) },
      ])
    }, publish ? '正在发布通关队伍并生成邀请。关闭只停止等待，不会撤回上榜请求。' : undefined)
  }

  daily(): void {
    this.request(() => call<'daily'>({ action: 'daily' }), config => {
      compatible(config)
      this.modal.show('每日十只', [config.date, config.rule, '北京时间零点换题，成绩归属开局日。'], [
        { label: '参加今日题', run: () => this.offer({ kind: 'daily', config }) },
        { label: '今日榜单', run: () => this.request(
          () => call<'ranking'>({ action: 'ranking', date: config.date }),
          board => showStandings(this.modal, board),
        ) },
      ])
    })
  }

  lookup(key: string, onError?: (message: string) => void): void {
    if (!enabled) return this.show()
    this.request(() => call<'lookup'>({ action: 'lookup', key }), card => {
      compatible(card)
      if (card.kind === 'rescue' && !this.navigation.competitive()) return this.startRescue(card)
      this.offer(card)
    }, onError)
  }

  private offer(ticket: Ticket): void {
    const title = { daily: '每日十只', blind: blindTitle, arena: '公开攻擂', rescue: '好友破局' }[ticket.kind]
    const lines = ticket.kind === 'daily' ? [ticket.config.date] : cardLines(ticket)
    lines.push('将保留普通冒险。进入后会替换当前竞技进度。')
    this.modal.show(title, lines, [
      { label: '继续当前局', run: this.navigation.resume },
      { label: '进入挑战', run: () => this.bind(ticket) },
    ])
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

  private history(rows: Match[], index: number): void {
    const row = rows[index]
    if (!row) return this.modal.show('对战记录', ['尚无已确认的对战。'])
    const actions: Actions = [
      { label: '查看回放', run: () => this.request(
        () => call<'replay'>({ action: 'replay', runId: row.runId }), result => {
          if (result.runId !== row.runId) throw new Error('回放不属于所选对局。')
          this.navigation.replay(result)
        },
      ) },
    ]
    if (row.role !== 'defender' && row.outcome !== 'captured') {
      actions.push({ label: '再战', run: () => this.lookup(row.challengeId) })
    }
    if (index > 0) actions.push({ label: '上一场', run: () => this.history(rows, index - 1) })
    if (index + 1 < rows.length) actions.push({ label: '下一场', run: () => this.history(rows, index + 1) })
    this.modal.show(`对战记录 ${index + 1}/${rows.length}`, [
      `${verdict(row)} · ${outcome(row)}`, new Date(row.settledAt).toLocaleString(),
    ], actions)
  }
}
