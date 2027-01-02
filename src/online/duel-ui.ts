import { frame, type Brush } from '../art/brush.js'
import { paw } from '../art/duel-ground.js'
import type { Frame, Unit } from '../combat/types.js'
import type { Actor } from '../ui/battle/sequence.js'
import type { View } from '../ui/kit.js'
import type { DuelPose } from './duel-layout.js'
import { hitAt } from './duel-motion.js'
import type { DuelResult, VictoryResult } from './protocol.js'
import { verdict } from './screens/labels.js'

const ink = '#352b37'
const white = '#fffdec'
const colors = {
  enemy: { deep: '#ac293c', light: '#ff8862', mid: '#e95147' },
  ally: { deep: '#17429c', light: '#4cb1ff', mid: '#2475d8' },
}

function blade(p: Brush): void {
  p.shape(white, 1.9, [-6,10], [-9,6], [8,-12], [16,-15], [14,-7])
  p.shape('#88daff', 0, [-6,9], [14,-13], [13,-7], [-5,10])
  p.line(ink, 7, [-8,8], [-15,15])
  p.line('#ffc14b', 3, [-8,8], [-15,15])
  p.line(ink, 6, [-14,3], [-3,14])
  p.line('#ffe35e', 2.6, [-14,3], [-3,14])
}

function badge(p: Brush, side: Unit['side']): void {
  p.oval('#eda13b', 0, 0, 27, 27, 2.6)
  p.oval('#ffdf66', 0, -1.7, 25, 24.2)
  p.oval(colors[side].deep, 0, -0.6, 21.8, 21.8, 1.9)
  if (side === 'ally') {
    blade(p)
    p.layer(0, 0, -1, blade, 1)
    p.oval('#ffda3a', 0, 1, 4, 4, 1.8)
  } else {
    p.shape('#ffcf4c', 2.3, [0,-17], [8,-12,16,-12], [18,10,0,18], [-18,10,-16,-12], [-8,-12,0,-17])
    p.shape('#df3f40', 1.4, [0,-13], [6,-9,12,-9], [14,7,0,13], [-14,7,-12,-9], [-6,-9,0,-13])
    p.shape('#a92c41', 0, [0,-10], [0,11], [10,5,10,-7])
    p.layer(0, 0, 0.41, paw)
  }
}

export function drawDuelBoard(view: View, snapshot: Frame, side: Unit['side'], y: number, mine: boolean): void {
  const { deep, light, mid } = colors[side]
  const living = snapshot.units.filter(unit => unit.side === side && unit.hp > 0)
  const hp = living.reduce((total, unit) => total + unit.hp, 0)
  frame(view.ctx, pen => pen.layer(view.width / 2, y, 0.93, p => {
    p.box('rgba(58,59,68,0.32)', -168, -19, 336, 46, 15)
    p.box(deep, -168, -22, 336, 46, 14, ink, 2.8)
    p.box(p.wash(-20, 19, light, mid, mid), -167, -21, 334, 40, 13)
    p.line('rgba(255,255,255,0.55)', 2.5, [-134,-19], [154,-19], [162,-19,164,-11])
    for (const x of [-40, -31, -22]) p.line('rgba(255,255,255,0.13)', 4, [x,-17], [x-15,16])
    p.layer(-143, -1, 1, mark => badge(mark, side))
    const title = `${mine ? '我方' : '对方'}${side === 'enemy' ? '守擂' : '攻擂'}`
    view.text(title, -69, 1, 18, white, 79, deep)
    view.text(`${living.length} 只`, 10, 1, 15, white, 47, deep)
    p.line('rgba(255,255,255,0.5)', 1.7, [40,-10], [40,10])
    p.shape('#ffdd5f', 1.6, [65,8], [43,-5,59,-16,65,-7], [71,-16,87,-5,65,8])
    view.text(String(hp), 109, 0, 25, white, 59, deep)
    p.oval('#ffdb76', 151, 0, 3, 3, 1.1)
  }))
}

export function drawDuelTimer(view: View, result: DuelResult | VictoryResult, snapshot: Frame, elapsed: number): void {
  const { frames, limit } = result.battle
  const ended = snapshot === frames[frames.length - 1]
  const remaining = Math.max(0, limit - elapsed / 1000)
  frame(view.ctx, pen => pen.layer(view.width / 2, view.top + 24, 1, p => {
    p.box('#ca7836', -53, -18, 106, 41, 16, ink, 2.6)
    p.box(p.wash(-19, 19, '#fff597', '#ffce39', '#ffb42c'), -52, -19, 104, 38, 15, ink, 2.2)
    p.line('#fffed8', 2.2, [-43,-11], [-40,-15,-35,-15], [35,-15])
    if (ended) {
      view.text('role' in result ? verdict(result) : result.battle.result, 0, 1, 16, ink, 93)
      return
    }
    p.line(ink, 2.6, [-34,-11], [-28,-11])
    p.line(ink, 2.6, [-31,-8], [-31,-11])
    p.line(ink, 2.6, [-24,-6], [-22,-8])
    p.oval(white, -31, 2, 9, 9, 2)
    p.line(ink, 2, [-31,-4], [-31,2], [-27,4])
    view.text(remaining.toFixed(1), 13, 1, 25, remaining <= 3 ? '#b32724' : ink, 63)
  }))
}

