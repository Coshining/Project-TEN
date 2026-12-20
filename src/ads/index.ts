import { freeRewards, type PartyEntry, type VideoClaim, type VideoKind, type VideoTicket } from '../collection/protocol.js'
import { mode, type Game } from '../game/rules.js'
import { call, enabled } from '../online/client.js'
import { track } from '../ops/index.js'
import type { Modal } from '../ui/modal.js'
import { Claims } from './queue.js'
import { adUnitId, configured, RewardedVideo } from './wechat.js'

type Offer = { runId: string; kind: VideoKind; action?: 'watch' | 'enter'; retryAt: number }
export type RewardAction = { label: string; badge: '补领' | '狂欢' | '翻倍' | '测试'; run: () => void }
type RewardMenu = { party?: RewardAction; more?: RewardAction }

export class Ads {
  private readonly claims = new Claims()
  private readonly video = new RewardedVideo()
  private offer?: Offer
  private prepared?: VideoTicket
  private busy = false
  private doubled?: string
  private feedback?: { runId: string; title: string; message: string }
  private notice?: { title: string; message: string }

  constructor(
    private readonly modal: Modal,
    private readonly launch: (entry: PartyEntry) => void,
    private readonly refresh: () => void,
  ) {}

  private async inspect(offer: Offer): Promise<void> {
    const { runId, kind } = offer
    offer.retryAt = Infinity
    try {
      const { ledger, videoEnabled } = await call<'profile'>({ action: 'profile', runId })
      if (this.offer !== offer) return
      if (!ledger?.base || ledger.runId !== runId) {
        offer.retryAt = Date.now() + 5000
        return
      }
      if (ledger.partyStarted && this.claims.party === runId) this.claims.consumed(runId)
      if (ledger.party && !ledger.partyStarted) {
        this.claims.rememberParty(runId)
        if (kind === 'party') offer.action = 'enter'
      }
      if (videoEnabled === true && !ledger[kind]) {
        offer.action = 'watch'
      }
    } catch {
      offer.retryAt = Date.now() + 15000
    }
  }

  private async confirm(claim: VideoClaim): Promise<void> {
    try {
      await this.claims.redeem(claim)
    } catch (error) {
      if (error instanceof Error && error.message === '完播凭据已过期') {
        this.claims.expire(claim)
        this.offer = undefined
        this.notice = { title: '补领已过期', message: '云端已确认凭据过期，本次未发放额外奖励。' }
        return
      }
      this.notice = { title: '暂未确认奖励', message: '请联网后点击补领，无需重新观看。' }
      return
    }
    this.offer = undefined
    this.refresh()
    if (claim.kind === 'double') {
      this.notice = { title: '双倍材料已确认', message: '可在动物村查看材料。' }
    }
  }

  private async watch(game: Game, ticket: VideoTicket): Promise<void> {
    const { runId } = ticket
    if (ticket.expiresAt <= Date.now()) throw new Error('视频凭据已过期，请重新打开。')
    const result = await this.video.show(() => track('视频展示', runId, mode))
    if (result === 'unavailable') throw new Error('暂无可用视频，请稍后再试。')
    track('视频关闭', runId, mode)
    if (result !== 'ended') {
      this.notice = { title: '未完整观看', message: '未领取额外奖励，基础材料不受影响。' }
      return
    }
    const claim = this.claims.enqueue(game, ticket)
    if (this.offer?.runId === runId) this.offer.action = undefined
    await this.confirm(claim)
  }

  private async prepare(game: Game, kind: VideoKind): Promise<void> {
    const runId = game.id
    if (!this.claims.save()) throw new Error('无法保存补领记录，请检查本地存储后重试。')
    const response = await call<'profile'>({ action: 'profile', runId, prepare: kind })
    const { ticket, ledger } = response
    if (!response.videoEnabled || !ledger?.base || ledger.runId !== runId || ledger[kind] ||
        !ticket || ticket.runId !== runId || ticket.kind !== kind || ticket.adUnitId !== adUnitId ||
        !ticket.receipt?.trim() || !Number.isFinite(ticket.expiresAt) || ticket.expiresAt <= Date.now()) {
      throw new Error('视频资格暂不可用，基础材料不受影响。')
    }
    this.prepared = ticket
  }

  private prompt(game: Game, ticket: VideoTicket): void {
    this.prepared = undefined
    if (ticket.runId !== game.id) return
    const party = ticket.kind === 'party'
    this.modal.show(party ? '狂欢挑战' : '双倍材料', [
      party ? '完整观看视频后，保留这支队伍，另发五只挑战隐藏首领。' : '完整观看视频后，再领一份本局的基础材料。',
      '关闭或中途退出不影响基础奖励。',
    ], [{ label: '观看视频', run: () => {
      this.modal.close()
      void this.perform(() => this.watch(game, ticket))
    } }])
  }

