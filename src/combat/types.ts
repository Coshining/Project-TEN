import type { Member, Species } from '../game/model.js'

export type Unit = {
  id: number
  side: 'ally' | 'enemy'
  name: string
  kind: Species | '怪'
  hp: number
  maxHp: number
  shield: number
  owner: number
  summon?: '分身' | '幼崽'
  rage?: number
}

export type Frame = {
  time: number
  units: Unit[]
  events: string[]
  attackers: number[]
  effects: CombatEffect[]
}

export type CombatEffect = {
  kind: 'attack' | 'heavy' | 'shield' | 'death' | 'summon'
  source: number
  target: number
  damage: number
  blocked: number
  granted?: number
  text: string
}

export type DamageEntry = {
  memberId: number
  name: string
  kind: Species
  damage: number
}

export type Battle = {
  frames: Frame[]
  damages: DamageEntry[]
  result: '胜利' | '失败' | '平局' | '未通关'
  fact: string
  star: number
  highlights: string[]
  limit: number
}

export type Fighter = {
  unit: Unit
  member?: Member
  attack: number
  interval: number
  armor: number
  attacks: number
  rage: number
  expires?: number
  barrier?: { amount: number; expires: number }
}

export type Trigger = '分身' | '护甲分身' | '护盾' | '连击' | '铁甲连击' | '孵化' | '狂暴' | '王者强化'
  | '反刺' | '爪击' | '追击' | '坚守'

export type RecordEntry = {
  owner: number
  trigger: Trigger
  time: number
  text: string
}
