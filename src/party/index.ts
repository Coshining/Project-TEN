import type { AudioBus } from '../audio/index.js'
import type { PartyEntry } from '../collection/protocol.js'
import type { Battle } from '../combat/types.js'
import { Playback, reportLines } from '../ui/battle/index.js'
import { showEnemyProfile } from '../ui/draft/profile.js'
import type { View } from '../ui/kit.js'
import type { Modal } from '../ui/modal.js'
import { challenge, createRound, deal, lion, playbackInput, type Round } from './round.js'
import { draft, settlement } from './screen.js'

type State =
  | { phase: 'draft'; round: Round; readyAt: number }
  | { phase: 'battle'; playback: Playback }
  | { phase: 'result'; round: Round; battle: Battle }

export class Party {
  private state?: State

  constructor(private readonly audio: AudioBus, private readonly modal: Modal) {}

  get phase(): State['phase'] | undefined {
    return this.state?.phase
  }

  pause(): void {
    if (this.state?.phase === 'battle') this.state.playback.pause()
  }

  start(entry: PartyEntry): void {
    if (this.state) return
    this.state = { phase: 'draft', round: createRound(entry), readyAt: 0 }
    this.modal.show('开始狂欢前请留意', [
      '这是额外五只的独立娱乐局，不计正式成绩与排名。',
      '进度只在本次运行中保留；关闭游戏或进程被回收后，已分配的额外五只不会保留。',
    ], [{ label: '进入狂欢', run: () => this.modal.close() }])
  }

  private readonly exit = (): void => {
    this.state = undefined
    this.modal.close()
    this.audio.scene('draft')
  }

  readonly confirmExit = (): void => {
    this.modal.show('退出狂欢？', [
      '退出后不能继续这次狂欢；关闭游戏或进程被回收，也不会保留已分配的额外五只。',
      '原来的十只阵容与通关成绩都会保留。',
    ], [{ label: '确认退出', run: this.exit }])
  }

  private readonly inspect = (): void => {
    showEnemyProfile(this.modal, lion, [
      '十五只狂欢的隐藏首领，最后一只分配后自动开战。',
      '点队员融合，点「加入队伍」单独上场。狂欢不计入排名与正式战绩。',
    ])
  }

  private fight(round: Round): void {
    const battle = challenge(round)
    const playback = new Playback(playbackInput(round), battle, this.audio, () => {
      if (this.state?.phase !== 'battle' || this.state.playback !== playback) return
      this.state = { phase: 'result', round, battle }
      this.audio.scene('draft')
      if (battle.result !== '平局') this.audio.play(battle.result === '胜利' ? 'win' : 'lose')
    })
    this.state = { phase: 'battle', playback }
    this.audio.scene('boss')
  }

  private assign(round: Round, target: number, timeMs: number): void {
    const current = this.state
    if (current?.phase !== 'draft' || current.round !== round || timeMs < current.readyAt || this.modal.visible) return
    const next = deal(round, target)
    if (next === round) return
    const evolved = next.team.some((member, index) => member.form && !round.team[index]?.form)
    this.audio.play(evolved ? 'evolve' : target ? 'fuse' : 'join')
    if (next.extras.length) this.state = { phase: 'draft', round: next, readyAt: timeMs + 240 }
    else this.fight(next)
  }

  draw(view: View, timeMs: number, reducedMotion: boolean): boolean {
    if (!this.state) return false
    view.overlay()
    if (this.state.phase === 'battle') {
      this.audio.scene('boss')
      this.state.playback.draw(view, timeMs, reducedMotion)
    }
    const current = this.state
    if (current.phase === 'draft') {
      draft(view, this.modal, current.round, {
        assign: target => this.assign(current.round, target, timeMs),
        inspect: this.inspect,
        quit: this.confirmExit,
      })
    } else if (current.phase === 'result') {
      const report = () => this.modal.show('狂欢战报', reportLines(current.battle))
      settlement(view, current.round, current.battle, reducedMotion ? 0 : timeMs, report, this.exit)
    }
    return true
  }
}
