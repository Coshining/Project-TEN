import type { Battle } from '../combat/types.js'
import type { DecorateRequest, ProfileRequest, ProfileResponse } from '../collection/protocol.js'
import type { Member } from '../game/model.js'
import type { Game } from '../game/rules.js'
import type { VictoryOperations } from './victory/protocol.js'

export type { VictoryBoard, VictoryEntry, VictoryResult } from './victory/protocol.js'

declare const __WX_FUNCTION__: string
export const cloudFunction = typeof __WX_FUNCTION__ === 'string' ? __WX_FUNCTION__ : 'ten'
export type ChallengeKind = 'blind' | 'rescue' | 'arena'
export type DailyConfig = { date: string; version: string; seed: number; rule: string }
export type Score = { seconds: number; hp: number; maxHp: number }
export type Standing = Score & { rank: number; mine: boolean; team?: Member[] }
export type DailyBoard = { date: string; version: string; leaders: Standing[]; best: Standing | null }
export type DailyResult = {
  cleared: boolean
  score: Score
  board: DailyBoard
  progress?: 'improved' | 'tied' | 'kept'
}

type Card = { id: string; code: string; version: string; seed: number; expiresAt: number }
export type Challenge = Card & (
  | { kind: 'blind' }
  | { kind: 'rescue' }
  | { kind: 'arena'; team: Member[]; star: Member; defenses: number; revision: number }
)
export type Match = {
  runId: string
  challengeId: string
  kind: ChallengeKind
  revision: number
  role: 'attacker' | 'defender'
  result: Battle['result'] | `守方 · 攻方${Battle['result']}`
  settledAt: number
  outcome: 'blind' | 'captured' | 'defended' | 'draw' | 'stale'
  leaderboard?: boolean
}
export type DuelResult = Match & { result: Battle['result']; team: Member[]; opponent: Member[]; battle: Battle }
export type CloudSave = { game: Game; revision: number; savedAt: number }
export type SettlementResponse = { reward: RewardResponse; profile: ProfileResponse }

export type RewardRequest = {
  action: 'reward'
  runId: string
  kind: 'base' | 'party'
  receipt?: string
  isEnded?: true
}
export type RewardResponse = { runId: string; granted: boolean; materials: number }
export type { ProfileRequest, ProfileResponse, DecorateRequest, VideoTicket } from '../collection/protocol.js'

type Operations = VictoryOperations & {
  daily: [object, DailyConfig]
  enroll: [{ date: string; runId: string }, DailyConfig]
  submitDaily: [{ game: Game }, DailyResult]
  ranking: [{ date: string }, DailyBoard]
  create: [{ kind: ChallengeKind; game: Game; publish?: true }, Challenge]
  lookup: [{ key: string }, Challenge]
  start: [{ key: string; runId: string; revision?: number }, Challenge]
  submitDuel: [{ game: Game }, DuelResult]
  history: [object, Match[]]
  replay: [{ runId: string }, DuelResult]
  save: [{ game: Game; revision?: number }, CloudSave]
  load: [{ runId?: string }, CloudSave | null]
  settle: [{ game: Game }, SettlementResponse]
  reward: [RewardRequest, RewardResponse]
  profile: [ProfileRequest, ProfileResponse]
  decorate: [DecorateRequest, ProfileResponse]
}

export type Action = keyof Operations
export type TenRequest<Kind extends Action = Action> = {
  [Name in Kind]: { action: Name } & Operations[Name][0]
}[Kind]
export type TenData<Kind extends Action> = Operations[Kind][1]
export type ErrorCode = 'INVALID' | 'UNAVAILABLE' | 'EXPIRED' | 'NOT_FOUND' | 'CONFLICT' | 'VERSION' | 'LIMIT' | 'FORBIDDEN'
export type TenError = { ok: false; code: ErrorCode; message: string }
export type TenResponse<Kind extends Action = Action> = { ok: true; data: TenData<Kind> } | TenError