function statusBadge(view: View, unit: Unit, x: number, y: number, pitch: number): void {
  const { shield, rage } = unit
  if (!shield && !rage) return
  const width = Math.min(pitch - 3, shield && rage ? 60 : 38)
  frame(view.ctx, p => {
    p.box(shield ? '#c3faff' : '#ffcf75', x - width / 2, y - 7, width, 14, 6, shield ? '#244d6c' : ink, 1.5)
    if (shield) {
      p.layer(x - width / 2 + 8, y, 1, mark => {
        mark.shape('#3cabed', 1, [0,-5], [5,-3], [5,3,0,5], [-5,3,-5,-3])
      })
    }
    const label = [shield || '', rage ? `怒${rage}` : ''].filter(Boolean).join(' ')
    view.text(label, x + (shield ? 6 : 0), y + 0.5, 11.5, '#123c47', width - (shield ? 17 : 4))
  })
}

export function drawDuelStatus(view: View, actor: Actor, pose: DuelPose, middle: number): void {
  const { unit, damage, blocked } = actor
  const { centerX: x, centerY, size, pitch, front } = pose.home
  // 突进时让迎向中线的标签跟随队员，召唤入场时仍预留目标格。
  const offset = front && actor.origin === undefined ? pose.centerY - centerY : 0
  const y = centerY + (centerY < middle ? Math.max(0, offset) : 0)
  if (unit.hp) {
    const width = Math.min(pitch - 8, Math.max(48, size), 82)
    const top = y + size / 2 + 2.5
    const length = (width - 3) * unit.hp / unit.maxHp
    frame(view.ctx, p => {
      p.box(ink, x - width / 2, top, width, 6.5, 3.25)
      p.box(colors[unit.side].mid, x - width / 2 + 1.5, top + 1.5, length, 3.5, 2)
      p.box('rgba(255,255,255,0.5)', x - width / 2 + 1.5, top + 1.5, length, 1.2, 0.6)
    })
    const name = unit.summon ?? unit.name.replace(/^敌方/, '')
    view.text(`${name} ${unit.hp}`, x, top + 15, name.length >= 4 ? 11 : 12, ink, pitch - 4, 'rgba(255,255,221,0.72)')
    const lift = centerY > middle ? Math.min(0, offset) : 0
    statusBadge(view, unit, x, centerY + lift - size / 2 - 10, pitch)
  }
  if ((!damage && !blocked) || pose.age >= 480) return
  const label = [blocked ? `盾−${blocked}` : '', damage ? `−${damage}` : ''].filter(Boolean).join(' ')
  const width = Math.min(62, pitch - 4)
  if (pose.still) {
    view.panel(x - width / 2, centerY - 10, width, 20, blocked ? '#c7f5ff' : '#fff1be', 9)
    view.text(label, x, centerY, 15, damage ? '#af2f1e' : '#125e97', width - 6)
    return
  }
  const elapsed = pose.age - hitAt - 45
  if (elapsed < 0) return
  const pop = Math.sin(Math.min(1, elapsed / 135) * Math.PI)
  const rise = Math.min(Math.max(0, size / 2 - 10), elapsed / 6)
  const font = (damage && blocked ? 16 : actor.heavy ? 23 : 20) + 4 * pop
  const fg = damage ? actor.heavy ? '#ffce21' : '#fff6c6' : '#bffaff'
  const edge = damage ? '#9f291f' : '#145286'
  const { ctx } = view
  ctx.save()
  ctx.globalAlpha *= Math.min(1, (480 - pose.age) / 75)
  view.text(label, x, centerY - rise, font, fg, width - 6, edge, 4)
  ctx.restore()
}

export function duelButton(view: View, label: string, skip: boolean, action: () => void): void {
  const left = skip ? 160 : 16
  const width = skip ? 184 : 133
  const top = view.bottom - 56
  const center = left + width / 2
  frame(view.ctx, p => {
    p.box(skip ? '#db8226' : '#be8a63', left, top + 1, width, 47, 14, ink, 2.6)
    const fill = skip ? p.wash(top, top + 42, '#ffe96b', '#ffda4c', '#ffc432')
      : p.wash(top, top + 42, '#fffefa', '#fff4ce', '#ffe8ad')
    p.box(fill, left, top, width, 42, 14, ink, 2.4)
    p.line('rgba(255,255,255,0.66)', 2, [left+8,top+9], [left+11,top+5,left+17,top+5], [left+width-16,top+5])
    p.layer(center - (skip ? 43 : 35), top + 21, 1, mark => {
      if (skip) {
        mark.shape(ink, 1.4, [-6,-7], [4,0], [-6,7])
        mark.line(ink, 2.6, [7,-7], [7,7])
      } else {
        for (const x of [-6, 0]) mark.line(ink, 2.5, [x,-5], [x+5,0], [x,5])
      }
    })
    view.text(label, center + 12, top + 22, 17, ink, width - 48)
  })
  view.hit(left, top, width, 48, action)
}
