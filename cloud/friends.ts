import { randomBytes } from 'node:crypto'
import { duel, type Battle } from '../src/combat/index.js'
import { version, type Game } from '../src/game/rules.js'
import type { Challenge, DuelResult, Match, TenRequest } from '../src/online/protocol.js'
import { completed, extendsGame, requireThat, runId } from './core/check.js'
import type { Host, Store } from './core/store.js'
import { official } from './ordinary.js'

function normalize(key: string): string {
  requireThat(typeof key === 'string' && /^(?:[a-f0-9]{8}|[a-f0-9]{32})$/i.test(key), 'INVALID', '无效的挑战编号或短码')
  return key.toUpperCase()
}

async function findHost(store: Store, key: string): Promise<Host> {
  const token = normalize(key)
  const id = token.length === 8 ? (await store.read('code', token))?.id : token
  const host = id && await store.read('challenge', id)
  requireThat(host, 'NOT_FOUND', '挑战不存在，请检查短码')
  requireThat(host.card.expiresAt > store.now, 'EXPIRED', '挑战已过期')
  requireThat(host.card.version === version, 'VERSION', '挑战规则已更新')
  return host
}

export async function lookup(store: Store, key: string): Promise<Challenge> {
  return (await findHost(store, key)).card
}

function representative(game: Game, battle: Battle) {
  const star = game.team.find(member => member.id === battle.star)
  requireThat(star, 'INVALID', '无法确定代表队员')
  return star
}

export async function create(store: Store, request: TenRequest<'create'>): Promise<Challenge> {
  const { kind } = request
  requireThat(kind === 'blind' || kind === 'arena', 'INVALID', '无效的挑战类型')
  const { game, battle } = await official(store, request.game)
  const key = store.personal(`${game.id}:${kind}`)
  const previous = await store.read('published', key)
  if (previous) return lookup(store, previous.id)
  const id = randomBytes(16).toString('hex').toUpperCase()
  const code = randomBytes(4).toString('hex').toUpperCase()
  requireThat(!await store.read('code', code) && !await store.read('challenge', id), 'CONFLICT', '生成编号冲突，请重试')
  const base = { id, code, version, seed: game.seed, expiresAt: store.now + 7 * 86400000 }
  const card: Challenge = kind === 'blind' ? { ...base, kind } : {
    ...base, kind, team: game.team, star: representative(game, battle), defenses: 0, revision: 1,
  }
  await store.write('challenge', id, { owner: store.owner, game, card })
  await store.write('code', code, { id })
  await store.write('published', key, { id })
  return card
}

export async function start(store: Store, request: TenRequest<'start'>): Promise<Challenge> {
  const key = store.personal(runId(request.runId))
  const binding = await store.read('run', key)
  if (binding) {
    const token = normalize(request.key)
    requireThat(binding.kind === 'duel' && [binding.host.card.id, binding.host.card.code].includes(token),
      'CONFLICT', '局号已绑定其他题目')
    return binding.host.card
  }
  const host = await findHost(store, request.key)
  requireThat(host.owner !== store.owner, 'FORBIDDEN', '不能挑战自己的阵容')
  const { card } = host
  if (card.kind === 'arena' && request.revision !== undefined) {
    requireThat(request.revision === card.revision, 'CONFLICT', '擂主已更换，请刷新阵容')
  }
  await store.write('run', key, { kind: 'duel', host })
  return card
}

async function resolveArena(store: Store, snapshot: Challenge, game: Game, battle: Battle): Promise<Match['outcome']> {
  if (snapshot.kind === 'blind') return 'blind'
  const active = await store.read('challenge', snapshot.id)
  if (!active || active.card.kind !== 'arena' || active.card.revision !== snapshot.revision) return 'stale'
  const { card } = active
  if (battle.result === '胜利') {
    const successor = {
      ...card, revision: card.revision + 1, defenses: 0, team: game.team, star: representative(game, battle),
    }
    await store.write('challenge', card.id, { card: successor, owner: store.owner, game })
    return 'captured'
  }
  if (battle.result === '失败') {
    await store.write('challenge', card.id, { ...active, card: { ...card, defenses: card.defenses + 1 } })
    return 'defended'
  }
  return 'draw'
}

function fight(game: Game, host: Host) {
  const { card } = host
  requireThat(card.seed === game.seed && card.version === game.version, 'CONFLICT', '题目与开局记录不一致')
  const opponent = completed(host.game).game
  requireThat(opponent.seed === card.seed, 'CONFLICT', '对手快照与开局题目不一致')
  return { team: game.team, opponent: opponent.team, battle: duel(game.team, opponent.team) }
}

export async function submitDuel(store: Store, input: Game): Promise<DuelResult> {
  const { game } = completed(input)
  const key = store.personal(game.id)
  const binding = await store.read('run', key)
  requireThat(binding?.kind === 'duel', 'FORBIDDEN', '该局未绑定好友挑战')
  const { host } = binding
  const { card } = host
  if (binding.game && binding.match) {
    requireThat(extendsGame(game, binding.game), 'CONFLICT', '本局已提交其他选择')
    return { ...binding.match, ...fight(game, host) }
  }
  requireThat(card.expiresAt > store.now, 'EXPIRED', '挑战已过期')
  const result = fight(game, host)
  const previous = await history(store)
  const outcome = await resolveArena(store, card, game, result.battle)
  const match: Match = {
    runId: game.id, challengeId: card.id, kind: card.kind, settledAt: store.now,
    revision: card.kind === 'arena' ? card.revision : 1, result: result.battle.result, outcome,
  }
  await store.write('run', key, { ...binding, game, match })
  await store.write('history', store.owner, { matches: [match, ...previous.slice(0, 29)] })
  return { ...match, ...result }
}

export async function history(store: Store): Promise<Match[]> {
  return (await store.read('history', store.owner))?.matches ?? []
}

export async function replay(store: Store, id: string): Promise<DuelResult> {
  const binding = await store.read('run', store.personal(runId(id)))
  requireThat(binding?.kind === 'duel' && binding.game && binding.match, 'NOT_FOUND', '未找到本人已结算的对战')
  return { ...binding.match, ...fight(completed(binding.game).game, binding.host) }
}
