import type { Battle, Fighter, RecordEntry } from './types'

type Summary = Pick<Battle, 'fact' | 'star' | 'highlights'>

function factFor(hero: Fighter, records: RecordEntry[]): string {
  const { name } = hero.unit
  const special = records.find(event => event.trigger === '王者强化' || event.trigger === '护甲分身')
  if (special) return special.text
  const combos = records.filter(event => event.trigger === '连击' || event.trigger === '铁甲连击')
  if (combos.length) {
    const guards = combos.filter(event => event.trigger === '铁甲连击').length
    const shield = guards ? `，获得 ${guards} 次护盾` : ''
    return `${name}触发 ${combos.length} 次连击${shield}`
  }
  if (hero.member?.kind === '蜂') return `${name}高速出手，普攻 ${hero.attacks} 次`
  const first = records[0]
  if (!first) return `${name}普攻了 ${hero.attacks} 次`
  const times = records.filter(event => event.trigger === first.trigger).length
  return times > 1 ? `${name}触发 ${times} 次${first.trigger}` : first.text
}

function highlightsFor(records: RecordEntry[], star: number): string[] {
  const chosen: RecordEntry[] = []
  const featured = records.find(event => event.owner === star && (
    event.trigger === '王者强化' || event.trigger === '铁甲连击' || event.trigger === '连击'
  ))
  if (featured) chosen.push(featured)
  for (const event of records) {
    if (chosen.length === 3) break
    if (!chosen.some(entry => entry.trigger === event.trigger)) chosen.push(event)
  }
  return chosen.sort((left, right) => left.time - right.time).map(event => `${event.time}秒 · ${event.text}`)
}

export function summarize(allies: Fighter[], records: RecordEntry[]): Summary {
  const team = allies.filter(ally => ally.member)
  const special = records.find(event => event.trigger === '王者强化' || event.trigger === '护甲分身')
  const bee = team.find(ally => ally.unit.kind === '蜂' && ally.attacks > 0)
  const combo = records.filter(event => event.trigger === '连击' || event.trigger === '铁甲连击')
  const counts = (ally: Fighter) => combo.filter(event => event.owner === ally.unit.id).length
  const leader = combo.length ? team.slice().sort((left, right) => counts(right) - counts(left))[0] : undefined
  const star = special?.owner ?? bee?.unit.id ?? leader?.unit.id ?? records[0]?.owner ?? team[0]?.unit.id
  const hero = team.find(ally => ally.unit.id === star)
  if (!hero) throw new Error('战斗需要至少一名永久队员')
  const fact = factFor(hero, records.filter(event => event.owner === hero.unit.id))
  const highlights = highlightsFor(records, hero.unit.id)
  return { star: hero.unit.id, fact, highlights: highlights.length ? highlights : [fact] }
}
