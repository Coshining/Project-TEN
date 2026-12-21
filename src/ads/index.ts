import { freeRewards, type PartyEntry, type VideoClaim, type VideoTicket } from '../collection/protocol.js'
import { mode, type Game } from '../game/rules.js'
import { call, enabled } from '../online/client.js'
import { track } from '../ops/index.js'
import type { Modal } from '../ui/modal.js'
import { adPreview, partyPreview } from './preview.js'
import { Claims } from './queue.js'
import { adUnitId, configured, RewardedVideo } from './wechat.js'

type Offer = { runId: string; canWatch?: boolean; retryAt: number }
type PartyAction = { label: string; run: () => void }
type PartyLauncher = (entry: PartyEntry) => boolean

export class Ads {
  private readonly claims = new Claims()
  private readonly video = new RewardedVideo()
  private offer?: Offer
  private prepared?: VideoTicket
  private busy = false
  private notice?: { title: string; message: string }
  private readonly usedRunIds = new Set<string>()

  constructor(
    private readonly modal: Modal,
    private readonly launch: PartyLauncher,
  ) {}

  private usedAction(): PartyAction {
    return {
      label: '狂欢已使用',
      run: () => this.modal.show('狂欢已使用', ['本局狂欢已经开始，退出后不能再次进入。']),
    }
  }

  private async inspect(offer: Offer): Promise<void> {
    const { runId } = offer
    offer.retryAt = Infinity
    try {
      const { ledger, videoEnabled } = await call<'profile'>({ action: 'profile', runId })
      if (this.offer !== offer) return
      if (!ledger?.base || ledger.runId !== runId) {
        offer.retryAt = Date.now() + 5000
        return
      }
      if (ledger.party && !ledger.partyStarted) this.claims.rememberParty(runId)
      offer.canWatch = videoEnabled === true && !ledger.party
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
  }

  private async watch(game: Game, ticket: VideoTicket): Promise<void> {
    const { runId } = ticket
    if (ticket.expiresAt <= Date.now()) throw new Error('视频凭据已过期，请重新打开。')
    const result = await this.video.show(() => track('视频展示', runId, mode))
    if (result === 'unavailable') throw new Error('暂无可用视频，请稍后再试。')
    track('视频关闭', runId, mode)
    if (result !== 'ended') {
      this.notice = { title: '未完整观看', message: '未获得狂欢资格，可重新观看。' }
      return
    }
    const claim = this.claims.enqueue(game, ticket)
    if (this.offer?.runId === runId) this.offer = undefined
    await this.confirm(claim)
  }

  private async prepare(game: Game): Promise<void> {
    const runId = game.id
    if (!this.claims.save()) throw new Error('无法保存补领记录，请检查本地存储后重试。')
    const response = await call<'profile'>({ action: 'profile', runId, prepare: 'party' })
    const { ticket, ledger } = response
    if (!response.videoEnabled || !ledger?.base || ledger.runId !== runId || ledger.party ||
        !ticket || ticket.runId !== runId || ticket.kind !== 'party' || ticket.adUnitId !== adUnitId ||
        !ticket.receipt?.trim() || !Number.isFinite(ticket.expiresAt) || ticket.expiresAt <= Date.now()) {
      throw new Error('狂欢视频暂不可用，请稍后重试。')
    }
    this.prepared = ticket
  }

  private prompt(game: Game, ticket: VideoTicket): void {
    this.prepared = undefined
    if (ticket.runId !== game.id) return
    this.modal.show('狂欢挑战', [
      '完整观看视频后，保留这支队伍，另发五只挑战隐藏首领。',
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
    this.usedRunIds.add(runId)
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

  private queued(runId: string): PartyAction | undefined {
    const claim = this.claims.next
    if (claim) {
      const label = claim.runId === runId ? '补领狂欢' : '补领旧局狂欢'
      return { label, run: () => void this.perform(() => this.confirm(claim)) }
    }
    const party = this.claims.party
    if (party) {
      const label = party === runId ? '开始狂欢' : '开始旧局狂欢'
      return { label, run: () => void this.perform(() => this.enter(party)) }
    }
  }

  update(game: Game, won: boolean, ready: boolean): PartyAction | undefined {
    if (game.mode !== mode || game.phase !== 'result') return
    if (freeRewards) {
      if (!won) return
      if (this.usedRunIds.has(game.id)) return this.usedAction()
      return { label: '狂欢模式', run: () => {
        if (this.launch({ runId: game.id, team: game.team, extra: 5 })) this.usedRunIds.add(game.id)
      } }
    }
    if (this.usedRunIds.has(game.id)) return this.usedAction()
    if (adPreview) return won ? partyPreview(this.modal, game, entry => {
      if (this.launch(entry)) this.usedRunIds.add(entry.runId)
    }) : undefined
    if (!enabled || this.busy || !this.claims.restore()) return
    if (this.prepared && this.modal.visible) return
    if (this.prepared) this.prompt(game, this.prepared)
    if (this.notice) {
      if (this.modal.visible) return
      this.modal.show(this.notice.title, [this.notice.message])
      this.notice = undefined
    }
    const queued = this.queued(game.id)
    if (queued) return queued
    if (!won || !ready || !configured || game.tutorial) return
    if (this.offer?.runId !== game.id) this.offer = { runId: game.id, retryAt: 0 }
    if (Date.now() >= this.offer.retryAt) void this.inspect(this.offer)
    if (!this.offer.canWatch || !this.video.ready()) return
    return { label: '看视频·狂欢', run: () => void this.perform(() => this.prepare(game)) }
  }
}
