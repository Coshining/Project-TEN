import type { Frame, Unit } from '../../combat'
import type { Actor } from './actors'
import { center, Motion, shift } from './motion'

const poses: Record<Unit['kind'], [string, string, string]> = {
  鸡: ['rotate(-18deg)', 'rotate(22deg) scale(.9,1.15)', 'rotate(-9deg)'],
  猪: ['scale(1.18,.72)', 'scale(1.16,1.05)', 'scale(.86,1.12)'],
  龟: ['rotate(-28deg)', 'rotate(350deg)', 'rotate(374deg)'],
  蜂: ['rotate(-30deg)', 'rotate(22deg) scale(.73,1.28)', 'rotate(-15deg)'],
  狼: ['rotate(16deg) scale(1,.84)', 'rotate(-24deg) scale(1.12)', 'rotate(10deg)'],
  兔: ['scale(1.17,.68)', 'rotate(122deg) scale(.9,1.1)', 'rotate(-15deg)'],
  怪: ['rotate(-6deg) scale(1.05,.85)', 'rotate(5deg) scale(1.08,.91)', 'rotate(-4deg) scale(.9,1.09)'],
}

function streak(motion: Motion, source: Actor, left: number, top: number, start: number, duration: number) {
  const trail = motion.layer(source.slot, 'rush-trail')
  trail.style.width = `${Math.hypot(left, top)}px`
  trail.style.rotate = `${Math.atan2(top, left)}rad`
  motion.run(trail, [
    { transform: 'scaleX(.02)', opacity: 0 },
    { transform: 'scaleX(1)', opacity: .95, offset: .67 },
    { transform: 'translateX(42%) scaleX(.55)', opacity: 0 },
  ], start, duration)
}

type Rush = { left: number; top: number; start: number; duration: number; short?: boolean }

function rush(motion: Motion, actor: Actor, movement: Rush) {
  const { left, top, start, duration, short } = movement
  const { kind } = actor.unit
  const [ready, contact, returnPose] = poses[kind]
  const lift = kind === '怪' ? 30 : kind === '兔' && !short ? 22 : 6
  const length = Math.hypot(left, top)
  const stride = actor.slot.classList.contains('backline') ? .23 : .45
  const reach = short ? Math.min(1, actor.slot.offsetWidth * stride / Math.max(1, length)) : 1
  const across = left * reach
  const up = top * reach
  const landing = shift(across, up)
  streak(motion, actor, left, top, start + duration * .17, duration * .5)
  motion.run(actor.slot, [{ zIndex: 4 }, { zIndex: 4 }], start, duration)
  motion.run(actor.dash, [
    { transform: 'none' },
    { transform: shift(-across * .04, kind === '怪' ? -lift : 6), offset: .16, easing: 'ease-in' },
    { transform: shift(across * .55, up * .55 - lift), offset: .34 },
    { transform: landing, offset: .5 },
    { transform: landing, offset: .57, easing: 'ease-out' },
    { transform: shift(across * .24, up * .24 - lift * .45), offset: .81 },
    { transform: 'none' },
  ], start, duration)
  motion.run(actor.body, [
    { transform: 'none' }, { transform: ready, offset: .16 },
    { transform: contact, offset: .48 }, { transform: contact, offset: .55 },
    { transform: returnPose, offset: .78 }, { transform: kind === '龟' ? 'rotate(360deg)' : 'none' },
  ], start, duration)
}

