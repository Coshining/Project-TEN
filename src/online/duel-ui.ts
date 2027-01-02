import type { Frame, Unit } from '../combat/types.js'
import type { Actor } from '../ui/battle/sequence.js'
import type { Pose } from '../ui/battle/motion.js'
import type { View } from '../ui/kit.js'
import type { DuelResult, VictoryResult } from './protocol.js'
import { verdict } from './screens/labels.js'

type Encounter = DuelResult | VictoryResult
type Side = Unit['side']

export function duelScreenSide(role: DuelResult['role'] | undefined, side: Side): 'top' | 'bottom' {
  const mine = role === 'defender' ? 'enemy' : 'ally'
  return side === mine ? 'bottom' : 'top'
}

function palette(role: DuelResult['role'], side: Side): {
  deep: string; light: string; mid: string; text: string
} {
  const defending = role === 'defender'
  const sideDefends = defending
    ? duelScreenSide(role, side) === 'bottom'
    : duelScreenSide(role, side) === 'top'
  return sideDefends
    ? { deep: '#ac293c', light: '#ff8862', mid: '#e95147', text: '#fff4ea' }
    : { deep: '#17429c', light: '#4cb1ff', mid: '#2475d8', text: '#f2f8ff' }
}

function gradient(
  view: View,
  top: number,
  bottom: number,
  light: string,
  mid: string,
): CanvasGradient {
  const gradient = view.ctx.createLinearGradient(0, top, 0, bottom)
  gradient.addColorStop(0, light)
  gradient.addColorStop(0.55, mid)
  gradient.addColorStop(1, mid)
  return gradient
}

function panel(
  view: View,
  left: number, top: number, width: number, height: number,
  fill: string | CanvasGradient,
  radius = 14,
): void {
  view.ctx.save()
  const { ctx } = view
  const right = left + width
  const bottom = top + height
  const corner = Math.max(0, Math.min(radius, width / 2, height / 2))
  ctx.beginPath()
  ctx.moveTo(left + corner, top)
  ctx.lineTo(right - corner, top)
  ctx.quadraticCurveTo(right, top, right, top + corner)
  ctx.lineTo(right, bottom - corner)
  ctx.quadraticCurveTo(right, bottom, right - corner, bottom)
  ctx.lineTo(left + corner, bottom)
  ctx.quadraticCurveTo(left, bottom, left, bottom - corner)
  ctx.lineTo(left, top + corner)
  ctx.quadraticCurveTo(left, top, left + corner, top)
  ctx.closePath()
  ctx.fillStyle = fill
  ctx.fill()
  ctx.strokeStyle = '#352b37'
  ctx.lineWidth = 2.4
  ctx.stroke()
  ctx.restore()
}

function bar(
  view: View,
  left: number, top: number, width: number, height: number,
  fill: string,
): void {
  const { ctx } = view
  const right = left + width
  const bottom = top + height
  const radius = Math.min(height / 2, 3.4)
  ctx.beginPath()
  ctx.moveTo(left + radius, top)
  ctx.lineTo(right - radius, top)
  ctx.quadraticCurveTo(right, top, right, top + radius)
  ctx.lineTo(right, bottom - radius)
  ctx.quadraticCurveTo(right, bottom, right - radius, bottom)
  ctx.lineTo(left + radius, bottom)
  ctx.quadraticCurveTo(left, bottom, left, bottom - radius)
  ctx.lineTo(left, top + radius)
  ctx.quadraticCurveTo(left, top, left + radius, top)
  ctx.closePath()
  ctx.fillStyle = fill
  ctx.fill()
}

function shield(view: View, centerX: number, centerY: number, size: number): void {
  const { ctx } = view
  ctx.save()
  ctx.translate(centerX, centerY)
  ctx.beginPath()
  ctx.moveTo(0, -size * 0.86)
  ctx.lineTo(size * 0.82, -size * 0.62)
  ctx.lineTo(size * 0.82, size * 0.55)
  ctx.quadraticCurveTo(size * 0.82, size, 0, size)
  ctx.quadraticCurveTo(-size * 0.82, size, -size * 0.82, size * 0.55)
  ctx.lineTo(-size * 0.82, -size * 0.62)
  ctx.closePath()
  ctx.fillStyle = '#ffd35a'
  ctx.strokeStyle = '#352b37'
  ctx.lineWidth = 2.2
  ctx.fill()
  ctx.stroke()
  ctx.scale(0.74, 0.74)
  ctx.beginPath()
  ctx.moveTo(0, -size * 0.86)
  ctx.lineTo(size * 0.82, -size * 0.62)
  ctx.lineTo(size * 0.82, size * 0.55)
  ctx.quadraticCurveTo(size * 0.82, size, 0, size)
  ctx.quadraticCurveTo(-size * 0.82, size, -size * 0.82, size * 0.55)
  ctx.lineTo(-size * 0.82, -size * 0.62)
  ctx.closePath()
  ctx.fillStyle = '#df3f40'
  ctx.fill()
  ctx.strokeStyle = '#843036'
  ctx.lineWidth = 1.4
  ctx.stroke()
  ctx.restore()
}

