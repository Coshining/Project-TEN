import { drawCreature, drawDuelGround } from '../art/index.js'
import type { Frame, Unit } from '../combat/types.js'
import type { Member } from '../game/model.js'
import { aura, impact } from '../ui/battle/effects.js'
import type { Actor } from '../ui/battle/sequence.js'
import type { View } from '../ui/kit.js'
import { drawDuelBoard, drawDuelStatus, drawDuelTimer } from './duel-ui.js'
import { arenaLayout, duelScreenSide, lineupSpot, type Arena, type DuelPose } from './duel-layout.js'
import type { DuelResult, VictoryResult } from './protocol.js'

type Side = Unit['side']
type Formation = { owners: Map<number, Member>; slots: Map<number, number>; capacity: number }
type Cast = { actor: Actor; pose: DuelPose }
type Encounter = DuelResult | VictoryResult
const formations = new WeakMap<Encounter, Record<Side, Formation>>()

export { duelScreenSide }

function formation(frames: Frame[], side: Side, members: Member[]): Formation {
  const owners = new Map<number, Member>()
  const slots = new Map<number, number>()
  const originals = frames[0].units.filter(unit => unit.side === side && !unit.summon)
  originals.forEach((unit, index) => owners.set(unit.id, members[index]))
  let capacity = 1
  for (const frame of frames) {
    const occupied = new Set<number>()
    const arrivals: Unit[] = []
    for (const unit of frame.units) {
      if (unit.side !== side) continue
      const slot = slots.get(unit.id)
      if (slot === undefined) arrivals.push(unit)
      else if (unit.hp) occupied.add(slot)
    }
    let next = 0
    for (const unit of arrivals) {
      while (occupied.has(next)) next++
      slots.set(unit.id, next++)
      capacity = Math.max(capacity, next)
    }
  }
  return { owners, slots, capacity }
}

function lineup(result: Encounter): Record<Side, Formation> {
  const cached = formations.get(result)
  if (cached) return cached
  const { frames } = result.battle
  const teams = {
    ally: formation(frames, 'ally', result.team),
    enemy: formation(frames, 'enemy', result.opponent),
  }
  formations.set(result, teams)
  return teams
}

function actors(frame: Frame, teams: Record<Side, Formation>): Map<number, Actor> {
  const cast = new Map<number, Actor>()
  const fallen = new Set(frame.effects.filter(effect => effect.kind === 'death').map(effect => effect.target))
  for (const unit of frame.units) {
    if (!unit.hp && !fallen.has(unit.id)) continue
    const team = teams[unit.side]
    const slot = team.slots.get(unit.id) ?? 0
    const member = unit.summon === '幼崽' ? undefined : team.owners.get(unit.owner)
    cast.set(unit.id, {
      unit, slot, member, delay: Math.min(108, Math.floor(slot / 3) * 32),
      damage: 0, blocked: 0, granted: 0, heavy: false,
    })
  }
  const targets = new Map<Side, number>()
  for (const effect of frame.effects) {
    const source = cast.get(effect.source)
    const target = cast.get(effect.target)
    if (!target) continue
    target.damage += effect.damage
    target.blocked += effect.blocked
    target.granted += effect.granted ?? 0
    if (effect.kind === 'summon') target.origin = effect.source
    if (effect.kind === 'heavy') target.heavy = true
    if (source && (effect.kind === 'attack' || effect.kind === 'heavy' || effect.blocked)) {
      source.target = effect.target
      target.attacker ??= effect.source
      targets.set(source.unit.side, effect.target)
    }
  }
  for (const id of frame.attackers) {
    const source = cast.get(id)
    if (source) source.target ??= targets.get(source.unit.side)
  }
  return cast
}

function roleOf(result: Encounter): DuelResult['role'] {
  return 'role' in result ? result.role : 'attacker'
}

function deploy(arena: Arena, result: Encounter, frame: Frame, age: number, still: boolean): Map<number, Cast> {
  const teams = lineup(result)
  const role = roleOf(result)
  const cast = new Map<number, Cast>()
  for (const actor of actors(frame, teams).values()) {
    const { slot, unit } = actor
    const screen = duelScreenSide(role, unit.side)
    const home = lineupSpot(arena, screen, teams[unit.side].capacity, slot)
    const pose = { ...home, home, age, still, opacity: 1, stretch: 1, tilt: 0 }
    if (unit.summon) {
      pose.size *= unit.summon === '分身' ? 0.86 : 0.76
      pose.centerY += (home.size - pose.size) / 2
    }
    cast.set(unit.id, { actor, pose })
  }
  return cast
}

