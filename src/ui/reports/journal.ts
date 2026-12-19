import { creature } from '../../art/creatures'
import type { Battle, Frame, Unit } from '../../combat'

function attackLine(frame: Frame, source: Unit): string {
  const hit = frame.effects.find(effect => effect.source === source.id &&
    (effect.kind === 'attack' || effect.kind === 'heavy'))
  const damage = hit?.damage ?? 0
  if (source.side === 'ally') {
    const combo = frame.events.find(text => text.startsWith(`${source.name}连击`))
    const action = combo ?? `${source.name}${hit?.kind === 'heavy' ? '连击' : '攻击'}`
    return `${action}，实际扣血 ${damage} 点`
  }

  const shield = frame.effects.find(effect => effect.source === source.id && effect.blocked > 0)
  const target = frame.units.find(unit => unit.id === (hit ?? shield)?.target)
  const blocked = shield ? `护盾吸收 ${shield.blocked} 点，` : ''
  return `${source.name}攻击${target?.name ?? '我方'}，${blocked}实际扣血 ${damage} 点`
}

function frameLines(frame: Frame): string[] {
  const attacks = frame.attackers.map(id => frame.units.find(unit => unit.id === id))
    .filter((unit): unit is Unit => unit !== undefined)
    .map(source => attackLine(frame, source))
  const lines: string[] = []
  for (const text of frame.events) {
    if (text.includes('连击')) continue
    if (text.startsWith('我方出击') || text.includes('受击，生命') || text.endsWith('用护盾挡下攻击')) {
      lines.push(...attacks.splice(0))
    } else {
      lines.push(text)
    }
  }
  return lines.concat(attacks)
}

export function logEntries(battle: Battle): string {
  const entries = battle.frames.flatMap(frame => frameLines(frame).map(text =>
    `<p><time>${frame.time}秒</time>${text}</p>`))
  return entries.join('') || '<p>本场没有战斗事件</p>'
}

function combinedReport(battle: Battle): string {
  const ranking = battle.damages.map(item =>
    `<li><span>${creature(item.kind)}<b>${item.name}</b></span><strong>${item.damage} 点</strong></li>`)
  return `<ol class="damage-rank">${ranking.join('') || '<li>本场没有造成伤害</li>'}</ol>
    <div class="log-events">${logEntries(battle)}</div>`
}

function heading(battle: Battle, title: string): string {
  return `<strong>${title}记录 · ${battle.frames.at(-1)?.time ?? 0} 秒</strong>`
}

export function battleReport(battle: Battle, title: string): string {
  return `<details class="journal"><summary>${heading(battle, title)}<span>详情与伤害榜</span></summary>
    ${combinedReport(battle)}</details>`
}

export function trialReport(battle: Battle, title: string): string {
  return `<div class="journal">${heading(battle, title)}${combinedReport(battle)}</div>`
}
