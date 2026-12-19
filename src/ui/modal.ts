import type { View } from './kit.js'

type Action = { label: string; run: () => void }

type Content = {
  title: string
  lines: string[]
  actions: Action[]
  rows?: string[]
  page: number
}

const inset = 32
const lineHeight = 24
const controlHeight = 44
const controlStep = 54
const bodyFont = '16px sans-serif'

function wrap(ctx: CanvasRenderingContext2D, lines: string[], width: number): string[] {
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
  return rows
}

export class Modal {
  private content?: Content

  show(title: string, lines: string[], actions: Action[] = []): void {
    this.content = { title, lines: lines.slice(), actions: actions.slice(), page: 0 }
  }

  close(): void {
    this.content = undefined
  }

  get visible(): boolean {
    return this.content !== undefined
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
    const rows = content.rows ??= wrap(ctx, content.lines, innerWidth)
    const available = view.bottom - view.top - 24
    const actionHeight = Math.ceil(content.actions.length / 2) * controlStep
    const fixedHeight = 92 + actionHeight
    const needsPaging = rows.length * lineHeight + fixedHeight > available
    const pagerHeight = needsPaging ? controlStep : 0
    const capacity = Math.max(1, Math.floor((available - fixedHeight - pagerHeight) / lineHeight))
    const pageCount = Math.max(1, Math.ceil(rows.length / capacity))
    content.page = Math.min(content.page, pageCount - 1)
    const bodyHeight = Math.min(capacity, Math.max(1, rows.length)) * lineHeight
    const cardHeight = fixedHeight + bodyHeight + pagerHeight
    const top = (view.top + view.bottom - cardHeight) / 2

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
    const first = content.page * capacity
    const limit = Math.min(first + capacity, rows.length)
    for (let index = first; index < limit; index++) {
      ctx.fillText(rows[index], inset, top + 76 + (index - first + 0.5) * lineHeight)
    }
    ctx.restore()

    const footer = top + 82 + bodyHeight
    if (pageCount > 1) this.drawPager(view, content, footer, pageCount)
    this.drawActions(view, content, footer + pagerHeight)
  }

  private drawPager(view: View, content: Content, top: number, pageCount: number): void {
    const center = view.width / 2
    view.text(`${content.page + 1} / ${pageCount}`, center, top + 22, 15, undefined, 92)
    if (content.page > 0) {
      view.button('上一页', inset, top, 92, controlHeight, () => content.page--, '#ffe6ad')
    }
    if (content.page + 1 < pageCount) {
      view.button('下一页', view.width - inset - 92, top, 92, controlHeight, () => content.page++, '#ffe6ad')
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
