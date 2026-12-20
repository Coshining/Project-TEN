import { drawCreature } from '../../art/index.js'
import type { Member } from '../../game/model.js'
import type { View } from '../../ui/kit.js'

const ink = '#48291c'
const paper = '#fff7dc'

export function drawCardBackground(
  view: View, left: number, top: number, width: number, height: number, fill = paper,
): void {
  view.panel(left, top, width, height, fill, 18)
  view.ctx.fillStyle = 'rgba(255, 221, 117, 0.34)'
  view.ctx.beginPath()
  view.ctx.arc(left + width - 26, top + 24, 48, 0, Math.PI * 2)
  view.ctx.fill()
}

export function drawAnimalCard(view: View, member: Member, left: number, top: number, width: number): void {
  drawCardBackground(view, left, top, width, 122, '#ffe9b5')
  drawCreature(view.ctx, member.kind, left + 56, top + 61, 92, Object.keys(member.traits), member.form)
  view.text(member.form ?? member.kind, left + 150, top + 34, 18, ink, width - 176)
  view.text(`${member.level}级 · ${member.innate}级天赋`, left + 150, top + 62, 14, '#79533c', width - 176)
  const traits = Object.keys(member.traits)
  view.text(traits.length ? `特性 ${traits.length} 项` : '基础特性', left + 150, top + 90, 14, '#216240', width - 176)
}

export function lineupCards(view: View, team: Member[], left: number, top: number, width: number): number {
  const columns = 2
  const gap = 8
  const cardWidth = (width - gap) / columns
  const cardHeight = 92
  team.forEach((member, index) => {
    const column = index % columns
    const row = Math.floor(index / columns)
    const cardLeft = left + column * (cardWidth + gap)
    const cardTop = top + row * (cardHeight + gap)
    drawCardBackground(view, cardLeft, cardTop, cardWidth, cardHeight, index === 0 ? '#ffe39a' : '#fff1c9')
    drawCreature(view.ctx, member.kind, cardLeft + 34, cardTop + 45, 58, Object.keys(member.traits), member.form)
    view.text(`${index + 1}`, cardLeft + 13, cardTop + 14, 14, '#a03f23')
    view.text(member.form ?? member.kind, cardLeft + 75, cardTop + 31, 14, ink, cardWidth - 84)
    view.text(`${member.level}级`, cardLeft + 75, cardTop + 55, 13, '#79533c', cardWidth - 84)
  })
  return Math.ceil(team.length / columns) * (cardHeight + gap) - gap
}

export function codeCard(view: View, code: string, left: number, top: number, width: number): void {
  drawCardBackground(view, left, top, width, 82, '#ffcf42')
  view.text('挑战短码', left + width / 2, top + 21, 14, '#70401d')
  view.text(`${code.slice(0, 4)}  ${code.slice(4)}`, left + width / 2, top + 53, 28, ink, width - 24)
}

export function sectionTitle(view: View, text: string, left: number, top: number, width: number): void {
  view.ctx.fillStyle = '#d69a45'
  view.ctx.fillRect(left, top + 12, 5, 20)
  view.text(text, left + 58, top + 22, 17, '#8a501b', width - 70)
  view.ctx.fillStyle = '#e8c996'
  view.ctx.fillRect(left + 104, top + 21, width - 104, 2)
}
