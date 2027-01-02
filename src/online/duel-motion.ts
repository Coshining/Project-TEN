import { frame, type Brush } from '../art/brush.js'
import type { Actor } from '../ui/battle/sequence.js'
import type { DuelPose } from './duel-layout.js'

type Fighter = { actor: Actor; pose: DuelPose }
export const hitAt = 155

export function attackPose(pose: DuelPose, target: DuelPose['home'], delay: number): void {
  const { home, age } = pose
  if (pose.still || age <= delay || age >= 380) return
  const dx = target.centerX - home.centerX
  const dy = target.centerY - home.centerY
  const direction = Math.sign(dy)
  const windup = age - delay < 72 ? Math.sin(Math.PI * (age - delay) / 72) : 0
  // 同拍出手略微错开，统一在命中帧停顿，再缓慢回位。
  const start = delay + 46
  const push = Math.max(0, Math.min(1, (age - start) / (hitAt - start)))
  const recover = Math.max(0, (age - hitAt - 22) / (380 - hitAt - 22))
  const dash = push * push * (3 - 2 * push) * (1 - recover) ** 2
  const lean = Math.sign(dx || dy)
  const travel = dash * home.reach - windup * Math.min(5, home.size * 0.12)
  const space = (home.pitch - home.size) * 0.42
  const lateral = dx / Math.max(1, Math.hypot(dx, dy)) * travel
  pose.centerX += Math.max(-space, Math.min(space, lateral))
  // 后排的上下两端紧邻状态和血条，压低蓄力后在原格内跃起。
  const hop = direction > 0 ? Math.min(3, home.size * 0.05) : Math.min(home.reach, 6)
  pose.centerY += home.front ? direction * travel : windup * home.size * 0.1 - hop * dash
  pose.tilt += lean * (0.24 * dash - 0.12 * windup)
  pose.stretch += (home.front ? 0.1 : 0.06) * dash - 0.24 * windup
}

function speedLines(p: Brush, { actor, pose }: Fighter): void {
  const age = pose.age - actor.delay
  if (age <= 72 || pose.age >= 220) return
  const { home, centerX, centerY } = pose
  const dy = centerY - home.centerY
  if (!home.front || Math.abs(dy) < 4) return
  const size = pose.size
  const color = actor.unit.side === 'ally' ? '#1684ed' : '#ee5837'
  const length = Math.min(size * 0.46, Math.abs(dy) * 0.86)
  for (const side of [-1, 1]) {
    p.layer(centerX, centerY, side, pen => {
      const x = size * 0.31
      const tip = length + size * (side === 1 ? 0.38 : 0.24)
      pen.shape(color, 0, [x-6,0], [x+6,0], [x+5,tip*0.7,x-2,tip])
      pen.shape('#fffbd9', 0, [x-3,0], [x+4,0], [x+2,tip*0.65,x-2,tip*0.86])
    }, -Math.sign(dy))
  }
}

function streak(p: Brush, source: Fighter, target: DuelPose, age: number, width: number): void {
  const progress = Math.min(1, (age - 40) / (hitAt - 40))
  const tail = Math.max(0, (age - 105) / 110)
  const { centerX: x, centerY: y } = source.pose
  const dx = target.centerX - x
  const dy = target.centerY - y
  // 双向互击时沿相反的弧线前进，靠边时收窄弧度。
  const edge = dy > 0 ? width - Math.max(x, target.centerX) : Math.min(x, target.centerX)
  const bend = Math.sign(dy) * Math.min(42, Math.abs(dy) * 0.26, edge - 10)
  const at = (t: number) => x + dx * t + bend * 4 * t * (1 - t)
  const headX = at(progress)
  const headY = y + progress * dy
  const angle = Math.atan2(dy, dx + bend * 4 * (1 - 2 * progress))
  const blue = source.actor.unit.side === 'ally'
  const base = blue ? '#206ad7' : '#d93b31'
  const light = blue ? '#56dcff' : '#ffac36'
  const mid = (progress + tail) / 2
  const control = 2 * at(mid) - (at(tail) + headX) / 2
  const cy = y + mid * dy
  for (const [radius, color] of [[8, base], [6, light], [3, '#fffdeb']] as const) {
    const ox = Math.sin(angle) * radius
    const oy = -Math.cos(angle) * radius
    p.shape(color, 0, [headX+ox,headY+oy], [control+ox,cy+oy,at(tail),y+tail*dy],
      [control-ox,cy-oy,headX-ox,headY-oy])
  }
  p.layer(headX, headY, 1, pen => {
    pen.shape(base, 0, [-8,-8], [5,-10,15,0], [5,10,-8,8], [-3,0])
    pen.shape(light, 0, [-6,-6], [3,-8,12,0], [3,8,-6,6], [-3,0])
    pen.shape('#fffdeb', 0, [-5,-3], [1,-5,8,0], [1,5,-5,3])
  }, 1, angle)
}

function burst(p: Brush, { actor, pose }: Fighter, time: number): void {
  if (time < 0 || time >= 175) return
  const blocked = actor.blocked && !actor.damage
  const edge = blocked ? '#218bef' : '#f47923'
  const fill = blocked ? '#a5faff' : '#ffe255'
  const phase = time / 175
  const radius = Math.min(68, pose.home.size * 0.84) * (actor.heavy ? 1.15 : 1)
  p.layer(pose.centerX, pose.centerY, radius, pen => {
    for (let i = 0; i < 10; i++) {
      const tip = (i % 2 ? 1.13 : 0.92) + phase * 0.28
      const base = 0.32 + phase
      if (base >= tip) continue
      const w = (1 - phase) * 0.22
      pen.layer(0, 0, 1, ray => {
        ray.shape(edge, 0, [base,-w], [tip,0], [base,w])
        ray.shape(fill, 0, [base,-w*0.7], [tip*0.91,0], [base,w*0.7])
      }, 1, i * Math.PI / 5 + 0.15)
    }
  })
}

export function attackEffects(ctx: CanvasRenderingContext2D, cast: ReadonlyMap<number, Fighter>, age: number, width: number): void {
  if (age < 40 || age >= 455) return
  frame(ctx, p => {
    for (const entry of cast.values()) {
      const { actor, pose } = entry
      if (actor.target !== undefined) speedLines(p, entry)
      if (actor.attacker === undefined) continue
      // 同一目标只绘制一条主轨迹，其他出手保留各自的速度线。
      const source = cast.get(actor.attacker)
      if (source && age < 215) streak(p, source, pose, age, width)
      burst(p, entry, age - hitAt)
      if (actor.heavy) burst(p, entry, age - hitAt - 125)
    }
  })
}
