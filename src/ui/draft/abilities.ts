import type { Member, Species } from '../../game/model'

export type Ability = { kind: Species; name: string; rank: number }

const innate: Record<Species, string> = {
  鸡: '孵化', 猪: '多血', 龟: '护盾', 蜂: '攻速', 狼: '狂暴', 兔: '分身',
}
const traits: Record<Species, string> = { ...innate, 猪: '生命', 龟: '护甲', 蜂: '连击' }

export function abilities(member: Member): Ability[] {
  const result = [{ kind: member.kind, name: innate[member.kind], rank: member.innate }]
  for (const kind of Object.keys(member.traits) as Species[]) {
    const rank = member.traits[kind]
    if (rank) result.push({ kind, name: traits[kind], rank })
  }
  return result
}

export function chips(member: Member): string {
  const tags = abilities(member).map(({ name, rank }) => rank > 1 ? `${name}${rank}` : name)
  return `<div class="ability-chips" role="group" aria-label="${tags.join('、')}">
    <span class="ability-tag innate">${tags[0]}</span>
    ${tags[1] ? `<span class="ability-tag extra">${tags[1]}</span>
      <span class="ability-more compact">+${tags.length - 1}</span>` : ''}
    ${tags.length > 2 ? `<span class="ability-more extra">+${tags.length - 2}</span>` : ''}
  </div>`
}
