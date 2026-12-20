import type { Modal } from '../../ui/modal.js'
import { copyCode, pasteCode } from '../platform/wechat.js'
import { showCodeEntry } from '../screens/code-entry.js'
import { caption, controls, playerTitle } from './lineup.js'

type Submit = (code: string, back: () => void) => void

export function friendCodes(modal: Modal, own: string, submit: Submit, back: () => void): void {
  function menu(message = ''): void {
    modal.showRows('我的专属擂友码', [
      caption(`我的游戏称号 · ${playerTitle(own)}`, '#216240'),
      caption('只展示游戏称号和擂友码，不公开微信身份'),
      {
        height: 66,
        draw(view, left, top, width) {
          view.panel(left, top + 5, width, 54, '#ffe49a')
          view.text(`${own.slice(0, 4)}  ${own.slice(4)}`, left + width / 2, top + 33, 26)
        },
      },
      caption(message || '把擂友码发给对方，方便对方添加你'),
      controls({ label: '输入擂友码', run: () => keyboard() }, { label: '复制我的码', run: copy }),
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

  function keyboard(initial = ''): void {
    showCodeEntry(modal, {
      initial, title: '输入对方擂友码', codeName: '擂友码',
      hint: '填满 8 位后确认添加游戏内擂友', retryLabel: '去确认',
      paste: pasteCode, back: () => menu(),
      submit: code => submit(code, () => keyboard(code)),
    })
  }

  menu()
}
