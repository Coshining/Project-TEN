import type { TenData, TenError, TenRequest, TenResponse } from '../src/online/protocol.js'
import type { CollectionRequest } from '../src/collection/protocol.js'
import { Refusal, requireThat } from './core/check.js'
import { atomic, currentUser, digest, limitUsage, sweepExpired, type Store } from './core/store.js'
import { daily, enroll, ranking, submitDaily } from './daily.js'
import { create, history, lookup, replay, start, submitDuel } from './friends.js'
import { load, loadOrdinary, save } from './ordinary.js'
import { handleRewards } from './rewards/index.js'
import { publicEntry } from './victory/board.js'
import { victory, type VictoryRequest } from './victory/index.js'
import { wechatBoard } from './victory/wechat.js'
import { replayVictory } from './victory/fight.js'

type GameRequest = Exclude<TenRequest, CollectionRequest>
type TransactionRequest = Exclude<GameRequest, VictoryRequest | { action: 'submitDaily' | 'ranking' | 'victoryWechat' }>

async function dispatch(store: Store, request: TransactionRequest): Promise<TenData<TransactionRequest['action']>> {
  switch (request.action) {
    case 'save': return save(store, request)
    case 'load': return load(store, request.runId)
    case 'daily': return daily(store)
    case 'enroll': return enroll(store, request)
    case 'create': return create(store, request)
    case 'lookup': return lookup(store, request.key)
    case 'start': return start(store, request)
    case 'submitDuel': return submitDuel(store, request.game)
    case 'history': return history(store)
    case 'replay': {
      try { return await replay(store, request.runId) }
      catch { return replayVictory(store, request.runId) }
    }
    default: throw new Refusal('INVALID', '未知操作')
  }
}

async function perform(owner: string, request: GameRequest, context: unknown) {
  switch (request.action) {
    case 'victoryWechat': return (await wechatBoard(owner, request.cloudID)).map(publicEntry)
    case 'victoryBoard':
    case 'victoryPublish':
    case 'victoryFriend':
    case 'victoryName':
    case 'victoryBonus':
    case 'victoryFight': return victory(owner, request, context)
  }
  if (request.action === 'ranking') return ranking(owner, request.date)
  if (request.action === 'submitDaily') {
    const { date, cleared, score, progress } = await atomic(owner, store => submitDaily(store, request.game))
    return { cleared, score, ...(progress ? { progress } : {}), board: await ranking(owner, date, true) }
  }
  return atomic(owner, store => dispatch(store, request))
}

function failure(error: unknown): TenError {
  if (error instanceof Refusal) return { ok: false, code: error.code, message: error.message }
  return { ok: false, code: 'UNAVAILABLE', message: '云服务暂时无法确认，请稍后重试' }
}

export async function main(event: unknown, context?: unknown): Promise<TenResponse> {
  try {
    requireThat(event && typeof event === 'object' && 'action' in event && typeof event.action === 'string',
      'INVALID', '缺少操作类型')
    requireThat(JSON.stringify(event).length <= 16384, 'LIMIT', '请求过大')
    const openid = currentUser()
    const owner = digest(openid)
    await atomic(owner, limitUsage)
    await sweepExpired().catch(() => undefined)
    if (event.action === 'reward' || event.action === 'profile' || event.action === 'decorate') {
      return await handleRewards(event, {
        openid,
        loadOrdinary: id => atomic(owner, store => loadOrdinary(store, id)),
      })
    }
    return { ok: true, data: await perform(owner, event as GameRequest, context) }
  } catch (error) {
    return failure(error)
  }
}
