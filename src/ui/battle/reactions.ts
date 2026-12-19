import type { CombatEffect, Frame } from '../../combat'
import type { Actor } from './actors'
import { center, Motion, shift } from './motion'

function burst(motion: Motion, actor: Actor, name: 'ice' | 'smoke' | 'shell', start: number) {
  const count = name === 'shell' ? 2 : 7
  for (let index = 0; index < count; index++) {
    const part = motion.layer(actor.slot, name)
    const angle = (index + .5) * Math.PI * 2 / count
    const size = actor.slot.offsetWidth
    const left = Math.sin(angle) * size
    const top = Math.cos(angle) * size
    const rotation = `rotate(${angle}rad)`
    const origin = name === 'smoke' ? .12 : .39
    const radius = name === 'smoke' ? .69 : .95
    motion.run(part, [
      { opacity: 1, transform: `${shift(left * origin, top * origin)} ${rotation} scale(.65)` },
      { opacity: 1, transform: `${shift(left * .54, top * .54 - 5)} ${rotation} scale(1.06)`, offset: .4 },
      { opacity: 0, transform: `${shift(left * radius, top * radius + 12)} rotate(${angle * 2}rad) scale(.38)` },
    ], start, name === 'ice' ? 140 : 165)
  }
}

function guard(motion: Motion, actor: Actor, effects: CombatEffect[], impact: number) {
  const granted = effects.some(effect => effect.granted || (effect.kind === 'shield' && !effect.blocked))
  const blocked = effects.some(effect => effect.blocked)
  if (granted) {
    motion.run(actor.dome, [
      { transform: 'scale(.62)', filter: 'brightness(2)' },
      { transform: 'scale(1.14)', filter: 'brightness(1.55)', offset: .56 },
      { transform: 'scale(1)', filter: 'brightness(1)' },
    ], 0, 180)
  }
  if (!blocked) return
  const ripple = motion.layer(actor.body, 'ripple')
  motion.run(ripple, [
    { transform: 'translateY(-28%) scale(.2)', opacity: .95 },
    { transform: 'scale(1.04)', opacity: 1, offset: .53 },
    { transform: 'scale(1.42)', opacity: 0 },
  ], impact, 142)
  if (actor.unit.shield) return
  motion.run(actor.dome, [
    { opacity: 1 }, { opacity: 1, offset: impact / (impact + 60) }, { opacity: 0 },
  ], 0, impact + 60)
  burst(motion, actor, 'ice', impact + 12)
}

function spawn(motion: Motion, actor: Actor, source: Actor, impact: number) {
  if (actor.summon === '分身') {
    const from = center(source.slot)
    const to = center(actor.slot)
    motion.run(actor.slot, [
      { transform: `${shift(from.left - to.left, from.top - to.top)} scale(.8)`, opacity: .12, filter: 'brightness(2)' },
      { transform: 'translateY(-12%) scale(1.05)', opacity: .86, filter: 'brightness(1.35)', offset: .72 },
      { transform: 'none', opacity: 1, filter: 'brightness(1)' },
    ], 0, 385)
    return
  }
  const start = impact + 28
  const egg = motion.layer(actor.slot, 'egg')
  motion.run(egg, [
    { opacity: 0, transform: 'scale(.25)' },
    { opacity: 1, transform: 'scale(1.04) rotate(12deg)', offset: .48 },
    { opacity: 1, transform: 'rotate(-12deg)' },
  ], start, 56)
  burst(motion, actor, 'shell', start + 55)
  motion.run(actor.dash, [
    { transform: 'scale(.05)', opacity: 0 },
    { transform: 'scale(1.12) translateY(-12%)', opacity: 1, offset: .58 },
    { transform: 'none', opacity: 1 },
  ], start + 55, 110, 'backwards')
  motion.run(actor.slot, [{ opacity: 0 }, { opacity: 1 }], start, 18, 'backwards')
}

function fall(motion: Motion, actor: Actor, impact: number) {
  const enemy = actor.unit.side === 'enemy'
  const start = enemy ? (impact ? impact + 80 : 215) : Math.max(242, impact + 12)
  const duration = enemy ? 225 : 145
  if (!motion.reduced) {
    burst(motion, actor, 'smoke', start)
    for (const label of actor.slot.querySelectorAll('.readout, .condition')) {
      motion.run(label, [{ opacity: 1 }, { opacity: 0 }], start, 35, 'forwards')
    }
  }
  motion.retire(actor.slot, start, duration)
}

function loss(motion: Motion, actor: Actor, effects: CombatEffect[], at: number) {
  const damage = effects.reduce((total, effect) => total + effect.damage, 0)
  const blocked = effects.reduce((total, effect) => total + effect.blocked, 0)
  if (!damage && !blocked) return
  const digits = motion.layer(actor.slot, 'hit-value')
  if (blocked) {
    const shield = document.createElement('b')
    shield.textContent = `−${blocked}`
    digits.append(shield)
  }
  if (damage) digits.append(`−${damage}`)
  if (motion.reduced) {
    digits.style.opacity = '1'
    return
  }
  motion.run(digits, [
    { opacity: 0, transform: 'scale(.62)' },
    { opacity: 1, transform: 'scale(1.12)', offset: .16 },
    { opacity: 1, transform: 'scale(1)', offset: .73 },
    { opacity: 0, transform: 'translateY(-7px)' },
  ], at, actor.unit.side === 'enemy' ? 245 : 165)
}

type Contacts = { incoming: number; outgoing: number }

export function reactions(motion: Motion, frame: Frame, actors: Map<number, Actor>, contacts: Contacts) {
  const impact = contacts.incoming
  for (const actor of actors.values()) {
    const effects = frame.effects.filter(effect => effect.target === actor.unit.id)
    loss(motion, actor, effects, actor.unit.side === 'enemy' ? contacts.outgoing : impact)
    if (!motion.reduced) {
      guard(motion, actor, effects, impact)
      const summon = effects.find(effect => effect.kind === 'summon')
      const source = summon && actors.get(summon.source)
      if (source) spawn(motion, actor, source, impact)
      if ((actor.unit.rage ?? 0) > actor.previousRage) {
        const fire = motion.layer(actor.body, 'rage-flare')
        motion.run(fire, [
          { transform: 'scale(.65)', opacity: 0 },
          { transform: 'scale(1.1)', opacity: 1, offset: .28 },
          { transform: 'scale(1.3) translateY(-16%)', opacity: 0 },
        ], impact, 162)
      }
    }
    if (!actor.unit.hp) fall(motion, actor, impact)
  }
}
