import { cloneOf, hatch, rulesV1 } from '../../combat/rules'
import type { Fighter } from '../../combat/types'
import type { Member } from '../../game/model'
import type { Ability } from './abilities'

const { animals, growth, chick, turtle, combo, rage, clone } = rulesV1

function percent(value: number): string {
  return `${Math.round(value * 100)}%`
}

function hatchEffect(owner: number, rank: number): string {
  const count = Math.min(rank, chick.cap)
  const chicks = Array.from({ length: count }, (_, index) => {
    const strength = 1 + Math.floor((rank - index - 1) / count)
    return hatch(owner, index, strength)
  })
  const stats = chicks.map(copy => `${copy.unit.hp}/${copy.attack}`)
  const values = new Set(stats).size === 1 ? `每只 ${stats[0]}` : stats.join('、')
  return `阵亡孵出 ${count} 只小鸡，生命/攻击：${values}，每 ${chicks[0].interval} 秒攻击一次。`
}

export function effect(ability: Ability, fighter: Fighter): string {
  const { kind, rank } = ability
  const innate = fighter.unit.kind === kind
  switch (kind) {
    case '鸡': return hatchEffect(fighter.unit.owner, rank)
    case '猪': {
      if (!innate) return `生命上限增加 ${rank * growth.pigHp} 点。`
      const bonus = (rank - 1) * growth.pigHp
      return `基础生命 ${animals.猪.hp}，${bonus ? `多血已额外增加 ${bonus} 点` : `多血每升一级额外增加 ${growth.pigHp} 点`}。`
    }
    case '龟': {
      if (!innate) return `受到的普攻伤害减少 ${percent(fighter.armor)}。`
      const shield = turtle.shield + (rank - 1) * turtle.extra
      return `开场及每 ${turtle.period} 秒为最前方同伴加 ${shield} 点护盾，无同伴时给自己。`
    }
    case '蜂': {
      if (innate) {
        const bonus = (rank - 1) * growth.beeAttack
        return `每 ${fighter.interval} 秒普攻一次，${bonus ? `已额外增加 ${bonus} 点攻击` : `技能每升一级额外增加 ${growth.beeAttack} 点攻击`}。`
      }
      const ratio = Math.min(combo.cap, 1 + (rank - 1) * combo.extra)
      return `每 ${combo.every} 次普攻追加攻击力的 ${percent(ratio)}，开场为 ${Math.round(fighter.attack * ratio)} 点伤害。`
    }
    case '狼': {
      const gain = rage.attack + (rank - 1) * rage.extra
      return `每有一名友方阵亡，攻击增加 ${gain} 点，最多叠 ${rage.cap} 层。`
    }
    case '兔': {
      const copy = cloneOf(fighter, 0, rank)
      return `开场召出分身，生命 ${copy.unit.hp}、攻击 ${copy.attack}，每 ${copy.interval} 秒攻击一次，持续 ${clone.duration} 秒。`
    }
  }
}

export function formEffect(member: Member): string {
  switch (member.form) {
    case '飞天铁甲鸡': return `连击时获得 ${combo.shield + member.level * combo.shieldPerLevel} 点护盾，持续 ${combo.duration} 秒。`
    case '双生甲猪': return `开场分身获得 ${clone.shield} 点护盾。`
    case '万鸡之王': return `自己的召唤物阵亡时，攻击额外增加 ${rage.kingBonus} 点。`
    default: return ''
  }
}
