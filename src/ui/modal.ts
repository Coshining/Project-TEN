import type { View } from './kit.js'
import type { ScreenRect } from './surface.js'

export type ModalRow = {
  height: number
  draw: (view: View, left: number, top: number, width: number) => void
}

type Action = { label: string; run: () => void; mount?: (rect: ScreenRect) => () => void }
type Options = { actions?: Action[]; fixedRows?: ModalRow[] }

type Content = {
  title: string
  body: { lines: string[] } | { rows: ModalRow[] }
  actions: Action[]
  fixedRows: ModalRow[]
  rows?: ModalRow[]
  scrollOffset: number
}

const inset = 32
const lineHeight = 24
const controlHeight = 44
const controlStep = 54
const bodyFont = '16px sans-serif'

function wrap(ctx: CanvasRenderingContext2D, lines: string[], width: number): ModalRow[] {
  const rows: string[] = []
  for (const line of lines) {
    for (const paragraph of line.split(/\r\n?|\n/)) {
      let row = ''
      for (const character of paragraph) {
        if (row && ctx.measureText(row + character).width > width) {
          rows.push(row)
          row = ''
        }
        row += character
      }
      rows.push(row)
    }
  }
  return rows.map(text => ({
    height: lineHeight,
    draw: (view, left, top) => view.ctx.fillText(text, left, top + lineHeight / 2),
  }))
}

export class Modal {
  private content?: Content
  private unmount?: () => void

  constructor(private readonly invalidate?: () => void) {}

  private clearActions(): void {
    this.unmount?.()
    this.unmount = undefined
  }

  show(title: string, lines: string[], actions: Action[] = []): void {
    this.clearActions()
    this.invalidate?.()
    this.content = { title, body: { lines: lines.slice() }, actions: actions.slice(), fixedRows: [], scrollOffset: 0 }
  }

  showRows(title: string, rows: ModalRow[], options: Options = {}): void {
    this.clearActions()
    this.invalidate?.()
    this.content = { title, body: { rows: rows.slice() }, actions: options.actions?.slice() ?? [],
      fixedRows: options.fixedRows?.slice() ?? [], scrollOffset: 0 }
  }

  close(): void {
    this.clearActions()
    if (this.content) this.invalidate?.()
    this.content = undefined
  }

  get visible(): boolean {
    return this.content !== undefined
  }

  currentPage(): () => boolean {
    const content = this.content
    return () => content !== undefined && this.content === content
  }

  bookmark(): () => void {
    const content = this.content
    return () => {
      this.clearActions()
      this.invalidate?.()
      this.content = content && { ...content }
    }
  }

  draw(view: View): void {
    const content = this.content
    if (!content) return
    view.overlay()
    const { ctx, width, height } = view
    ctx.save()
    ctx.fillStyle = 'rgba(42, 26, 19, 0.62)'
    ctx.fillRect(0, 0, width, height)
    ctx.font = bodyFont

    const innerWidth = width - inset * 2
    const contentTop = view.top + 48
    const available = view.bottom - contentTop - 24
    const actionHeight = Math.ceil(content.actions.length / 2) * controlStep
    const headerHeight = content.fixedRows.reduce((sum, row) => sum + row.height, 0)
    const fixedHeight = 92 + actionHeight + headerHeight
    if (!content.rows) {
      const { body } = content
      content.rows = 'rows' in body ? body.rows : wrap(ctx, body.lines, innerWidth)
    }
    const totalHeight = content.rows.reduce((sum, row) => sum + row.height, 0)
    const bodyHeight = Math.max(lineHeight, Math.min(totalHeight, available - fixedHeight))
    const scrollable = totalHeight > bodyHeight
    content.scrollOffset = Math.max(0, Math.min(content.scrollOffset, totalHeight - bodyHeight))
    const cardHeight = fixedHeight + bodyHeight
    const top = (contentTop + view.bottom - cardHeight) / 2

    view.panel(14, top, width - 28, cardHeight, undefined, 20)
    view.text(content.title, width / 2 - 26, top + 34, 21, undefined, innerWidth - 60)
    view.button('关闭', width - inset - 52, top + 12, 52, controlHeight, () => {
      if (this.content === content) this.close()
    }, '#ffe6ad')
    ctx.fillStyle = '#e5c494'
    ctx.fillRect(inset, top + 64, innerWidth, 2)

    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = '#48291c'
    let fixedTop = top + 76
    for (const row of content.fixedRows) {
      ctx.save()
      row.draw(view, inset, fixedTop, innerWidth)
      ctx.restore()
      fixedTop += row.height
    }
    const bodyTop = fixedTop
    const bodyBottom = bodyTop + bodyHeight
    if (scrollable) {
      view.scroll(inset, bodyTop, innerWidth, bodyHeight, totalHeight - bodyHeight,
        () => content.scrollOffset, offset => { content.scrollOffset = offset })
    }
    ctx.save()
    ctx.beginPath()
    ctx.rect(inset, bodyTop, innerWidth, bodyHeight)
    ctx.clip()
    view.clipHits(inset, bodyTop, innerWidth, bodyHeight, () => {
      let rowTop = bodyTop - content.scrollOffset
      for (const row of content.rows!) {
        if (rowTop + row.height >= bodyTop && rowTop <= bodyBottom) {
          ctx.save()
          row.draw(view, inset, rowTop, innerWidth)
          ctx.restore()
        }
        rowTop += row.height
      }
    })
    ctx.restore()
    ctx.restore()

    if (scrollable) {
      const thumbHeight = Math.max(24, bodyHeight * bodyHeight / totalHeight)
      const thumbTop = bodyTop + content.scrollOffset / (totalHeight - bodyHeight) * (bodyHeight - thumbHeight)
      ctx.fillStyle = '#b97b37'
      ctx.fillRect(width - inset + 6, thumbTop, 3, thumbHeight)
    }
    this.drawActions(view, content, bodyBottom + 6)
  }

  private drawActions(view: View, content: Content, top: number): void {
    const { actions } = content
    const innerWidth = view.width - inset * 2
    actions.forEach((action, index) => {
      const single = index % 2 === 0 && index === actions.length - 1
      const width = single ? innerWidth : (innerWidth - 12) / 2
      const left = inset + (index % 2) * (width + 12)
      const rowTop = top + Math.floor(index / 2) * controlStep
      if (action.mount && !this.unmount) this.unmount = action.mount(view.screenRect(left, rowTop, width, controlHeight))
      view.button(action.label, left, rowTop, width, controlHeight, () => {
        if (this.content === content) action.run()
      })
    })
  }
}