function impact(motion: Motion, target: Actor, source: Actor, angle: number, at: number, heavy: boolean) {
  const { kind } = source.unit
  const distance = target.slot.offsetWidth * .4
  const across = Math.sin(angle) * distance
  const down = Math.cos(angle) * distance
  const mark = motion.layer(target.body, 'strike-mark')
  mark.dataset.kind = kind
  mark.style.left = `calc(50% + ${across}px)`
  mark.style.top = `calc(50% + ${down}px)`
  const flash = [
    { opacity: 0, transform: 'scale(.25) rotate(-18deg)' },
    { opacity: 1, transform: 'scale(1.14)', offset: .22 },
    { opacity: 1, transform: 'scale(.92) rotate(9deg)', offset: .52 },
    { opacity: 0, transform: 'scale(1.43) rotate(17deg)' },
  ]
  motion.run(mark, flash, at - 8, heavy ? 55 : 108)
  if (heavy) motion.run(mark, flash, at + 58, 88)
  const push = kind === '怪' ? 13 : heavy ? 10 : 6
  motion.run(target.body, [
    { translate: '0 0', filter: 'brightness(1)' },
    { translate: `${-Math.sin(angle) * push}px ${-Math.cos(angle) * push}px`, filter: 'brightness(1.9)', offset: .21 },
    { translate: `0 ${Math.cos(angle) * 4}px`, filter: 'brightness(1)', offset: .65 },
    { translate: '0 0', filter: 'brightness(1)' },
  ], at, 104)
}

function slam(motion: Motion, boss: Actor, front: Actor, start: number) {
  const from = center(boss.slot)
  const to = center(front.slot)
  const ranked = boss.slot.parentElement!.classList.contains('ranks')
  const angle = Math.atan2(to.left - from.left, to.top - from.top) * (ranked ? .46 : 1)
  const scale = ranked ? .79 : 1
  const gap = boss.slot.offsetWidth * .39 * scale + front.slot.offsetWidth * .36
  const left = to.left - from.left - Math.sin(angle) * gap
  const top = to.top - from.top - Math.cos(angle) * gap
  const duration = 190
  if (ranked) motion.run(boss.body, [{ scale: 1 }, { scale }, { scale: 1 }], start, duration)
  rush(motion, boss, { left, top, start, duration })
  const at = start + duration / 2
  impact(motion, front, boss, angle + Math.PI, at, false)
  const ring = motion.layer(front.slot, 'slam-ring')
  motion.run(ring, [
    { opacity: 1, transform: 'scale(.3)' },
    { opacity: .95, transform: 'scale(1.3)', offset: .48 },
    { opacity: 0, transform: 'scale(1.65)' },
  ], at, 127)
  return at
}

export function attacks(motion: Motion, frame: Frame, actors: Map<number, Actor>, boss: Actor) {
  const hit = frame.effects.find(effect => effect.source === boss.unit.id && (effect.damage || effect.blocked))
  const front = hit && actors.get(hit.target)
  const allies = [...actors.values()].filter(actor => actor !== boss && !frame.effects.some(effect =>
    effect.kind === 'summon' && effect.target === actor.unit.id))
  if (motion.reduced) return { incoming: 0, outgoing: 0 }
  const short = allies.length >= 7
  const attackers = allies.filter(actor => frame.attackers.includes(actor.unit.id))
    .sort((left, right) => left.slot.offsetLeft - right.slot.offsetLeft)
  const to = center(boss.slot)
  const waves = Math.ceil(attackers.length / 3)
  const duration = short ? 156 : waves > 1 ? 160 : 234
  const stagger = short ? 18 : 92
  for (const [index, actor] of attackers.entries()) {
    const wave = Math.floor(index / 3)
    const count = Math.min(3, attackers.length - wave * 3)
    const lane = index % 3 - (count - 1) / 2
    const angle = lane * .95
    const gap = boss.slot.offsetWidth * .4 + actor.slot.offsetWidth * .41
    const from = center(actor.slot)
    const left = to.left + Math.sin(angle) * gap - from.left
    const top = to.top + Math.cos(angle) * gap - from.top
    const start = wave * stagger + index % 3 * 10
    const heavy = frame.effects.some(effect => effect.source === actor.unit.id && effect.kind === 'heavy')
    rush(motion, actor, { left, top, start, duration, short })
    impact(motion, boss, actor, angle, start + duration / 2, heavy)
  }
  const incoming = front ? slam(motion, boss, front, attackers.length ? 238 : 28) : 0
  return { incoming, outgoing: duration / 2 }
}
