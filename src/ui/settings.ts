import { type Brush, type Painter, frame, ink } from '../art/brush.js'
import type { AudioBus } from '../audio/index.js'
import type { View } from './kit.js'
import type { Modal, ModalRow } from './modal.js'

declare const wx: {
  getStorageSync(key: string): unknown
  setStorageSync(key: string, value: boolean): void
}

const motionKey = 'project-ten:reduced-motion'
const paper = '#fffbed'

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

function house(pen: Brush): void {
  pen.shape(paper, 2.2, [-8,8], [-8,-2], [0,-9], [8,-2], [8,8])
  pen.line(ink, 2, [-2.5,8], [-2.5,0], [2.5,0], [2.5,8])
}

function gear(pen: Brush): void {
  pen.shape(paper, 2, [-2,-9], [2,-9], [2.5,-6.5], [4.5,-5.5], [7,-6], [9,-3], [7,-1],
    [7,1], [9,3], [7,6], [4.5,5.5], [2.5,6.5], [2,9], [-2,9], [-2.5,6.5], [-4.5,5.5],
    [-7,6], [-9,3], [-7,1], [-7,-1], [-9,-3], [-7,-6], [-4.5,-5.5], [-2.5,-6.5])
  pen.oval(paper, 0, 0, 3, 3, 2)
}

function roundButton(view: View, x: number, icon: Painter, run: () => void): void {
  const y = view.top + 24
  frame(view.ctx, pen => pen.layer(x, y, 1, () => {
    pen.oval('#dc873f', 0, 2, 18.5, 18.5, 2.2)
    pen.oval(paper, 0, 0, 18.5, 18.5, 2.2)
    icon(pen)
  }))
  view.hit(x - 22, y - 22, 44, 44, run)
}

type Icon = (ctx: CanvasRenderingContext2D) => void

function channelIcon(ctx: CanvasRenderingContext2D, icon: Icon, x: number, y: number, enabled: boolean): void {
  ctx.save()
  ctx.translate(x, y)
  ctx.lineCap = 'round'
  ctx.lineWidth = 3
  ctx.strokeStyle = ink
  ctx.fillStyle = ink
  icon(ctx)
  if (!enabled) {
    ctx.beginPath()
    ctx.moveTo(-11, -11)
    ctx.lineTo(11, 11)
    ctx.strokeStyle = paper
    ctx.lineWidth = 7
    ctx.stroke()
    ctx.strokeStyle = '#ad3624'
    ctx.lineWidth = 4
    ctx.stroke()
  }
  ctx.restore()
}

function settingRow(label: string, read: () => boolean, toggle: () => void, icon?: Icon): ModalRow {
  return {
    height: 60,
    draw(view, left, top, width) {
      const enabled = read()
      const y = top + 30
      const right = left + width - 14
      view.panel(left + 2, y - 24, width - 4, 48, paper)
      if (icon) channelIcon(view.ctx, icon, left + 30, y, enabled)
      view.text(label, left + 68, y, 18)
      view.panel(right - 72, y - 16, 72, 32, enabled ? '#a4ed80' : '#e4d7c5', 16)
      view.text(enabled ? '开' : '关', right - (enabled ? 50 : 22), y, 16)
      frame(view.ctx, pen => pen.oval('#fff', right - (enabled ? 17 : 55), y, 12, 12, 2))
      view.hit(left, y - 24, width, 48, toggle)
    },
  }
}

export class Settings {
  reducedMotion = readMotion()

  constructor(private readonly modal: Modal, private readonly audio: AudioBus) {}

  private toggleMotion(): void {
    this.reducedMotion = !this.reducedMotion
    try {
      wx.setStorageSync(motionKey, this.reducedMotion)
    } catch {
      return
    }
  }

  private readonly open = (): void => {
    const { audio, modal } = this
    if (modal.visible) return
    modal.showRows('设置', [
      settingRow('音乐', () => audio.music, () => audio.toggle('music'), note),
      settingRow('音效', () => audio.sound, () => audio.toggle('sound'), speaker),
      settingRow('减弱动效', () => this.reducedMotion, () => this.toggleMotion()),
    ])
  }

  draw(view: View, home?: () => void): void {
    if (this.modal.visible) return
    if (home) roundButton(view, 28, house, home)
    roundButton(view, 74, gear, this.open)
  }
}
