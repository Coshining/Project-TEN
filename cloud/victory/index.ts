import type { TenRequest, VictoryBoard } from '../../src/online/protocol.js'
import type { VictoryOperations } from '../../src/online/victory/protocol.js'
import { atomic, atomicLimited, type Store } from '../core/store.js'
import { recentVictory } from '../ordinary.js'
import { addFriend, ownDefense, publish, setDisplayName, standings } from './board.js'
import { profile } from './publication.js'
import { allowance, bonus, fight } from './fight.js'
import { testEnabled, unlimited } from './runtime.js'

export type VictoryRequest = TenRequest<Exclude<keyof VictoryOperations, 'victoryWechat'>>
type BoardRequest = Exclude<VictoryRequest, { action: 'victoryFight' }>

type BoardState = Awaited<ReturnType<typeof readBoardState>>

async function readBoardState(store: Store) {
  const quota = await allowance(store)
  const team = (await recentVictory(store))?.team
  const player = await profile(store)
  return { player, quota, team, own: await ownDefense(store, player) }
}

function boardState(owner: string) {
  return atomic(owner, readBoardState)
}

function buildBoard({ player, quota, team, own }: BoardState, entries: Awaited<ReturnType<typeof standings>>, enabled: boolean): VictoryBoard {
  const attackTeam = team ?? entries.mine?.team
  return { ...quota, unlimited, testEnabled: enabled, displayName: player.displayName, ...entries,
    ...(attackTeam ? { attackTeam } : {}) }
}

async function board(owner: string, request: BoardRequest, enabled: boolean): Promise<VictoryBoard> {
  if (request.action === 'victoryBoard') {
    const state = await boardState(owner)
    return buildBoard(state, await standings(state.player, state.own), enabled)
  }
  const state = await atomicLimited(owner, async store => {
    switch (request.action) {
      case 'victoryPublish': await publish(store, request.game); break
      case 'victoryFriend': await addFriend(store, request.code); break
      case 'victoryName': await setDisplayName(store, request.displayName); break
      case 'victoryBonus': await bonus(store, request, enabled); break
    }
    return readBoardState(store)
  })
  return buildBoard(state, await standings(state.player, state.own), enabled)
}

export function victory(owner: string, request: VictoryRequest, context: unknown) {
  if (request.action === 'victoryFight') return atomicLimited(owner, store => fight(store, request))
  return board(owner, request, testEnabled(context))
}