function pulse(time: number, length: number): number {
  return time <= 0 || time >= length ? 0 : Math.sin(Math.PI * time / length)
}

function animate({ actor, pose }: Cast, cast: Map<number, Cast>): void {
  const { home, age, still } = pose
  if (still) {
    if (!actor.unit.hp) pose.opacity = 0
    return
  }
  const origin = actor.origin === undefined ? undefined : cast.get(actor.origin)?.pose.home
  if (origin) {
    const remaining = Math.max(0, 1 - age / 340) ** 2
    pose.centerX += (origin.centerX - home.centerX) * remaining
    pose.centerY += (origin.centerY - home.centerY) * remaining - 14 * pulse(age, 340)
    pose.size = Math.max(6, pose.size * (1 - remaining * 0.78))
  }
  const target = actor.target === undefined ? undefined : cast.get(actor.target)?.pose.home
  if (target) {
    const horizontal = target.centerX - home.centerX
    const vertical = target.centerY - home.centerY
    const distance = Math.max(1, Math.hypot(horizontal, vertical))
    const dash = pulse(age - actor.delay - 38, 246)
    const spring = pulse(age - actor.delay, 64)
    const travel = (dash * home.reach - spring * 3) / distance
    const space = (home.pitch - home.size) * 0.45
    pose.centerX += Math.max(-space, Math.min(space, horizontal * travel))
    pose.centerY += vertical * travel
    pose.tilt = Math.sign(horizontal || vertical) * 0.17 * dash
    pose.stretch += 0.1 * dash - 0.13 * spring
  }
  if (actor.attacker !== undefined) {
    const recoil = pulse(age - 155, 124) - pulse(age - 279, 96) * 0.35
    const source = cast.get(actor.attacker)?.pose.home
    if (source) pose.centerY += Math.sign(home.centerY - source.centerY) * 4 * recoil
    pose.stretch -= 0.16 * recoil
  }
  if (!actor.unit.hp) {
    const fall = Math.max(0, Math.min(1, (age - 210) / 220))
    pose.opacity = 1 - fall
    pose.stretch *= 1 - fall * 0.7
  }
}

function sprite(view: View, { actor, pose }: Cast): void {
  if (!pose.opacity) return
  const { ctx } = view
  const { unit, member } = actor
  ctx.save()
  ctx.translate(pose.centerX, pose.centerY)
  ctx.globalAlpha *= pose.opacity
  ctx.save()
  ctx.translate(0, pose.size * 0.44)
  ctx.scale(1, 0.23)
  ctx.fillStyle = 'rgba(35,101,55,0.26)'
  ctx.beginPath()
  ctx.arc(0, 0, pose.size * 0.47, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
  aura(ctx, actor, pose)
  ctx.save()
  ctx.rotate(pose.tilt)
  ctx.scale(1 + (1 - pose.stretch) * 0.4, pose.stretch)
  drawCreature(ctx, unit.kind, 0, 0, pose.size, member ? Object.keys(member.traits) : [], member?.form)
  ctx.restore()
  impact(ctx, actor, pose)
  ctx.restore()
}

export function drawDuel(view: View, result: Encounter, elapsedMs: number, reducedMotion: boolean): void {
  const { ctx, width } = view
  const arena = arenaLayout(view)
  const { frames } = result.battle
  if (!frames.length || arena.half <= 0) return
  const elapsed = Math.max(0, elapsedMs)
  let index = 0
  while (index + 1 < frames.length && frames[index + 1].time * 1000 <= elapsed) index++
  const frame = frames[index]
  const age = Math.max(0, elapsed - frame.time * 1000)
  const cast = deploy(arena, result, frame, age, reducedMotion)
  drawDuelGround(ctx, arena, view.height)
  ctx.save()
  try {
    ctx.beginPath()
    ctx.rect(0, arena.top + 27, width, arena.bottom - arena.top - 54)
    ctx.clip()
    for (const entry of cast.values()) {
      animate(entry, cast)
      sprite(view, entry)
    }
    for (const { actor, pose } of cast.values()) drawDuelStatus(view, actor, pose, arena.middle)
  } finally {
    ctx.restore()
  }
  drawDuelTimer(view, result, frame, elapsed)
  for (const side of ['enemy', 'ally'] as const) {
    const end = duelScreenSide(roleOf(result), side)
    drawDuelBoard(view, frame, side, arena[end], end === 'bottom')
  }
}
