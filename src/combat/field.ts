import type { Member, Species } from '../game/model'
import { cloneOf, hatch, recruit, rulesV1 } from './rules'
import type { CombatEffect, DamageEntry, Fighter, Frame, RecordEntry, Trigger } from './types'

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
  readonly foe: Fighter
  readonly records: RecordEntry[] = []
  private nextId: number
  private frame: Frame = { time: 0, units: [], events: [], attackers: [], effects: [] }
  private readonly damageByOwner = new Map<number, number>()

  constructor(team: Member[], foe: Fighter) {
    this.foe = foe
    this.nextId = foe.unit.id + 1
    this.allies = team.map(member => recruit(member, team))
  }

  private record(source: Fighter, trigger: Trigger, text: string): void {
    this.frame.events.push(text)
    this.records.push({ owner: source.unit.owner, trigger, time: this.frame.time, text })
  }

  private effect(effect: CombatEffect): void {
    this.frame.effects.push(effect)
  }

  damageRanking(): DamageEntry[] {
    return this.allies
      .filter(ally => ally.member)
      .map(ally => ({
        memberId: ally.unit.id,
        name: ally.unit.name,
        kind: ally.unit.kind as Species,
        damage: this.damageByOwner.get(ally.unit.id) ?? 0,
      }))
      .sort((left, right) => right.damage - left.damage || left.memberId - right.memberId)
  }

  private split(source: Fighter): void {
    const rank = rankOf(source.member, '兔')
    if (!rank) return
    const copy = cloneOf(source, this.nextId++, rank)
    copy.unit.summon = '分身'
    this.allies.push(copy)
    const { name } = source.unit
    if (copy.unit.shield) {
      this.record(source, '护甲分身', `${name}分身带盾 ${copy.unit.shield} 点`)
    } else {
      this.record(source, '分身', `${name}召出分身`)
    }
    this.effect({ kind: 'summon', source: source.unit.id, target: copy.unit.id, damage: 0, blocked: 0, granted: copy.unit.shield, text: `${name}召出分身` })
  }

  private protect(source: Fighter, living: Fighter[]): void {
    const { turtle } = rulesV1
    if (source.member?.kind !== '龟' || this.frame.time % turtle.period !== 0) return
    const target = living.find(ally => ally !== source) ?? source
    const amount = turtle.shield + (source.member.innate - 1) * turtle.extra
    target.unit.shield += amount
    const recipient = target === source ? '自己' : target.unit.name
    this.record(source, '护盾', `${source.unit.name}为${recipient}加盾 ${amount} 点`)
    this.effect({ kind: 'shield', source: source.unit.id, target: target.unit.id, damage: 0, blocked: 0, granted: amount, text: `${recipient}获得 ${amount} 点护盾` })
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
      this.effect({ kind: 'shield', source: unit.id, target: unit.id, damage: 0, blocked: 0, granted: amount, text: `${unit.name}获得 ${amount} 点护盾` })
      this.record(source, '铁甲连击', `${unit.name}连击 +${bonus}，获盾 ${amount} 点`)
    } else {
      this.record(source, '连击', `${unit.name}连击，追加 ${bonus} 点伤害`)
    }
    return { damage: attack + bonus, heavy: true }
  }

  private fall(source: Fighter): void {
    const { name, owner } = source.unit
    source.unit.shield = 0
    this.frame.events.push(`${name}阵亡`)
    this.effect({ kind: 'death', source: source.unit.id, target: source.unit.id, damage: 0, blocked: 0, text: `${name}阵亡` })
    const rank = rankOf(source.member, '鸡')
    if (!rank) return
    const count = Math.min(rank, rulesV1.chick.cap)
    for (let index = 0; index < count; index++) {
      const strength = 1 + Math.floor((rank - index - 1) / count)
      const chick = hatch(owner, this.nextId++, strength)
      chick.unit.summon = '幼崽'
      this.allies.push(chick)
      this.effect({ kind: 'summon', source: source.unit.id, target: chick.unit.id, damage: 0, blocked: 0, text: `${chick.unit.name}加入战斗` })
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

  private exchange(living: Fighter[], front: Fighter): void {
    const { time, events } = this.frame
    const strikes = living.map(ally => ({ source: ally, ...this.strike(ally) }))
    const damage = strikes.reduce((sum, strike) => sum + strike.damage, 0)
    const incomingStrike = this.strike(this.foe)
    const incoming = incomingStrike.damage
    if (damage) {
      let remaining = this.foe.unit.hp
      for (const strike of strikes) {
        if (!strike.damage) continue
        const dealtByStrike = Math.min(strike.damage, remaining)
        remaining -= dealtByStrike
        if (!dealtByStrike) continue
        const owner = strike.source.unit.owner
        this.damageByOwner.set(owner, (this.damageByOwner.get(owner) ?? 0) + dealtByStrike)
        const text = `${strike.source.unit.name}${strike.heavy ? '爆发' : '攻击'}，造成 ${dealtByStrike} 点伤害`
        this.effect({ kind: strike.heavy ? 'heavy' : 'attack', source: strike.source.unit.id, target: this.foe.unit.id, damage: dealtByStrike, blocked: 0, text })
      }
      const dealt = this.foe.unit.hp - remaining
      absorb(this.foe, damage)
      events.push(`我方出击，造成 ${dealt} 点伤害`)
    }
    if (incoming) {
      const hit = Math.round(incoming * (1 - front.armor))
      const { blocked, lost: loss } = absorb(front, hit)
      if (loss) {
        this.effect({ kind: incomingStrike.heavy ? 'heavy' : 'attack', source: this.foe.unit.id, target: front.unit.id, damage: loss, blocked: 0, text: `${front.unit.name}生命损失 ${loss} 点` })
      }
      if (blocked) {
        this.effect({ kind: 'shield', source: this.foe.unit.id, target: front.unit.id, damage: 0, blocked, text: `${front.unit.name}护盾吸收 ${blocked} 点伤害` })
      }
      events.push(loss ? `${front.unit.name}受击，生命 −${loss}` : `${front.unit.name}用护盾挡下攻击`)
    }
    for (const ally of living) {
      if (ally.expires === time) ally.unit.hp = 0
    }
    for (const fallen of living.filter(ally => ally.unit.hp === 0)) {
      this.fall(fallen)
      for (const ally of living) this.enrage(ally, fallen)
    }
    if (this.foe.unit.hp === 0) {
      events.push(`${this.foe.unit.name}倒下了`)
      this.effect({ kind: 'death', source: this.foe.unit.id, target: this.foe.unit.id, damage: 0, blocked: 0, text: `${this.foe.unit.name}倒下了` })
    }
  }

  advance(time: number): Frame {
    this.frame = { time, units: [], events: [], attackers: [], effects: [] }
    const living = this.allies.filter(ally => ally.unit.hp > 0)
    for (const ally of living) {
      if (ally.barrier && ally.barrier.expires <= time) {
        ally.unit.shield -= ally.barrier.amount
        delete ally.barrier
      }
      if (time === 0) this.split(ally)
      this.protect(ally, living)
    }
    const front = living[0]
    if (front && time > 0) this.exchange(living, front)
    this.frame.units = [...this.allies, this.foe].map(actor => ({ ...actor.unit }))
    return this.frame
  }
}