function swords(view: View, centerX: number, centerY: number, size: number): void {
  const { ctx } = view
  ctx.save()
  ctx.translate(centerX, centerY)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  for (const side of [-1, 1]) {
    ctx.save()
    ctx.scale(side, 1)
    ctx.rotate(-0.5)
    ctx.beginPath()
    ctx.moveTo(0, size)
    ctx.lineTo(size * 0.25, size * 0.78)
    ctx.lineTo(size * 0.2, size * 0.7)
    ctx.lineTo(size * 0.68, -size * 0.78)
    ctx.lineTo(size * 0.92, -size)
    ctx.lineTo(size * 0.72, -size * 0.7)
    ctx.closePath()
    ctx.fillStyle = '#fffdeb'
    ctx.strokeStyle = '#352b37'
    ctx.lineWidth = 1.8
    ctx.fill()
    ctx.stroke()
    ctx.restore()
  }
  ctx.restore()
}

function badge(view: View, side: Side, centerX: number, centerY: number, size: number): void {
  const { ctx } = view
  ctx.save()
  ctx.beginPath()
  ctx.arc(centerX, centerY, size, 0, Math.PI * 2)
  ctx.fillStyle = '#f2a43c'
  ctx.strokeStyle = '#352b37'
  ctx.lineWidth = 2.2
  ctx.fill()
  ctx.stroke()
  if (side === 'ally') swords(view, centerX, centerY, size * 0.62)
  else shield(view, centerX, centerY, size * 0.72)
  ctx.restore()
}

export function drawDuelTimer(
  view: View,
  result: Encounter,
  frame: Frame,
  elapsed: number,
  top: number,
): void {
  const ended = frame === result.battle.frames[result.battle.frames.length - 1]
  const remaining = Math.max(0, result.battle.limit - elapsed / 1000)
  const clock = ended ? ('role' in result ? verdict(result) : result.battle.result) : `${remaining.toFixed(1)} 秒`
  const center = view.width / 2
  panel(view, center - 54, top + 49, 108, 38, gradient(view, top + 49, top + 87, '#fff597', '#ffce39'), 17)
  view.text(clock, center, top + 68, 15, '#6d341e', 94)
}

function roleOf(result: Encounter): DuelResult['role'] {
  return 'role' in result ? result.role : 'attacker'
}

export function drawDuelBoard(
  view: View,
  result: Encounter,
  frame: Frame,
  side: Side,
  y: number,
): void {
  const role = roleOf(result)
  const mine = duelScreenSide(role, side) === 'bottom'
  const sideDefends = role === 'defender'
    ? duelScreenSide(role, side) === 'bottom'
    : duelScreenSide(role, side) === 'top'
  const colors = palette(role, side)
  const living = frame.units.filter(unit => unit.side === side && unit.hp > 0)
  const hp = living.reduce((total, unit) => total + unit.hp, 0)
  const width = 336
  const left = (view.width - width) / 2
  panel(view, left, y, width, 44, gradient(view, y, y + 44, colors.light, colors.mid), 14)
  badge(view, side, left + 46, y + 22, 20)
  view.text(`${mine ? '我方' : '对方'}${sideDefends ? '守擂' : '攻擂'}`, left + 120, y + 15, 16, colors.text, 108)
  view.text(`${living.length} 只`, left + 120, y + 32, 13, '#fff7d9', 108)
  view.text(`生命 ${hp}`, left + 258, y + 22, 15, colors.text, 106)
}

export function drawDuelStatus(
  view: View,
  result: Encounter,
  actor: Actor,
  pose: Pose,
): void {
  const { unit, damage, blocked } = actor
  const { centerX, centerY, size } = pose.home
  const role = roleOf(result)
  const colors = palette(role, unit.side)
  const width = Math.min(92, Math.max(48, size * 0.86))
  const barTop = centerY + size * 0.44 + 5
  const { ctx } = view
  ctx.save()
  bar(view, centerX - width / 2, barTop, width, 7, '#352b37')
  bar(view, centerX - width / 2 + 1.5, barTop + 1.5, (width - 3) * unit.hp / unit.maxHp, 4, colors.mid)
  ctx.fillStyle = '#ffffff8c'
  ctx.fillRect(centerX - width / 2 + 1.5, barTop + 1.5, (width - 3) * unit.hp / unit.maxHp, 1.4)
  ctx.restore()
  const name = unit.summon ?? unit.name.replace(/^敌方/, '')
  const sizeFont = name.length >= 4 ? 11 : 12.5
  view.text(`${name} ${unit.hp}`, centerX, barTop + 14, sizeFont, '#352b37', width + 5)
  const badges = [unit.shield ? `盾${unit.shield}` : '', unit.rage ? `怒${unit.rage}` : ''].filter(Boolean)
  if (badges.length) {
    const badgeTop = centerY - size * 0.5 - 7
    view.panel(centerX - 26, badgeTop - 7, 52, 14, unit.shield ? '#bcf5ff' : '#ffcc75', 7)
    view.text(badges.join(' '), centerX, badgeTop, 11, '#372024', 48)
  }
  if ((!damage && !blocked) || pose.age >= 480 || (!pose.still && pose.age < 135)) return
  const label = [blocked ? `盾−${blocked}` : '', damage ? `−${damage}` : ''].filter(Boolean).join(' ')
  const rise = pose.still ? 0 : Math.min(size * 0.25, (pose.age - 135) / 20)
  view.panel(centerX - 31, centerY - rise - 10, 62, 20, blocked ? '#c7f5ff' : '#fff1be', 9)
  view.text(label, centerX, centerY - rise, 15, damage ? '#af2f1e' : '#125e97', 56)
}
