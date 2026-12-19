declare const __WX_AD_UNIT__: string

type Closed = (result?: { isEnded?: boolean }) => void
type Failed = () => void
type Video = {
  load(): Promise<void>
  show(): Promise<void>
  onClose(handler: Closed): void
  offClose(handler: Closed): void
  onError(handler: Failed): void
  offError(handler: Failed): void
  destroy?(): void
}

declare const wx: {
  createRewardedVideoAd?(options: {
    adUnitId: string
    disableFallbackSharePage: true
    multiton: true
  }): Video
}

export const adUnitId = typeof __WX_AD_UNIT__ === 'string' ? __WX_AD_UNIT__.trim() : ''
export const configured = Boolean(adUnitId && typeof wx !== 'undefined' && wx.createRewardedVideoAd)
type Result = 'ended' | 'interrupted' | 'unavailable'

export class RewardedVideo {
  private video?: Video
  private loaded = false
  private resolve?: (result: Result) => void
  private retryAt = 0

  private detach?: () => void

  private release(result: Result): void {
    const { detach, resolve } = this
    this.detach = undefined
    this.resolve = undefined
    this.loaded = false
    this.video = undefined
    if (result === 'unavailable') this.retryAt = Date.now() + 60000
    resolve?.(result)
    try {
      detach?.()
    } catch {
      this.retryAt = Infinity
    }
  }

  ready(): boolean {
    if (!configured || Date.now() < this.retryAt) return false
    if (this.video) return this.loaded && !this.resolve
    try {
      const video = wx.createRewardedVideoAd?.({ adUnitId, multiton: true, disableFallbackSharePage: true })
      if (!video) throw new Error('广告不可用')
      const failed = () => {
        if (this.video === video) this.release('unavailable')
      }
      const closed: Closed = result => {
        if (this.video !== video || !this.resolve) return
        this.release(result?.isEnded === true ? 'ended' : 'interrupted')
      }
      this.video = video
      this.detach = () => {
        video.offError(failed)
        video.offClose(closed)
        video.destroy?.()
      }
      video.onError(failed)
      video.onClose(closed)
      video.load().then(() => {
        if (this.video === video) this.loaded = true
      }, failed)
    } catch {
      this.release('unavailable')
    }
    return false
  }

  show(shown: () => void): Promise<Result> {
    const video = this.video
    if (!video || !this.loaded || this.resolve) return Promise.resolve('unavailable')
    return new Promise(resolve => {
      this.resolve = resolve
      try {
        video.show().then(shown, () => {
          if (this.video === video) this.release('unavailable')
        })
      } catch {
        this.release('unavailable')
      }
    })
  }
}
