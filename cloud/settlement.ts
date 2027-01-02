import { emptyCollection } from '../src/collection/catalog.js'
import type { Game } from '../src/game/rules.js'
import type { SettlementResponse } from '../src/online/protocol.js'
import { requireThat } from './core/check.js'
import { limitUsage, Store, transaction } from './core/store.js'
import { save } from './ordinary.js'
import { profile, reward } from './rewards/index.js'
import { rewardRecords, type RewardReference } from './rewards/transaction.js'

export function settle(owner: string, game: Game): Promise<SettlementResponse> {
  return transaction(async reference => {
    const store = new Store(reference, owner, Date.now())
    await limitUsage(store)
    const saved = await save(store, { action: 'save', game })
    const rewards = rewardRecords(reference as unknown as RewardReference, owner)
    const rewardResponse = await reward(rewards, saved.game, { action: 'reward', kind: 'base', runId: saved.game.id })
    requireThat(rewardResponse.runId === saved.game.id, 'CONFLICT', '奖励局号不一致')
    const collection = await rewards.collection.read() ?? emptyCollection()
    const profileResponse = await profile(rewards, collection, { action: 'profile', runId: saved.game.id }, saved.game)
    return { reward: rewardResponse, profile: profileResponse }
  })
}
