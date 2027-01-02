export const ink = '#462b25'
export const cream = '#fff8da'

type Point = [number, number]
type Segment = Point | [number, number, number, number] | [number, number, number, number, number, number]
type Color = string | CanvasGradient
export type Painter = (pen: Brush) => void

export class Brush {
  private readonly context: CanvasRenderingContext2D

  constructor(context: CanvasRenderingContext2D) {
    this.context = context
  }

  layer(left: number, top: number, scale: number, draw: Painter, vertical = scale, angle = 0): void {
    const context = this.context
    context.save()
    try {
      context.translate(left, top)
      if (angle) context.rotate(angle)
      context.scale(scale, vertical)
      draw(this)
    } finally {
      context.restore()
    }
  }

  pair(leftSide: Painter): void {
    leftSide(this)
    this.layer(100, 0, -1, leftSide, 1)
  }

  wash(top: number, bottom: number, light: string, middle: string, shade: string): CanvasGradient {
    const gradient = this.context.createLinearGradient(0, top, 0, bottom)
    gradient.addColorStop(0, light)
    gradient.addColorStop(0.52, middle)
    gradient.addColorStop(1, shade)
    return gradient
  }

  private path(start: Point, segments: Segment[]): void {
    const context = this.context
    context.beginPath()
    context.moveTo(...start)
    for (const segment of segments) {
      if (segment.length === 2) context.lineTo(...segment)
      else if (segment.length === 4) context.quadraticCurveTo(...segment)
      else context.bezierCurveTo(...segment)
    }
  }

  private stroke(color: string, width: number): void {
    this.context.lineWidth = width
    this.context.strokeStyle = color
    this.context.stroke()
  }

  line(color: string, width: number, start: Point, ...segments: Segment[]): void {
    this.path(start, segments)
    this.stroke(color, width)
  }

  shape(fill: Color, width: number, start: Point, ...segments: Segment[]): void {
    this.path(start, segments)
    this.context.closePath()
    this.context.fillStyle = fill
    this.context.fill()
    if (width) this.stroke(ink, width)
  }

  box(fill: Color | null, x: number, y: number, w: number, h: number, radius: number, edge = ink, weight = 0): void {
    if (w <= 0 || h <= 0) return
    const r = Math.min(radius, w / 2, h / 2)
    const right = x + w
    const base = y + h
    this.path([x + r, y], [[right - r, y], [right, y, right, y + r], [right, base - r],
      [right, base, right - r, base], [x + r, base], [x, base, x, base - r], [x, y + r], [x, y, x + r, y]])
    this.context.closePath()
    if (fill) {
      this.context.fillStyle = fill
      this.context.fill()
    }
    if (weight) this.stroke(edge, weight)
  }

  oval(fill: Color, centerX: number, centerY: number, radiusX: number, radiusY = radiusX, width = 0): void {
    const context = this.context
    const left = centerX - radiusX
    const right = centerX + radiusX
    const top = centerY - radiusY
    const bottom = centerY + radiusY
    const reachX = radiusX * 0.552285
    const reachY = radiusY * 0.552285
    context.beginPath()
    context.moveTo(left, centerY)
    context.bezierCurveTo(left, centerY - reachY, centerX - reachX, top, centerX, top)
    context.bezierCurveTo(centerX + reachX, top, right, centerY - reachY, right, centerY)
    context.bezierCurveTo(right, centerY + reachY, centerX + reachX, bottom, centerX, bottom)
    context.bezierCurveTo(centerX - reachX, bottom, left, centerY + reachY, left, centerY)
    context.closePath()
    context.fillStyle = fill
    context.fill()
    if (width) this.stroke(ink, width)
  }
}

export function frame(context: CanvasRenderingContext2D, draw: Painter): void {
  context.save()
  try {
    context.lineCap = 'round'
    context.lineJoin = 'round'
    draw(new Brush(context))
  } finally {
    context.restore()
  }
}

export function portrait(context: CanvasRenderingContext2D, centerX: number, centerY: number, size: number, draw: Painter): void {
  if (!(size > 0)) return
  frame(context, pen => {
    context.translate(centerX - size / 2, centerY - size / 2)
    context.scale(size / 100, size / 100)
    pen.oval('rgba(87,66,34,0.16)', 50, 93, 37, 6)
    draw(pen)
  })
}

export function sparkle(pen: Brush, centerX: number, centerY: number, scale = 1): void {
  pen.layer(centerX, centerY, scale, () => {
    pen.shape('#ffdf39', 2, [0,-9], [1,-2,7,0], [1,2,0,9], [-1,2,-7,0], [-1,-2,0,-9])
    pen.oval('#fff', 0, 0, 1.8)
  })
}
