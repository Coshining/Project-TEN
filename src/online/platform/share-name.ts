import { call } from '../client.js'
import { requestWechatName } from './wechat.js'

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

  start(valid: () => boolean, share: () => void): void {
    if (this.pending) return
    if (this.resolved) return share()

    let dispose: (() => void) | undefined
    let saving = false
    const request = {
      current: () => this.pending === request && valid(),
      cancel: () => {
        dispose?.()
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
    dispose = requestWechatName(name => void choose(name))
  }
}
