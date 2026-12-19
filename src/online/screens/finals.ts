import type { AudioBus } from '../../audio/index.js'
import { settle, type Game } from '../../game/rules.js'
import { track } from '../../ops/index.js'
import { reportLines } from '../../ui/battle/index.js'
import type { View } from '../../ui/kit.js'
import type { Modal } from '../../ui/modal.js'
import { call } from '../client.js'
import { drawDuel } from '../duel.js'
import type { Ticket } from '../platform/backup.js'
import type { DailyResult, DuelResult } from '../protocol.js'
import { outcome, roster, scoreLine, verdict } from './labels.js'
import { showStandings } from './standings.js'

type Result = DailyResult | DuelResult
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
    return result
  }
  const completed = settle(game, '十只分配完成，等待云端对战')
  const result = await call<'submitDuel'>({ action: 'submitDuel', game: completed })
  if (result.runId !== game.id || result.challengeId !== ticket.id || result.kind !== ticket.kind ||
    (ticket.kind === 'arena' && result.revision !== ticket.revision)) {
    throw new Error('返回的对战记录与本局不一致。')
  }
  return result
}

export class Finals {
  private result?: Result
  private error = ''
  private playing = false
  private previous = 0
  private elapsed = 0
  private speed = 1
  private announce = false

  constructor(
    private readonly modal: Modal,
    private readonly audio: AudioBus,
    private readonly controls: Controls,
  ) {}

  confirm(game: Game, ticket: Ticket, fresh: boolean): void {
    this.error = ''
    void submit(game, ticket).then(result => {
      this.result = result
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
      this.error = error instanceof Error ? error.message : '云端暂未确认，请重试。'
    })
    this.retry = () => this.confirm(game, ticket, fresh)
  }

  private retry?: () => void

  replay(result: DuelResult): void {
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
      this.audio.play(result.result === '胜利' ? 'win' : 'lose')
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

  draw(view: View, now: number, reduced: boolean): void {
    const { result, controls } = this
    view.block()
    if (result && 'battle' in result && this.playing) {
      this.playback(view, result, now, reduced)
      return
    }
    const center = view.width / 2
    const middle = (view.top + 52 + view.bottom) / 2
    view.panel(16, middle - 190, view.width - 32, 380, undefined, 22)
    if (!result) {
      view.text(this.error ? '尚未确认' : '正在等待云端确认', center, middle - 116, 22)
      view.text(this.error || '已锁定本局选择', center, middle - 52, 16, undefined, 292)
      if (this.error && this.retry) view.button('重试本局', 40, middle + 14, 280, 46, this.retry)
      view.button('更多选项', 40, middle + 80, 280, 46, controls.menu, '#fff2c6')
      return
    }
    const duel = 'battle' in result
    const title = duel ? verdict(result) : result.cleared ? '每日通关' : '未通关，不排名'
    view.text(title, center, middle - 146, 27)
    view.text(duel ? outcome(result) : `归属 ${result.board.date} 榜单`, center, middle - 100, 18)
    view.text(duel ? `攻方：${result.battle.fact}` : scoreLine(result.score), center, middle - 59, 16, undefined, 288)
    if (duel) {
      const defending = result.role === 'defender'
      view.button('回放', 36, middle - 12, 136, 46, () => this.play())
      view.button('双方战报', 188, middle - 12, 136, 46, () => this.modal.show('双方战报', [
        `攻方${defending ? '' : '（我）'}：${roster(result.team)}`,
        `守方${defending ? '（我）' : ''}：${roster(result.opponent)}`,
        '以下伤害排行与日志结论按攻方视角记录。', ...reportLines(result.battle),
      ]))
    } else {
      view.button('查看当日榜单', 36, middle - 12, 288, 46, () => showStandings(this.modal, result.board))
    }
    const again = duel && result.outcome === 'stale' ? '挑战新擂主' : duel ? '再战' : '再试今日题'
    if (duel && (result.role === 'defender' || result.outcome === 'captured')) {
      view.text(result.role === 'defender' ? '我方为守方，位于战场上方' : '我方已接擂', center, middle + 71, 16)
    } else {
      view.button(again, 36, middle + 48, 288, 46, () => controls.rematch(duel ? result.challengeId : undefined))
    }
    view.button('返回', 36, middle + 110, 136, 46, controls.leave, '#fff2c6')
    view.button('竞技菜单', 188, middle + 110, 136, 46, controls.menu, '#fff2c6')
  }
}
