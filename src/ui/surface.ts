type WindowInfo = {
  windowWidth: number
  windowHeight: number
  pixelRatio: number
  statusBarHeight?: number
  safeArea?: { top: number; bottom: number; left?: number; right?: number }
}

type TouchPoint = { identifier: number; clientX: number; clientY: number }
type TouchEvent = { touches: TouchPoint[]; changedTouches: TouchPoint[] }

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
  onTouchStart(handler: (event: TouchEvent) => void): void
  onTouchMove(handler: (event: TouchEvent) => void): void
  onTouchEnd(handler: (event: TouchEvent) => void): void
  onTouchCancel(handler: () => void): void
}

export type ReleaseKey = { scope: object; id: number }

type Target = {
  left: number
  top: number
  right: number
  bottom: number
  action: () => void
  release?: ReleaseKey
}

type ScrollArea = {
  left: number
  top: number
  right: number
  bottom: number
  getOffset: () => number
  setOffset: (offset: number) => void
  maxOffset: number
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
  private readonly scrollAreas: ScrollArea[] = []
  private hitBounds?: { left: number; top: number; right: number; bottom: number }
  private blockedUntil = 0
  private pending?: {
    start: TouchPoint
    target?: Target
    area?: ScrollArea
    lastY: number
    moved: boolean
  }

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
    wx.onTouchMove(({ touches }) => this.move(touches))
    wx.onTouchEnd(event => this.release(event))
    wx.onTouchCancel(() => { this.pending = undefined })
  }

  begin(): void {
    if (this.pending?.target?.release && !this.pending.area && !this.heldTarget(this.pending.start)) {
      this.pending = undefined
    }
    this.targets.length = 0
    this.scrollAreas.length = 0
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

  screenRect(left: number, top: number, width: number, height: number): {
    left: number; top: number; width: number; height: number; scale: number
  } {
    return {
      left: this.offset + left * this.scale,
      top: top * this.scale,
      width: width * this.scale,
      height: height * this.scale,
      scale: this.scale,
    }
  }

  block(): void {
    this.pending = undefined
    this.overlay()
  }

  overlay(): void {
    this.targets.length = 0
    this.scrollAreas.length = 0
  }

  clipHits(left: number, top: number, width: number, height: number, draw: () => void): void {
    const previous = this.hitBounds
    this.hitBounds = { left, top, right: left + width, bottom: top + height }
    try { draw() } finally { this.hitBounds = previous }
  }

  guardTransition(): void {
    this.block()
    this.blockedUntil = Date.now() + 260
  }

  hit(left: number, top: number, width: number, height: number, action: () => void, release?: ReleaseKey): void {
    let right = left + width
    let bottom = top + height
    if (this.hitBounds) {
      left = Math.max(left, this.hitBounds.left)
      top = Math.max(top, this.hitBounds.top)
      right = Math.min(right, this.hitBounds.right)
      bottom = Math.min(bottom, this.hitBounds.bottom)
    }
    if (right > left && bottom > top) this.targets.push({ left, top, right, bottom, action, release })
  }

  scroll(
    left: number, top: number, width: number, height: number, maxOffset: number,
    getOffset: () => number, setOffset: (offset: number) => void,
  ): void {
    if (maxOffset <= 0 || width <= 0 || height <= 0) return
    this.scrollAreas.push({
      left, top, right: left + width, bottom: top + height,
      getOffset, setOffset, maxOffset,
    })
  }

  private targetAt(point: TouchPoint): Target | undefined {
    const horizontal = (point.clientX - this.offset) / this.scale
    const vertical = point.clientY / this.scale
    if (!(horizontal >= 0 && horizontal < this.width && vertical >= 0 && vertical < this.height)) return

    for (let index = this.targets.length - 1; index >= 0; index--) {
      const target = this.targets[index]
      if (horizontal < target.left || horizontal >= target.right) continue
      if (vertical < target.top || vertical >= target.bottom) continue
      return target
    }
  }

  private heldTarget(point: TouchPoint): Target | undefined {
    const pending = this.pending
    if (!pending || pending.start.identifier !== point.identifier) return
    const original = pending.target
    if (!original) return
    const current = this.targetAt(point)
    if (!current?.release || !original.release) return
    if (current.release.scope !== original.release.scope || current.release.id !== original.release.id) return
    if (current.left !== original.left || current.right !== original.right) return
    if (current.top !== original.top || current.bottom !== original.bottom) return
    return current
  }

  private scrollAt(point: TouchPoint): ScrollArea | undefined {
    const horizontal = (point.clientX - this.offset) / this.scale
    const vertical = point.clientY / this.scale
    for (let index = this.scrollAreas.length - 1; index >= 0; index--) {
      const area = this.scrollAreas[index]
      if (horizontal >= area.left && horizontal < area.right && vertical >= area.top && vertical < area.bottom) {
        return area
      }
    }
  }

  private press({ touches }: TouchEvent): void {
    this.pending = undefined
    if (touches.length !== 1 || Date.now() < this.blockedUntil) return
    const start = touches[0]
    const target = this.targetAt(start)
    const area = this.scrollAt(start)
    if (!target && !area) return
    if (area || target?.release) {
      this.pending = { start, target, area, lastY: start.clientY, moved: false }
      return
    }
    if (!target) return
    this.block()
    target.action()
  }

  private move(touches: TouchPoint[]): void {
    const pending = this.pending
    if (!pending) return
    if (touches.length !== 1 || (pending.target && !pending.area && !this.heldTarget(touches[0]))) {
      this.pending = undefined
      return
    }
    if (!pending.area) return
    const area = pending.area
    const point = touches[0]
    if (point.identifier !== pending.start.identifier) {
      this.pending = undefined
      return
    }
    const delta = point.clientY - pending.lastY
    if (Math.abs(point.clientY - pending.start.clientY) > 8) pending.moved = true
    if (pending.moved) {
      const next = area.getOffset() - delta / this.scale
      area.setOffset(Math.max(0, Math.min(area.maxOffset, next)))
      pending.target = undefined
    }
    pending.lastY = point.clientY
  }

  private release({ touches, changedTouches }: TouchEvent): void {
    const pending = this.pending
    if (!pending) return
    const point = !touches.length && changedTouches.length === 1 ? changedTouches[0] : undefined
    const original = pending.target
    const target = point && original && point.identifier === pending.start.identifier && !pending.moved
      ? pending.area ? this.targetAt(point) : this.heldTarget(point) : undefined
    this.pending = undefined
    if (!target || !original || target.left !== original.left || target.top !== original.top ||
      target.right !== original.right || target.bottom !== original.bottom) return
    this.block()
    target.action()
  }
}
