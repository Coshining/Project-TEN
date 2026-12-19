import type { VideoClaim, VideoTicket } from '../collection/protocol.js'
import { acknowledge, queueVideo, videoClaim } from '../collection/state.js'
import { mode, type Game } from '../game/rules.js'
import { call } from '../online/client.js'
import { track } from '../ops/index.js'

type Archive = { pending: VideoClaim[]; parties: string[] }
declare const wx: {
  getStorageSync(key: string): unknown
  setStorageSync(key: string, value: Archive): void
}

const key = 'project-ten:video-rewards:v1'

function validClaim(value: unknown): value is VideoClaim {
  if (!value || typeof value !== 'object') return false
  if (!('action' in value) || value.action !== 'reward') return false
  if (!('runId' in value) || typeof value.runId !== 'string' || !value.runId) return false
  if (!('kind' in value) || (value.kind !== 'double' && value.kind !== 'party')) return false
  if (!('receipt' in value) || typeof value.receipt !== 'string') return false
  if (!('isEnded' in value) || value.isEnded !== true) return false
  return Boolean(videoClaim({
    action: value.action, runId: value.runId, kind: value.kind, receipt: value.receipt, isEnded: true,
  }))
}

export class Claims {
  private pending: VideoClaim[] = []
  private parties: string[] = []
  private loaded = false
  private dirty = false

  restore(): boolean {
    if (this.loaded) return true
    try {
      const saved = wx.getStorageSync(key)
      if (saved) {
        if (typeof saved !== 'object' || !('pending' in saved) || !('parties' in saved)) return false
        if (!Array.isArray(saved.pending) || !Array.isArray(saved.parties)) return false
        this.pending = saved.pending.filter(validClaim)
        this.parties = saved.parties.filter((id: unknown): id is string => typeof id === 'string' && !!id)
      }
      this.loaded = true
      return true
    } catch {
      return false
    }
  }

  save(): boolean {
    try {
      wx.setStorageSync(key, { pending: this.pending, parties: this.parties })
      this.dirty = false
      return true
    } catch {
      this.dirty = true
      return false
    }
  }

  get next(): VideoClaim | undefined {
    return this.pending[0]
  }

  get party(): string | undefined {
    return this.parties[0]
  }

  rememberParty(runId: string): void {
    if (this.parties.includes(runId)) return
    this.parties.push(runId)
    this.save()
  }

  consumed(runId: string): void {
    this.parties = this.parties.filter(id => id !== runId)
    this.save()
  }

  expire(claim: VideoClaim): void {
    this.pending = this.pending.filter(item => item !== claim)
    this.save()
  }

  enqueue(game: Game, ticket: VideoTicket): VideoClaim {
    const updated = queueVideo(this.pending, game, ticket, true)
    if (updated === this.pending) throw new Error('未能确认本局视频资格。')
    this.pending = updated
    this.save()
    return updated[updated.length - 1]
  }

  async redeem(claim: VideoClaim): Promise<void> {
    if (this.dirty) this.save()
    const response = await call<'reward'>(claim)
    if (response.runId !== claim.runId || typeof response.granted !== 'boolean') {
      throw new Error('奖励确认失败，请重试。')
    }
    this.pending = acknowledge(this.pending, claim, response)
    if (claim.kind === 'party' && !this.parties.includes(claim.runId)) this.parties.push(claim.runId)
    this.save()
    if (response.granted) track(claim.kind === 'party' ? '狂欢资格到账' : '双倍材料到账', claim.runId, mode)
  }
}
