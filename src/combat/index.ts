import type { Member, Stage } from '../game/model.js'
import { Field, resolveBattle } from './field.js'
import { encounter, enemy, type EnemyInfo } from './rules.js'
import type { Battle } from './types.js'

export type { Battle, CombatEffect, DamageEntry, Frame, Unit } from './types.js'
export type { EnemyInfo } from './rules.js'
export { duel } from './duel.js'

export function enemyInfo(stage: Stage, seed: number): EnemyInfo {
  return encounter(stage, seed)
}

export function enemyName(stage: Stage, seed: number): string {
  return enemyInfo(stage, seed).name
}

export function simulate(team: Member[], stage: Stage, seed: number): Battle {
  const stats = encounter(stage, seed)
  const field = new Field(team, enemy(stats))
  return resolveBattle(field, stats.limit, '未通关')
}
