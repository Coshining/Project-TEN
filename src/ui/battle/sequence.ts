import type { Battle, Frame, Unit } from '../../combat/index.js'
import type { Member } from '../../game/model.js'

export type Actor = {
  unit: Unit
  member?: Member
  slot: number
  target?: number
  origin?: number
  attacker?: number
  delay: number
  damage: number
  blocked: number
  granted: number
  heavy: boolean
}

export type Scene = {
  at: number
  actors: Map<number, Actor>
  boss: Actor
  sound?: 'hit' | 'shield'
}

function prepare(frame: Frame, slots: Map<number, number>, team: Member[]): Scene {
  const actors = new Map<number, Actor>()
  const occupied = new Set<number>()
  let boss: Actor | undefined
  for (const unit of frame.units) {
    const slot = slots.get(unit.id) ?? -1
    if (slot < 0 && unit.hp === 0 && unit.side === 'ally') continue
    const member = unit.summon === '幼崽' ? undefined : team.find(entry => entry.id === unit.owner)
    const actor = { unit, slot, member, delay: 0, damage: 0, blocked: 0, granted: 0, heavy: false }
    actors.set(unit.id, actor)
    if (unit.side === 'enemy') boss = actor
    else if (!unit.hp) slots.delete(unit.id)
    else if (slot >= 0) occupied.add(slot)
  }
  if (!boss) throw new Error('战斗快照缺少敌人')
  let next = 0
  for (const actor of actors.values()) {
    if (actor === boss || actor.slot >= 0) continue
    while (occupied.has(next)) next++
    actor.slot = next++
    slots.set(actor.unit.id, actor.slot)
  }

  const scene: Scene = { at: frame.time * 1000, actors, boss }
  for (const effect of frame.effects) {
    const source = actors.get(effect.source)
    const target = actors.get(effect.target)
    if (!source || !target) continue
    if (effect.kind === 'summon') target.origin = effect.source
    target.granted += effect.granted ?? 0
    target.damage += effect.damage
    target.blocked += effect.blocked
    if (effect.granted || effect.blocked) scene.sound = 'shield'
    if (effect.kind === 'attack' || effect.kind === 'heavy' || effect.blocked) {
      source.target = effect.target
      target.attacker ??= effect.source
      if (effect.kind === 'heavy') target.heavy = true
      scene.sound ??= 'hit'
    }
  }
  const attackers = [...actors.values()].filter(actor => actor !== boss && actor.target !== undefined)
  attackers.sort((left, right) => left.slot % 5 - right.slot % 5 || left.slot - right.slot)
  attackers.forEach((actor, index) => { actor.delay = Math.floor(index / 3) * 44 })
  return scene
}

export function sequence(battle: Battle, team: Member[]) {
  const slots = new Map<number, number>()
  let capacity = 1
  const scenes = battle.frames.map(frame => {
    const scene = prepare(frame, slots, team)
    capacity = Math.max(capacity, slots.size)
    return scene
  })
  return { scenes, capacity }
}
