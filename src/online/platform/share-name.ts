import type { Modal } from '../../ui/modal.js'
import { call } from '../client.js'
import { createWechatNameButton, readWechatName, userInfoScope, type NameButton } from './wechat.js'

export class ShareName {
  private resolved = false
  private promptedGame?: string
  private pending?: { current(): boolean; cancel(): void }

  constructor(private readonly save: (displayName: string) => Promise<{ displayName?: string }> =
    displayName => call<'victoryName'>({ action: 'victoryName', displayName })) {}

  cancel(): void {
    this.pending?.cancel()
    this.pending = undefined
  }

  forgetPrompt(): void {
    this.promptedGame = undefined
  }

  checkClosed(): void {
    if (this.pending && !this.pending.current()) this.cancel()
  }

  async request(modal: Modal, valid: () => boolean, share: () => void): Promise<void> {
    this.checkClosed()
    if (this.pending || !valid() || modal.visible) return
    if (this.resolved) return share()
    let page = () => !modal.visible
    let button: NameButton | undefined
    let busy = false
    const request = {
      current: () => this.pending === request && valid() && page(),
      cancel: () => button?.destroy(),
    }
    this.pending = request
    const granted = await userInfoScope()
    if (!request.current()) return

    const finish = async (displayName?: string) => {
      if (!request.current() || busy) return
      busy = true
      button?.destroy()
      modal.close()
      page = () => !modal.visible
      if (displayName) {
        try {
          const board = await this.save(displayName)
          if (request.current() && board.displayName !== displayName) {
            console.warn('[ten:share] victoryName returned a different display name')
          }
        } catch { console.warn('[ten:share] victoryName failed') }
      }
      this.resolved = true
      if (!request.current()) return
      this.cancel()
      share()
    }
    let reading = false
    modal.show('公开微信昵称？', [
      '授权后，挑战榜会显示你的微信昵称，方便好友认出你的守擂队伍。',
      '不授权也能上榜和分享，未设置昵称时显示游戏称号。',
    ], [
      { label: '授权昵称', mount: rect => {
        if (!granted) button = createWechatNameButton(rect, name => void finish(name))
        return () => button?.destroy()
      }, run: () => {
        if (button || reading || !request.current()) return
        if (!granted) return void finish()
        reading = true
        readWechatName(name => void finish(name))
      } },
      { label: '暂不授权', run: () => void finish() },
    ])
    page = modal.currentPage()
  }

  async prompt(modal: Modal, valid: () => boolean, gameId: string): Promise<void> {
    if (this.promptedGame === gameId || this.resolved || this.pending || modal.visible) return
    this.promptedGame = gameId
    await this.request(modal, valid, () => {})
  }
}
