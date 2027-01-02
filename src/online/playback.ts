import type { View } from '../ui/kit.js'
import { drawDuel } from './duel.js'
import { duelButton } from './duel-ui.js'
import type { DuelResult, VictoryResult } from './protocol.js'

export class DuelPlayback {
  private previous = 0
  private elapsed = 0
  private speed = 1
  private finished = false

  constructor(
    private readonly result: DuelResult | VictoryResult,
    private readonly done: () => void,
    private readonly skipLabel = '跳过回放',
  ) {}

  pause(): void {
    this.previous = 0
  }

  draw(view: View, now: number, reduced: boolean, paused: boolean): void {
    view.overlay()
    if (this.previous && !paused) this.elapsed += Math.max(0, now - this.previous) * this.speed
    this.previous = paused ? 0 : now
    const { frames } = this.result.battle
    const end = frames[frames.length - 1].time * 1000
    drawDuel(view, this.result, this.elapsed, reduced)
    const finish = () => {
      if (this.finished) return
      this.finished = true
      view.guardTransition()
      this.done()
    }
    if (paused) return
    if (this.elapsed >= end + 800) return finish()
    if (this.elapsed < end) {
      duelButton(view, `倍速 ${this.speed}×`, false, () => { this.speed = this.speed % 3 + 1 })
    }
    duelButton(view, this.skipLabel, true, finish)
  }
}
