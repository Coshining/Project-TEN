import type { Pose } from './motion.js'
import type { Actor } from './sequence.js'

function ring(ctx: CanvasRenderingContext2D, radius: number, color: string): void {
  ctx.beginPath()
  ctx.arc(0, 0, radius, 0, Math.PI * 2)
  ctx.strokeStyle = color
  ctx.lineWidth = 2.5
  ctx.stroke()
}

function scatter(ctx: CanvasRenderingContext2D, radius: number, progress: number, color: string): void {
  if (progress < 0 || progress >= 1) return
  ctx.save()
  ctx.fillStyle = color
  ctx.globalAlpha *= 1 - progress
  for (let index = 0; index < 8; index++) {
    ctx.rotate(Math.PI / 4)
    const distance = radius * (0.65 + progress) + index % 3 * 3
    ctx.beginPath()
    ctx.moveTo(-4, distance)
    ctx.lineTo(1, distance + 9)
    ctx.lineTo(4, distance - 3)
    ctx.fill()
  }
  ctx.restore()
}

function flash(ctx: CanvasRenderingContext2D, radius: number, elapsed: number): void {
  if (elapsed < 0 || elapsed > 105) return
  ctx.save()
  ctx.globalAlpha *= 1 - elapsed / 105
  ctx.rotate(-0.3)
  ctx.beginPath()
  for (let index = 0; index < 16; index++) {
    ctx.rotate(Math.PI / 8)
    ctx.lineTo(0, radius * (index % 2 ? 0.3 : 1))
  }
  ctx.closePath()
  ctx.fillStyle = '#fff8bd'
  ctx.fill()
  ctx.strokeStyle = '#ff992d'
  ctx.lineWidth = 2
  ctx.stroke()
  ctx.restore()
}

export function aura(ctx: CanvasRenderingContext2D, actor: Actor, pose: Pose): void {
  const radius = pose.size * 0.55
  if (actor.unit.rage) {
    ctx.fillStyle = '#ff7737'
    ctx.strokeStyle = '#ffcb45'
    ctx.lineWidth = 3
    const flicker = pose.still ? 0 : Math.sin(pose.age / 40) * 3
    for (const side of [-1, 1]) {
      ctx.beginPath()
      ctx.moveTo(0, radius * 0.7)
      ctx.quadraticCurveTo(side * radius * 1.6, radius, side * radius, -radius * 0.8 - flicker)
      ctx.lineTo(side * radius * 0.6, -radius * 0.2)
      ctx.fill()
      ctx.stroke()
    }
  }
  if (actor.unit.shield) {
    ring(ctx, radius, '#1674bc')
    ctx.fillStyle = 'rgba(86,212,255,0.36)'
    ctx.fill()
    ring(ctx, radius - 2, '#c5fbff')
  }
}

export function impact(ctx: CanvasRenderingContext2D, actor: Actor, pose: Pose): void {
  if (pose.still) return
  const radius = pose.size * 0.5
  const elapsed = pose.age - 155
  if (actor.damage) flash(ctx, radius, elapsed)
  if (actor.heavy) flash(ctx, radius * 1.2, elapsed - 125)
  if (actor.granted || actor.blocked) {
    const progress = (actor.blocked ? elapsed : pose.age) / 230
    if (progress >= 0 && progress < 1) {
      ctx.save()
      ctx.globalAlpha *= 1 - progress
      ring(ctx, radius * (1 + progress * 0.55), '#61deff')
      ctx.restore()
    }
    if (actor.blocked && !actor.unit.shield) scatter(ctx, radius, progress, '#92f5ff')
  }
  if (actor.origin !== undefined && actor.unit.summon === '幼崽') {
    scatter(ctx, radius, pose.age / 290, '#fffce6')
  }
  if (!actor.unit.hp) scatter(ctx, radius, (pose.age - 215) / 210, '#ffeb97')
}
