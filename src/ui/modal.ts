import type { View } from './kit.js'

export type ModalRow = {
  height: number
  draw: (view: View, left: number, top: number, width: number) => void
}

type Action = { label: string; run: () => void }

type Content = {
  title: string
  body: { lines: string[] } | { rows: ModalRow[] }
  actions: Action[]
  layout?: { pages: ModalRow[][]; bodyHeight: number; totalHeight: number; scrollable: boolean }
  page: number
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

function paginate(rows: ModalRow[], available: number) {
  const total = rows.reduce((sum, row) => sum + row.height, 0)
  if (total <= available) return {
    pages: [rows], bodyHeight: Math.max(lineHeight, total), totalHeight: total, scrollable: false,
  }
  return { pages: [rows], bodyHeight: Math.max(lineHeight, available), totalHeight: total, scrollable: true }

}

export class Modal {
  private content?: Content

  constructor(private readonly invalidate?: () => void) {}

  show(title: string, lines: string[], actions: Action[] = []): void {
    this.invalidate?.()
    this.content = { title, body: { lines: lines.slice() }, actions: actions.slice(), page: 0, scrollOffset: 0 }
  }

  showRows(title: string, rows: ModalRow[]): void {
    this.invalidate?.()
    this.content = { title, body: { rows: rows.slice() }, actions: [], page: 0, scrollOffset: 0 }
  }

  close(): void {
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

  draw(view: View): void {
    const content = this.content
    if (!content) return
    view.block()
    const { ctx, width, height } = view
    ctx.save()
    ctx.fillStyle = 'rgba(42, 26, 19, 0.62)'
    ctx.fillRect(0, 0, width, height)
    ctx.font = bodyFont

    const innerWidth = width - inset * 2
    const contentTop = view.top + 48
    const available = view.bottom - contentTop - 24
    const actionHeight = Math.ceil(content.actions.length / 2) * controlStep
    const fixedHeight = 92 + actionHeight
    if (!content.layout) {
      const { body } = content
      const rows = 'rows' in body ? body.rows : wrap(ctx, body.lines, innerWidth)
      content.layout = paginate(rows, available - fixedHeight)
    }
    const { pages, bodyHeight, totalHeight, scrollable } = content.layout
    const pageCount = pages.length
    const pagerHeight = pageCount > 1 ? controlStep : 0
    const cardHeight = fixedHeight + bodyHeight + pagerHeight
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
    const bodyTop = top + 76
    const bodyBottom = bodyTop + bodyHeight
    if (scrollable) {
      view.scroll(inset, bodyTop, innerWidth, bodyHeight, totalHeight - bodyHeight,
        () => content.scrollOffset, offset => { content.scrollOffset = offset })
    }
    ctx.save()
    ctx.beginPath()
    ctx.rect(inset, bodyTop, innerWidth, bodyHeight)
    ctx.clip()
    let rowTop = bodyTop - content.scrollOffset
    for (const row of pages[content.page]!) {
      if (rowTop + row.height >= bodyTop && rowTop <= bodyBottom) {
        ctx.save()
        row.draw(view, inset, rowTop, innerWidth)
        ctx.restore()
      }
      rowTop += row.height
    }
    ctx.restore()
    ctx.restore()

    const footer = top + 82 + bodyHeight
    if (pageCount > 1) this.drawPager(view, content, footer, pageCount)
    this.drawActions(view, content, footer + pagerHeight)
  }

  private drawPager(view: View, content: Content, top: number, pageCount: number): void {
    const turn = (page: number) => {
      if (this.content === content) this.content = { ...content, page }
    }
    const center = view.width / 2
    view.text(`${content.page + 1} / ${pageCount}`, center, top + 22, 15, undefined, 92)
    if (content.page > 0) {
      view.button('上一页', inset, top, 92, controlHeight, () => turn(content.page - 1), '#ffe6ad')
    }
    if (content.page + 1 < pageCount) {
      view.button('下一页', view.width - inset - 92, top, 92, controlHeight, () => turn(content.page + 1), '#ffe6ad')
    }
  }

  private drawActions(view: View, content: Content, top: number): void {
    const { actions } = content
    const innerWidth = view.width - inset * 2
    actions.forEach((action, index) => {
      const single = index % 2 === 0 && index === actions.length - 1
      const width = single ? innerWidth : (innerWidth - 12) / 2
      const left = inset + (index % 2) * (width + 12)
      const rowTop = top + Math.floor(index / 2) * controlStep
      view.button(action.label, left, rowTop, width, controlHeight, () => {
        if (this.content === content) action.run()
      })
    })
  }
}
