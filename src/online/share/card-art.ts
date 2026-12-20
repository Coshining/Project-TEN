import { drawCreature } from '../../art/index.js'
import type { Member } from '../../game/model.js'
import type { View } from '../../ui/kit.js'
import type { ModalRow } from '../../ui/modal.js'
import type { Challenge } from '../protocol.js'
import { cardLines } from '../screens/labels.js'

const ink = '#48291c'
const gap = 8
const cardHeight = 76

function drawAnimalCard(view: View, member: Member, left: number, top: number, width: number): void {
  const traits = Object.keys(member.traits)
  const textWidth = width - 112 - 14
  const center = left + 112 + textWidth / 2
  view.panel(left, top, width, 112, '#ffe9b5', 18)
  drawCreature(view.ctx, member.kind, left + 56, top + 56, 92, traits, member.form)
  view.text(member.form ?? member.kind, center, top + 29, 18, ink, textWidth)
  view.text(`${member.level}级 · ${member.innate}级天赋`, center, top + 57, 14, '#79533c', textWidth)
  view.text(traits.length ? `特性 ${traits.length} 项` : '基础特性', center, top + 85, 14, '#216240', textWidth)
}

function lineupRow(pair: Member[], start: number): ModalRow {
  return {
    height: cardHeight + gap,
    draw(view, left, top, width) {
      const cardWidth = (width - gap) / 2
      const textWidth = cardWidth - 62 - 8
      pair.forEach((member, column) => {
        const index = start + column
        const cardLeft = left + (pair.length === 1 ? (width - cardWidth) / 2 : column * (cardWidth + gap))
        const center = cardLeft + 62 + textWidth / 2
        view.panel(cardLeft, top, cardWidth, cardHeight, index === 0 ? '#ffe39a' : '#fff1c9', 14)
        view.text(`${index + 1}`, cardLeft + 16, top + 12, 12, '#a03f23', 18)
        drawCreature(view.ctx, member.kind, cardLeft + 32, top + 44, 48, Object.keys(member.traits), member.form)
        view.text(member.form ?? member.kind, center, top + 26, 14, ink, textWidth)
        view.text(`${member.level}级`, center, top + 50, 13, '#79533c', textWidth)
      })
    },
  }
}

export function arenaRows(card: Extract<Challenge, { kind: 'arena' }>): ModalRow[] {
  const lines = cardLines(card)
  const rows: ModalRow[] = [{
    height: 148,
    draw(view, left, top, width) {
      view.text(lines[1], left + width / 2, top + 14, 14, ink, width)
      drawAnimalCard(view, card.star, left, top + 32, width)
    },
  }, {
    height: 42,
    draw(view, left, top, width) {
      sectionTitle(view, '守擂阵容', left, top, width)
    },
  }]
  for (let start = 0; start < card.team.length; start += 2) {
    rows.push(lineupRow(card.team.slice(start, start + 2), start))
  }
  for (const detail of lines.slice(3)) {
    for (const line of detail.match(/.{1,19}(?:[，。]|$)|.{1,20}/gu) ?? []) {
      rows.push({
        height: 22,
        draw(view, left, top, width) {
          view.text(line, left + width / 2, top + 11, 14, ink, width - 12)
        },
      })
    }
  }
  return rows
}

export function codeCard(view: View, code: string, left: number, top: number, width: number): void {
  view.panel(left, top, width, 82, '#ffcf42', 18)
  view.text('挑战短码', left + width / 2, top + 21, 14, '#70401d')
  view.text(`${code.slice(0, 4)}  ${code.slice(4)}`, left + width / 2, top + 53, 28, ink, width - 24)
}

export function arenaCode(code: string, notice?: string): ModalRow {
  return {
    height: notice ? 116 : 90,
    draw(view, left, top, width) {
      codeCard(view, code, left, top, width)
      if (notice) view.text(notice, left + width / 2, top + 100, 13, '#216240', width)
    },
  }
}

export function sectionTitle(view: View, text: string, left: number, top: number, width: number): void {
  view.ctx.fillStyle = '#d69a45'
  view.ctx.fillRect(left, top + 12, 5, 20)
  view.text(text, left + 58, top + 22, 17, '#8a501b', width - 70)
  view.ctx.fillStyle = '#e8c996'
  view.ctx.fillRect(left + 104, top + 21, width - 104, 2)
}
