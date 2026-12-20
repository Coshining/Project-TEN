import { randomBytes } from 'node:crypto'
import { duel, type Battle } from '../src/combat/index.js'
import { version, type Game } from '../src/game/rules.js'
import type { Challenge, DuelResult, Match, TenRequest } from '../src/online/protocol.js'
import { completed, extendsGame, requireThat, runId } from './core/check.js'
import { digest, type Host, type Store } from './core/store.js'
import { official } from './ordinary.js'
import { publishVictory } from './victory/board.js'

const challengeLifetime = 7 * 86400000
const replayLifetime = 30 * 86400000

type DuelCard = Extract<Challenge, { kind: 'blind' | 'arena' }>

function duelCard(host: Host): DuelCard {
  const { card } = host
  requireThat(card.kind === 'blind' || card.kind === 'arena', 'FORBIDDEN', '求助分享仅用于挑战首领')
  return card
}

function requireReplay(match: Match, now: number): void {
  requireThat(match.settledAt + replayLifetime > now, 'EXPIRED', '对战回放已超过保留期限')
}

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
  requireThat(kind === 'blind' || kind === 'arena' || kind === 'rescue', 'INVALID', '无效的挑战类型')
  const { game, battle } = await official(store, request.game)
  requireThat(kind !== 'rescue' || battle.result !== '胜利', 'FORBIDDEN', '只有未通关的普通冒险可以求助')
  const publish = kind === 'arena' && request.publish === true
  requireThat(!publish || battle.result === '胜利', 'FORBIDDEN', '只有普通冒险通关阵容可以公开上榜')
  const key = store.personal(`${game.id}:${kind}`)
  const previous = await store.read('published', key)
  if (previous) {
    const active = await store.read('challenge', previous.id)
    if (active && active.owner === store.owner && active.game.id === game.id &&
      active.card.kind === kind && active.card.version === version && active.card.expiresAt > store.now) {
      if (publish) await publishVictory(store, game)
      return active.card
    }
  }
  const id = randomBytes(16).toString('hex').toUpperCase()
  const code = randomBytes(4).toString('hex').toUpperCase()
  requireThat(!await store.read('code', code) && !await store.read('challenge', id), 'CONFLICT', '生成编号冲突，请重试')
  const base = { id, code, version, seed: game.seed, expiresAt: store.now + challengeLifetime }
  const card: Challenge = kind === 'arena' ? {
    ...base, kind, team: game.team, star: representative(game, battle), defenses: 0, revision: 1,
  } : { ...base, kind }
  if (publish) await publishVictory(store, game)
  await store.write('challenge', id, { owner: store.owner, game, card }, card.expiresAt)
  await store.write('code', code, { id }, card.expiresAt)
  await store.write('published', key, { id }, card.expiresAt)
  return card
}

export async function start(store: Store, request: TenRequest<'start'>): Promise<Challenge> {
  const key = store.personal(runId(request.runId))
  const binding = await store.read('run', key)
  if (binding) {
    requireThat(binding.kind !== 'retired', 'EXPIRED', '对局已过期')
    const token = normalize(request.key)
    requireThat(binding.kind === 'duel' && [binding.host.card.id, binding.host.card.code].includes(token),
      'CONFLICT', '局号已绑定其他题目')
    requireThat(binding.host.card.expiresAt > store.now, 'EXPIRED', '挑战已过期')
    return duelCard(binding.host)
  }
  const host = await findHost(store, request.key)
  const card = duelCard(host)
  requireThat(host.owner !== store.owner, 'FORBIDDEN', '不能挑战自己的阵容')
  if (card.kind === 'arena' && request.revision !== undefined) {
    requireThat(request.revision === card.revision, 'CONFLICT', '擂主已更换，请刷新阵容')
  }
  await store.write('run', key, { kind: 'duel', host }, card.expiresAt)
  return card
}

