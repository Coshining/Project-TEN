import type { Member, Species } from '../game/model.js'
import { cloneOf, hatch, recruit, rulesV1 } from './rules.js'
import { summarize } from './summary.js'
import type { Battle, CombatEffect, DamageEntry, Fighter, Frame, RecordEntry, Trigger } from './types.js'

function rankOf(member: Member | undefined, kind: Species): number {
  if (!member) return 0
  return member.kind === kind ? member.innate : member.traits[kind] ?? 0
}

function absorb(target: Fighter, damage: number): { blocked: number; lost: number } {
  const { unit, barrier } = target
  const blocked = Math.min(unit.shield, damage)
  if (barrier) barrier.amount = Math.max(0, barrier.amount - blocked)
  unit.shield -= blocked
  const lost = Math.min(unit.hp, damage - blocked)
  unit.hp -= lost
  return { blocked, lost }
}

export class Field {
  readonly allies: Fighter[]
  readonly enemies: Fighter[]
  readonly records: RecordEntry[] = []
  private nextId: number
  private frame: Frame = { time: 0, units: [], events: [], attackers: [], effects: [] }
  private readonly damageByOwner = new Map<number, number>()

  constructor(team: Member[], opponent: Fighter | Member[]) {
    this.allies = team.map(member => recruit(member, team))
    const offset = Math.max(100, ...team.map(member => member.id))
    this.enemies = Array.isArray(opponent) ? opponent.map(member => {
      const fighter = recruit(member, opponent)
      const id = offset + member.id
      fighter.unit = { ...fighter.unit, side: 'enemy', id, owner: id, name: `敌方${fighter.unit.name}` }
      return fighter
    }) : [opponent]
    if (!this.allies.length || !this.enemies.length) throw new Error('双方至少需要一名队员')
    this.nextId = 1 + Math.max(...this.enemies.map(enemy => enemy.unit.id))
  }

  get foe(): Fighter {
    return this.enemies[0]!
  }

  private record(source: Fighter, trigger: Trigger, text: string): void {
    this.frame.events.push(text)
    if (source.unit.side !== 'ally') return
    this.records.push({ owner: source.unit.owner, trigger, time: this.frame.time, text })
  }

  private effect(effect: CombatEffect): void {
    this.frame.effects.push(effect)
  }

  damageRanking(): DamageEntry[] {
    const ranking: DamageEntry[] = []
    for (const { member, unit } of this.allies) {
      if (!member) continue
      ranking.push({
        memberId: unit.id,
        name: unit.name,
        kind: member.kind,
        damage: this.damageByOwner.get(unit.id) ?? 0,
      })
    }
    return ranking.sort((left, right) => right.damage - left.damage || left.memberId - right.memberId)
  }

  private summon(source: Fighter, child: Fighter, kind: '分身' | '幼崽'): void {
    child.unit.summon = kind
    child.unit.side = source.unit.side
    if (source.unit.side === 'enemy') {
      child.unit.name = `敌方${child.unit.name}`
      this.enemies.push(child)
    } else {
      this.allies.push(child)
    }
  }

  private split(source: Fighter): void {
    const rank = rankOf(source.member, '兔')
    if (!rank) return
    const copy = cloneOf(source, this.nextId++, rank)
    this.summon(source, copy, '分身')
    const { name } = source.unit
    if (copy.unit.shield) {
      this.record(source, '护甲分身', `${name}分身带盾 ${copy.unit.shield} 点`)
    } else {
      this.record(source, '分身', `${name}召出分身`)
    }
    this.effect({
      kind: 'summon', source: source.unit.id, target: copy.unit.id, damage: 0, blocked: 0,
      granted: copy.unit.shield, text: `${name}召出分身`,
    })
  }

  private protect(source: Fighter, living: Fighter[]): void {
    const { turtle } = rulesV1
    if (source.member?.kind !== '龟' || this.frame.time % turtle.period !== 0) return
    const target = living.find(ally => ally !== source) ?? source
    const amount = turtle.shield + (source.member.innate - 1) * turtle.extra
    target.unit.shield += amount
    const recipient = target === source ? '自己' : target.unit.name
    this.record(source, '护盾', `${source.unit.name}为${recipient}加盾 ${amount} 点`)
    this.effect({
      kind: 'shield', source: source.unit.id, target: target.unit.id, damage: 0, blocked: 0,
      granted: amount, text: `${recipient}获得 ${amount} 点护盾`,
    })
  }

  private strike(source: Fighter): { damage: number; heavy: boolean } {
    const { unit, member, attack } = source
    const { combo } = rulesV1
    const { time, attackers } = this.frame
    if (time % source.interval !== 0) return { damage: 0, heavy: false }
    attackers.push(unit.id)
    source.attacks++
    const rank = member?.traits.蜂
    if (!rank || source.attacks % combo.every !== 0) return { damage: attack, heavy: false }
    const bonus = Math.round(attack * Math.min(combo.cap, 1 + (rank - 1) * combo.extra))
    if (member?.form === '飞天铁甲鸡') {
      const amount = combo.shield + member.level * combo.shieldPerLevel
      source.barrier = { amount, expires: time + combo.duration }
      unit.shield += amount
      this.effect({
        kind: 'shield', source: unit.id, target: unit.id, damage: 0, blocked: 0,
        granted: amount, text: `${unit.name}获得 ${amount} 点护盾`,
      })
      this.record(source, '铁甲连击', `${unit.name}连击 +${bonus}，获盾 ${amount} 点`)
    } else {
      this.record(source, '连击', `${unit.name}连击，追加 ${bonus} 点伤害`)
    }
    return { damage: attack + bonus, heavy: true }
  }

