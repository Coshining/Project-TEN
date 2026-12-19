import type { Member, Species, Stage } from '../game/model.js'
import type { Fighter, Unit } from './types.js'

type Stats = { hp: number; attack: number; interval: number }
type Encounter = Stats & { limit: number; names: readonly [string, string, string] }
export type EnemyInfo = Stats & { stage: Stage; limit: number; name: string; ability: string }

export const rulesV1 = {
  step: 0.5,
  animals: {
    鸡: { hp: 65, attack: 10, interval: 1 },
    猪: { hp: 135, attack: 8, interval: 1 },
    龟: { hp: 85, attack: 8, interval: 1 },
    蜂: { hp: 50, attack: 7, interval: 0.5 },
    狼: { hp: 70, attack: 11, interval: 1 },
    兔: { hp: 60, attack: 10, interval: 1 },
    刺猬: { hp: 90, attack: 8, interval: 1 },
    猫: { hp: 55, attack: 6, interval: 0.5 },
    狐狸: { hp: 65, attack: 10, interval: 1 },
    水牛: { hp: 105, attack: 9, interval: 1 },
  } satisfies Record<Species, Stats>,
  growth: { hp: 50, attack: 6, pigHp: 40, beeAttack: 1 },
  duel: { halfGain: 0.2, hp: 0.32, attack: 0.48 },
  armor: { base: 0.18, extra: 0.12, cap: 0.55 },
  turtle: { period: 4, shield: 16, extra: 9 },
  combo: { every: 3, extra: 0.5, cap: 3, shield: 8, shieldPerLevel: 1, duration: 2 },
  rage: { attack: 4, extra: 2, cap: 5, kingBonus: 10 },
  clone: { duration: 3, ratio: 0.4, extra: 0.15, cap: 1, shield: 30 },
  chick: { hp: 26, attack: 6, cap: 3 },
  thorns: { damage: 6, extra: 3 },
  claw: { every: 2, damage: 4, extra: 2 },
  pursuit: { threshold: 0.5, damage: 7, extra: 3 },
  guard: { shield: 24, extra: 12 },
  stages: {
    3: { hp: 165, attack: 21, interval: 1, limit: 8, names: ['荆棘球', '泥团怪', '石头精'] },
    6: { hp: 475, attack: 31, interval: 1, limit: 12, names: ['铁角兽', '巨钳蟹', '山岩怪'] },
    10: { hp: 1340, attack: 42, interval: 1, limit: 25, names: ['熔岩巨兽', '雷暴魔王', '深海巨怪'] },
  } satisfies Record<Stage, Encounter>,
  variants: [
    { hp: 1, attack: 1 },
    { hp: 0.93, attack: 1.25 },
    { hp: 1.12, attack: 0.9 },
  ],
} as const

export function rankOf(member: Member | undefined, kind: Species): number {
  if (!member) return 0
  return member.kind === kind ? member.innate : member.traits[kind] ?? 0
}

export function skillPower(skill: 'thorns' | 'claw' | 'pursuit' | 'guard' | 'turtle' | 'rage', rank: number): number {
  const rule = rulesV1[skill]
  const base = 'damage' in rule ? rule.damage : 'shield' in rule ? rule.shield : rule.attack
  return base + (rank - 1) * rule.extra
}

export function comboRatio(rank: number): number {
  const { combo } = rulesV1
  return Math.min(combo.cap, 1 + (rank - 1) * combo.extra)
}

export function hatchRanks(rank: number): number[] {
  const count = Math.min(rank, rulesV1.chick.cap)
  return Array.from({ length: count }, (unused, index) => 1 + Math.floor((rank - index - 1) / count))
}

export function encounter(stage: Stage, seed: number): EnemyInfo {
  const base = rulesV1.stages[stage]
  const offset = seed - 1
  const count = rulesV1.variants.length
  const index = (offset % count + Math.floor(offset / stage) % count) % count
  const variant = rulesV1.variants[index]!
  return {
    stage,
    name: base.names[index]!,
    limit: base.limit,
    hp: Math.round(base.hp * variant.hp),
    attack: Math.round(base.attack * variant.attack),
    interval: base.interval,
    ability: '攻击队伍最前方的存活队员',
  }
}

function fighter(unit: Omit<Unit, 'maxHp' | 'shield'>, attack: number, interval: number): Fighter {
  return {
    unit: { ...unit, maxHp: unit.hp, shield: 0 },
    attack, interval, armor: 0, attacks: 0, rage: 0,
  }
}

export function enemy(stats: EnemyInfo): Fighter {
  const { name, hp, attack, interval } = stats
  return fighter({ id: 11, owner: 11, side: 'enemy', kind: '怪', name, hp }, attack, interval)
}

export function recruit(member: Member, team: Member[]): Fighter {
  const { id, kind, innate, level, traits, form } = member
  const { growth, armor, animals } = rulesV1
  const base = animals[kind]
  const pig = kind === '猪' ? innate - 1 : traits.猪 ?? 0
  const hp = base.hp + (level - 1) * growth.hp + pig * growth.pigHp
  const beeBonus = kind === '蜂' ? (innate - 1) * growth.beeAttack : 0
  const attack = base.attack + (level - 1) * growth.attack * base.interval + beeBonus
  const duplicates = team.some(other => other !== member && (other.form ?? other.kind) === (form ?? kind))
  const name = `${form ?? kind}${duplicates ? id : ''}`
  const ally = fighter({ id, owner: id, side: 'ally', kind, name, hp }, attack, base.interval)
  ally.member = member
  if (traits.龟) ally.armor = Math.min(armor.cap, armor.base + (traits.龟 - 1) * armor.extra)
  return ally
}

export function recruitForDuel(member: Member, team: Member[]): Fighter {
  const fighter = recruit(member, team)
  const { duel } = rulesV1
  const fusions = member.level - 1
  const gain = fusions / (fusions + duel.halfGain)
  fighter.unit.maxHp = Math.round(fighter.unit.maxHp * (1 + duel.hp * gain))
  fighter.unit.hp = fighter.unit.maxHp
  fighter.attack = Math.round(fighter.attack * (1 + duel.attack * gain))
  return fighter
}

export function cloneOf(parent: Fighter, id: number, rank: number): Fighter {
  const { clone } = rulesV1
  const ratio = Math.min(clone.cap, clone.ratio + (rank - 1) * clone.extra)
  const { kind, owner, maxHp } = parent.unit
  const name = `${kind}${owner}分身`
  const hp = Math.round(maxHp * ratio)
  const copy = fighter({ id, owner, side: 'ally', kind, name, hp }, Math.round(parent.attack * ratio), parent.interval)
  copy.expires = clone.duration
  if (parent.member?.form === '双生甲猪') copy.unit.shield = clone.shield
  return copy
}

export function hatch(owner: number, id: number, rank: number): Fighter {
  const { chick } = rulesV1
  const name = `小鸡${id}`
  const hp = chick.hp * rank
  return fighter({ id, owner, side: 'ally', kind: '鸡', name, hp }, chick.attack * rank, 1)
}
