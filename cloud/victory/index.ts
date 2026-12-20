import type { TenRequest, VictoryBoard } from '../../src/online/protocol.js'
import type { VictoryOperations } from '../../src/online/victory/protocol.js'
import { atomic } from '../core/store.js'
import { recentVictory } from '../ordinary.js'
import { addFriend, ownDefense, publish, setDisplayName, standings } from './board.js'
import { profile } from './publication.js'
import { allowance, bonus, fight } from './fight.js'
import { testEnabled, unlimited } from './runtime.js'

export type VictoryRequest = TenRequest<Exclude<keyof VictoryOperations, 'victoryWechat'>>
type BoardRequest = Exclude<VictoryRequest, { action: 'victoryFight' }>

async function board(owner: string, request: BoardRequest, enabled: boolean): Promise<VictoryBoard> {
  switch (request.action) {
    case 'victoryPublish': await atomic(owner, store => publish(store, request.game)); break
    case 'victoryFriend': await atomic(owner, store => addFriend(store, request.code)); break
    case 'victoryName': await atomic(owner, store => setDisplayName(store, request.displayName)); break
    case 'victoryBonus': await atomic(owner, store => bonus(store, request, enabled)); break
  }
  const { player, quota, team, own } = await atomic(owner, async store => {
    const quota = await allowance(store)
    const team = (await recentVictory(store))?.team
    const player = await profile(store)
    return { player, quota, team, own: await ownDefense(store, player) }
  })
  const entries = await standings(player, own)
  const attackTeam = team ?? entries.mine?.team
  return { ...quota, unlimited, testEnabled: enabled, displayName: player.displayName, ...entries,
    ...(attackTeam ? { attackTeam } : {}) }
}

export function victory(owner: string, request: VictoryRequest, context: unknown) {
  if (request.action === 'victoryFight') return atomic(owner, store => fight(store, request))
  return board(owner, request, testEnabled(context))
}
