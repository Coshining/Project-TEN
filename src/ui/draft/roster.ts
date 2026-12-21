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
  assign: (member: Member) => void
  top: number
  bottom: number
}

const detailOffset = 18
const detailHeight = 44
const fusionOffset = detailOffset + detailHeight + 5
const columnsPerRow = 5
const minimumRowHeight = 136
const offsets = new WeakMap<Member[], number>()

export function rosterSpace(team: Member[]): number {
  return Math.max(2, Math.ceil(team.length / columnsPerRow)) * minimumRowHeight
}

export function rosterHasOverflow(team: Member[], space: number): boolean {
  return rosterSpace(team) > space
}

function drawLevel(view: View, member: Member, slot: Slot, inspect: () => void): void {
  const { center, top, width } = slot
  const compact = width < 82
  const badge = Math.min(115, width)
  const left = center - badge / 2
  const middle = top + detailOffset + detailHeight / 2
  const panelHeight = compact ? 40 : 30
  const icon = compact ? center + 13 : left + badge - 14
  const iconTop = compact ? middle + 9 : middle
  const name = `${member.kind}#${member.id}`
  const level = `${member.level}级`
  view.panel(left, middle - panelHeight / 2, badge, panelHeight, '#fff5d5', 13)
  if (compact) {
    view.text(name, center, middle - 9, 14)
    view.text(level, center - 9, iconTop, 13)
  } else {
    view.text(`${name} ${level}`, center - 8, middle, 15)
  }
  view.panel(icon - 7, iconTop - 7, 14, 14, '#ffe070', 7)
  view.text('i', icon, iconTop, 12)
  view.hit(left, top + detailOffset, badge, detailHeight, inspect)
}

function drawFusion(view: View, member: Member, slot: Slot, roster: Roster): void {
  const { center, top, width, height } = slot
  const label = preview(member, roster.material)
  const limited = label === '仅加属性'
  const tipHeight = width < 82 ? 20 : 26
  const tipWidth = Math.min(width, 124)
  const tipTop = top + height - tipHeight - 3
  const bodyTop = top + fusionOffset
  const bodyHeight = tipTop - bodyTop
  const size = Math.max(0, Math.min(width, bodyHeight))
  drawCreature(view.ctx, member.kind, center, bodyTop + bodyHeight / 2, size, Object.keys(member.traits), member.form)
  view.panel(center - tipWidth / 2, tipTop, tipWidth, tipHeight, limited ? '#ffd4ad' : '#fff1a4', 9)
  const wide = tipWidth >= 96
  if (wide) drawCreature(view.ctx, roster.material, center - 34, tipTop + tipHeight / 2, 20)
  view.text(label, center + (wide ? 11 : 0), tipTop + tipHeight / 2, width < 82 ? 12 : 15,
    limited ? '#9a3319' : '#653811', tipWidth - (wide ? 31 : 6))
  view.hit(center - width / 2, bodyTop, width, height - fusionOffset - 1, () => roster.assign(member),
    { scope: roster.team, id: member.id })
}

function drawRows(view: View, modal: Modal, roster: Roster, rows: number): void {
  const { team, material, top, bottom } = roster
  const columns = Math.min(columnsPerRow, team.length)
  const stride = Math.min((view.width - 10) / columns, columns === 1 ? 184 : 150)
  const width = stride - 7
  const space = bottom - top
  const height = Math.min(space / rows, width + (width < 82 ? 86 : 94))
  const gap = (space - rows * height) / (rows + 1)
  team.forEach((member, index) => {
    const row = Math.floor(index / columnsPerRow)
    const count = Math.min(columnsPerRow, team.length - columnsPerRow * row)
    const center = view.width / 2 + (index % columnsPerRow - (count - 1) / 2) * stride
    const slot = { center, top: top + gap + (height + gap) * row, width, height }
    const phrase = tags(member, width)
    view.text(phrase, center, slot.top + 10, width < 82 ? 12 : 14, '#3e3219', width - 2)
    drawLevel(view, member, slot, () => showProfile(modal, member, material))
    drawFusion(view, member, slot, roster)
  })
}

export function drawRoster(view: View, modal: Modal, roster: Roster): void {
  const { team, top, bottom } = roster
  const rows = Math.ceil(team.length / columnsPerRow)
  const space = bottom - top
  const overflow = rosterSpace(team) - space
  if (rows <= 2 || overflow <= 0) return drawRows(view, modal, roster, rows)

  const { ctx, width } = view
  const getOffset = () => Math.min(overflow, offsets.get(team) ?? 0)
  const offset = getOffset()
  view.scroll(0, top, width, space, overflow, getOffset, value => offsets.set(team, value))
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, top, width, space)
  ctx.clip()
  view.clipHits(0, top, width, space, () => {
    drawRows(view, modal, { ...roster, top: top - offset, bottom: bottom + overflow - offset }, rows)
  })
  const thumb = space * space / (space + overflow)
  view.panel(width - 6, top + offset / overflow * (space - thumb), 4, thumb, '#ffcf42', 2)
  ctx.restore()
}
