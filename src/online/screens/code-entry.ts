import type { View } from '../../ui/kit.js'
import type { Modal, ModalRow } from '../../ui/modal.js'

type CodeEntryOptions = {
  initial: string
  error?: string
  submit: (code: string) => void
  back: () => void
  paste: () => Promise<string>
}

const keys = '0123456789ABCDEF'
const complete = /^[0-9A-F]{8}$/
const gold = '#ffcf42'
const green = '#82e09b'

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

  function edit(next: string): void {
    revision++
    reading = false
    error = ''
    code = next
  }

  function append(digit: string): void {
    if (code.length < 8) edit(code + digit)
    else error = '已填满 8 位，点退格可以修改'
  }

  async function paste(): Promise<void> {
    if (reading) return
    const request = ++revision
    reading = true
    error = ''
    try {
      const value = await options.paste()
      if (request !== revision || !modal.visible) return
      const next = normalize(value)
      if (complete.test(next)) edit(next)
      else error = '请粘贴 8 位短码，只能用 0–9 和 A–F'
    } catch {
      if (request === revision && modal.visible) error = '粘贴失败，请重试或手动输入'
    } finally {
      if (request === revision) reading = false
    }
  }

  function confirm(): void {
    if (reading) return
    if (!complete.test(code)) {
      error = code ? `还差 ${8 - code.length} 位，请补全短码` : '请先输入或粘贴 8 位短码'
      return
    }
    modal.close()
    options.submit(code)
  }

  function cancel(): void {
    revision++
    modal.close()
    options.back()
  }

  const row: ModalRow = {
    height: 362,
    draw(view, left, top, width) {
      drawSlots(view, left, top, width, code)
      const full = complete.test(code)
      const hint = full ? '短码已填好，确认后查询' : '输入好友发来的 8 位短码'
      const message = reading ? '正在读取剪贴板…' : error || hint
      const color = error ? '#ad3825' : full ? '#27663e' : '#78502c'
      view.text(message, left + width / 2, top + 55, 15, color, width - 4)

      const keyWidth = (width - 24) / 4
      for (let index = 0; index < keys.length; index++) {
        const digit = keys[index]
        const horizontal = left + index % 4 * (keyWidth + 8)
        const vertical = top + 70 + Math.floor(index / 4) * 49
        const fill = index < 10 ? '#fffdf1' : '#ffe49a'
        view.button(digit, horizontal, vertical, keyWidth, 44, () => append(digit), fill)
      }

      const narrow = keyWidth + 36
      const wide = width - narrow - 8
      const right = left + narrow + 8
      view.button('退格', left, top + 267, narrow, 44, () => edit(code.slice(0, -1)), '#ffbc99')
      view.button('一键粘贴', right, top + 267, wide, 44, () => void paste(), gold)
      view.button('取消返回', left, top + 317, narrow, 44, cancel, '#ffedc4')
      view.button('确认查询', right, top + 317, wide, 44, confirm, green)
    },
  }
  modal.showRows('输入挑战短码', [row])
}
