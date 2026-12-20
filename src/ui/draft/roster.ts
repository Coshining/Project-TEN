import { drawCreature } from '../../art/index.js'
import { preview } from '../../game/growth.js'
import type { Member, Species } from '../../game/model.js'
import type { View } from '../kit.js'
import type { Modal } from '../modal.js'
import { showProfile, tags } from './profile.js'

type Slot = { center: number; top: number; width: number; height: number }
type Roster = {
  team: Member[]
  material: Species
  assign: (target: number) => void
  top: number
  bottom: number
}

function drawLevel(view: View, member: Member, slot: Slot, inspect: () => void): void {
  const { center, top, width } = slot
  const compact = width < 82
  const badge = Math.min(115, width)
  const icon = center + badge / 2 - (compact ? 10 : 14)
  const middle = top + 40
  view.panel(center - badge / 2, middle - 15, badge, 30, '#fff5d5', 13)
  const label = `${member.kind}#${member.id} ${member.level}级`
  view.text(label, center - 8, middle, compact ? 12 : 15, undefined, badge - 24)
  view.panel(icon - 7, middle - 7, 14, 14, '#ffe070', 7)
  view.text('i', icon, middle, 12)
  view.hit(center - badge / 2, middle - 22, badge, 44, inspect)
}

function drawFusion(view: View, member: Member, slot: Slot, roster: Roster): void {
  const { center, top, width, height } = slot
  const label = preview(member, roster.material)
  const limited = label === '仅加属性'
  const tipHeight = width < 82 ? 20 : 26
  const tipWidth = Math.min(width, 124)
  const tipTop = top + height - tipHeight - 3
  const bodyTop = top + 62
  const bodyHeight = tipTop - bodyTop
  const size = Math.max(0, Math.min(width, bodyHeight))
  drawCreature(view.ctx, member.kind, center, bodyTop + bodyHeight / 2, size, Object.keys(member.traits), member.form)
  view.panel(center - tipWidth / 2, tipTop, tipWidth, tipHeight, limited ? '#ffd4ad' : '#fff1a4', 9)
  const wide = tipWidth >= 96
  if (wide) drawCreature(view.ctx, roster.material, center - 34, tipTop + tipHeight / 2, 20)
  view.text(label, center + (wide ? 11 : 0), tipTop + tipHeight / 2, width < 82 ? 12 : 15,
    limited ? '#9a3319' : '#653811', tipWidth - (wide ? 31 : 6))
  view.hit(center - width / 2, bodyTop, width, height - 63, () => roster.assign(member.id),
    { scope: roster.team, id: member.id })
}

export function drawRoster(view: View, modal: Modal, roster: Roster): void {
  const { team, material, top, bottom } = roster
  const rows = Math.ceil(team.length / 5)
  const columns = Math.min(5, team.length)
  const stride = Math.min((view.width - 10) / columns, columns === 1 ? 184 : 150)
  const width = stride - 7
  const space = bottom - top
  const height = Math.min(space / rows, width + (width < 82 ? 86 : 94))
  const gap = (space - rows * height) / (rows + 1)
  team.forEach((member, index) => {
    const row = Math.floor(index / 5)
    const count = Math.min(5, team.length - 5 * row)
    const center = view.width / 2 + (index % 5 - (count - 1) / 2) * stride
    const slot = { center, top: top + gap + (height + gap) * row, width, height }
    const phrase = tags(member, width)
    view.text(phrase, center, slot.top + 10, width < 82 ? 12 : 14, '#3e3219', width - 2)
    drawLevel(view, member, slot, () => showProfile(modal, member, material))
    drawFusion(view, member, slot, roster)
  })
}
