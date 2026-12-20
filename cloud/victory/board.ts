import { randomBytes } from 'node:crypto'
import type { Game } from '../../src/game/rules.js'
import type { VictoryBoard, VictoryEntry } from '../../src/online/victory/protocol.js'
import { requireThat } from '../core/check.js'
import { defenses, type Store } from '../core/store.js'
import { official } from '../ordinary.js'
import { boardKey, capacity, lifetime, order, scoped, type Defense, type Profile } from './records.js'

export function friendCode(value: unknown): string {
  requireThat(typeof value === 'string' && /^[0-9a-f]{8}$/i.test(value.trim()), 'INVALID', '请输入 8 位擂友码')
  return value.trim().toUpperCase()
}

export async function winningTeam(store: Store, input: Game) {
  const { game, battle } = await official(store, input)
  requireThat(battle.result === '胜利', 'FORBIDDEN', '需要普通冒险通关阵容')
  return game.team
}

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

export async function addFriend(store: Store, input: string): Promise<void> {
  const code = friendCode(input)
  requireThat(await store.read('victoryCode', scoped(code)), 'NOT_FOUND', '未找到该擂友码')
  const player = await profile(store)
  requireThat(player.code !== code, 'FORBIDDEN', '不能添加自己为擂友')
  if (player.friends.includes(code)) return
  requireThat(player.friends.length < capacity, 'LIMIT', `最多添加 ${capacity} 名擂友`)
  await store.write('victoryProfile', scoped(store.owner), { ...player, friends: [...player.friends, code] })
}

export async function publish(store: Store, input: Game): Promise<void> {
  const team = await winningTeam(store, input)
  const key = scoped(store.personal(input.id))
  const previous = await store.read('victoryPublished', key)
  const player = await profile(store)
  if (previous) {
    requireThat(previous.revision === player.revision, 'CONFLICT', '已发布更新的阵容，请刷新榜单')
    return
  }
  const { code } = player
  const revision = player.revision + 1
  const expiresAt = store.now + lifetime
  const defense: Defense = {
    board: boardKey, order: order(code, 0), owner: store.owner, code, revision, defenses: 0, expiresAt, team,
  }
  await store.write('victoryDefense', scoped(code), defense, expiresAt)
  await store.write('victoryProfile', scoped(store.owner), { ...player, revision })
  await store.write('victoryPublished', key, { revision }, expiresAt)
}

export function publicEntry({ code, revision, defenses, expiresAt, team, mine, friend }: VictoryEntry): VictoryEntry {
  return { code, revision, defenses, expiresAt, team, mine, friend }
}

export async function standings(player: Profile): Promise<Pick<VictoryBoard, 'world' | 'friends' | 'mine' | 'myCode'>> {
  const [world, friends, own] = await Promise.all([
    defenses(boardKey, capacity),
    defenses(boardKey, capacity, player.friends.map(scoped)),
    defenses(boardKey, 1, [scoped(player.code)]),
  ])
  const now = Date.now()
  const active = (row: Defense) => row.board === boardKey && row.expiresAt > now
  const entry = (row: Defense): VictoryEntry => publicEntry({
    ...row, mine: row.code === player.code, friend: player.friends.includes(row.code),
  })
  return {
    myCode: player.code,
    mine: own[0] && active(own[0]) ? entry(own[0]) : null,
    world: world.filter(active).map(entry),
    friends: friends.filter(active).map(entry),
  }
}
