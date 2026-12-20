import { frame, ink, type Brush } from '../../art/brush.js'
import type { Frame } from '../../combat/types.js'
import type { Member } from '../../game/model.js'
import type { View } from '../../ui/kit.js'
import type { Modal, ModalRow } from '../../ui/modal.js'
import { call } from '../client.js'
import type { DuelResult, Match } from '../protocol.js'
import { caption, portrait } from '../victory/lineup.js'
import { outcome, playerResult, verdict } from './labels.js'

const colors = {
  胜利: { paper: '#e3f6d5', badge: '#18704b' },
  失败: { paper: '#ffe0cf', badge: '#ac392b' },
  平局: { paper: '#ede5fa', badge: '#674694' },
  未通关: { paper: '#f4e5cb', badge: '#785126' },
}

function sword(pen: Brush): void {
  pen.oval('#ffb459', 0, 0, 21, 21, 2)
  pen.line(ink, 6, [-13, 13], [-5, 5])
  pen.shape('#fffbee', 2, [-9, 3], [6, -12], [15, -15], [12, -6], [-3, 9])
  pen.shape('#8dcced', 0, [-6, 6], [13, -13], [11, -6], [-3, 8])
  pen.line(ink, 6, [-13, -1], [1, 13])
  pen.line('#ffdc48', 3, [-13, -1], [1, 13])
  pen.oval('#ffe775', -13, 13, 3, 3, 2)
}

function shield(pen: Brush): void {
  pen.oval('#aaddff', 0, 0, 21, 21, 2)
  pen.shape('#ffdf69', 2, [0, -16], [14, -10], [14, 10, 0, 17], [-14, 10, -14, -10])
  pen.shape('#276bb1', 1.5, [0, -11], [10, -7], [10, 7, 0, 12], [-10, 7, -10, -7])
  pen.shape('#62b7f8', 0, [0, -10], [0, 11], [-9, 6, -9, -7])
}

function resultBadge(view: View, center: number, middle: number, match: Match): void {
  const result = playerResult(match)
  view.panel(center - 40, middle - 13, 80, 26, colors[result].badge, 13)
  frame(view.ctx, pen => {
    pen.layer(center - 24, middle, 1, mark => {
      if (result === '胜利') {
        mark.line('#ffea7c', 4, [-6, 0], [-2, 5], [7, -6])
      } else if (result === '平局') {
        mark.line('#fff', 3, [-6, -3], [6, -3])
        mark.line('#fff', 3, [-6, 3], [6, 3])
      } else {
        mark.line('#fff', 3.5, [-5, -5], [5, 5])
        mark.line('#fff', 3.5, [5, -5], [-5, 5])
      }
    })
  })
  view.text(result, center + 9, middle + 1, 17, '#fff', 46)
}

function recordRow(match: Match, open: () => void): ModalRow {
  const defending = match.role === 'defender'
  const description = outcome(match)
  const date = new Date(match.settledAt).toLocaleString()
  const palette = colors[playerResult(match)]
  return {
    height: 88,
    draw(view, left, top, width) {
      const center = left + width / 2 - 10
      view.panel(left + 2, top + 4, width - 4, 80, palette.paper, 14)
      frame(view.ctx, pen => pen.layer(left + 31, top + 33, 1, defending ? shield : sword))
      view.text(defending ? '守擂' : '攻方', left + 31, top + 67, 15, defending ? '#174f84' : '#903915')
      resultBadge(view, center, top + 23, match)
      view.text(description, center, top + 50, 14, undefined, width - 136)
      view.text(date, center, top + 69, 12, '#70401e', width - 136)
      view.hit(left, top + 4, width, 80, open)
      view.button('战报', left + width - 70, top + 22, 60, 44, open)
    },
  }
}

export function showRecords(modal: Modal, matches: Match[], select: (match: Match, back: () => void) => void): void {
  if (!matches.length) return modal.show('对战记录', ['尚无已确认的对战。'])
  modal.showRows('对战记录', matches.map(match => recordRow(match, () => select(match, modal.bookmark()))))
}

function validTeam(team: Member[]): boolean {
  return Array.isArray(team) && team.length > 0 && team.length <= 10 &&
    team.every(member => member?.kind && member.traits && Number.isInteger(member.level))
}

function validFrame(snapshot: Frame): boolean {
  return Number.isFinite(snapshot?.time) && Array.isArray(snapshot.units) && snapshot.units.length > 0 &&
    Array.isArray(snapshot.events) && Array.isArray(snapshot.effects) && Array.isArray(snapshot.attackers)
}

export async function fetchReport(match: Match): Promise<DuelResult> {
  const result = await call<'replay'>({ action: 'replay', runId: match.runId })
  if (result?.runId !== match.runId || result.role !== match.role || result.challengeId !== match.challengeId ||
    result.kind !== match.kind || result.revision !== match.revision || result.settledAt !== match.settledAt ||
    result.outcome !== match.outcome || result.leaderboard !== match.leaderboard ||
    result.battle?.result !== result.result || playerResult(result) !== playerResult(match)) {
    throw new Error('云端战报与所选对战不一致。')
  }
  const { frames, damages, fact, limit } = result.battle
  if (!validTeam(result.team) || !validTeam(result.opponent) || !Array.isArray(frames) || !frames.length ||
    !frames.every(validFrame) || !Number.isFinite(limit) || typeof fact !== 'string' ||
    !Array.isArray(damages) || damages.some(entry => !Number.isFinite(entry?.damage))) {
    throw new Error('云端战报不完整，请稍后重试。')
  }
  return result
}

