import type { Game } from '../src/game/rules.js'

export type RewardContext = {
  readonly openid: string
  loadOrdinary(runId: string): Promise<Game | null>
}
