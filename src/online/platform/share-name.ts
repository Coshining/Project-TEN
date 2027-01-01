import { call } from '../client.js'
import { createWechatNameButton, type NameButton, type NameButtonRect } from './wechat.js'

export class ShareName {
  private resolved = false
  private share?: () => void
  private pending?: { current: () => boolean; share: () => void }
  private button?: NameButton
  private rect?: NameButtonRect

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

  prepare(valid: () => boolean, share: () => void): void {
    this.share = share
    if (this.pending || this.resolved) return
    this.pending = { current: () => valid(), share }
    this.ensureButton()
  }

  fire(share: () => void): void {
    if (this.pending) return
    share()
  }

  position(rect: NameButtonRect): void {
    this.rect = rect
    this.ensureButton()
  }

  resolve(name?: string): void {
    const pending = this.pending
    if (!pending || !pending.current()) return
    this.pending = undefined
    this.resolved = true
    void this.save(name, pending.share)
  }

  tap(name?: string): void {
    if (this.pending) return this.resolve(name)
    this.fire(this.share ?? (() => undefined))
  }

  private ensureButton(): void {
    if (!this.rect || this.button) return
    this.button = createWechatNameButton(this.rect, name => this.tap(name))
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
