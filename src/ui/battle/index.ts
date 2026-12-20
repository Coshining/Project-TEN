import type { AudioBus } from '../../audio/index.js'
import type { Battle } from '../../combat/index.js'
import type { Game } from '../../game/rules.js'
import type { View } from '../kit.js'
import { battlefield, scoreboard } from './field.js'
import { stageName } from './reports.js'
import { sequence, type Scene } from './sequence.js'

export { reportLines, showHistory } from './reports.js'

export class Playback {
  private readonly scenes: Scene[]
  private readonly capacity: number
  private readonly stage: string
  private readonly limit: number
  private speed = 1
  private cursor = -1
  private elapsed = 0
  private previous?: number
  private finalAge?: number
  private finished = false

  constructor(
    game: Game, battle: Battle,
    private readonly audio: AudioBus, private readonly finish: () => void,
  ) {
    const { scenes, capacity } = sequence(battle, game.team)
    this.scenes = scenes
    this.capacity = capacity
    this.stage = stageName(game.count)
    this.limit = battle.limit
  }

  pause(): void {
    this.previous = undefined
  }

  private advance(now: number): void {
    const previous = this.previous ?? now
    this.previous = Math.max(previous, now)
    const delta = this.previous - previous
    if (this.finalAge !== undefined) {
      this.finalAge += delta
      return
    }
    this.elapsed += delta * this.speed
    while (this.cursor + 1 < this.scenes.length && this.scenes[this.cursor + 1].at <= this.elapsed) {
      const current = this.scenes[++this.cursor]
      if (current.sound) this.audio.play(current.sound)
    }
    if (this.cursor === this.scenes.length - 1) this.finalAge = 0
  }

  private cycle(): void {
    if (this.finished || this.finalAge !== undefined) return
    this.advance(Date.now())
    if (this.finalAge === undefined) this.speed = this.speed % 3 + 1
  }

  private complete(): void {
    if (this.finished) return
    this.finished = true
    this.finish()
  }

  draw(view: View, timeMs: number, reducedMotion: boolean): void {
    if (this.finished) return
    this.advance(timeMs)
    const scene = this.scenes[this.cursor]
    const final = this.finalAge !== undefined
    const age = this.finalAge ?? this.elapsed - scene.at
    if (final && age >= 800) {
      this.complete()
      return
    }
    const remaining = this.limit - (final ? scene.at : this.elapsed) / 1000
    battlefield(view, scene, this.capacity, age, reducedMotion)
    scoreboard(view, scene.boss, this.stage, Math.max(0, remaining))
    const top = view.bottom - 60
    if (final) {
      view.panel(20, top, 118, 48, '#e4d7b6')
      view.text('战斗结束', 79, top + 24, 16)
    } else {
      view.button(`倍速 ${this.speed}×`, 20, top, 118, 48, () => this.cycle(), '#fff2c6')
    }
    view.button('跳过战斗', 152, top, 188, 48, () => {
      view.guardTransition()
      this.complete()
    })
  }
}
