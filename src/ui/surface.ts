type WindowInfo = {
  windowWidth: number
  windowHeight: number
  pixelRatio: number
  statusBarHeight?: number
  safeArea?: { top: number; bottom: number; left?: number; right?: number }
}

type TouchPoint = { clientX: number; clientY: number }
type TouchStart = { touches: TouchPoint[] }

type GameCanvas = {
  width: number
  height: number
  getContext(kind: '2d'): CanvasRenderingContext2D
}

declare const wx: {
  createCanvas(): GameCanvas
  getWindowInfo?(): WindowInfo
  getSystemInfoSync(): WindowInfo
  getMenuButtonBoundingClientRect?(): { bottom: number }
  onTouchStart(handler: (event: TouchStart) => void): void
}

type Target = {
  left: number
  top: number
  right: number
  bottom: number
  action: () => void
}

export class Surface {
  readonly width = 360
  readonly height: number
  readonly top: number
  readonly bottom: number
  readonly ctx: CanvasRenderingContext2D

  private readonly canvas = wx.createCanvas()
  private readonly scale: number
  private readonly offset: number
  private readonly density: number
  private readonly targets: Target[] = []
  private blockedUntil = 0

  constructor() {
    const info = wx.getWindowInfo?.() ?? wx.getSystemInfoSync()
    const { windowWidth, windowHeight, safeArea, pixelRatio } = info
    const left = safeArea?.left ?? 0
    const right = Math.min(windowWidth, safeArea?.right ?? windowWidth)
    const menuBottom = wx.getMenuButtonBoundingClientRect?.().bottom ?? 0
    const safeTop = Math.max(safeArea?.top ?? 0, info.statusBarHeight ?? 0, menuBottom)
    const safeBottom = Math.min(windowHeight, safeArea?.bottom ?? windowHeight)

    this.scale = Math.min((right - left) / this.width, windowHeight / 640)
    this.offset = left + (right - left - this.width * this.scale) / 2
    this.height = Math.max(640, windowHeight / this.scale)
    this.top = Math.ceil(safeTop / this.scale)
    this.bottom = Math.floor(safeBottom / this.scale)

    this.density = pixelRatio || 1
    this.canvas.width = Math.round(windowWidth * this.density)
    this.canvas.height = Math.round(windowHeight * this.density)
    this.ctx = this.canvas.getContext('2d')
    this.ctx.save()
    wx.onTouchStart(event => this.press(event))
  }

  begin(): void {
    this.block()
    const { ctx } = this
    ctx.restore()
    ctx.save()
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height)
    const margin = this.offset * this.density
    const zoom = this.scale * this.density
    const right = margin + this.width * zoom
    ctx.fillStyle = '#41291f'
    ctx.fillRect(0, 0, margin, this.canvas.height)
    ctx.fillRect(right, 0, this.canvas.width - right, this.canvas.height)
    ctx.setTransform(zoom, 0, 0, zoom, margin, 0)
    ctx.beginPath()
    ctx.rect(0, 0, this.width, this.height)
    ctx.clip()
    ctx.beginPath()
  }

  block(): void {
    this.targets.length = 0
  }

  guardTransition(): void {
    this.block()
    this.blockedUntil = Date.now() + 260
  }

  hit(left: number, top: number, width: number, height: number, action: () => void): void {
    this.targets.push({ left, top, right: left + width, bottom: top + height, action })
  }

  private press(event: TouchStart): void {
    if (event.touches.length !== 1 || Date.now() < this.blockedUntil) return
    const point = event.touches[0]
    const horizontal = (point.clientX - this.offset) / this.scale
    const vertical = point.clientY / this.scale
    if (horizontal < 0 || horizontal >= this.width || vertical < 0 || vertical >= this.height) return

    for (let index = this.targets.length - 1; index >= 0; index--) {
      const target = this.targets[index]
      if (horizontal < target.left || horizontal >= target.right) continue
      if (vertical < target.top || vertical >= target.bottom) continue
      this.block()
      target.action()
      return
    }
  }
}
