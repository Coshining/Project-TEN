import { drawBoss, drawCreature } from '../../art/index.js'
import type { View } from '../kit.js'
import { aura, impact } from './effects.js'
import { formation, position, type Pose } from './motion.js'
import type { Actor, Scene } from './sequence.js'

function health(view: View, actor: Actor, left: number, top: number, width: number): void {
  const { ctx } = view
  const { hp, maxHp, side } = actor.unit
  const enemy = side === 'enemy'
  const height = enemy ? 12 : 6
  const filled = width * hp / maxHp
  ctx.save()
  ctx.fillStyle = '#48291c'
  ctx.fillRect(left - 2, top - 2, width + 4, height + 4)
  ctx.fillStyle = enemy ? '#ef5744' : '#56cf71'
  ctx.fillRect(left, top, filled, height)
  ctx.fillStyle = enemy ? '#ffa875' : '#c6ff9a'
  ctx.fillRect(left, top, filled, height / 3)
  ctx.restore()
}

export function scoreboard(view: View, boss: Actor, stage: string, remaining: number): void {
  const top = view.top + 52
  const { name, hp, maxHp } = boss.unit
  view.panel(12, top, 336, 66)
  view.text(stage, 70, top + 20, 17, '#875028')
  view.text(name, 180, top + 20, 20, '#48291c', 114)
  view.text(`${remaining.toFixed(1)} 秒`, 295, top + 20, 18, remaining <= 3 ? '#c13520' : '#875028')
  health(view, boss, 28, top + 40, 200)
  view.text(`${hp} / ${maxHp}`, 287, top + 46, 15, '#902d24', 94)
}

function sprite(view: View, actor: Actor, pose: Pose): void {
  if (!pose.opacity) return
  const { ctx } = view
  const { member, unit } = actor
  const { size, centerX, centerY, stretch } = pose
  ctx.save()
  ctx.globalAlpha *= pose.opacity
  ctx.translate(centerX, centerY)
  ctx.fillStyle = 'rgba(57,62,20,0.24)'
  ctx.save()
  ctx.translate(0, size * 0.46)
  ctx.scale(1, 0.24)
  ctx.beginPath()
  ctx.arc(0, 0, size * 0.44, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
  aura(ctx, actor, pose)
  ctx.save()
  ctx.rotate(pose.tilt)
  ctx.scale(1 + (1 - stretch) * 0.4, stretch)
  if (unit.side === 'enemy') drawBoss(ctx, unit.name, 0, 0, size)
  else drawCreature(ctx, unit.kind, 0, 0, size, member ? Object.keys(member.traits) : [], member?.form)
  ctx.restore()
  impact(ctx, actor, pose)
  ctx.restore()
}

function label(view: View, actor: Actor, pose: Pose): void {
  const { unit } = actor
  if (!unit.hp || unit.side === 'enemy') return
  const { centerX, centerY, size } = pose.home
  const top = centerY + size / 2 + 3
  const width = Math.min(88, Math.max(56, size))
  health(view, actor, centerX - width / 2, top, width)
  const identity = unit.summon ?? unit.name
  view.text(`${identity} ${unit.hp}`, centerX, top + 16, 13, '#35231b', width + 6)
  const badges = []
  if (unit.shield) badges.push(`盾${unit.shield}`)
  if (unit.rage) badges.push(`怒${unit.rage}`)
  if (badges.length) {
    const badgeWidth = badges.length > 1 ? 60 : 38
    const badgeTop = centerY - size / 2 - 11
    view.panel(centerX - badgeWidth / 2, badgeTop, badgeWidth, 16, unit.shield ? '#bcf5ff' : '#ffcc75', 7)
    view.text(badges.join(' '), centerX, badgeTop + 8, 11, '#35231b', badgeWidth - 4)
  }
}

function numbers(view: View, actor: Actor, pose: Pose): void {
  const { damage, blocked } = actor
  if ((!damage && !blocked) || pose.age >= 495 || (!pose.still && pose.age < 135)) return
  const enemy = actor.unit.side === 'enemy'
  const rise = pose.still ? 0 : (pose.age - 135) / 22
  const text = [blocked ? `盾 −${blocked}` : '', damage ? `−${damage}` : ''].filter(Boolean).join('  ')
  const width = blocked && damage ? 100 : enemy ? 82 : 62
  const centerX = Math.max(width / 2 + 3, Math.min(view.width - width / 2 - 3, pose.home.centerX))
  const centerY = Math.max(view.top + 137, pose.home.centerY - pose.home.size * 0.3 - rise)
  view.panel(centerX - width / 2, centerY - 12, width, 24, blocked ? '#c7f5ff' : '#fff1be', 10)
  view.text(text, centerX, centerY, enemy ? 20 : 16, damage ? '#b1281c' : '#125e97', width - 8)
}

export function battlefield(view: View, scene: Scene, capacity: number, age: number, still: boolean): void {
  const spots = formation(view, capacity)
  const cast = [...scene.actors.values()].map(actor => ({
    actor, pose: position(actor, scene, spots, age, still),
  }))
  for (const { actor, pose } of cast) sprite(view, actor, pose)
  for (const { actor, pose } of cast) label(view, actor, pose)
  for (const { actor, pose } of cast) numbers(view, actor, pose)
}
