import { comboRatio, rankOf, rulesV1, skillPower } from './rules.js'
import type { Fighter, Frame, Trigger } from './types.js'

type RecordSkill = (source: Fighter, trigger: Trigger, text: string) => void
type Strike = { source: Fighter; damage: number; heavy: boolean }

export function strike(source: Fighter, target: Fighter, frame: Frame, record: RecordSkill): Strike {
  const { unit, member, attack } = source
  const { combo, claw, pursuit } = rulesV1
  if (frame.time % source.interval !== 0) return { source, damage: 0, heavy: false }
  frame.attackers.push(unit.id)
  source.attacks++
  let damage = attack
  const cat = rankOf(member, '猫')
  if (cat && source.attacks % claw.every === 0) {
    const bonus = skillPower('claw', cat)
    damage += bonus
    record(source, '爪击', `${unit.name}爪击，追加 ${bonus} 点伤害`)
  }
  const fox = rankOf(member, '狐狸')
  if (fox && target.unit.hp <= target.unit.maxHp * pursuit.threshold) {
    const bonus = skillPower('pursuit', fox)
    damage += bonus
    record(source, '追击', `${unit.name}追击，追加 ${bonus} 点伤害`)
  }
  const rank = member?.traits.蜂
  if (!rank || source.attacks % combo.every !== 0) return { source, damage, heavy: damage > attack }
  const bonus = Math.round(attack * comboRatio(rank))
  if (member?.form === '飞天铁甲鸡') {
    const amount = combo.shield + member.level * combo.shieldPerLevel
    source.barrier = { amount, expires: frame.time + combo.duration }
    unit.shield += amount
    frame.effects.push({
      kind: 'shield', source: unit.id, target: unit.id, damage: 0, blocked: 0,
      granted: amount, text: `${unit.name}获得 ${amount} 点护盾`,
    })
    record(source, '铁甲连击', `${unit.name}连击 +${bonus}，获盾 ${amount} 点`)
  } else {
    record(source, '连击', `${unit.name}连击，追加 ${bonus} 点伤害`)
  }
  return { source, damage: damage + bonus, heavy: true }
}