  private async enter(runId: string): Promise<void> {
    const { ledger } = await call<'profile'>({ action: 'profile', runId })
    if (ledger?.runId !== runId || !ledger.party || ledger.partyStarted) {
      this.claims.consumed(runId)
      throw new Error('本局狂欢资格不可用或已经使用。')
    }
    const { partyEntry } = await call<'profile'>({ action: 'profile', runId, enterParty: true })
    if (partyEntry?.runId !== runId || partyEntry.extra !== 5 || !partyEntry.team.length) {
      throw new Error('云端未确认狂欢阵容。')
    }
    this.claims.consumed(runId)
    if (this.offer?.runId === runId) this.offer = undefined
    this.launch(partyEntry)
  }

  private async perform(work: () => Promise<void>): Promise<void> {
    if (this.busy) return
    this.busy = true
    try {
      await work()
    } catch (error) {
      this.offer = undefined
      this.notice = { title: '暂不可用', message: error instanceof Error ? error.message : '请稍后再试。' }
    } finally {
      this.busy = false
    }
  }

  private queued(runId: string): RewardAction | undefined {
    const claim = this.claims.next
    if (claim) {
      const source = claim.runId === runId ? '本局' : '旧局'
      const label = claim.kind === 'party' ? '补领狂欢资格' : '补领双倍材料'
      return { label: `${source}·${label}`, badge: '补领', run: () => void this.perform(() => this.confirm(claim)) }
    }
    const party = this.claims.party
    if (party && party !== runId) {
      return { label: '进入旧局狂欢', badge: '狂欢', run: () => void this.perform(() => this.enter(party)) }
    }
  }

  private current(game: Game, won: boolean): RewardAction | undefined {
    const kind = won ? 'party' : 'double'
    if (this.offer?.runId !== game.id || this.offer.kind !== kind) {
      this.offer = { runId: game.id, kind, retryAt: 0 }
    }
    if (Date.now() >= this.offer.retryAt) void this.inspect(this.offer)
    if (won && this.offer.action === 'enter') {
      return { label: '进入狂欢', badge: '狂欢', run: () => void this.perform(() => this.enter(game.id)) }
    }
    if (this.offer.action !== 'watch' || this.claims.next?.runId === game.id || !this.video.ready()) return
    const label = won ? '看视频·狂欢' : '看视频 · 材料翻倍'
    return { label, badge: won ? '狂欢' : '翻倍', run: () => void this.perform(() => this.prepare(game, kind)) }
  }

  private async claimDouble(runId: string): Promise<void> {
    if (this.busy || this.doubled === runId) return
    this.busy = true
    try {
      const reward = await call<'reward'>({ action: 'reward', kind: 'double', runId })
      if (reward.runId !== runId || typeof reward.granted !== 'boolean' || !Number.isFinite(reward.materials)) {
        throw new Error('未能确认本局材料，请重试。')
      }
      this.doubled = runId
      this.refresh()
      this.feedback = {
        runId, title: reward.granted ? '双倍材料已到账' : '本局已领取双倍材料',
        message: `动物村现有 ${reward.materials} 份材料。`,
      }
    } catch {
      this.feedback = { runId, title: '暂未确认材料', message: '请联网后重试，同局不会重复发放。' }
    } finally {
      this.busy = false
    }
  }

  private freeMenu(game: Game, won: boolean, ready: boolean): RewardMenu {
    const runId = game.id
    if (this.feedback?.runId === runId && !this.modal.visible) {
      this.modal.show(this.feedback.title, [this.feedback.message])
      this.feedback = undefined
    }
    const menu: RewardMenu = {}
    if (won) {
      menu.party = {
        label: '免费狂欢', badge: '狂欢',
        run: () => this.launch({ runId, team: game.team, extra: 5 }),
      }
    }
    if (enabled && ready && !this.busy && this.doubled !== runId) {
      menu.more = { label: '免费领双倍材料', badge: '翻倍', run: () => void this.claimDouble(runId) }
    }
    return menu
  }

  update(game: Game, won: boolean, ready: boolean): RewardMenu | undefined {
    if (game.mode !== mode || game.phase !== 'result') return
    if (freeRewards) return this.freeMenu(game, won, ready)
    if (!ready || !enabled || !configured || game.tutorial) return
    if (!this.claims.restore() || this.busy) return
    if (this.prepared && this.modal.visible) return
    if (this.prepared) this.prompt(game, this.prepared)
    if (this.notice) {
      if (this.modal.visible) return
      this.modal.show(this.notice.title, [this.notice.message])
      this.notice = undefined
    }
    const more = this.queued(game.id)
    const current = won || !more ? this.current(game, won) : undefined
    return won ? { party: current, more } : { more: more ?? current }
  }
}
