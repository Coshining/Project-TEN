import { type Brush, cream, frame } from '../art/brush.js'
import { drawBox } from '../art/index.js'
import type { Collection, Exhibit } from '../collection/protocol.js'
import { drawLogo, glint } from '../ui/draft/box.js'
import type { View } from '../ui/kit.js'
import { drawExhibit } from '../village/catalog.js'
import { cottage } from './icons.js'

const guests: Exhibit[] = ['兔', '狐狸', '狼', '猫', '龟']

function badge(pen: Brush): void {
  pen.oval('#ffb838', 0, 0, 15, 15, 2.4)
  pen.oval(cream, 0, -1, 12.5)
  pen.layer(0, -1, 0.53, cottage)
}

function light(ctx: CanvasRenderingContext2D): void {
  const glow = ctx.createRadialGradient(0, 94, 24, 0, 94, 151)
  glow.addColorStop(0, '#fffbd0')
  glow.addColorStop(0.55, 'rgba(255,244,142,0.64)')
  glow.addColorStop(1, 'rgba(255,250,169,0)')
  ctx.fillStyle = glow
  ctx.fillRect(-151, -57, 302, 302)
}

function peek(view: View, animal: Exhibit, resident: boolean, time: number): void {
  const { ctx } = view
  drawBox(ctx, 0, 131, 160, time)
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(-92, -10)
  ctx.lineTo(92, -10)
  ctx.lineTo(58, 109)
  ctx.lineTo(0, 125)
  ctx.lineTo(-58, 109)
  ctx.closePath()
  ctx.clip()
  const rise = Math.sin(time / 390) * 3
  drawExhibit(view, animal, 0, 72 - rise, resident ? 134 : 124)
  ctx.restore()
}

function group(view: View, pen: Brush, time: number, collection?: Collection): void {
  const residents = collection?.display.filter((animal): animal is Exhibit => animal !== null) ?? []
  const cast = residents.concat(guests.filter(animal => !residents.includes(animal)))
  light(view.ctx)
  pen.oval('rgba(87,87,26,0.13)', 0, 175, 149, 19)
  peek(view, cast[0], residents.length > 0, time)
  for (const side of [-1, 1]) {
    const index = side < 0 ? 1 : 2
    const resident = index < residents.length
    const size = resident ? 114 : residents.length ? 94 : 104
    const sway = Math.sin(time / 480 + side)
    const middle = 177 - size / 2 + sway * 2
    pen.layer(side * 111, middle, 1, () => {
      drawExhibit(view, cast[index], 0, 0, size)
    }, 1, side * (0.095 + sway * 0.03))
    if (resident) pen.layer(side * 139, 158, 1, badge)
  }
  if (residents.length) pen.layer(0, 134, 1, badge)
  const pulse = Math.sin(time / 300) * 2
  glint(view.ctx, -85, 49, 12 + pulse)
  glint(view.ctx, 91, 39, 10 - pulse)
  glint(view.ctx, 107, 53, 5 + pulse / 2)
  glint(view.ctx, -62, 177, 7 - pulse / 2)
}

export function showcase(view: View, time: number, bottom: number, collection?: Collection): void {
  const top = view.top + 48
  const space = bottom - top
  const center = view.width / 2
  const logo = Math.min(1.07, space / 270)
  const scale = Math.min(1, (space - 94 * logo) / 210)
  const gap = (space - 94 * logo - 210 * scale) / 4
  frame(view.ctx, pen => {
    pen.layer(center, top + 94 * logo + gap * 2, scale, () => group(view, pen, time, collection))
    pen.layer(center, top + 40 * logo + gap, logo, () => drawLogo(view.ctx))
  })
}
