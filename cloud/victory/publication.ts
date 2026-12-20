import { randomBytes } from 'node:crypto'
import type { Game } from '../../src/game/rules.js'
import { requireThat } from '../core/check.js'
import type { Store } from '../core/store.js'
import { boardKey, lifetime, order, scoped, type Defense, type Profile } from './records.js'

export async function profile(store: Store): Promise<Profile> {
  const key = scoped(store.owner)
  const existing = await store.read('victoryProfile', key)
  if (existing) return existing
  const code = randomBytes(4).toString('hex').toUpperCase()
  requireThat(!await store.read('victoryCode', scoped(code)), 'CONFLICT', '擂友码冲突，请重试')
  const created = { code, friends: [], revision: 0 }
  await store.write('victoryCode', scoped(code), { assigned: true })
  await store.write('victoryProfile', key, created)
  return created
}

export async function publishVictory(store: Store, game: Game): Promise<void> {
  const key = scoped(store.personal(game.id))
  const previous = await store.read('victoryPublished', key)
  const player = await profile(store)
  if (player.publishedRunId === game.id) return
  if (previous) {
    requireThat(previous.revision === player.revision, 'CONFLICT', '已发布更新的阵容，请刷新榜单')
    await store.write('victoryProfile', scoped(store.owner), { ...player, publishedRunId: game.id })
    return
  }
  const { code } = player
  const revision = player.revision + 1
  const expiresAt = store.now + lifetime
  const defense: Defense = {
    board: boardKey, order: order(code, 0), owner: store.owner, code, revision, defenses: 0, expiresAt,
    team: game.team, ...(player.displayName ? { displayName: player.displayName } : {}),
  }
  await store.write('victoryDefense', scoped(code), defense, expiresAt)
  await store.write('victoryProfile', scoped(store.owner), { ...player, revision, publishedRunId: game.id })
  await store.write('victoryPublished', key, { revision, expiresAt }, expiresAt)
}