async function resolveArena(store: Store, snapshot: DuelCard, game: Game, battle: Battle): Promise<Match['outcome']> {
  if (snapshot.kind === 'blind') return 'blind'
  const active = await store.read('challenge', snapshot.id)
  if (!active || active.card.kind !== 'arena' || active.card.revision !== snapshot.revision) return 'stale'
  const { card } = active
  if (battle.result === '胜利') {
    const successor = {
      ...card, revision: card.revision + 1, defenses: 0, team: game.team, star: representative(game, battle),
    }
    await store.write('challenge', card.id, { card: successor, owner: store.owner, game }, card.expiresAt)
    return 'captured'
  }
  if (battle.result === '失败') {
    const defended = { ...active, card: { ...card, defenses: card.defenses + 1 } }
    await store.write('challenge', card.id, defended, card.expiresAt)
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

async function record(store: Store, owner: string, match: Match, previous: Match[]): Promise<void> {
  const others = previous.filter(row => row.runId !== match.runId)
  await store.write('history', owner, { matches: [match, ...others.slice(0, 29)] }, store.now + replayLifetime)
}

export async function submitDuel(store: Store, input: Game): Promise<DuelResult> {
  const { game } = completed(input)
  const key = store.personal(game.id)
  const binding = await store.read('run', key)
  requireThat(binding?.kind !== 'retired', 'EXPIRED', '对局已过期')
  requireThat(binding?.kind === 'duel', 'FORBIDDEN', '该局未绑定好友挑战')
  const { host } = binding
  const card = duelCard(host)
  if (binding.game && binding.match) {
    requireReplay(binding.match, store.now)
    requireThat(extendsGame(game, binding.game), 'CONFLICT', '本局已提交其他选择')
    const result = fight(game, host)
    return { ...binding.match, ...result, role: 'attacker', result: result.battle.result }
  }
  requireThat(card.expiresAt > store.now, 'EXPIRED', '挑战已过期')
  const result = fight(game, host)
  const previous = await history(store)
  const defended = await history(store, host.owner)
  const outcome = await resolveArena(store, card, game, result.battle)
  const match: Match = {
    runId: game.id, role: 'attacker', challengeId: card.id, kind: card.kind, settledAt: store.now,
    revision: card.kind === 'arena' ? card.revision : 1, result: result.battle.result, outcome,
  }
  const alias = `D.${digest(key)}`
  const defender: Match = {
    ...match, runId: alias, role: 'defender', result: `守方 · 攻方${result.battle.result}`,
  }
  const purgeAt = store.now + replayLifetime
  await store.write('run', key, { ...binding, game, match }, purgeAt)
  await store.write('replay', `${host.owner}:${alias}`, { key }, purgeAt)
  await record(store, store.owner, match, previous)
  await record(store, host.owner, defender, defended)
  return { ...match, ...result, result: result.battle.result }
}

export async function history(store: Store, owner = store.owner): Promise<Match[]> {
  const matches = (await store.read('history', owner))?.matches ?? []
  return matches.filter(match => match.settledAt + replayLifetime > store.now)
}

export async function replay(store: Store, id: string): Promise<DuelResult> {
  const defending = typeof id === 'string' && /^D\.[a-f0-9]{32}$/.test(id)
  const key = defending ? (await store.read('replay', store.personal(id)))?.key : store.personal(runId(id))
  requireThat(key, 'NOT_FOUND', '未找到本人已结算的对战')
  const binding = await store.read('run', key)
  requireThat(binding?.kind === 'duel' && binding.game && binding.match, 'NOT_FOUND', '未找到本人已结算的对战')
  requireThat(!defending || binding.host.owner === store.owner, 'FORBIDDEN', '该回放不属于本人')
  requireReplay(binding.match, store.now)
  const result = fight(completed(binding.game).game, binding.host)
  return {
    ...binding.match, ...result, runId: id, role: defending ? 'defender' : 'attacker', result: result.battle.result,
  }
}
