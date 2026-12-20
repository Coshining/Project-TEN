import { drawCreature } from '../../art/index.js'
import { recruitForDuel } from '../../combat/rules.js'
import { innateNames, traitNames } from '../../game/growth.js'
import { species, type Member } from '../../game/model.js'
import type { View } from '../../ui/kit.js'
import type { Modal, ModalRow } from '../../ui/modal.js'
import type { VictoryBoard, VictoryEntry } from './protocol.js'

type Control = { label: string; run: () => void }

const places = ['晨曦', '星河', '竹林', '山谷', '浮云', '落霞', '月湾', '霜原', '松风', '麦田', '晴岚', '花溪']
const roles = ['骑士', '守卫', '猎手', '游侠', '领队', '勇士', '剑客', '使者', '向导', '先锋', '队长']

function playerTitle(code: string): string {
  const number = Number.parseInt(code, 16) || 0
  return places[number % places.length] + roles[Math.floor(number / places.length) % roles.length]
}

export function playerName(board: VictoryBoard, entry?: Pick<VictoryEntry, 'code' | 'displayName'>): string {
  const code = entry?.code ?? board.myCode
  if (code === board.myCode) {
    const ownName = board.displayName?.trim() || board.mine?.displayName?.trim()
    if (ownName) return ownName
  }
  return entry?.displayName?.trim() || playerTitle(code)
}

export function controls(primary: Control, secondary?: Control): ModalRow {
  return {
    height: 54,
    draw(view, left, top, width) {
      const span = secondary ? (width - 10) / 2 : width
      if (secondary) view.button(secondary.label, left, top + 5, span, 44, secondary.run, '#ffe6ad')
      view.button(primary.label, left + width - span, top + 5, span, 44, primary.run)
    },
  }
}

export function caption(text: string, color = '#754126'): ModalRow {
  return {
    height: 24,
    draw(view, left, top, width) {
      view.text(text, left + width / 2, top + 12, 15, color, width)
    },
  }
}

export function portrait(view: View, member: Member, center: number, middle: number, size: number): void {
  drawCreature(view.ctx, member.kind, center, middle, size, Object.keys(member.traits), member.form)
}

function details(member: Member, team: Member[]): string[] {
  const { unit, attack, interval } = recruitForDuel(member, team)
  const traits = species.filter(kind => member.traits[kind]).map(kind => `${traitNames[kind]}${member.traits[kind]}`)
  return [
    `${member.form ?? member.kind} #${member.id} · ${member.level}级`,
    `生命 ${unit.maxHp}　攻击 ${attack}　间隔 ${interval} 秒`,
    [`${innateNames[member.kind]}${member.innate}`, ...traits].join(' · '),
  ]
}

export function lineup(team: Member[]): ModalRow {
  const columns = Math.min(team.length, 5)
  const step = 66
  const gridHeight = Math.ceil(team.length / columns) * step
  let selected = team[0]
  let lines = details(selected, team)
  return {
    height: gridHeight + 66,
    draw(view, left, top, width) {
      const pitch = Math.min(80, width / columns)
      const middle = left + width / 2
      team.forEach((member, index) => {
        const row = Math.floor(index / columns)
        const count = Math.min(columns, team.length - row * columns)
        const center = middle + (index % columns - (count - 1) / 2) * pitch
        const start = top + row * step + 3
        const edge = center - pitch / 2 + 3
        const active = selected === member
        view.panel(edge, start, pitch - 6, step - 6, active ? '#ffcf42' : '#ffedc4', 10)
        portrait(view, member, center, start + 22, 38)
        view.text(`${member.kind} ${member.level}级`, center, start + 49, 12)
        view.hit(edge, start, pitch - 6, step - 6, () => {
          selected = member
          lines = details(member, team)
        })
      })
      lines.forEach((line, index) => {
        view.text(line, middle, top + gridHeight + 12 + index * 21, index ? 14 : 16,
          index === 2 ? '#216240' : '#65351b', width)
      })
    },
  }
}

export function confirmPublish(
  modal: Modal, board: VictoryBoard, squad: { team: Member[]; source: string }, publish: () => void, back: () => void,
): void {
  modal.showRows('补发通关队伍', [
    caption(`${playerName(board)} · 擂友码 ${board.myCode}`),
    caption(`将在挑战榜展示${squad.source}`),
    lineup(squad.team),
    controls({ label: '确认补发', run: publish }, { label: '返回榜单', run: back }),
  ])
}
