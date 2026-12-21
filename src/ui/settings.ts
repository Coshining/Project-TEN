import { frame } from '../art/brush.js'
import type { AudioBus } from '../audio/index.js'
import { cottage } from '../home/icons.js'
import type { View } from './kit.js'

declare const wx: {
  getStorageSync(key: string): unknown
  setStorageSync(key: string, value: boolean): void
}

const motionKey = 'project-ten:reduced-motion'
const ink = '#48291c'

function readMotion(): boolean {
  try {
    return wx.getStorageSync(motionKey) === true
  } catch {
    return false
  }
}

function note(ctx: CanvasRenderingContext2D): void {
  ctx.beginPath()
  ctx.moveTo(-6, 6)
  ctx.lineTo(-6, -7)
  ctx.lineTo(8, -10)
  ctx.lineTo(8, 3)
  ctx.stroke()
  for (const offset of [0, 14]) {
    ctx.beginPath()
    ctx.arc(offset - 9, offset ? 4 : 7, 4, 0, Math.PI * 2)
    ctx.fill()
  }
}

function speaker(ctx: CanvasRenderingContext2D): void {
  ctx.beginPath()
  ctx.moveTo(-12, -4)
  ctx.lineTo(-7, -4)
  ctx.lineTo(0, -11)
  ctx.lineTo(0, 11)
  ctx.lineTo(-7, 4)
  ctx.lineTo(-12, 4)
  ctx.closePath()
  ctx.fill()
  for (const radius of [6, 12]) {
    ctx.beginPath()
    ctx.arc(0, 0, radius, -0.75, 0.75)
    ctx.stroke()
  }
}

function homeButton(view: View, home: () => void): void {
  const top = view.top + 2
  view.panel(8, top + 1, 44, 42, '#fff6dc', 16)
  frame(view.ctx, pen => pen.layer(30, top + 15, 0.58, cottage))
  view.text('首页', 30, top + 33, 13, ink)
  view.hit(8, top, 44, 44, home)
}

function channelButton(view: View, audio: AudioBus, channel: 'music' | 'sound', left: number, width: number): void {
  const { ctx } = view
  const top = view.top + 2
  const enabled = audio[channel]
  const music = channel === 'music'
  const fill = enabled ? '#ffcf42' : '#f2e3c9'
  view.panel(left, top + 2, width, 40, '#fff6dc', 20)
  view.panel(left, top + 1, 42, 42, fill, 21)
  ctx.save()
  ctx.translate(left + 21, top + 22)
  ctx.lineCap = 'round'
  ctx.lineWidth = 3
  ctx.strokeStyle = ink
  ctx.fillStyle = ink
  if (music) note(ctx)
  else speaker(ctx)
  if (!enabled) {
    ctx.beginPath()
    ctx.moveTo(-11, -11)
    ctx.lineTo(11, 11)
    ctx.strokeStyle = fill
    ctx.lineWidth = 7
    ctx.stroke()
    ctx.strokeStyle = '#ad3624'
    ctx.lineWidth = 4
    ctx.stroke()
  }
  ctx.restore()
  const label = left + width / 2 + 19
  view.text(music ? '音乐' : '音效', label, top + 15, 14)
  view.text(enabled ? '开' : '关', label, top + 30, 12, enabled ? '#2e6740' : '#ad3624')
  view.hit(left, top, width, 44, () => audio.toggle(channel))
}

export class Settings {
  reducedMotion = readMotion()

  private toggleMotion(): void {
    this.reducedMotion = !this.reducedMotion
    try {
      wx.setStorageSync(motionKey, this.reducedMotion)
    } catch {
      return
    }
  }

  draw(view: View, audio: AudioBus, home?: () => void): void {
    if (home) homeButton(view, home)
    const left = home ? 59 : 10
    const width = home ? 82 : 92
    channelButton(view, audio, 'music', left, width)
    channelButton(view, audio, 'sound', left + width + 7, width)
    const motionLeft = left + 2 * (width + 7)
    const motionWidth = view.width - motionLeft - 8
    const center = motionLeft + motionWidth / 2
    view.panel(motionLeft, view.top + 3, motionWidth, 42, this.reducedMotion ? '#cceaa4' : '#fff6dc', 16)
    view.text('减少场景动效', center, view.top + 17, 14, ink)
    view.text(this.reducedMotion ? '开' : '关', center, view.top + 32, 12, this.reducedMotion ? '#2e6740' : '#ad3624')
    view.hit(motionLeft, view.top + 2, motionWidth, 44, () => this.toggleMotion())
  }
}
