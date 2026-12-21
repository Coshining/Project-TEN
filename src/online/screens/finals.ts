import type { AudioBus } from '../../audio/index.js'
import { simulate, type Battle } from '../../combat/index.js'
import { settle, type Game } from '../../game/rules.js'
import { track } from '../../ops/index.js'
import { reportLines } from '../../ui/battle/index.js'
import { drawResultBanner } from '../../ui/end/team.js'
import type { View } from '../../ui/kit.js'
import type { Modal } from '../../ui/modal.js'
import { call } from '../client.js'
import { drawDuel } from '../duel.js'
import type { Ticket } from '../platform/backup.js'
import type { DailyResult, DuelResult } from '../protocol.js'
import { beginCloudWait, type CloudWait } from '../wait.js'
import { outcome, roster, scoreLine } from './labels.js'
import { showStandings } from './standings.js'

type DailyFinish = DailyResult & { verdict: Battle['result'] }
type Result = DailyFinish | DuelResult
type Action = { label: string; run: () => void }
type Summary = { title: string; won: boolean | null; context: string; detail: string; best?: string; tip: string }
type Controls = {
  leave: () => void
  rematch: (key?: string) => void
  menu: () => void
}

async function submit(game: Game, ticket: Ticket): Promise<Result> {
  if (ticket.kind === 'daily') {
    const result = await call<'submitDaily'>({ action: 'submitDaily', game })
    if (result.board.date !== ticket.config.date || result.board.version !== game.version) {
      throw new Error('榜单日期或版本与报名题目不一致。')
    }
    const verdict = result.cleared ? '胜利' : simulate(game.team, 10, game.seed).result
    return { ...result, verdict }
  }
  const completed = settle(game, '十只分配完成，等待云端对战')
  const result = await call<'submitDuel'>({ action: 'submitDuel', game: completed })
  if (result.runId !== game.id || result.challengeId !== ticket.id || result.kind !== ticket.kind ||
    (ticket.kind === 'arena' && result.revision !== ticket.revision)) {
    throw new Error('返回的对战记录与本局不一致。')
  }
  return result
}

const progressText = {
  improved: '刷新个人最佳',
  tied: '追平个人最佳',
  kept: '未超个人最佳',
}

function dailySummary(result: DailyFinish): Summary {
  const { cleared, verdict, board, progress } = result
  const draw = !cleared && verdict === '平局'
  const timeout = !cleared && verdict === '未通关'
  const best = board.best ?? board.leaders.find(entry => entry.mine)
  const status = !cleared ? '本局不排名' : progress ? progressText[progress] : ''
  const rank = best?.rank ? `个人最佳排名 · 第 ${best.rank} 名` : '查看榜单，对比通关用时'
  return {
    title: cleared ? '每日通关！' : draw ? '每日平局' : timeout ? '挑战超时' : '挑战失败',
    won: draw ? null : cleared,
    context: `${board.date} · 已提交${status ? ` · ${status}` : ''}`,
    detail: `本局成绩　${scoreLine(result.score)}`,
    best: `个人最佳　${best ? scoreLine(best) : cleared ? '暂无数据' : '尚未通关'}`,
    tip: cleared ? rank : timeout ? '再试时，把一次融合留给主攻队员' : '再试时，先给前排融合一次提升生命',
  }
}

function playerWon(result: DuelResult): boolean | null {
  if (result.result === '平局') return null
  if (result.result === '未通关') return false
  return (result.result === '胜利') === (result.role === 'attacker')
}

