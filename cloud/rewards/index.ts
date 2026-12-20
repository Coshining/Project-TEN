import { randomBytes } from 'node:crypto'
import { economy, emptyCollection, village } from '../../src/collection/catalog.js'
import { freeRewards } from '../../src/collection/protocol.js'
import type {
  Collection, ProfileRequest, ProfileResponse, RewardRequest, RewardResponse, RunLedger, VideoClaim, VideoTicket,
} from '../../src/collection/protocol.js'
import { cleared, emptyLedger, finalGame, grantReward, startParty, videoClaim } from '../../src/collection/state.js'
import type { Game } from '../../src/game/rules.js'
import type { RewardContext } from '../context.js'
import { requireThat } from '../core/check.js'
import { parseRequest } from './request.js'
import { withRewards, type RewardStore } from './transaction.js'

declare const process: { env: { WX_AD_ENABLED?: string; WX_AD_UNIT?: string } }

function adUnit(): string {
  if (typeof process === 'undefined' || process.env.WX_AD_ENABLED !== 'true') return ''
  const unit = process.env.WX_AD_UNIT?.trim() ?? ''
  return /^adunit-[A-Za-z0-9_-]+$/.test(unit) ? unit : ''
}

async function ordinary(context: RewardContext, id: string): Promise<Game> {
  const saved = await context.loadOrdinary(id)
  const game = saved && finalGame(saved, id)
  requireThat(game, 'FORBIDDEN', '需要本人已保存的普通冒险结算')
  return game
}

async function prepare(
  store: RewardStore, ledger: RunLedger, game: Game, kind: VideoTicket['kind'],
): Promise<VideoTicket> {
  const adUnitId = adUnit()
  requireThat(adUnitId, 'UNAVAILABLE', '激励视频未配置或已关闭')
  requireThat(ledger.base && !game.tutorial && !ledger[kind], 'FORBIDDEN', '本局不可领取该视频奖励')
  requireThat(kind !== 'party' || cleared(game), 'FORBIDDEN', '普通冒险通关后才能参加狂欢')
  const runId = game.id
  const document = store.ticket(runId, kind)
  const previous = await document.read()
  const now = Date.now()
  if (previous && previous.expiresAt > now && previous.adUnitId === adUnitId) return previous
  const receipt = randomBytes(24).toString('hex')
  const ticket = { runId, kind, adUnitId, receipt, expiresAt: now + 24 * 60 * 60 * 1000 }
  await document.write(ticket)
  return ticket
}

async function confirm(store: RewardStore, request: RewardRequest, ledger: RunLedger): Promise<VideoClaim> {
  const claim = videoClaim(request)
  requireThat(claim, 'INVALID', '缺少完播凭据')
  const ticket = await store.ticket(claim.runId, claim.kind).read()
  requireThat(ticket && ticket.runId === claim.runId && ticket.kind === claim.kind && ticket.receipt === claim.receipt,
    'FORBIDDEN', '完播凭据与本局奖励不符')
  if (!ledger[claim.kind]) {
    requireThat(ticket.expiresAt > Date.now(), 'EXPIRED', '完播凭据已过期')
    const unit = adUnit()
    requireThat(unit && ticket.adUnitId === unit, 'UNAVAILABLE', '视频奖励暂不可用')
  }
  return claim
}

async function reward(store: RewardStore, game: Game, request: RewardRequest): Promise<RewardResponse> {
  const record = store.ledger(game.id)
  const ledger = await record.read() ?? emptyLedger(game.id)
  const collection = await store.collection.read() ?? emptyCollection()
  if (freeRewards && request.kind === 'double' && !request.receipt) {
    requireThat(ledger.runId === game.id && ledger.base, 'FORBIDDEN', '请先领取本局基础材料')
    if (ledger.double) return { runId: game.id, granted: false, materials: collection.materials }
    const materials = collection.materials + economy.base
    await store.collection.write({ ...collection, materials })
    await record.write({ ...ledger, double: true })
    return { runId: game.id, granted: true, materials }
  }
  const verified = request.kind === 'base' ? undefined : await confirm(store, request, ledger)
  const grant = grantReward({ collection, ledger }, game, request, verified)
  requireThat(grant, 'FORBIDDEN', '本局不符合奖励条件')
  if (grant.response.granted) {
    if (request.kind !== 'party') await store.collection.write(grant.collection)
    await record.write(grant.ledger)
  }
  return grant.response
}

async function profile(
  store: RewardStore, collection: Collection, request: ProfileRequest, game?: Game,
): Promise<ProfileResponse> {
  const ledger = request.runId ? await store.ledger(request.runId).read() ?? null : null
  const response: ProfileResponse = { collection, ledger, videoEnabled: !freeRewards && Boolean(adUnit()) && !game?.tutorial }
  if (request.prepare) {
    requireThat(!freeRewards, 'UNAVAILABLE', '奖励已免费开放，请更新游戏后直接领取')
    requireThat(game && ledger, 'FORBIDDEN', '请先领取本局基础材料')
    response.ticket = await prepare(store, ledger, game, request.prepare)
  }
  if (request.enterParty) {
    requireThat(game && ledger, 'FORBIDDEN', '本局没有狂欢资格')
    const result = startParty(ledger, game)
    requireThat(result, 'FORBIDDEN', '狂欢资格未取得或已使用')
    await store.ledger(game.id).write(result.ledger)
    response.ledger = result.ledger
    response.partyEntry = result.entry
  }
  return response
}

export async function handleRewards(event: unknown, context: RewardContext): Promise<{
  ok: true; data: RewardResponse | ProfileResponse
}> {
  requireThat(typeof context.openid === 'string' && context.openid.trim(), 'FORBIDDEN', '需要微信身份')
  const request = parseRequest(event)
  if (request.action === 'reward') {
    const game = await ordinary(context, request.runId)
    const data = await withRewards(context.openid, store => reward(store, game, request))
    return { ok: true, data }
  }
  const game = request.action === 'profile' && request.runId ? await ordinary(context, request.runId) : undefined
  const data = await withRewards(context.openid, async store => {
    const current = await store.collection.read() ?? emptyCollection()
    if (request.action === 'profile') return profile(store, current, request, game)
    const collection = village(current, request.change)
    if (collection !== current) await store.collection.write(collection)
    return { collection, ledger: null, videoEnabled: !freeRewards && Boolean(adUnit()) }
  })
  return { ok: true, data }
}
