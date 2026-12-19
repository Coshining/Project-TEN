import type { AudioBus } from '../audio/index.js'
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

function channelButton(view: View, audio: AudioBus, channel: 'music' | 'sound', left: number): void {
  const { ctx } = view
  const top = view.top + 2
  const enabled = audio[channel]
  const music = channel === 'music'
  const fill = enabled ? '#ffcf42' : '#f2e3c9'
  view.panel(left, top + 2, 92, 40, '#fff6dc', 20)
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
  view.text(music ? '音乐' : '音效', left + 65, top + 15, 14)
  view.text(enabled ? '开' : '关', left + 65, top + 30, 12, enabled ? '#2e6740' : '#ad3624')
  view.hit(left, top, 92, 44, () => audio.toggle(channel))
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

  draw(view: View, audio: AudioBus): void {
    channelButton(view, audio, 'music', 10)
    channelButton(view, audio, 'sound', 110)
    const label = `减弱动效：${this.reducedMotion ? '开' : '关'}`
    view.button(label, view.width - 146, view.top + 2, 136, 44, () => this.toggleMotion(),
      this.reducedMotion ? '#cceaa4' : '#fff6dc')
  }
}
