import { creature } from '../../art/creatures'
import type { Frame, Unit } from '../../combat'
import type { Member } from '../../game/model'

type Position = { column: number; row: number; backline: boolean }

export function formation(ground: HTMLElement, frames: Frame[]) {
  const seats = new Map<number, number>()
  const seatsInUse: number[] = []
  for (const frame of frames) {
    const living = frame.units.filter(unit => unit.side === 'ally' && unit.hp > 0)
    for (const [index, id] of seatsInUse.entries()) {
      if (!living.some(unit => unit.id === id)) seatsInUse[index] = -1
    }
    for (const unit of living) {
      if (seats.has(unit.id)) continue
      const vacant = seatsInUse.indexOf(-1)
      const seat = vacant < 0 ? seatsInUse.length : vacant
      seatsInUse[seat] = unit.id
      seats.set(unit.id, seat)
    }
  }
  const initial = frames[0].units.filter(unit => unit.side === 'ally')
  const size = Math.max(1, seatsInUse.length)
  const columns = Math.min(5, size)
  const rows = Math.ceil(size / columns)
  ground.style.setProperty('--columns', String(columns))
  ground.style.setProperty('--rows', String(rows))
  ground.classList.toggle('dense', rows >= 3)
  ground.classList.toggle('ranks', rows > 1)
  const positions = new Map<number, Position>()
  for (const [id, seat] of seats) {
    const row = Math.floor(seat / columns)
    const capacity = initial.length === 1 && id === initial[0].id ? 1 : size
    const width = Math.min(columns, capacity - row * columns)
    positions.set(id, { column: seat % columns - (width - 1) / 2, row: rows - row - 1, backline: row > 0 })
  }
  return positions
}

export function mount(ground: HTMLElement, unit: Unit, team: Member[], position?: Position) {
  const slot = document.createElement('div')
  const summon = unit.summon ?? (unit.id === unit.owner ? undefined : unit.name.startsWith('小鸡') ? '幼崽' : '分身')
  const member = summon === '幼崽' ? undefined : team.find(item => item.id === unit.owner)
  slot.className = `fighter ${position ? 'ally' : 'enemy'}`
  slot.dataset.id = String(unit.id)
  if (position) {
    slot.classList.toggle('backline', position.backline)
    slot.style.setProperty('--column', String(position.column))
    slot.style.setProperty('--row', String(position.row))
  }
  if (summon) slot.dataset.summon = summon
  slot.setAttribute('role', 'img')
  slot.innerHTML = `<div class="dash"><div class="body">
    ${creature(unit.kind, member)}<i class="dome"></i></div></div>
    ${position ? `<div class="readout"><div class="life"><i></i></div>
      <div class="vitals"><span></span><b></b></div></div>
      <div class="condition">${summon ? `<em>${summon}</em>` : ''}<strong></strong></div>` : ''}`
  ground.append(slot)
  return {
    slot, summon, unit, previousRage: 0,
    dash: slot.querySelector<HTMLElement>('.dash')!,
    body: slot.querySelector<HTMLElement>('.body')!,
    dome: slot.querySelector<HTMLElement>('.dome')!,
    bar: slot.querySelector<HTMLElement>('.life i'),
    hp: slot.querySelector('.vitals span'),
    shield: slot.querySelector('.vitals b'),
    rage: slot.querySelector('.condition strong'),
  }
}

export type Actor = ReturnType<typeof mount>

export function refresh(actor: Actor, unit: Unit) {
  actor.previousRage = actor.unit.rage ?? 0
  actor.unit = unit
  const shield = unit.shield ? `盾${unit.shield}` : ''
  const rage = unit.rage ? `狂暴${unit.rage}` : ''
  actor.slot.setAttribute('aria-label', `${unit.name} 生命${unit.hp}/${unit.maxHp} ${shield} ${rage}`)
  actor.slot.classList.toggle('enraged', !!unit.rage)
  actor.slot.classList.toggle('guarded', !!unit.shield)
  if (actor.bar) actor.bar.style.transform = `scaleX(${unit.hp / unit.maxHp})`
  if (actor.hp && actor.hp.textContent !== String(unit.hp)) actor.hp.textContent = String(unit.hp)
  if (actor.shield && actor.shield.textContent !== shield) actor.shield.textContent = shield
  if (actor.rage && actor.rage.textContent !== rage) actor.rage.textContent = rage
}
