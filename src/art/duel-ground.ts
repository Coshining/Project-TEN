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

function grass(pen: Brush, x: number, y: number, scale: number, color: string): void {
  pen.layer(x, y, scale, () => {
    pen.shape(color, 0, [-11, 3], [-8, -8], [-3, 0], [-1, -11], [4, 0],
      [8, -8], [12, 3], [2, 7], [-3, 6])
  })
}

function banks(
  context: CanvasRenderingContext2D,
  pen: Brush,
  width: number,
  top: number,
  riverTop: number,
  riverBottom: number,
  bottom: number,
): void {
  context.fillStyle = wash(context, top, riverTop, ['#ec8864', '#f6bd88', '#fbe7b4'])
  context.fillRect(0, top, width, riverTop - top)
  context.fillStyle = wash(context, riverBottom, bottom, ['#f3efb8', '#d8ee96', '#9edb80'])
  context.fillRect(0, riverBottom, width, bottom - riverBottom)

  perspective(context, width, top, riverTop, '#8c4638')
  perspective(context, width, riverBottom, bottom, '#3a835f')

  pen.layer(0, riverTop, 1, () => {
    hill(pen, 0, 42, 'rgba(164,69,54,0.3)', 142)
    hill(pen, width - 146, 48, 'rgba(164,69,54,0.27)', 152)
  })
  pen.layer(0, riverBottom, 1, () => {
    hill(pen, -20, 32, 'rgba(60,145,92,0.26)', 154)
    hill(pen, width - 132, 37, 'rgba(60,145,92,0.24)', 148)
  })

  watchtower(pen, 35, riverTop - 5, 0.55)
  watchtower(pen, width - 35, riverTop - 5, 0.55)
  banner(context, 19, top + 115, 1, defender, '守')
  banner(context, width - 19, top + 115, -1, defender, '守')
  banner(context, 19, riverBottom + 34, 1, attacker, '攻')
  banner(context, width - 19, riverBottom + 34, -1, attacker, '攻')

  grass(pen, 28, riverBottom + 20, 0.9, '#4fa56b')
  grass(pen, width - 28, riverBottom + 20, 0.9, '#4fa56b')
  grass(pen, 20, bottom - 72, 1.1, '#4f9e65')
  grass(pen, width - 22, bottom - 72, 1.1, '#4f9e65')
}

function waves(context: CanvasRenderingContext2D, width: number, top: number, height: number): void {
  context.save()
  context.strokeStyle = 'rgba(255,253,231,0.78)'
  context.lineWidth = 2.4
  context.lineCap = 'round'
  for (let row = 0; row < 4; row++) {
    const y = top + 13 + row * (height - 23) / 3
    for (let x = row % 2 ? -28 : -8; x < width + 24; x += 58) {
      context.beginPath()
      context.moveTo(x, y)
      context.quadraticCurveTo(x + 10, y - 5, x + 20, y)
      context.quadraticCurveTo(x + 30, y + 5, x + 40, y)
      context.stroke()
    }
  }
  context.restore()
}

function crest(context: CanvasRenderingContext2D, centerX: number, centerY: number): void {
  context.save()
  context.lineJoin = 'round'
  context.fillStyle = gold
  context.strokeStyle = ink
  context.lineWidth = 2.5
  for (const side of [-1, 1] as const) {
    context.beginPath()
    context.moveTo(centerX + side * 4, centerY - 11)
    context.lineTo(centerX + side * 20, centerY - 3)
    context.lineTo(centerX + side * 4, centerY + 7)
    context.closePath()
    context.fill()
    context.stroke()
  }
  context.beginPath()
  context.moveTo(centerX - 7, centerY - 5)
  context.lineTo(centerX, centerY - 11)
  context.lineTo(centerX + 7, centerY - 5)
  context.closePath()
  context.fillStyle = defender
  context.fill()
  context.stroke()
  context.beginPath()
  context.moveTo(centerX - 7, centerY + 7)
  context.lineTo(centerX, centerY + 1)
  context.lineTo(centerX + 7, centerY + 7)
  context.closePath()
  context.fillStyle = attacker
  context.fill()
  context.stroke()
  context.restore()
}

function river(context: CanvasRenderingContext2D, width: number, riverTop: number, height: number): void {
  const riverBottom = riverTop + height
  context.fillStyle = wash(context, riverTop, riverBottom, ['#ddf9ec', '#72d6d1', '#2f8794'])
  context.fillRect(0, riverTop, width, height)
  waves(context, width, riverTop, height)
  crest(context, width / 2, riverTop + height / 2)

  context.fillStyle = ink
  context.fillRect(0, riverTop - 4, width, 7)
  context.fillRect(0, riverBottom - 3, width, 7)
  context.fillStyle = gold
  context.fillRect(0, riverTop - 1, width, 2)
  context.fillRect(0, riverBottom, width, 2)
}

export function drawDuelGround(
  context: CanvasRenderingContext2D,
  width: number,
  top: number,
  height: number,
): void {
  if (!(width > 0 && height > 0)) return
  const bottom = top + height
  const riverHeight = Math.max(58, Math.min(76, height * 0.15))
  const riverTop = top + height / 2 - riverHeight / 2
  const riverBottom = riverTop + riverHeight
  context.save()
  context.beginPath()
  context.rect(0, top, width, height)
  context.clip()
  frame(context, pen => {
    banks(context, pen, width, top, riverTop, riverBottom, bottom)
  })
  river(context, width, riverTop, riverHeight)
  context.restore()
}
