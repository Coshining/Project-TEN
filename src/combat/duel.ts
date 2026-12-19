import type { Member } from '../game/model.js'
import { Field, resolveBattle } from './field.js'
import { rulesV1 } from './rules.js'
import type { Battle } from './types.js'

export function duel(challenger: Member[], defender: Member[]): Battle {
  const field = new Field(challenger, defender)
  return resolveBattle(field, rulesV1.stages[10].limit, '平局')
}
