import type { Battle } from '../../src/combat/types.js'
import type { Match } from '../../src/online/protocol.js'
import type { VictoryEntry, VictoryResult } from '../../src/online/victory/protocol.js'
import { version } from '../../src/game/rules.js'
import { namespace } from './runtime.js'

export const boardKey = `victory:${namespace}:${version}`
export const lifetime = 7 * 86400000
export const capacity = 20

export type Defense = Omit<VictoryEntry, 'mine' | 'friend'> & { board: string; order: number; owner: string }
export type Profile = { code: string; friends: string[]; revision: number; publishedRunId?: string; displayName?: string }
export type Allowance = { date: string; remaining: number }
export type Receipt = Omit<VictoryResult, 'battle'> & { fingerprint: string; version: string }

export type VictoryRecords = {
  victoryProfile: Profile
  victoryCode: { assigned: true }
  victoryDefense: Defense
  victoryPublished: { revision: number; expiresAt: number }
  victoryAllowance: Allowance
  victoryBonus: { date: string }
  victoryReceipt: Receipt
  victoryReplay: {
    match: Match
    team: VictoryEntry['team']
    opponent: VictoryEntry['team']
    battle: Battle
    owner: string
  }
}

export function scoped(key: string): string {
  return `${namespace}:${key}`
}

export function order(code: string, defenses: number): number {
  return -defenses + Number.parseInt(code, 16) / 0x100000000
}
