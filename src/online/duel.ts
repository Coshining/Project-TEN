import { drawCreature } from '../art/index.js'
import type { Frame, Unit } from '../combat/types.js'
import type { Member } from '../game/model.js'
import { aura, impact } from '../ui/battle/effects.js'
import type { Pose } from '../ui/battle/motion.js'
import type { Actor } from '../ui/battle/sequence.js'
import type { View } from '../ui/kit.js'
import type { DuelResult, VictoryResult } from './protocol.js'
import { verdict } from './screens/labels.js'

type Side = Unit['side']
type Formation = { owners: Map<number, Member>; slots: Map<number, number>; capacity: number }
type Cast = { actor: Actor; pose: Pose }
type Encounter = DuelResult | VictoryResult
const formations = new WeakMap<Encounter, Record<Side, Formation>>()

export function duelScreenSide(role: DuelResult['role'] | undefined, side: Side): 'top' | 'bottom' {
  const mine = role === 'defender' ? 'enemy' : 'ally'
  return side === mine ? 'bottom' : 'top'
}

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

function deploy(view: View, result: Encounter, frame: Frame, age: number, still: boolean): Map<number, Cast> {
  const teams = lineup(result)
  const cast = new Map<number, Cast>()
  const top = view.top + 98
  const bottom = view.bottom - 68
  const rows = { ally: Math.ceil(teams.ally.capacity / 5), enemy: Math.ceil(teams.enemy.capacity / 5) }
  const rowHeight = (bottom - top - 14) / (rows.ally + rows.enemy)
  for (const actor of actors(frame, teams).values()) {
    const { slot, unit } = actor
    const { capacity } = teams[unit.side]
    const row = Math.floor(slot / 5)
    const columns = Math.min(5, capacity - row * 5)
    const pitch = Math.min(128, (view.width - 14) / Math.min(capacity, 5))
    const centerX = view.width / 2 + (slot % 5 - (columns - 1) / 2) * pitch
    const distance = (rows[unit.side] - row - 0.5) * rowHeight
    const centerY = (duelScreenSide('role' in result ? result.role : undefined, unit.side) === 'bottom'
      ? bottom - distance : top + distance) - 5
    const size = Math.max(12, Math.min(108, rowHeight - 36, pitch * 0.81))
    const home = { centerX, centerY, size }
    const pose: Pose = { ...home, home, age, still, opacity: 1, stretch: 1, tilt: 0 }
    if (unit.summon) pose.size *= 0.8
    cast.set(unit.id, { actor, pose })
  }
  return cast
}

function divider(view: View, top: number, bottom: number): void {
  const middle = (top + bottom) / 2
  const { ctx, width } = view
  ctx.save()
  ctx.strokeStyle = '#b77b45'
  ctx.lineWidth = 2
  ctx.setLineDash([8, 7])
  ctx.beginPath()
  ctx.moveTo(14, middle)
  ctx.lineTo(width - 14, middle)
  ctx.stroke()
  ctx.setLineDash([])
  view.text('对手', 34, middle - 13, 12, '#903915', 40)
  view.text('我方', width - 34, middle + 13, 12, '#176240', 40)
  ctx.restore()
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
    const reach = Math.min(distance * 0.36, home.size * 0.85, 82)
    const dash = pulse(age - actor.delay - 38, 246)
    const spring = pulse(age - actor.delay, 64)
    const travel = (dash * reach - spring * 4) / distance
    pose.centerX += horizontal * travel
    pose.centerY += vertical * travel
    pose.tilt = Math.sign(horizontal || vertical) * 0.17 * dash
    pose.stretch += 0.1 * dash - 0.13 * spring
  }
  if (actor.attacker !== undefined) {
    const recoil = pulse(age - 155, 124) - pulse(age - 279, 96) * 0.35
    pose.centerY += (actor.unit.side === 'ally' ? 8 : -8) * recoil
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
  aura(ctx, actor, pose)
  ctx.save()
  ctx.rotate(pose.tilt)
  ctx.scale(1 + (1 - pose.stretch) * 0.4, pose.stretch)
  drawCreature(ctx, unit.kind, 0, 0, pose.size, member ? Object.keys(member.traits) : [], member?.form)
  ctx.restore()
  impact(ctx, actor, pose)
  ctx.restore()
}

