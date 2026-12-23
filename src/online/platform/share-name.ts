import type { Modal } from '../../ui/modal.js'
import { call } from '../client.js'
import { publishNameLabel, requestWechatName } from './wechat.js'

export class ShareName {
  private resolved = false
  private pending?: { current: () => boolean; cancel: () => void }

  cancel(): void {
    const request = this.pending
    this.pending = undefined
    request?.cancel()
  }

  checkClosed(): void {
    if (this.pending && !this.pending.current()) this.cancel()
  }

  start(modal: Modal, valid: () => boolean, share: () => void): void {
    if (this.pending) return
    if (this.resolved) return share()

    let dispose: (() => void) | undefined
    let publish: (() => void) | undefined
    let saving = false
    modal.showRows('挑战榜名称', [{
      height: 146,
      draw(view, left, top, width) {
        const center = left + width / 2
        if (saving) {
          view.text('正在保存昵称…', center, top + 60, 17, undefined, width)
          view.text('关闭可取消本次分享', center, top + 92, 15, '#216240', width)
          return
        }
        if (publish) view.button(publishNameLabel, center - 108, top + 22, 216, 48, publish)
        view.text('昵称将显示在挑战榜和擂主名片上', center, top + 102, 15, undefined, width)
        view.text('跳过会保留已有昵称，没有昵称则使用游戏称号', center, top + 127, 14, '#216240', width)
      },
    }, {
      height: 54,
      draw: (view, left, top, width) => {
        const span = (width - 12) / 2
        view.button('取消分享', left, top + 5, saving ? width : span, 44, () => this.cancel(), '#ffe6ad')
        if (!saving) view.button('跳过并分享', left + span + 12, top + 5, span, 44, () => void choose())
      },
    }])
    const active = modal.currentPage()
    const request = {
      current: () => this.pending === request && active() && valid(),
      cancel: () => {
        dispose?.()
        if (active()) modal.close()
      },
    }
    const choose = async (displayName?: string) => {
      if (saving || !request.current()) return
      saving = true
      if (displayName) {
        await call<'victoryName'>({ action: 'victoryName', displayName }).catch(() => undefined)
        if (!request.current()) return
      }
      this.resolved = true
      this.cancel()
      share()
    }
    this.pending = request
    dispose = requestWechatName(name => void choose(name), read => { publish = read })
  }
}
