import type { Game } from '../src/game/rules.js'
import type { CloudSave, TenRequest } from '../src/online/protocol.js'
import { completed, extendsGame, rebuild, requireThat, runId } from './core/check.js'
import type { Store } from './core/store.js'

export async function save(store: Store, request: TenRequest<'save'>): Promise<CloudSave> {
  const { game } = rebuild(request.game)
  const key = store.personal(game.id)
  const binding = await store.read('run', key)
  requireThat(!binding || binding.kind === 'ordinary', 'FORBIDDEN', '竞技对局不能转存为普通冒险')
  const previous = binding?.kind === 'ordinary' ? binding.save : undefined
  if (previous) {
    const saved = rebuild(previous.game).game
    requireThat(extendsGame(game, saved), 'CONFLICT', '云端已有不同进度，请先恢复')
    if (game.events.length === saved.events.length) return previous
  }
  requireThat(request.revision === (previous?.revision ?? 0), 'CONFLICT', '云存档版本已更新')
  const next = { game, revision: request.revision + 1, savedAt: store.now }
  await store.write('run', key, { kind: 'ordinary', save: next })
  await store.write('latest', store.owner, { runId: game.id })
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