function duelSummary(result: DuelResult): Summary {
  const won = playerWon(result)
  const { frames, limit } = result.battle
  const final = frames[frames.length - 1]
  const defending = result.role === 'defender'
  const leaderboard = result.leaderboard === true
  const timeout = won === null && final.time >= limit && final.units.some(unit => unit.hp > 0)
  const title = leaderboard
    ? won === null ? '榜单挑战平局' : won ? '榜单挑战胜利！' : '榜单挑战失败'
    : result.kind === 'blind'
      ? won === null ? '同题盲战平局' : won ? '同题盲战胜利！' : '同题盲战失败'
      : won === null ? (timeout ? '好友攻擂超时平局' : '好友攻擂平局')
        : won ? '好友攻擂成功！' : '好友攻擂失败'
  const side = defending ? '守方 · 上方' : '攻方 · 下方'
  const detail = `我方为${side} · ${final.time} 秒`
  const advice = timeout ? '回放看看哪些队员撑到了最后' : '回放看看前排何时倒下，再调整融合顺序'
  return {
    title, won, detail,
    context: result.outcome === 'stale' ? '擂主已更换，本场仅记入历史' : outcome(result),
    tip: leaderboard
      ? '榜单挑战只记入战绩，不会接管擂台'
      : won ? (defending ? '回放看看你的队伍如何守住阵线' : `我方：${result.battle.fact}`) : advice,
  }
}

export class Finals {
  private result?: Result
  private error = ''
  private playing = false
  private previous = 0
  private elapsed = 0
  private speed = 1
  private announce = false
  private requestToken = 0
  private wait?: CloudWait
  private waitingNotice = ''

  constructor(
    private readonly modal: Modal,
    private readonly audio: AudioBus,
    private readonly controls: Controls,
  ) {}

  confirm(game: Game, ticket: Ticket, fresh: boolean): void {
    this.wait?.finish()
    const token = ++this.requestToken
    this.error = ''
    this.waitingNotice = ''
    this.result = undefined
    this.retry = () => this.confirm(game, ticket, fresh)
    let wait: CloudWait | undefined
    const current = () => token === this.requestToken && !this.result && (wait?.current() ?? true)
    wait = beginCloudWait({
      current,
      onSlow: () => {
        if (current()) this.waitingNotice = '仍在连接，请稍候…'
      },
      onLong: () => {
        if (!current()) return
        this.waitingNotice = '连接时间较长，云端可能尚未确认。'
        wait?.finish()
      },
      onCancel: () => this.cancelWaiting(),
    })
    this.wait = wait
    void submit(game, ticket).then(result => {
      if (!current()) return
      wait?.finish()
      if (this.wait !== wait) return
      this.wait = undefined
      this.result = result
      this.waitingNotice = ''
      if (ticket.kind === 'daily') {
        track('每日确认', game.id, ticket.kind)
      } else {
        track('挑战完成', game.id, ticket.kind)
        track('结算', game.id, ticket.kind)
      }
      if ('battle' in result && fresh) {
        this.announce = true
        this.play()
      }
    }).catch(error => {
      if (!current()) return
      wait?.finish()
      if (this.wait !== wait) return
      this.wait = undefined
      this.error = error instanceof Error ? error.message : '云端暂未确认，请重试。'
    })
  }

  private retry?: () => void

  private cancelWaiting(): void {
    this.wait?.finish()
    this.wait = undefined
    this.requestToken++
    this.retry = undefined
    this.error = ''
    this.waitingNotice = ''
    this.controls.leave()
  }

  replay(result: DuelResult): void {
    this.wait?.finish()
    this.wait = undefined
    this.requestToken++
    this.result = result
    this.play()
  }

  pause(): void {
    this.previous = 0
  }

  private play(): void {
    this.playing = true
    this.elapsed = this.previous = 0
    this.speed = 1
  }

  private finish(result: DuelResult): void {
    this.playing = false
    if (this.announce) {
      this.announce = false
      const won = playerWon(result)
      if (won !== null) this.audio.play(won ? 'win' : 'lose')
    }
  }

  private playback(view: View, result: DuelResult, now: number, reduced: boolean): void {
    const { frames } = result.battle
    const end = frames[frames.length - 1].time * 1000
    if (this.previous && !this.modal.visible) this.elapsed += Math.max(0, now - this.previous) * this.speed
    this.previous = now
    drawDuel(view, result, this.elapsed, reduced)
    const top = view.bottom - 56
    if (this.elapsed < end) {
      view.button(`倍速 ${this.speed}×`, 18, top, 122, 46, () => { this.speed = this.speed % 3 + 1 }, '#fff2c6')
    } else if (this.elapsed >= end + 800) {
      this.finish(result)
      return
    }
    view.button('跳过回放', 152, top, 190, 46, () => this.finish(result))
  }