  private fall(source: Fighter): void {
    const { name, owner } = source.unit
    source.unit.shield = 0
    const text = source.unit.kind === '怪' ? `${name}倒下了` : `${name}阵亡`
    this.frame.events.push(text)
    this.effect({ kind: 'death', source: source.unit.id, target: source.unit.id, damage: 0, blocked: 0, text })
    const rank = rankOf(source.member, '鸡')
    if (!rank) return
    const count = Math.min(rank, rulesV1.chick.cap)
    for (let index = 0; index < count; index++) {
      const strength = 1 + Math.floor((rank - index - 1) / count)
      const chick = hatch(owner, this.nextId++, strength)
      this.summon(source, chick, '幼崽')
      this.effect({
        kind: 'summon', source: source.unit.id, target: chick.unit.id, damage: 0, blocked: 0,
        text: `${chick.unit.name}加入战斗`,
      })
    }
    this.record(source, '孵化', `${name}孵出 ${count} 只小鸡`)
  }

  private enrage(source: Fighter, fallen: Fighter): void {
    const { rage } = rulesV1
    const rank = rankOf(source.member, '狼')
    if (!rank || source.unit.hp === 0) return
    if (source.rage < rage.cap) {
      const gain = rage.attack + (rank - 1) * rage.extra
      source.rage++
      source.unit.rage = source.rage
      source.attack += gain
      this.record(source, '狂暴', `${source.unit.name}狂暴，攻击 +${gain}`)
    }
    if (source.member?.form === '万鸡之王' && fallen.unit.owner === source.unit.id) {
      source.attack += rage.kingBonus
      this.record(source, '王者强化', `${source.unit.name}因分身阵亡，额外攻击 +${rage.kingBonus}`)
    }
  }

  private hit(source: Fighter, target: Fighter, damage: number, heavy: boolean): void {
    if (!damage) return
    const { lost, blocked } = absorb(target, Math.round(damage * (1 - target.armor)))
    const { owner, name, id, kind, side } = source.unit
    const recipient = target.unit
    if (lost) {
      if (side === 'ally') this.damageByOwner.set(owner, (this.damageByOwner.get(owner) ?? 0) + lost)
      const text = kind === '怪' ? `${recipient.name}生命损失 ${lost} 点`
        : `${name}${heavy ? '爆发' : '攻击'}，造成 ${lost} 点伤害`
      this.effect({ kind: heavy ? 'heavy' : 'attack', source: id, target: recipient.id, damage: lost, blocked: 0, text })
    }
    if (blocked) {
      this.effect({
        kind: 'shield', source: id, target: recipient.id, damage: 0, blocked,
        text: `${recipient.name}护盾吸收 ${blocked} 点伤害`,
      })
    }
    if (kind === '怪') {
      this.frame.events.push(lost ? `${recipient.name}受击，生命 −${lost}` : `${recipient.name}用护盾挡下攻击`)
    } else if (recipient.kind !== '怪' && (lost || blocked)) {
      this.frame.events.push(`${name}攻击${recipient.name}，扣血 ${lost}，吸收 ${blocked}`)
    }
  }

  private exchange(allies: Fighter[], enemies: Fighter[]): void {
    const front = allies[0]
    const opponent = enemies[0]
    if (!front || !opponent) return
    const outgoing = allies.map(source => ({ source, ...this.strike(source) }))
    const incoming = enemies.map(source => ({ source, ...this.strike(source) }))
    const initialHp = opponent.unit.hp
    for (const strike of outgoing) this.hit(strike.source, opponent, strike.damage, strike.heavy)
    const dealt = initialHp - opponent.unit.hp
    if (dealt && opponent.unit.kind === '怪') this.frame.events.push(`我方出击，造成 ${dealt} 点伤害`)
    for (const strike of incoming) this.hit(strike.source, front, strike.damage, strike.heavy)
    this.resolveDeaths(allies)
    this.resolveDeaths(enemies)
  }

  private resolveDeaths(living: Fighter[]): void {
    for (const ally of living) {
      if (ally.expires === this.frame.time) ally.unit.hp = 0
    }
    for (const fallen of living.filter(ally => ally.unit.hp === 0)) {
      this.fall(fallen)
      for (const ally of living) this.enrage(ally, fallen)
    }
  }

  private prepare(team: Fighter[], time: number): Fighter[] {
    const living = team.filter(ally => ally.unit.hp > 0)
    for (const ally of living) {
      if (ally.barrier && ally.barrier.expires <= time) {
        ally.unit.shield -= ally.barrier.amount
        delete ally.barrier
      }
      if (time === 0) this.split(ally)
      this.protect(ally, living)
    }
    return living
  }

  advance(time: number): Frame {
    this.frame = { time, units: [], events: [], attackers: [], effects: [] }
    const allies = this.prepare(this.allies, time)
    const enemies = this.prepare(this.enemies, time)
    if (time > 0) this.exchange(allies, enemies)
    this.frame.units = [...this.allies, ...this.enemies].map(actor => ({ ...actor.unit }))
    return this.frame
  }
}

export function resolveBattle(field: Field, limit: number, timeout: '平局' | '未通关'): Battle {
  const frames: Frame[] = []
  let result: Battle['result'] = timeout
  for (let time = 0; time <= limit; time += rulesV1.step) {
    frames.push(field.advance(time))
    const alive = field.allies.some(ally => ally.unit.hp > 0)
    const defeated = !field.enemies.some(enemy => enemy.unit.hp > 0)
    if (defeated || !alive) {
      result = alive ? '胜利' : defeated ? '平局' : '失败'
      break
    }
  }
  return { frames, result, limit, damages: field.damageRanking(), ...summarize(field.allies, field.records) }
}