function status(view: View, result: Encounter, { actor, pose }: Cast): void {
  const { unit, damage, blocked } = actor
  const { centerX, centerY, size } = pose.home
  const { ctx } = view
  const width = Math.min(98, Math.max(54, size))
  const top = centerY + size / 2 + 2
  if (unit.hp) {
    ctx.fillStyle = '#48291c'
    ctx.fillRect(centerX - width / 2, top, width, 7)
    ctx.fillStyle = duelScreenSide('role' in result ? result.role : undefined, unit.side) === 'bottom'
      ? '#60e184' : '#ff7357'
    ctx.fillRect(centerX - width / 2 + 1.5, top + 1.5, (width - 3) * unit.hp / unit.maxHp, 4)
    const name = unit.summon ?? unit.name.replace(/^敌方/, '')
    const badges = [unit.shield ? `盾${unit.shield}` : '', unit.rage ? `怒${unit.rage}` : ''].filter(Boolean)
    view.text(`${name} ${unit.hp}`, centerX, top + 15, 12, '#432417', width + 5)
    if (badges.length) {
      const badge = centerY - size / 2 - 4
      view.panel(centerX - 27, badge - 7, 54, 14, unit.shield ? '#bcf5ff' : '#ffcc75', 7)
      view.text(badges.join(' '), centerX, badge, 11, '#372024', 50)
    }
  }
  if ((!damage && !blocked) || pose.age >= 480 || (!pose.still && pose.age < 135)) return
  const label = [blocked ? `盾−${blocked}` : '', damage ? `−${damage}` : ''].filter(Boolean).join(' ')
  const rise = pose.still ? 0 : Math.min(size * 0.23, (pose.age - 135) / 20)
  view.panel(centerX - 31, centerY - rise - 10, 62, 20, blocked ? '#c7f5ff' : '#fff1be', 9)
  view.text(label, centerX, centerY - rise, 15, damage ? '#af2f1e' : '#125e97', 56)
}

function score(view: View, result: Encounter, frame: Frame, elapsed: number): void {
  const { frames, limit } = result.battle
  const ended = frame === frames[frames.length - 1]
  const remaining = Math.max(0, limit - elapsed / 1000)
  const clock = ended ? ('role' in result ? verdict(result) : result.battle.result) : `${remaining.toFixed(1)} 秒`
  const center = view.width / 2
  const top = view.top + 52
  const defending = 'role' in result && result.role === 'defender'
  view.panel(10, top, view.width - 20, 40, '#fff5d5', 18)
  view.panel(center - 41, top + 4, 82, 32, '#ffcf42', 14)
  view.text(clock, center, top + 20, 16, '#6d341e', 74)
  const summary = (side: Side, name: string, left: number, color: string) => {
    const living = frame.units.filter(unit => unit.side === side && unit.hp > 0)
    const hp = living.reduce((total, unit) => total + unit.hp, 0)
    view.text(`${name} ${living.length}只`, left, top + 12, 13, color, 98)
    view.text(`生命 ${hp}`, left, top + 28, 12, color, 98)
  }
  summary('enemy', defending ? '我方守' : '对方守', center - 104, '#a33824')
  summary('ally', defending ? '对方攻' : '我方攻', center + 104, '#176240')
}

export function drawDuel(view: View, result: Encounter, elapsedMs: number, reducedMotion: boolean): void {
  const { ctx, width } = view
  const top = view.top + 48
  const height = view.bottom - 64 - top
  const { frames } = result.battle
  if (!frames.length || height <= 0) return
  const elapsed = Math.max(0, elapsedMs)
  let index = 0
  while (index + 1 < frames.length && frames[index + 1].time * 1000 <= elapsed) index++
  const frame = frames[index]
  const age = Math.max(0, elapsed - frame.time * 1000)
  const cast = deploy(view, result, frame, age, reducedMotion)
  ctx.save()
  try {
    ctx.beginPath()
    ctx.rect(0, top, width, height)
    ctx.clip()
    for (const entry of cast.values()) {
      animate(entry, cast)
      sprite(view, entry)
    }
    for (const entry of cast.values()) status(view, result, entry)
    divider(view, top, view.bottom - 68)
    score(view, result, frame, elapsed)
  } finally {
    ctx.restore()
  }
}
