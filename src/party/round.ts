import { lionName } from '../art/enemies.js'
import type { PartyEntry } from '../collection/protocol.js'
import { Field, resolveBattle } from '../combat/field.js'
import { enemy, type EnemyInfo } from '../combat/rules.js'
import type { Battle } from '../combat/types.js'
import { fuse } from '../game/growth.js'
import { species, type Member, type Species } from '../game/model.js'
import { mode, version, type Game } from '../game/rules.js'

export const lion: EnemyInfo = {
  name: lionName, stage: 10, hp: 2180, attack: 54, interval: 1, limit: 30,
  ability: '每秒敲鼓，攻击最前方的存活队员',
}

export const total = 15

export type Round = {
  team: Member[]
  extras: Species[]
  count: number
  message: string
}

export function createRound(entry: PartyEntry): Round {
  const team = entry.team.map(member => ({ ...member, traits: { ...member.traits } }))
  const extras = Array.from({ length: entry.extra }, () => species[Math.floor(Math.random() * species.length)]!)
  return { team, extras, count: total - entry.extra, message: '点队员融合，或让新动物单独加入' }
}

export function deal(round: Round, target: number): Round {
  const kind = round.extras[0]
  if (!kind || round.count >= total) return round
  const count = round.count + 1
  const team = round.team.slice()
  let message = `${kind} 加入队伍`
  if (target === 0) {
    team.push({ id: count, kind, level: 1, innate: 1, traits: {} })
  } else {
    const index = team.findIndex(member => member.id === target)
    const member = team[index]
    if (!member) return round
    const next = fuse(member, kind)
    team[index] = next
    message = next.form !== member.form ? `发现形态 · ${next.form}` : `${next.form ?? next.kind} 升至 ${next.level} 级`
  }
  return { team, extras: round.extras.slice(1), count, message }
}

export function challenge(round: Round): Battle {
  const boss = enemy(lion)
  const id = Math.max(total, ...round.team.map(member => member.id)) + 1
  boss.unit = { ...boss.unit, id, owner: id }
  return resolveBattle(new Field(round.team, boss), lion.limit, '未通关')
}

export function playbackInput(round: Round): Game {
  return {
    id: 'party-local', seed: 0, start: '开局', startedAt: 0, mode, version,
    team: round.team, count: round.count, phase: 'battle', deck: [], events: [], tutorial: false,
  }
}
