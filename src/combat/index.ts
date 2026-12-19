import type { Member, Stage } from '../game/model.js'
import { Field } from './field.js'
import { encounter, enemy, rulesV1, type EnemyInfo } from './rules.js'
import { summarize } from './summary.js'
import type { Battle, Frame } from './types.js'

export type { Battle, CombatEffect, DamageEntry, Frame, Unit } from './types.js'
export type { EnemyInfo } from './rules.js'

export function enemyInfo(stage: Stage, seed: number): EnemyInfo {
  return encounter(stage, seed)
}

export function enemyName(stage: Stage, seed: number): string {
  return enemyInfo(stage, seed).name
}

export function simulate(team: Member[], stage: Stage, seed: number): Battle {
  const stats = encounter(stage, seed)
  const field = new Field(team, enemy(stats))
  const frames: Frame[] = []
  let result: Battle['result'] = '未通关'
  for (let time = 0; time <= stats.limit; time += rulesV1.step) {
    frames.push(field.advance(time))
    const alive = field.allies.some(ally => ally.unit.hp > 0)
    const defeated = field.foe.unit.hp === 0
    if (defeated || !alive) {
      result = alive ? '胜利' : defeated ? '平局' : '失败'
      break
    }
  }
  return { frames, result, limit: stats.limit, damages: field.damageRanking(), ...summarize(field.allies, field.records) }
}
