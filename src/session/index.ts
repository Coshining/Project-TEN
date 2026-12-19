import type { AudioBus } from '../audio/index.js'
import { simulate, type Battle } from '../combat/index.js'
import { generate } from '../game/growth.js'
import type { Stage } from '../game/model.js'
import { reports, restoreGame } from '../game/replay.js'
import { allocate, begin, settle, type Game, type Run } from '../game/rules.js'
import { Playback } from '../ui/battle/index.js'
import type { View } from '../ui/kit.js'
import type { Modal } from '../ui/modal.js'
import { growthFeedback, paintFeedback, type Feedback } from './feedback.js'
import { load, save } from './storage.js'

type Phase = Game['phase'] | 'feedback' | 'trial'
type Report = { stage: Stage; battle: Battle }

let sequence = 0

export function reserveRunId(): string {
  return `${Date.now()}-${++sequence}-${Math.random().toString(36).slice(2)}`
}

function newGame(seed: number, start: Run['start'], id = reserveRunId()): Game {
  return begin({ id, startedAt: Date.now(), seed, start })
}

function differentSeed(game: Game): number {
  let seed = 2 + Math.floor(Math.random() * 0xfffffffe)
  while (seed === game.seed || generate(seed).every((kind, index) => kind === game.deck[index])) {
    seed = seed === 0xffffffff ? 2 : seed + 1
  }
  return seed
}

export class Session {
  game: Game
  history: Report[]
  onCommit?: (game: Game) => void
  duelRunId?: string

  private feedback?: Feedback
  private pausedAt?: number
  private playback?: Playback
  private trial = false
  private lockedUntil = 0
  private failedSave = false

  constructor(private readonly audio: AudioBus, private readonly modal: Modal) {
    const stored = load()
    this.game = stored.game ?? newGame(1, '开局')
    this.history = stored.game ? reports(stored.game) : []
    if (!stored.game) this.commit(stored.warning)
  }

  get phase(): Phase {
    if (this.feedback) return 'feedback'
    if (this.trial) return 'trial'
    return this.game.phase
  }

  pause(): void {
    this.playback?.pause()
    if (this.feedback) this.pausedAt ??= Date.now()
  }

  suspend(): () => void {
    this.pause()
    const { game, history, feedback, pausedAt, playback, trial } = this
    return () => {
      this.modal.close()
      this.game = game
      this.history = history
      this.feedback = feedback
      this.pausedAt = pausedAt
      this.playback = playback
      this.trial = trial
      this.lockedUntil = 0
      this.persist()
    }
  }

  assign(target: number): void {
    if (this.phase !== 'box' && this.phase !== 'draft') return
    if (this.modal.visible || Date.now() < this.lockedUntil) return
    const before = this.game
    const next = allocate(before, before.count, target)
    if (next === before) return
    const feedback = growthFeedback(before, next)
    this.game = next
    this.feedback = feedback
    this.commit()
    if (this.feedback === feedback) this.audio.play(feedback.cue)
  }

  restart(same: boolean): void {
    const game = same
      ? newGame(this.game.seed, '原班再试')
      : newGame(differentSeed(this.game), '换十只')
    this.replace(game)
    this.commit()
  }

  startSeed(seed: number, runId?: string): void {
    if (!Number.isInteger(seed) || seed < 1 || seed > 0xffffffff) {
      this.modal.show('无法开始挑战', ['题目种子无效，当前对局未更改。'])
      return
    }
    this.replace(newGame(seed, '原班再试', runId))
    this.commit()
  }

  resume(game: Game): boolean {
    const restored = restoreGame(game)
    if (!restored) {
      this.modal.show('无法恢复进度', ['存档损坏或版本不一致，已保留当前对局。'])
      return false
    }
    this.replace(restored)
    this.persist()
    return true
  }

  continueDraft(): void {
    if (!this.trial) return
    this.trial = false
    this.modal.close()
  }

  drawFeedback(view: View, timeMs: number): void {
    const feedback = this.feedback
    if (!feedback) return
    if (this.pausedAt !== undefined) {
      feedback.startedAt += Math.max(0, timeMs - this.pausedAt)
      this.pausedAt = undefined
    }
    view.block()
    const elapsed = Math.max(0, timeMs - feedback.startedAt)
    paintFeedback(view, feedback, elapsed)
    if (elapsed >= feedback.duration) {
      this.feedback = undefined
      return
    }
    view.hit(0, 0, view.width, view.height, () => {
      if (this.feedback !== feedback || this.modal.visible) return
      this.feedback = undefined
      this.lockedUntil = Date.now() + 220
    })
  }

  drawBattle(view: View, timeMs: number, reducedMotion: boolean): void {
    if (this.phase !== 'battle') return
    const game = this.game
    const stage = game.count
    if (stage === 10 && game.id === this.duelRunId) return
    if (stage !== 3 && stage !== 6 && stage !== 10) return
    if (!this.playback) {
      const report: Report = { stage, battle: simulate(game.team, stage, game.seed) }
      this.playback = new Playback(game, report.battle, this.audio, () => {
        if (this.game === game && this.phase === 'battle') this.finish(report)
      })
    }
    this.playback.draw(view, timeMs, reducedMotion)
    if (timeMs < this.lockedUntil) view.block()
  }

  private finish(report: Report): void {
    const { battle } = report
    const next = settle(this.game, `${battle.result} · ${battle.fact}`)
    if (next === this.game) return
    this.playback = undefined
    this.game = next
    this.history.push(report)
    this.trial = next.phase === 'draft'
    this.commit()
    if (this.game === next) this.audio.play(battle.result === '胜利' ? 'win' : 'lose')
  }

  private replace(game: Game): void {
    this.modal.close()
    this.feedback = undefined
    this.pausedAt = undefined
    this.playback = undefined
    this.trial = false
    this.lockedUntil = 0
    this.game = game
    this.history = reports(game)
  }

  private persist(warning?: string): void {
    const lines = warning ? [warning] : []
    const saved = save(this.game)
    if (!saved && (!this.failedSave || warning)) {
      lines.push('本地保存失败。仍可继续游玩，但退出后可能丢失进度。')
    }
    this.failedSave = !saved
    if (lines.length) this.modal.show('对局存档提示', lines)
  }

  private commit(warning?: string): void {
    this.persist(warning)
    try {
      this.onCommit?.(this.game)
    } catch {
      const progress = this.failedSave ? '本地保存也未成功，退出后可能丢失进度。' : '本地进度已保存。'
      this.modal.show('对局提交失败', [progress, '可继续本局游戏。'])
    }
  }
}
