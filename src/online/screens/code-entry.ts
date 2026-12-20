import type { View } from '../../ui/kit.js'
import type { Modal, ModalRow } from '../../ui/modal.js'

type CodeEntryOptions = {
  initial: string
  error?: string
  title?: string
  hint?: string
  retryLabel?: string
  codeName?: string
  submit: (code: string) => void
  back: () => void
  paste: () => Promise<string>
}

const keys = '0123456789ABCDEF'
const complete = /^[0-9A-F]{8}$/
const gold = '#ffcf42'

function normalize(value: string): string {
  const compact = value.replace(/[\s-]/g, '')
  return /^[0-9a-f]{0,8}$/i.test(compact) ? compact.toUpperCase() : ''
}

function drawSlots(view: View, left: number, top: number, width: number, code: string): void {
  const gap = 6
  const split = 20
  const cell = (width - split - gap * 6) / 8
  for (let index = 0; index < 8; index++) {
    const start = left + index * (cell + gap) + (index < 4 ? 0 : split - gap)
    const active = index === code.length
    const digit = code[index]
    view.panel(start, top + 2, cell, 38, active ? gold : digit ? '#fffdf1' : '#f6e3bc', 8)
    if (digit) view.text(digit, start + cell / 2, top + 22, 23)
    else if (active) view.panel(start + cell / 2 - 6, top + 30, 12, 1, '#48291c', 0)
  }
  view.panel(left + width / 2 - 4, top + 20, 8, 2, '#48291c', 1)
}

export function showCodeEntry(modal: Modal, options: CodeEntryOptions): void {
  let code = normalize(options.initial)
  let error = options.error ?? ''
  let revision = 0
  let reading = false
  let pending = ''
  let finished = false

  function edit(next: string): void {
    if (finished || !current()) return
    revision++
    reading = false
    pending = ''
    error = ''
    code = next
    if (!complete.test(code)) return
    finished = true
    modal.close()
    options.submit(code)
  }

  function append(digit: string): void {
    if (code.length < 8) edit(code + digit)
    else error = '已填满 8 位，点退格可以修改'
  }

  async function paste(): Promise<void> {
    if (finished || reading || pending || !current()) return
    const request = ++revision
    reading = true
    error = ''
    try {
      const value = await options.paste()
      if (request !== revision || !current()) return
      const next = normalize(value)
      if (complete.test(next)) pending = next
      else error = `请粘贴 8 位${options.codeName ?? '短码'}，只能用 0–9 和 A–F`
    } catch (reason) {
      if (request === revision && current()) error = reason instanceof Error ? reason.message : '粘贴失败，请手动输入'
    } finally {
      if (request === revision) reading = false
    }
  }

  function cancel(): void {
    if (finished || !current()) return
    finished = true
    revision++
    modal.close()
    options.back()
  }

  const row: ModalRow = {
    height: 312,
    draw(view, left, top, width) {
      if (pending) return edit(pending)
      drawSlots(view, left, top, width, code)
      const message = reading ? '正在读取剪贴板…' : error || options.hint || '填满 8 位自动查询'
      const color = error ? '#ad3825' : '#27663e'
      view.text(message, left + width / 2, top + 55, 15, color, width - 4)

      const keyWidth = (width - 24) / 4
      for (let index = 0; index < keys.length; index++) {
        const digit = keys[index]
        const horizontal = left + index % 4 * (keyWidth + 8)
        const vertical = top + 70 + Math.floor(index / 4) * 49
        const fill = index < 10 ? '#fffdf1' : '#ffe49a'
        view.button(digit, horizontal, vertical, keyWidth, 44, () => append(digit), fill)
      }

      const footer = top + 267
      const retry = complete.test(code)
      const step = retry ? (width - 92) / 3 : 88
      view.button('返回', left, footer, step - 8, 44, cancel, '#ffedc4')
      view.button('退格', left + step, footer, step - 8, 44, () => edit(code.slice(0, -1)), '#ffbc99')
      if (retry) {
        view.button('粘贴', left + step * 2, footer, step - 8, 44, () => void paste(), '#ffedc4')
        view.button(options.retryLabel ?? '原码重试', left + width - 92, footer, 92, 44, () => edit(code), gold)
      } else {
        view.button('一键粘贴', left + step * 2, footer, width - step * 2, 44, () => void paste(), gold)
      }
    },
  }
  modal.showRows(options.title ?? '输入挑战短码', [row])
  const current = modal.currentPage()
}
