import type { View } from '../kit.js'
import type { Actor, Scene } from './sequence.js'

type Spot = { centerX: number; centerY: number; size: number }
export type Pose = Spot & {
  home: Spot
  tilt: number
  stretch: number
  opacity: number
  age: number
  still: boolean
}

export function formation(view: View, capacity: number): Spot[] {
  const top = view.top + 124
  const space = view.bottom - 72 - top
  const rows = Math.ceil(capacity / 5)
  const enemyZone = space * (rows === 1 ? 0.49 : rows === 2 ? 0.4 : 0.33)
  const boss = {
    centerX: view.width / 2,
    centerY: top + enemyZone * 0.54,
    size: Math.min(140, enemyZone * 0.72),
  }
  const rowHeight = Math.min(186, (space - enemyZone) / rows)
  const first = top + enemyZone + (space - enemyZone - rowHeight * rows) / 2
  const pitch = Math.min(120, (view.width - 16) / Math.min(capacity, 5))
  const size = Math.max(26, Math.min(104, pitch * 0.8, rowHeight - 42))
  const allies = Array.from({ length: capacity }, (_, slot) => {
    const row = Math.floor(slot / 5)
    const columns = Math.min(5, capacity - row * 5)
    return {
      centerX: view.width / 2 + (slot % 5 - (columns - 1) / 2) * pitch,
      centerY: first + (row + 0.5) * rowHeight - 6,
      size,
    }
  })
  return [boss, ...allies]
}

function pulse(age: number, duration: number): number {
  return age <= 0 || age >= duration ? 0 : Math.sin(Math.PI * age / duration)
}

const styles = {
  鸡: { leap: 16, lean: 0.2 }, 兔: { leap: 25, lean: 0.12 }, 蜂: { leap: 10, lean: 0.29 },
  猪: { leap: 3, lean: 0.14 }, 龟: { leap: 2, lean: 0.06 }, 狼: { leap: 9, lean: 0.24 },
  刺猬: { leap: 6, lean: 0.32 }, 猫: { leap: 21, lean: 0.18 },
  狐狸: { leap: 13, lean: 0.26 }, 水牛: { leap: 1, lean: 0.1 },
  怪: { leap: -4, lean: 0.12 },
} satisfies Record<Actor['unit']['kind'], { leap: number; lean: number }>

function dash(pose: Pose, actor: Actor, target: Spot, army: boolean): void {
  const { leap, lean } = styles[actor.unit.kind]
  const elapsed = pose.age - actor.delay
  const spring = pulse(elapsed, 72)
  const strike = pulse(elapsed - 60, 222)
  const offsetX = target.centerX - pose.centerX
  const offsetY = target.centerY - pose.centerY
  const distance = Math.max(1, Math.hypot(offsetX, offsetY))
  const reach = army && actor.slot >= 0 ? 44 - 10 * Math.floor(actor.slot / 5) : distance * 0.54
  const travel = Math.min(reach, distance - (pose.size + target.size) * 0.35)
  const movement = (Math.max(0, travel) * strike - spring * 6) / distance
  pose.centerX += offsetX * movement
  pose.centerY += offsetY * movement - leap * strike
  pose.tilt = (offsetX < 0 ? -1 : 1) * lean * (strike - spring)
  pose.stretch += strike * 0.1 - spring * 0.16
}

export function position(actor: Actor, scene: Scene, spots: Spot[], age: number, still: boolean): Pose {
  const home = spots[actor.slot + 1]
  const pose = { ...home, home, age, still, opacity: 1, stretch: 1, tilt: 0 }
  if (actor.unit.summon) pose.size *= 0.8
  if (still) {
    if (!actor.unit.hp) pose.opacity = 0
    return pose
  }
  const locate = (id: number) => spots[(scene.actors.get(id)?.slot ?? -1) + 1]
  if (actor.origin !== undefined) {
    const origin = locate(actor.origin)
    const remaining = Math.max(0, 1 - age / 340) ** 2
    pose.centerX += (origin.centerX - home.centerX) * remaining
    pose.centerY += (origin.centerY - home.centerY) * remaining - pulse(age, 340) * 14
    pose.size *= 1 - remaining * 0.85
  }
  if (actor.target !== undefined) dash(pose, actor, locate(actor.target), spots.length > 7)
  if (actor.attacker !== undefined) {
    const source = locate(actor.attacker)
    const recoil = pulse(age - 155, 110) - pulse(age - 265, 100) * 0.4
    pose.centerX += (home.centerX - source.centerX) * 0.04 * recoil
    pose.centerY += Math.sign(home.centerY - source.centerY) * 9 * recoil
    pose.stretch -= 0.13 * recoil
  }
  if (!actor.unit.hp) {
    const fall = Math.max(0, Math.min(1, (age - 210) / 220))
    pose.stretch *= 1 - fall * 0.75
    pose.centerY += fall * 12
    pose.opacity = 1 - fall
  }
  return pose
}
