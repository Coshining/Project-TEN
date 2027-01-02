import { Surface, type ReleaseKey } from './surface.js'

const ink = '#48291c'
const paper = '#fff6dc'
const sunny = '#ffcf42'

export class View extends Surface {
  panel(
    left: number, top: number, width: number, height: number,
    fill = paper, radius = 14
  ): void {
    const { ctx } = this
    const right = left + width
    const bottom = top + height
    const corner = Math.max(0, Math.min(radius, width / 2, height / 2))
    ctx.save()
    ctx.beginPath()
    ctx.moveTo(left + corner, top)
    ctx.lineTo(right - corner, top)
    ctx.quadraticCurveTo(right, top, right, top + corner)
    ctx.lineTo(right, bottom - corner)
    ctx.quadraticCurveTo(right, bottom, right - corner, bottom)
    ctx.lineTo(left + corner, bottom)
    ctx.quadraticCurveTo(left, bottom, left, bottom - corner)
    ctx.lineTo(left, top + corner)
    ctx.quadraticCurveTo(left, top, left + corner, top)
    ctx.closePath()
    ctx.fillStyle = fill
    ctx.fill()
    ctx.strokeStyle = ink
    ctx.lineWidth = 2.5
    ctx.stroke()
    ctx.restore()
  }

  text(
    value: string, centerX: number, centerY: number, size: number,
    color = ink, maxWidth?: number, outline?: string, outlineWidth = 2
  ): void {
    const { ctx } = this
    ctx.save()
    ctx.font = `bold ${size}px sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = color
    if (maxWidth !== undefined) {
      const measured = ctx.measureText(value).width
      if (measured > maxWidth && measured > 0) {
        ctx.translate(centerX, centerY)
        ctx.scale(Math.max(0, maxWidth) / measured, 1)
        centerX = 0
        centerY = 0
      }
    }
    if (outline) {
      ctx.strokeStyle = outline
      ctx.lineJoin = 'round'
      ctx.lineWidth = outlineWidth
      ctx.strokeText(value, centerX, centerY)
    }
    ctx.fillText(value, centerX, centerY)
    ctx.restore()
  }

  button(
    label: string, left: number, top: number, width: number, height: number,
    action: () => void, fill = sunny, release?: ReleaseKey
  ): void {
    const depth = Math.min(5, height * 0.1)
    const face = height - depth
    const centerX = left + width / 2
    const centerY = top + height / 2
    this.panel(left, top + depth, width, face, fill === sunny ? '#db861e' : '#b88957', 13)
    this.panel(left, top, width, face, fill, 13)
    const { ctx } = this
    ctx.save()
    ctx.beginPath()
    ctx.lineCap = 'round'
    ctx.lineWidth = 2.5
    ctx.strokeStyle = 'rgba(255,255,255,0.65)'
    ctx.moveTo(left + 12, top + 5)
    ctx.lineTo(left + width - 12, top + 5)
    ctx.stroke()
    ctx.restore()
    this.text(label, centerX, top + face / 2 + 1, Math.min(19, face * 0.43), ink, width - 12)

    const hitWidth = Math.max(44, width)
    const hitHeight = Math.max(44, height)
    this.hit(centerX - hitWidth / 2, centerY - hitHeight / 2, hitWidth, hitHeight, action, release)
  }
}
