import type { Game } from '../../src/game/rules.js'
import type { VictoryBoard, VictoryEntry } from '../../src/online/victory/protocol.js'
import { requireThat } from '../core/check.js'
import { defenses, type Store } from '../core/store.js'
import { official, recentVictory, save } from '../ordinary.js'
import { profile, publishVictory } from './publication.js'
import { boardKey, capacity, scoped, type Defense, type Profile } from './records.js'

export function friendCode(value: unknown): string {
  requireThat(typeof value === 'string' && /^[0-9a-f]{8}$/i.test(value.trim()), 'INVALID', '请输入 8 位擂友码')
  return value.trim().toUpperCase()
}

export async function ownDefense(store: Store, player: Profile): Promise<Defense | undefined> {
  if (!player.revision) return
  const defense = await store.read('victoryDefense', scoped(player.code))
  if (defense?.owner === store.owner && defense.board === boardKey && defense.code === player.code &&
    defense.revision === player.revision && defense.expiresAt > store.now) return defense
}

export async function winningTeam(store: Store, player: Profile | undefined, input?: Game) {
  if (input === undefined) {
    const game = await recentVictory(store)
    if (game) return game.team
    const defense = player && await ownDefense(store, player)
    requireThat(defense, 'FORBIDDEN', '请先在普通冒险通关一次')
    return defense.team
  }
  await save(store, { action: 'save', game: input })
  const { game, battle } = await official(store, input)
  requireThat(battle.result === '胜利', 'FORBIDDEN', '需要普通冒险通关阵容')
  return game.team
}

export async function setDisplayName(store: Store, value: string): Promise<void> {
  requireThat(typeof value === 'string', 'INVALID', '微信名无效')
  const displayName = value.replace(/[\u0000-\u001f\u007f]/g, '').trim()
  requireThat(displayName.length >= 1 && displayName.length <= 20, 'INVALID', '微信名长度需为 1 至 20 个字符')
  const player = await profile(store)
  await store.write('victoryProfile', scoped(store.owner), { ...player, displayName })
  const defense = await ownDefense(store, player)
  if (defense) await store.write('victoryDefense', scoped(player.code),
    { ...defense, displayName }, defense.expiresAt)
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

export async function publish(store: Store, input?: Game): Promise<void> {
  if (input !== undefined) {
    await save(store, { action: 'save', game: input })
    const { game, battle } = await official(store, input)
    requireThat(battle.result === '胜利', 'FORBIDDEN', '需要普通冒险通关阵容')
    return publishVictory(store, game)
  }
  const game = await recentVictory(store)
  if (game) return publishVictory(store, game)
  const player = await store.read('victoryProfile', scoped(store.owner))
  requireThat(player && await ownDefense(store, player), 'FORBIDDEN', '请先在普通冒险通关一次')
}

export function publicEntry({ code, revision, defenses, expiresAt, team, mine, friend, displayName }: VictoryEntry): VictoryEntry {
  return { code, revision, defenses, expiresAt, team, mine, friend, ...(displayName ? { displayName } : {}) }
}

export async function standings(player: Profile, own?: Defense): Promise<Pick<VictoryBoard, 'world' | 'friends' | 'mine' | 'myCode'>> {
  const [world, friends] = await Promise.all([
    defenses(boardKey, capacity),
    defenses(boardKey, capacity, player.friends.map(scoped)),
  ])
  const now = Date.now()
  const active = (row: Defense) => row.board === boardKey && row.expiresAt > now
  const entry = (row: Defense): VictoryEntry => publicEntry({
    ...row,
    mine: row.code === player.code, friend: player.friends.includes(row.code),
  })
  return {
    myCode: player.code,
    mine: own && active(own) ? entry(own) : null,
    world: world.filter(active).map(entry),
    friends: friends.filter(active).map(entry),
  }
}
