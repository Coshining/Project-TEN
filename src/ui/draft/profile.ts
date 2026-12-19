import { cloneOf, comboRatio, hatch, hatchRanks, recruit, rulesV1, skillPower } from '../../combat/rules.js'
import type { Fighter } from '../../combat/types.js'
import { fuse, innateNames, preview, traitNames } from '../../game/growth.js'
import type { Member, Species } from '../../game/model.js'
import type { Modal } from '../modal.js'

const { turtle, combo, rage, clone, growth, claw, pursuit } = rulesV1

type Ability = { kind: Species; name: string; rank: number }

function abilities(member: Member): Ability[] {
  const result = [{ kind: member.kind, name: innateNames[member.kind], rank: member.innate }]
  for (const kind of Object.keys(member.traits) as Species[]) {
    const rank = member.traits[kind]
    if (rank) result.push({ kind, name: traitNames[kind], rank })
  }
  return result
}

export function tags(member: Member, width: number): string {
  const skills = abilities(member).map(({ name, rank }) => rank > 1 ? `${name}${rank}` : name)
  const visible = width >= (skills.length > 2 ? 92 : 72) ? 2 : 1
  const overflow = skills.length - visible
  return skills.slice(0, visible).join(' · ') + (overflow > 0 ? ` +${overflow}` : '')
}

function hatchStats(owner: number, rank: number): string {
  const children = hatchRanks(rank).map((strength, index) => hatch(owner, index, strength))
  const values = children.map(child => `${child.unit.hp}/${child.attack}`)
  const stats = new Set(values).size === 1 ? `每只${values[0]}` : values.join('、')
  return `阵亡孵出${children.length}只小鸡，生命/攻击${stats}，间隔${children[0].interval}秒`
}

function effect(skill: Ability, fighter: Fighter): string {
  const { kind, rank } = skill
  const native = fighter.unit.kind === kind
  switch (kind) {
    case '鸡': return hatchStats(fighter.unit.owner, rank)
    case '猪': return native
      ? `基础生命${rulesV1.animals.猪.hp}，每升一级技能另加${growth.pigHp}生命`
      : `生命上限增加${rank * growth.pigHp}`
    case '龟': {
      if (!native) return `普攻减伤${Math.round(fighter.armor * 100)}%`
      const shield = skillPower('turtle', rank)
      return `开场及每${turtle.period}秒给最前同伴加${shield}盾，无同伴时给自己`
    }
    case '蜂': {
      if (native) return `每${fighter.interval}秒普攻，技能每级额外加${growth.beeAttack}攻（从2级起）`
      const ratio = comboRatio(rank)
      return `每${combo.every}次普攻追加${Math.round(ratio * 100)}%攻击，初始${Math.round(fighter.attack * ratio)}伤害`
    }
    case '狼': {
      const bonus = skillPower('rage', rank)
      return `友方每阵亡一只加${bonus}攻，最多${rage.cap}层`
    }
    case '兔': {
      const copy = cloneOf(fighter, 0, rank)
      return `开场分身${clone.duration}秒，生命${copy.unit.hp}、攻击${copy.attack}、间隔${copy.interval}秒`
    }
    case '刺猬': return `被普攻扣血后反击敌方前排${skillPower('thorns', rank)}点，每步一次，可被盾吸收，不触发反刺`
    case '猫': return `每普攻${claw.every}次，最后一击追加${skillPower('claw', rank)}点伤害`
    case '狐狸': return `本步开始时目标生命不高于${pursuit.threshold * 100}%，普攻追加${skillPower('pursuit', rank)}点伤害`
    case '水牛': return `开场为自己增加${skillPower('guard', rank)}点护盾`
  }
}

function formEffect(member: Member): string {
  switch (member.form) {
    case '飞天铁甲鸡': return `连击获得${combo.shield + member.level * combo.shieldPerLevel}盾，持续${combo.duration}秒`
    case '双生甲猪': return `开场分身获得${clone.shield}盾`
    case '万鸡之王': return `自己的召唤物阵亡，额外加${rage.kingBonus}攻，不计狂暴上限`
    default: return ''
  }
}

function stat(label: string, before: number, after: number, unit = ''): string {
  const difference = after - before
  const suffix = unit === '%' ? '个百分点' : unit
  const change = difference ? `+${difference}${suffix}` : '不变'
  return `${label}　${before}${unit} → ${after}${unit}　${change}`
}

export function showProfile(modal: Modal, member: Member, material: Species): void {
  const fused = { ...fuse(member, material), form: member.form }
  const current = recruit(member, [member])
  const next = recruit(fused, [fused])
  const label = preview(member, material)
  const before = abilities(member)
  const changes: string[] = []
  if (label === '仅加属性') changes.push('三槽已满，不新增或替换特性。')
  for (const skill of abilities(fused)) {
    const previous = before.find(item => item.kind === skill.kind)
    const description = effect(skill, next)
    if (!previous || previous.rank !== skill.rank || effect(previous, current) !== description) {
      const rank = previous && previous.rank !== skill.rank ? `${previous.rank}→${skill.rank}` : skill.rank
      changes.push(`${skill.name}${rank}级：${description}`)
    }
  }
  if (member.form && formEffect(member) !== formEffect(fused)) {
    changes.push(`${member.form}：${formEffect(fused)}`)
  }
  modal.show(`${member.form ?? member.kind} #${member.id} · ${member.level}级`, [
    `融合${material}：${label}`,
    '属性　　当前 → 融合后　变化',
    stat('等级　　', member.level, fused.level),
    stat('生命　　', current.unit.hp, next.unit.hp),
    stat('攻击　　', current.attack, next.attack),
    stat('攻击间隔', current.interval, next.interval, '秒'),
    stat('普攻减伤', Math.round(current.armor * 100), Math.round(next.armor * 100), '%'),
    '融合后的变化', ...changes,
    '当前技能',
    ...before.map(skill => `${skill.name}${skill.rank}级：${effect(skill, current)}`),
    ...(member.form ? [`${member.form}：${formEffect(member)}`] : []),
  ])
}
