import type { Battle } from '../../combat/types.js'
import type { Member } from '../../game/model.js'
import type { Game } from '../../game/rules.js'

export type VictoryEntry = {
  code: string
  displayName?: string
  revision: number
  defenses: number
  expiresAt: number
  team: Member[]
  mine: boolean
  friend: boolean
}

export type VictoryBoard = {
  date: string
  remaining: number
  unlimited?: boolean
  testEnabled: boolean
  myCode: string
  displayName?: string
  attackTeam?: Member[]
  mine: VictoryEntry | null
  world: VictoryEntry[]
  friends: VictoryEntry[]
}

export type VictoryResult = {
  battle: Battle
  team: Member[]
  opponent: Member[]
  defenses: number
  remaining: number
}

export type VictoryOperations = {
  victoryBoard: [object, VictoryBoard]
  victoryWechat: [{ cloudID: string }, VictoryEntry[]]
  victoryPublish: [{ game?: Game }, VictoryBoard]
  victoryFriend: [{ code: string }, VictoryBoard]
  victoryName: [{ displayName: string }, VictoryBoard]
  victoryBonus: [{ requestId: string; isEnded: true }, VictoryBoard]
  victoryFight: [{ game?: Game; code: string; revision: number; requestId: string }, VictoryResult]
}
