import { ink, type Brush, frame } from './brush.js'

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

function perspective(
  context: CanvasRenderingContext2D,
  width: number,
  top: number,
  bottom: number,
  color: string,
): void {
  const middle = (top + bottom) / 2
  context.save()
  context.globalAlpha = 0.13
  context.strokeStyle = color
  context.lineWidth = 1
  for (let x = -width * 0.2; x <= width * 1.2; x += width / 6) {
    context.beginPath()
    context.moveTo(width / 2, middle)
    context.lineTo(x, top)
    context.stroke()
    context.beginPath()
    context.moveTo(width / 2, middle)
    context.lineTo(x, bottom)
    context.stroke()
  }
  context.restore()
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

function watchtower(pen: Brush, x: number, base: number, scale: number): void {
  pen.layer(x, base, scale, () => {
    pen.shape('#c95f4e', 2.2, [-17, 4], [-13, -43], [-4, -48], [0, -61],
      [4, -48], [13, -43], [17, 4])
    pen.shape('#9e403b', 2.2, [-24, -42], [-14, -49], [-5, -56], [0, -70],
      [5, -56], [14, -49], [24, -42], [13, -44], [-13, -44])
    pen.shape('#ffd36b', 1.8, [-5, -27], [5, -27], [5, 3], [-5, 3])
    pen.line('#8f3834', 2, [-12, -12], [-12, 2])
    pen.line('#8f3834', 2, [12, -12], [12, 2])
    pen.line('#ffbfa3', 2, [-21, -43], [-13, -46])
  })
}

function hill(pen: Brush, start: number, height: number, color: string, width: number): void {
  pen.shape(color, 0, [start, 0], [start + width * 0.2, -height * 0.75, start + width * 0.42, -height * 0.6],
    [start + width * 0.64, -height * 0.24, start + width * 0.82, -height * 0.42],
    [start + width, 0])
}

function banks(
  context: CanvasRenderingContext2D,
  pen: Brush,
  width: number,
  top: number,
  middle: number,
  bottom: number,
): void {
  context.fillStyle = wash(context, top, middle, ['#ec8864', '#f6bd88', '#fbe7b4'])
  context.fillRect(0, top, width, middle - top)
  context.fillStyle = wash(context, middle, bottom, ['#f3efb8', '#d8ee96', '#9edb80'])
  context.fillRect(0, middle, width, bottom - middle)

  perspective(context, width, top, middle, '#8c4638')
  perspective(context, width, middle, bottom, '#3a835f')

  pen.layer(0, middle, 1, () => {
    hill(pen, 0, 42, 'rgba(164,69,54,0.3)', 142)
    hill(pen, width - 146, 48, 'rgba(164,69,54,0.27)', 152)
    hill(pen, -20, 32, 'rgba(60,145,92,0.26)', 154)
    hill(pen, width - 132, 37, 'rgba(60,145,92,0.24)', 148)
  })

  watchtower(pen, 35, middle - 5, 0.55)
  watchtower(pen, width - 35, middle - 5, 0.55)
  banner(context, 19, top + 115, 1, defender, '守')
  banner(context, width - 19, top + 115, -1, defender, '守')
  banner(context, 19, middle + 34, 1, attacker, '攻')
  banner(context, width - 19, middle + 34, -1, attacker, '攻')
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
  frame(context, pen => {
    banks(context, pen, width, top, middle, bottom)
  })
  context.restore()
}
