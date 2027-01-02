import { frame } from './brush.js'

const chalk = '#ffffe2d9'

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

function panel(
  context: CanvasRenderingContext2D,
  left: number, top: number, width: number, height: number, radius: number,
  fill: string | CanvasGradient, stroke = '',
): void {
  const right = left + width
  const bottom = top + height
  const corner = Math.max(0, Math.min(radius, width / 2, height / 2))
  context.beginPath()
  context.moveTo(left + corner, top)
  context.lineTo(right - corner, top)
  context.quadraticCurveTo(right, top, right, top + corner)
  context.lineTo(right, bottom - corner)
  context.quadraticCurveTo(right, bottom, right - corner, bottom)
  context.lineTo(left + corner, bottom)
  context.quadraticCurveTo(left, bottom, left, bottom - corner)
  context.lineTo(left, top + corner)
  context.quadraticCurveTo(left, top, left + corner, top)
  context.closePath()
  context.fillStyle = fill
  context.fill()
  if (stroke) {
    context.strokeStyle = stroke
    context.lineWidth = 2.2
    context.stroke()
  }
}

function crowd(
  context: CanvasRenderingContext2D,
  left: number, right: number, top: number, rows: number, color: string,
): void {
  for (let row = 0; row < rows; row++) {
    const y = top + 8 + row * 11
    for (let x = left + 6; x < right; x += 17) {
      context.beginPath()
      context.arc(x, y, 4.6, 0, Math.PI * 2)
      context.fillStyle = color
      context.fill()
      context.beginPath()
      context.arc(x, y - 2, 3.4, 0, Math.PI)
      context.fillStyle = '#ffffffa8'
      context.fill()
    }
  }
}

function bunting(
  context: CanvasRenderingContext2D,
  width: number, top: number,
): void {
  const colors = ['#ff6d56', '#4bb8ff', '#ffd14f', '#57cf73']
  context.beginPath()
  context.moveTo(0, top)
  for (let x = 0; x <= width; x += 22) {
    context.quadraticCurveTo(x + 11, top + 15, x + 22, top)
  }
  context.strokeStyle = '#7b4a34'
  context.lineWidth = 3
  context.stroke()
  for (let index = 0; index < 18; index++) {
    const x = index * 21 + 10
    context.beginPath()
    context.moveTo(x, top + 6)
    context.lineTo(x - 6, top + 18)
    context.lineTo(x + 6, top + 18)
    context.closePath()
    context.fillStyle = colors[index % colors.length]!
    context.fill()
    context.strokeStyle = '#7b4a34'
    context.lineWidth = 1.5
    context.stroke()
  }
}

function topStands(
  context: CanvasRenderingContext2D,
  width: number,
  top: number,
  bottom: number,
): void {
  context.fillStyle = wash(context, top, bottom, ['#57c7f8', '#bcecff', '#f1fbdc'])
  context.fillRect(0, top, width, bottom - top)
  context.fillStyle = '#6dc9d4'
  context.beginPath()
  context.moveTo(0, bottom - 24)
  context.quadraticCurveTo(width * 0.25, bottom - 44, width * 0.5, bottom - 25)
  context.quadraticCurveTo(width * 0.75, bottom - 5, width, bottom - 30)
  context.lineTo(width, bottom)
  context.lineTo(0, bottom)
  context.closePath()
  context.fill()
  crowd(context, 0, width, top + 8, 2, '#fff3d5')
  crowd(context, 18, width - 18, top + 28, 2, '#ffd7c2')
  bunting(context, width, bottom - 12)
  panel(context, 10, bottom - 24, width - 20, 19, 8, '#9a6042', '#4e3029')
  for (let x = 12; x < width; x += 34) {
    context.fillStyle = '#d99850'
    context.fillRect(x, bottom - 20, 26, 10)
    context.fillStyle = '#ffe2a0'
    context.fillRect(x + 3, bottom - 18, 20, 2)
  }
}

