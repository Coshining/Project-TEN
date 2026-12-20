import type { TenRequest, VictoryBoard } from '../../src/online/protocol.js'
import type { VictoryOperations } from '../../src/online/victory/protocol.js'
import { atomic } from '../core/store.js'
import { addFriend, profile, publish, standings } from './board.js'
import { allowance, bonus, fight } from './fight.js'
import { testEnabled } from './runtime.js'

export type VictoryRequest = TenRequest<Exclude<keyof VictoryOperations, 'victoryWechat'>>
type BoardRequest = Exclude<VictoryRequest, { action: 'victoryFight' }>

async function board(owner: string, request: BoardRequest, enabled: boolean): Promise<VictoryBoard> {
  switch (request.action) {
    case 'victoryPublish': await atomic(owner, store => publish(store, request.game)); break
    case 'victoryFriend': await atomic(owner, store => addFriend(store, request.code)); break
    case 'victoryBonus': await atomic(owner, store => bonus(store, request, enabled)); break
  }
  const { player, quota } = await atomic(owner, async store => {
    const quota = await allowance(store)
    return { player: await profile(store), quota }
  })
  return { ...quota, testEnabled: enabled, ...await standings(player) }
}

export function victory(owner: string, request: VictoryRequest, context: unknown) {
  if (request.action === 'victoryFight') return atomic(owner, store => fight(store, request))
  return board(owner, request, testEnabled(context))
}
