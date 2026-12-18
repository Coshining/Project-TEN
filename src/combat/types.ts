import type { Member, Species } from '../game/model'

export type Unit = {
  id: number
  side: 'ally' | 'enemy'
  name: string
  kind: Species | '怪'
  hp: number
  maxHp: number
  shield: number
  owner: number
}

export type Frame = {
  time: number
  units: Unit[]
  events: string[]
  attackers: number[]
}

export type Battle = {
  frames: Frame[]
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
}
