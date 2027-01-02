import type { TenError, TenRequest, TenResponse } from '../src/online/protocol.js'
import type { CollectionRequest } from '../src/collection/protocol.js'
import { Refusal, requireThat } from './core/check.js'
import { atomicLimited, currentUser, digest, reader } from './core/store.js'
import { daily, enroll, ranking, submitDaily } from './daily.js'
import { create, history, lookup, replay, start, submitDuel } from './friends.js'
import { load, loadOrdinary, save } from './ordinary.js'
import { handleRewards } from './rewards/index.js'
import { settle } from './settlement.js'
import { publicEntry } from './victory/board.js'
import { victory } from './victory/index.js'
import { wechatBoard } from './victory/wechat.js'
import { replayVictory } from './victory/fight.js'

type GameRequest = Exclude<TenRequest, CollectionRequest>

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
    const { date, cleared, score, progress } = await atomicLimited(owner, store => submitDaily(store, request.game))
    return { cleared, score, ...(progress ? { progress } : {}), board: await ranking(owner, date) }
  }
  switch (request.action) {
    case 'load': return load(reader(owner), request.runId)
    case 'daily': return daily(reader(owner))
    case 'lookup': return lookup(reader(owner), request.key)
    case 'history': return history(reader(owner))
    case 'replay': {
      const store = reader(owner)
      try { return await replay(store, request.runId) }
      catch { return replayVictory(store, request.runId) }
    }
    case 'save': return atomicLimited(owner, store => save(store, request))
    case 'enroll': return atomicLimited(owner, store => enroll(store, request))
    case 'create': return atomicLimited(owner, store => create(store, request))
    case 'start': return atomicLimited(owner, store => start(store, request))
    case 'submitDuel': return atomicLimited(owner, store => submitDuel(store, request.game))
    default: throw new Refusal('INVALID', '未知操作')
  }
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
    if (event.action === 'settle') {
      return { ok: true, data: await settle(owner, (event as TenRequest<'settle'>).game) }
    }
    if (event.action === 'reward' || event.action === 'profile' || event.action === 'decorate') {
      return await handleRewards(event, {
        openid,
        loadOrdinary: id => loadOrdinary(reader(owner), id),
      })
    }
    return { ok: true, data: await perform(owner, event as GameRequest, context) }
  } catch (error) {
    return failure(error)
  }
}
