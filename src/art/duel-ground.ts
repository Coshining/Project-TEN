import { ink, frame } from './brush.js'

const gold = '#ffd15c'
const defender = '#d85a46'
const attacker = '#248365'

function wash(
  context: CanvasRenderingContext2D,
  top: number,
  bottom: number,
  colors: [string, string, string],
): CanvasGradient {
  const gradient = context.createLinearGradient(0, top, 0, bottom)
  gradient.addColorStop(0, colors[0])
  gradient.addColorStop(0.55, colors[1])
  gradient.addColorStop(1, colors[2])
  return gradient
}

function banner(context: CanvasRenderingContext2D, x: number, y: number, side: number, color: string, text: string): void {
  context.save()
  context.strokeStyle = ink
  context.lineWidth = 3
  context.lineCap = 'round'
  context.beginPath()
  context.moveTo(x, y - 42)
  context.lineTo(x, y + 30)
  context.stroke()
  context.beginPath()
  context.moveTo(x + side, y - 41)
  context.lineTo(x + side * 35, y - 30)
  context.lineTo(x + side * 35, y + 4)
  context.lineTo(x + side, y + 13)
  context.closePath()
  context.fillStyle = color
  context.fill()
  context.stroke()
  context.fillStyle = '#fff8da'
  context.font = 'bold 16px sans-serif'
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.fillText(text, x + side * 18, y - 13)
  context.fillStyle = gold
  context.beginPath()
  context.arc(x, y - 43, 4, 0, Math.PI * 2)
  context.fill()
  context.stroke()
  context.restore()
}

function banks(
  context: CanvasRenderingContext2D,
  width: number,
  top: number,
  middle: number,
  bottom: number,
): void {
  const span = Math.max(11, Math.min(17, (bottom - top) * 0.028))
  context.fillStyle = wash(context, top, middle, ['#dd6e50', '#f2ad78', '#ffdfae'])
  context.fillRect(0, top, width, middle - top + span + 3)

  context.beginPath()
  context.moveTo(0, middle + span)
  context.quadraticCurveTo(width * 0.23, middle - span, width * 0.48, middle)
  context.quadraticCurveTo(width * 0.73, middle + span, width, middle - span * 0.7)
  context.lineTo(width, bottom)
  context.lineTo(0, bottom)
  context.closePath()
  context.fillStyle = wash(context, middle, bottom, ['#f8f2bb', '#bbdf84', '#83d174'])
  context.fill()
  context.strokeStyle = ink
  context.lineWidth = 2.8
  context.stroke()
  context.strokeStyle = gold
  context.lineWidth = 1.4
  context.stroke()

  banner(context, 19, top + 115, 1, defender, '守')
  banner(context, width - 19, top + 115, -1, defender, '守')
  banner(context, 19, bottom - 115, 1, attacker, '攻')
  banner(context, width - 19, bottom - 115, -1, attacker, '攻')
}

export function drawDuelGround(
  context: CanvasRenderingContext2D,
  width: number,
  top: number,
  height: number,
): void {
  if (!(width > 0 && height > 0)) return
  const bottom = top + height
  const middle = top + height / 2
  context.save()
  context.beginPath()
  context.rect(0, top, width, height)
  context.clip()
  frame(context, () => {
    banks(context, width, top, middle, bottom)
  })
  context.restore()
}