function bottomStands(
  context: CanvasRenderingContext2D,
  width: number,
  top: number,
  bottom: number,
): void {
  context.fillStyle = wash(context, top, bottom, ['#3f9b61', '#57b672', '#2b8551'])
  context.fillRect(0, top, width, bottom - top)
  crowd(context, 4, width - 4, top + 7, 2, '#f4c98f')
  crowd(context, 24, width - 24, top + 25, 2, '#c7f2a3')
  panel(context, 10, top, width - 20, 18, 8, '#9a6042', '#4e3029')
  for (let x = 12; x < width; x += 34) {
    context.fillStyle = '#d99850'
    context.fillRect(x, top + 3, 26, 10)
    context.fillStyle = '#ffe2a0'
    context.fillRect(x + 3, top + 5, 20, 2)
  }
}

function paw(
  context: CanvasRenderingContext2D,
  centerX: number, centerY: number, scale: number,
): void {
  context.save()
  context.translate(centerX, centerY)
  context.scale(scale, scale)
  context.beginPath()
  context.moveTo(-10, 7)
  context.quadraticCurveTo(-5, -4, 0, -3)
  context.quadraticCurveTo(6, -4, 11, 7)
  context.quadraticCurveTo(15, 13, 7, 16)
  context.quadraticCurveTo(0, 12, -7, 16)
  context.quadraticCurveTo(-15, 13, -10, 7)
  context.closePath()
  context.fillStyle = chalk
  context.fill()
  for (const side of [-1, 1]) {
    for (const point of [[4, -10, 0.2], [13, -3, 0.46]] as const) {
      context.save()
      context.translate(side * point[0], point[1])
      context.rotate(side * point[2])
      context.beginPath()
      context.ellipse(0, 0, 3.8, 5.2, 0, 0, Math.PI * 2)
      context.fill()
      context.restore()
    }
  }
  context.restore()
}

function field(
  context: CanvasRenderingContext2D,
  width: number,
  top: number,
  bottom: number,
): void {
  const middle = (top + bottom) / 2
  context.fillStyle = wash(context, top, bottom, ['#4fb06e', '#a3e77d', '#5dbb73'])
  context.fillRect(0, top, width, bottom - top)
  for (let row = 0; row < 6; row++) {
    context.fillStyle = row % 2 ? '#3a945f1c' : '#ffffdd1c'
    context.fillRect(0, top + (bottom - top) * row / 6, width, (bottom - top) / 6)
  }
  for (let index = 0; index < 240; index++) {
    const x = (index * 137 + 23) % width
    const y = top + 6 + (index * 83 + 19) % (bottom - top - 12)
    context.beginPath()
    context.arc(x, y, 0.9 + index % 3 * 0.32, 0, Math.PI * 2)
    context.fillStyle = index % 3 ? '#317a4632' : '#faffb36b'
    context.fill()
  }
  panel(context, 8, top + 4, width - 16, bottom - top - 8, 32, '', chalk)
  context.beginPath()
  context.moveTo(20, middle)
  context.lineTo(width - 20, middle)
  context.strokeStyle = chalk
  context.lineWidth = 2
  context.stroke()
  for (const y of [top + 48, bottom - 48]) {
    context.beginPath()
    context.moveTo(18, y)
    context.lineTo(52, y)
    context.moveTo(width - 18, y)
    context.lineTo(width - 52, y)
    context.strokeStyle = chalk
    context.lineWidth = 2.2
    context.stroke()
  }
  context.beginPath()
  context.ellipse(width / 2, middle, 72, 20, 0, 0, Math.PI * 2)
  context.strokeStyle = chalk
  context.lineWidth = 2.2
  context.stroke()
  paw(context, width / 2, middle, 0.92)
}

export function drawDuelGround(
  context: CanvasRenderingContext2D,
  width: number,
  top: number,
  height: number,
): void {
  if (!(width > 0 && height > 0)) return
  const bottom = top + height
  const upperEnd = top + 88
  const lowerStart = bottom - 76
  context.save()
  context.beginPath()
  context.rect(0, top, width, height)
  context.clip()
  frame(context, () => {
    topStands(context, width, top, upperEnd)
    bottomStands(context, width, lowerStart, bottom)
    field(context, width, upperEnd, lowerStart)
  })
  context.restore()
}
