import type { Member } from '../game/model.js'
import { Field, resolveBattle } from './field.js'
import { rulesV1 } from './rules.js'
import type { Battle } from './types.js'

export const duelRuleText = '仅在玩家对战中，融合额外提升生命和攻击，首次加成最大，之后每次增加的比例逐渐变小。'

export function duel(challenger: Member[], defender: Member[]): Battle {
  const field = new Field(challenger, defender)
  return resolveBattle(field, rulesV1.stages[10].limit, '平局')
}