function summary(result: DuelResult, last: Frame): ModalRow {
  const palette = colors[playerResult(result)]
  const defending = result.role === 'defender'
  const timeout = result.result === '平局' && last.time >= result.battle.limit && last.units.some(unit => unit.hp > 0)
  return {
    height: 64,
    draw(view, left, top, width) {
      view.panel(left + 2, top + 3, width - 4, 56, palette.paper)
      frame(view.ctx, pen => pen.layer(left + 30, top + 31, 1, defending ? shield : sword))
      const center = left + (width - 42) / 2
      view.text(`我方${defending ? '守擂' : '进攻'} · ${last.time} 秒`, center, top + 20, 17, ink, width - 154)
      view.text(timeout ? '战斗超时' : outcome(result), center, top + 42, 14, '#70401e', width - 154)
      resultBadge(view, left + width - 52, top + 31, result)
    },
  }
}

function formation(result: DuelResult, last: Frame, role: Match['role']): ModalRow {
  const attacking = role === 'attacker'
  const team = attacking ? result.team : result.opponent
  const name = `${attacking ? '攻方' : '守方'} · ${result.role === role ? '我方' : '对手'}`
  const living = last.units.filter(unit => unit.side === (attacking ? 'ally' : 'enemy') && unit.hp > 0)
  const health = living.reduce((sum, unit) => sum + unit.hp, 0)
  const height = 36 + Math.ceil(team.length / 5) * 66
  return {
    height,
    draw(view, left, top, width) {
      const fill = attacking ? '#ffe5be' : '#d7efff'
      view.panel(left + 2, top + 4, width - 4, height - 8, fill, 12)
      view.text(name, left + 58, top + 20, 16, attacking ? '#903915' : '#174f84')
      view.text(`存活 ${living.length} 只 · 剩余生命 ${health}`, left + width - 92, top + 20, 13, ink, 168)
      team.forEach((member, index) => {
        const row = Math.floor(index / 5)
        const count = Math.min(5, team.length - row * 5)
        const pitch = Math.min(86, (width - 12) / count)
        const center = left + width / 2 + (index % 5 - (count - 1) / 2) * pitch
        const middle = top + 53 + row * 66
        portrait(view, member, center, middle, 42)
        view.text(`${member.form ?? member.kind} ${member.level}级`, center, middle + 31, 12, ink, pitch - 3)
      })
    },
  }
}

function damageRows({ team, battle, role }: DuelResult): ModalRow[] {
  const total = battle.damages.reduce((sum, entry) => sum + entry.damage, 0)
  const side = role === 'attacker' ? '我方' : '对手'
  const rows = [caption(`攻方伤害榜（${side}） · 实伤 ${total} 点`), caption('分身和幼崽的实伤计入主人')]
  battle.damages.forEach(({ memberId, name, damage }, index) => {
    const member = team.find(item => item.id === memberId)
    const share = total ? damage / total : 0
    rows.push({
      height: 44,
      draw(view, left, top, width) {
        view.text(String(index + 1), left + 12, top + 22, 16)
        if (member) portrait(view, member, left + 42, top + 21, 36)
        view.text(name, left + 110, top + 14, 14, ink, 88)
        view.text(`${damage} 点 · ${(share * 100).toFixed(1)}%`, left + width - 68, top + 14, 14, ink, 128)
        view.ctx.fillStyle = '#ecd6ae'
        view.ctx.fillRect(left + 66, top + 27, width - 74, 8)
        view.ctx.fillStyle = index === 0 ? '#e18022' : '#398263'
        view.ctx.fillRect(left + 66, top + 27, (width - 74) * share, 8)
      },
    })
  })
  return rows
}

function logRow(time: number, event: string): ModalRow {
  const parts = event.replace(/敌方/g, '守方').match(/.{1,17}/gu) ?? []
  return {
    height: 6 + parts.length * 19,
    draw(view, left, top, width) {
      view.text(`${time}秒`, left + 24, top + 13, 13, '#815535', 44)
      view.ctx.font = '14px sans-serif'
      parts.forEach((part, index) => {
        view.ctx.fillText(part, left + 52, top + 13 + index * 19, width - 54)
      })
    },
  }
}

function logRows(result: DuelResult, last: Frame): ModalRow[] {
  const rows = [caption('战斗日志 · 未标注阵营的队员为攻方')]
  for (const snapshot of result.battle.frames) {
    for (const event of snapshot.events) rows.push(logRow(snapshot.time, event))
  }
  rows.push(caption(`${last.time}秒 · 我方${verdict(result)}`, colors[playerResult(result)].badge))
  return rows
}

export function showReport(
  modal: Modal, result: DuelResult, back: () => void, play: (result: DuelResult, done: () => void) => void,
): void {
  const { frames, fact } = result.battle
  const last = frames[frames.length - 1]
  modal.showRows('对战战报', [
    summary(result, last), formation(result, last, 'attacker'), formation(result, last, 'defender'),
    caption(`攻方战况 · ${fact}`, '#903915'), ...damageRows(result), ...logRows(result, last),
  ], {
    actions: [
      { label: '返回记录', run: back },
      { label: '播放回放', run: () => play(result, modal.bookmark()) },
    ],
  })
}
