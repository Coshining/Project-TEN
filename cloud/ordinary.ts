import { version, type Game } from '../src/game/rules.js'
import type { CloudSave, TenRequest } from '../src/online/protocol.js'
import { completed, extendsGame, rebuild, Refusal, requireThat, runId } from './core/check.js'
import type { Store } from './core/store.js'
import { publishVictory } from './victory/publication.js'

function won({ game, history }: ReturnType<typeof rebuild>): boolean {
  const final = history[2]
  return game.phase === 'result' && game.count === 10 && final?.stage === 10 && final.battle.result === '胜利'
}

async function savedVictory(store: Store, id: string): Promise<Game | undefined> {
  const binding = await store.read('run', store.personal(id))
  if (binding?.kind !== 'ordinary') return
  const { game } = binding.save
  if (game.id !== id || game.version !== version || game.phase !== 'result') return
  try {
    const result = rebuild(game)
    if (won(result)) return result.game
  } catch (error) {
    if (!(error instanceof Refusal)) throw error
  }
}

export async function recentVictory(store: Store): Promise<Game | undefined> {
  const recent = await store.read('latestVictory', store.owner)
  if (recent) {
    const game = await savedVictory(store, recent.runId)
    if (game) return game
  }
  const latest = await store.read('latest', store.owner)
  if (latest && latest.runId !== recent?.runId) return savedVictory(store, latest.runId)
}

async function preserveVictory(store: Store, result: ReturnType<typeof rebuild>): Promise<string | undefined> {
  if (won(result)) {
    const recent = await recentVictory(store)
    if (recent && recent.startedAt > result.game.startedAt) return recent.id
    await publishVictory(store, result.game)
    return result.game.id
  }
  if (await store.read('latestVictory', store.owner)) return
  const latest = await store.read('latest', store.owner)
  if (latest && latest.runId !== result.game.id) return (await savedVictory(store, latest.runId))?.id
}

export async function save(store: Store, request: TenRequest<'save'>): Promise<CloudSave> {
  const result = rebuild(request.game)
  const { game } = result
  const key = store.personal(game.id)
  const binding = await store.read('run', key)
  requireThat(!binding || binding.kind === 'ordinary', 'FORBIDDEN', '竞技对局不能转存为普通冒险')
  const previous = binding?.kind === 'ordinary' ? binding.save : undefined
  if (previous) {
    const saved = rebuild(previous.game).game
    requireThat(extendsGame(game, saved), 'CONFLICT', '云端已有不同进度，请先恢复')
    if (game.events.length === saved.events.length) return previous
  }
  const expected = request.revision ?? previous?.revision ?? 0
  requireThat(expected === (previous?.revision ?? 0), 'CONFLICT', '云存档版本已更新')
  const victory = await preserveVictory(store, result)
  const next = { game, revision: expected + 1, savedAt: store.now }
  await store.write('run', key, { kind: 'ordinary', save: next })
  await store.write('latest', store.owner, { runId: game.id })
  if (victory) await store.write('latestVictory', store.owner, { runId: victory })
  return next
}

export async function load(store: Store, id?: string): Promise<CloudSave | null> {
  const key = id === undefined ? (await store.read('latest', store.owner))?.runId : runId(id)
  if (!key) return null
  const binding = await store.read('run', store.personal(key))
  if (binding?.kind !== 'ordinary') return null
  const { game } = rebuild(binding.save.game)
  requireThat(game.id === key, 'CONFLICT', '存档局号不一致')
  return { ...binding.save, game }
}

export async function loadOrdinary(store: Store, id: string): Promise<Game | null> {
  const saved = await load(store, runId(id))
  if (!saved || saved.game.phase !== 'result' || saved.game.count !== 10) return null
  return saved.game
}

export async function official(store: Store, input: Game) {
  const result = completed(input)
  const saved = await loadOrdinary(store, result.game.id)
  requireThat(saved, 'FORBIDDEN', '请先保存普通冒险的完整结算')
  requireThat(extendsGame(result.game, saved), 'CONFLICT', '与已确认的普通结算不一致')
  return result
}