  private actions(result: Result): { primary: Action; more: Action[] } {
    if (!('battle' in result)) {
      const standings = { label: '查看当日榜单', run: () => {
        showStandings(this.modal, result.board, board => {
          if (this.result === result) this.result = { ...result, board }
        })
      } }
      const retry = { label: '直接再试', run: () => this.controls.rematch() }
      return result.cleared ? { primary: standings, more: [retry] } : { primary: retry, more: [standings] }
    }
    const defending = result.role === 'defender'
    const replay = { label: '回放', run: () => {
      this.modal.close()
      this.play()
    } }
    const report = { label: '双方战报', run: () => this.modal.show('双方战报', [
      `攻方${defending ? '' : '（我）'}：${roster(result.team)}`,
      `守方${defending ? '（我）' : ''}：${roster(result.opponent)}`,
      `攻方：${result.battle.fact}`,
      '以下伤害排行与日志结论按攻方视角记录。', ...reportLines(result.battle),
    ]) }
    if (defending || result.outcome === 'captured') return { primary: replay, more: [report] }
    const label = result.leaderboard
      ? '再挑战此队'
      : result.outcome === 'stale' ? '挑战当前擂主' : '再战'
    const primary = { label, run: () => this.controls.rematch(result.challengeId) }
    return { primary, more: [replay, report] }
  }

  private settlement(view: View, result: Result, time: number): void {
    const summary = 'battle' in result ? duelSummary(result) : dailySummary(result)
    const { primary, more } = this.actions(result)
    const center = view.width / 2
    const start = view.top + 52
    const height = Math.min(484, view.bottom - start - 16)
    const top = (start + view.bottom - height) / 2
    const card = top + Math.max(90, height - 272)
    drawResultBanner(view, summary.title, summary.won, top, card, time)
    view.panel(16, card + 6, view.width - 32, 126, '#fff6dc', 22)
    if (summary.best) {
      view.text(summary.context, center, card + 27, 16, undefined, 300)
      view.text(summary.detail, center, card + 56, 16, '#70401e', 300)
      view.text(summary.best, center, card + 83, 16, '#246348', 300)
      view.text(summary.tip, center, card + 111, 14, '#815535', 300)
    } else {
      view.text(summary.context, center, card + 32, 18, undefined, 300)
      view.text(summary.detail, center, card + 67, 17, '#70401e', 300)
      view.text(summary.tip, center, card + 103, 15, '#246348', 300)
    }
    view.button(primary.label, 32, card + 148, 296, 56, primary.run)
    view.button('返回普通冒险', 32, card + 216, 142, 48, this.controls.leave, '#fff2c6')
    view.button('更多', 186, card + 216, 142, 48, () => {
      this.modal.show('更多选项', [summary.context], more)
    }, '#fff2c6')
  }

  draw(view: View, now: number, reduced: boolean): void {
    const { result, controls } = this
    view.overlay()
    if (result) {
      if ('battle' in result && this.playing) this.playback(view, result, now, reduced)
      else this.settlement(view, result, reduced ? 0 : now)
      return
    }
    const center = view.width / 2
    const middle = (view.top + 52 + view.bottom) / 2
    view.panel(16, middle - 190, view.width - 32, 380, undefined, 22)
    const expired = this.error.includes('过期')
    const delayed = this.waitingNotice.includes('时间较长')
    view.text(expired ? '挑战已过期' : this.error ? '尚未确认' : delayed ? '仍在连接' : '正在等待云端确认', center, middle - 116, 22)
    view.text(this.error || this.waitingNotice || '已锁定本局选择', center, middle - 52, 16, undefined, 292)
    if (expired) view.button('返回普通冒险', 40, middle + 14, 280, 46, controls.leave)
    else if (this.retry && (this.error || delayed)) {
      view.button('重试提交', 40, middle + 14, 132, 46, this.retry)
      view.button('取消等待', 188, middle + 14, 132, 46, this.cancelWaiting.bind(this), '#fff2c6')
    } else view.button('取消等待', 40, middle + 14, 280, 46, this.cancelWaiting.bind(this), '#fff2c6')
    view.button('更多选项', 40, middle + 80, 280, 46, controls.menu, '#fff2c6')
  }
}
