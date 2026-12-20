import type { Member, Species } from '../game/model.js'
import type { RewardRequest, RewardResponse } from '../online/protocol.js'

export const freeRewards = true

export type { RewardRequest, RewardResponse } from '../online/protocol.js'
export type RewardKind = RewardRequest['kind']
export type VideoKind = 'party'
export type Form = NonNullable<Member['form']>
export type Exhibit = Species | Form
export type Decoration = '风车' | '花圃' | '喷泉'
export type Slot = 0 | 1 | 2
export type VillageAction =
  | { kind: 'buy'; decoration: Decoration }
  | { kind: 'decorate'; decoration: Decoration | null }
  | { kind: 'display'; slot: Slot; exhibit: Exhibit | null }

export type Discoveries = {
  species: Species[]
  forms: Form[]
  innate: Species[]
  traits: Species[]
}

export type Collection = Discoveries & {
  materials: number
  owned: Decoration[]
  decoration: Decoration | null
  display: (Exhibit | null)[]
}

export type MaterialPayout = { base: number; bonus: number }

export type RunLedger = {
  runId: string
  base: boolean
  payout?: MaterialPayout
  party: boolean
  partyStarted: boolean
}

export type RewardState = { collection: Collection; ledger: RunLedger }
export type Grant = RewardState & { response: RewardResponse; discoveries: Discoveries }
export type VideoTicket = { runId: string; kind: VideoKind; receipt: string; adUnitId: string; expiresAt: number }
export type VideoClaim = RewardRequest & { kind: VideoKind; receipt: string; isEnded: true }
export type PartyEntry = { runId: string; team: Member[]; extra: 5 }

export type ProfileRequest = { action: 'profile'; runId?: string; prepare?: VideoKind; enterParty?: boolean }
export type DecorateRequest = { action: 'decorate'; change: VillageAction }
export type ProfileResponse = {
  collection: Collection
  ledger: RunLedger | null
  videoEnabled: boolean
  ticket?: VideoTicket
  partyEntry?: PartyEntry
}
export type CollectionRequest = RewardRequest | ProfileRequest | DecorateRequest
