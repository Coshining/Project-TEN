import type { Modal, ModalRow } from '../../ui/modal.js'
import { copyCode, pasteCode } from '../platform/wechat.js'
import { caption, controls } from './lineup.js'

type Submit = (code: string, back: () => void) => void

export function friendCodes(modal: Modal, own: string, submit: Submit, back: () => void): void {
  let code = ''
  let notice = ''
  let revision = 0

  function menu(message = ''): void {
    modal.showRows('我的专属擂友码', [
      caption('仅在游戏内添加，不读取微信好友列表'),
      {
        height: 66,
        draw(view, left, top, width) {
          view.panel(left, top + 5, width, 54, '#ffe49a')
          view.text(`${own.slice(0, 4)}  ${own.slice(4)}`, left + width / 2, top + 33, 26)
        },
      },
      caption(message || '把擂友码发给对方，方便对方添加你'),
      controls({ label: '输入擂友码', run: keyboard }, { label: '复制我的码', run: copy }),
      controls({ label: '返回榜单', run: back }),
    ])
  }

  async function copy(): Promise<void> {
    const current = modal.currentPage()
    try {
      await copyCode(own)
      if (current()) menu('已复制专属擂友码')
    } catch {
      if (current()) menu('复制失败，请手动转告对方')
    }
  }

  function edit(value: string): void {
    revision++
    code = value
    notice = ''
  }

  async function paste(): Promise<void> {
    const current = modal.currentPage()
    const request = ++revision
    notice = '正在读取剪贴板…'
    try {
      const value = (await pasteCode()).replace(/[\s-]/g, '').toUpperCase()
      if (!current() || request !== revision) return
      if (/^[0-9A-F]{8}$/.test(value)) edit(value)
      else notice = '请粘贴 8 位擂友码，只能用 0–9 和 A–F'
    } catch {
      if (current() && request === revision) notice = '粘贴失败，请手动输入'
    }
  }

  function confirm(): void {
    if (code.length !== 8) notice = '请填满 8 位擂友码'
    else if (code === own) notice = '不能添加自己，请输入对方的码'
    else submit(code, keyboard)
  }

  function keyboard(): void {
    const keys: ModalRow = {
      height: 300,
      draw(view, left, top, width) {
        const middle = left + width / 2
        const digits = code.padEnd(8, '—')
        view.text(`${digits.slice(0, 4)}  ${digits.slice(4)}`, middle, top + 16, 23)
        view.text(notice || '游戏内擂友，非微信好友列表', middle, top + 43, 14,
          notice ? '#9a3319' : '#216240', width)
        const pitch = (width + 8) / 4
        for (let index = 0; index < 16; index++) {
          const digit = index.toString(16).toUpperCase()
          const append = () => {
            if (code.length < 8) edit(code + digit)
            else notice = '已填满，请退格修改'
          }
          view.button(digit, left + index % 4 * pitch, top + 58 + Math.floor(index / 4) * 49,
            pitch - 8, 44, append, index < 10 ? '#fffdf1' : '#ffe49a')
        }
        const footer = top + 254
        view.button('返回', left, footer, 62, 44, () => menu(), '#ffedca')
        view.button('退格', left + 68, footer, 62, 44, () => edit(code.slice(0, -1)), '#ffbc99')
        view.button('粘贴', left + 136, footer, 62, 44, paste, '#ffedca')
        view.button('加擂友', left + 204, footer, width - 204, 44, confirm)
      },
    }
    modal.showRows('输入对方擂友码', [keys])
  }

  menu()
}
