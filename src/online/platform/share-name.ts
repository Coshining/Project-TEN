import { call } from '../client.js'
import { createWechatNameButton, readWechatName, userInfoScope, type NameButton } from './wechat.js'

export class ShareName {
  private resolved = false
  private pending?: { current: () => boolean; share: () => void }
  private button?: NameButton

  get waiting(): boolean {
    return this.pending !== undefined
  }

  cancel(): void {
    this.pending = undefined
    this.destroyButton()
  }

  checkClosed(): void {
    if (this.pending && !this.pending.current()) this.cancel()
  }

  needsName(): boolean {
    return !this.resolved
  }

  authorize(valid: () => boolean, share: () => void): void {
    if (this.pending) return
    if (this.resolved) return share()
    this.pending = { current: () => valid(), share }
    void this.prepare()
  }

  decline(share: () => void): void {
    if (this.resolved) return share()
    this.pending = undefined
    this.destroyButton()
    this.resolved = true
    share()
  }

  resolve(name?: string): void {
    const pending = this.pending
    if (!pending || !pending.current()) return
    this.pending = undefined
    this.destroyButton()
    this.resolved = true
    void this.save(name, pending.share)
  }

  private async prepare(): Promise<void> {
    if (!this.pending || this.button) return
    if (await userInfoScope()) return readWechatName(name => this.resolve(name))
    if (!this.pending) return
    this.button = createWechatNameButton(name => this.resolve(name))
    if (!this.button) this.resolve()
  }

  private destroyButton(): void {
    try { this.button?.destroy() } catch {}
    this.button = undefined
  }

  private async save(name: string | undefined, share: () => void): Promise<void> {
    if (name) await call<'victoryName'>({ action: 'victoryName', displayName: name }).catch(() => undefined)
    share()
  }
}
