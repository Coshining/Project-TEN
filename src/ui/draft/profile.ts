import { creature } from '../../art/creatures'
import { recruit } from '../../combat/rules'
import type { Fighter } from '../../combat/types'
import type { Game } from '../../game'
import { fuse, preview } from '../../game/growth'
import type { Member, Species } from '../../game/model'
import { abilities } from './abilities'
import { effect, formEffect } from './effects'

function stat(name: string, current: number, next: number, unit = ''): string {
  const delta = next - current
  const change = delta === 0 ? '—' : `<small>+${delta}${unit === '%' ? '个百分点' : unit}</small>`
  return `<tr><th scope="row">${name}</th><td>${current}${unit}</td>
    <td>${next}${unit}</td><td>${change}</td></tr>`
}

function comparison(current: Fighter, next: Fighter, material: Species): string {
  return `<table class="ability-stats"><thead><tr><th>属性</th><th>当前</th><th>融合${material}后</th><th>变化</th></tr></thead>
    <tbody>${stat('生命', current.unit.hp, next.unit.hp)}
      ${stat('攻击', current.attack, next.attack)}
      ${stat('攻击间隔', current.interval, next.interval, '秒')}
      ${stat('普攻减伤', Math.round(current.armor * 100), Math.round(next.armor * 100), '%')}
    </tbody></table>`
}

function skill(name: string, description: string): string {
  return `<p><strong>${name}</strong>${description}</p>`
}

function currentSkills(member: Member, current: Fighter): string {
  const lines = abilities(member).map(ability =>
    skill(`${ability.name} ${ability.rank}级`, effect(ability, current)))
  if (member.form) lines.push(skill(member.form, formEffect(member)))
  return lines.join('')
}

function changes(member: Member, fused: Member, current: Fighter, next: Fighter): string {
  const before = abilities(member)
  const lines: string[] = []
  for (const ability of abilities(fused)) {
    const previous = before.find(item => item.kind === ability.kind)
    const description = effect(ability, next)
    if (!previous) {
      lines.push(skill(`新增${ability.name} ${ability.rank}级`, description))
    } else if (ability.rank !== previous.rank) {
      lines.push(skill(`${ability.name} ${previous.rank}级 → ${ability.rank}级`, description))
    } else if (effect(previous, current) !== description) {
      lines.push(skill(ability.name, description))
    }
  }
  if (member.form && formEffect(member) !== formEffect(fused)) {
    lines.push(skill(member.form, formEffect(fused)))
  }
  return lines.join('')
}

export function profile(member: Member, game: Game): string {
  const current = recruit(member, game.team)
  const material = game.deck[game.count]
  const fused = { ...fuse(member, material), form: member.form }
  const next = recruit(fused, game.team.map(ally => ally.id === member.id ? fused : ally))
  const label = preview(member, material)
  return `<div class="ability-profile">
    <div class="ability-summary">${creature(member.kind, member)}
      <strong>融合${material}后升至 ${fused.level} 级<br>${label}</strong></div>
    ${comparison(current, next, material)}
    <section class="ability-changes"><h3>融合后的变化</h3>
      ${label === '仅加属性' ? '<p>特性槽已满，不新增特性。</p>' : ''}
      ${changes(member, fused, current, next)}</section>
    <section><h3>当前技能</h3>${currentSkills(member, current)}</section>
  </div>`
}
