import { drawBoss } from '../../art/enemies.js'
import type { EnemyInfo } from '../../combat/index.js'
import { cloneOf, comboRatio, hatch, hatchRanks, recruit, rulesV1, skillPower } from '../../combat/rules.js'
import type { Fighter } from '../../combat/types.js'
import { fuse, innateNames, preview, traitNames } from '../../game/growth.js'
import type { Member, Species } from '../../game/model.js'
import { stageName } from '../battle/reports.js'
import type { Modal, ModalRow } from '../modal.js'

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

const green = '#21703e'
const muted = '#81786e'
type Stat = [label: string, before: number, after: number, unit?: string]
type SkillInfo = { name: string; detail?: string }

function summary(material: Species, label: string): ModalRow {
  return {
    height: 42,
    draw(view, left, top, width) {
      view.ctx.fillStyle = '#ffedbf'
      view.ctx.fillRect(left, top, width, 34)
      view.text(`融合${material}`, left + 69, top + 17, 16, '#844710')
      view.text('→', left + 135, top + 17, 20, '#bc721e')
      view.text(label, left + 217, top + 17, 18, green)
    },
  }
}

function attributes(stats: Stat[]): ModalRow {
  const step = 30
  return {
    height: step * (stats.length + 1),
    draw(view, left, top, width) {
      const { ctx } = view
      const attribute = left + 36
      const current = left + 100
      const fused = left + 172
      const delta = left + 251
      const header = top + step / 2
      ctx.fillStyle = '#ffda80'
      ctx.fillRect(left, top, width, step)
      view.text('属性', attribute, header, 15)
      view.text('当前', current, header, 15)
      view.text('融合后', fused, header, 15)
      view.text('变化', delta, header, 15, '#85400e')
      stats.forEach(([label, before, after, unit = ''], index) => {
        const center = header + (index + 1) * step
        const diff = after - before
        const suffix = unit === '%' ? '个百分点' : unit
        const change = diff ? `${diff > 0 ? '+' : ''}${diff}${suffix}` : '不变'
        ctx.fillStyle = index % 2 ? '#fff0d0' : '#fffaf0'
        ctx.fillRect(left, center - step / 2, width, step)
        if (diff > 0) {
          ctx.fillStyle = '#e1f3ce'
          ctx.fillRect(delta - 42, center - 12, 84, 24)
        }
        view.text(label, attribute, center, 15, undefined, 64)
        view.text(`${before}${unit}`, current, center, 16, '#755c49', 54)
        view.text('→', left + 136, center, 15, diff ? '#ba741a' : '#b5aa98')
        view.text(`${after}${unit}`, fused, center, 18, undefined, 54)
        view.text(change, delta, center, diff ? 17 : 14, diff ? green : muted, 80)
      })
    },
  }
}

function skillRows(title: string, items: SkillInfo[], color: string): ModalRow[] {
  return items.map(({ name, detail }, index) => {
    const heading = index === 0 ? 34 : 0
    const lines: string[] = []
    for (const phrase of detail?.match(/[^，、]+[，、]?/g) ?? []) {
      const last = lines.length - 1
      if (last >= 0 && lines[last]!.length + phrase.length <= 19) lines[last] += phrase
      else lines.push(phrase)
    }
    return {
      height: heading + 28 + lines.length * 20,
      draw(view, left, top, width) {
        const { ctx } = view
        if (heading) {
          ctx.fillStyle = color
          ctx.fillRect(left, top + 11, 4, 17)
          view.text(title, left + 46, top + 20, 16, color)
          ctx.fillStyle = '#e8c996'
          ctx.fillRect(left + 90, top + 19, width - 90, 1)
        }
        ctx.fillStyle = color
        ctx.font = 'bold 15px sans-serif'
        ctx.fillText(name, left + 10, top + heading + 13)
        ctx.fillStyle = '#674b38'
        ctx.font = '14px sans-serif'
        lines.forEach((line, row) => ctx.fillText(line, left + 10, top + heading + 34 + row * 20, width - 18))
      },
    }
  })
}

export function showEnemyProfile(modal: Modal, enemy: EnemyInfo): void {
  const stats = [
    ['生命', `${enemy.hp}`], ['攻击', `${enemy.attack}`],
    ['攻击间隔', `${enemy.interval} 秒`], ['战斗时限', `${enemy.limit} 秒`],
  ]
  modal.showRows(`${enemy.name} · 情报`, [
    {
      height: 148,
      draw(view, left, top, width) {
        view.panel(left + 2, top + 3, 124, 138, '#ffedbf', 16)
        drawBoss(view.ctx, enemy.name, left + 64, top + 60, 100)
        view.text(stageName(enemy.stage), left + 64, top + 123, 16, '#844710')
        stats.forEach(([label, value], index) => {
          const middle = top + 21 + index * 34
          view.ctx.fillStyle = index % 2 ? '#fff0d0' : '#fffaf0'
          view.ctx.fillRect(left + 136, middle - 16, width - 136, 32)
          view.text(label, left + 177, middle, 15)
          view.text(value, left + 257, middle, 17, '#973a1b')
        })
      },
    },
    ...skillRows('怪物技能', [{ name: '攻击方式', detail: enemy.ability }], '#8a501b'),
  ])
}

export function showProfile(modal: Modal, member: Member, material: Species): void {
  const fused = { ...fuse(member, material), form: member.form }
  const current = recruit(member, [member])
  const next = recruit(fused, [fused])
  const label = preview(member, material)
  const before = abilities(member).map(skill => ({ ...skill, detail: effect(skill, current) }))
  const changes: SkillInfo[] = []
  const skills = before.map(({ name, rank, detail }) => ({ name: `${name} ${rank}级`, detail }))
  if (label === '仅加属性') changes.push({ name: '三槽已满，不新增或替换特性。' })
  for (const skill of abilities(fused)) {
    const previous = before.find(item => item.kind === skill.kind)
    const detail = effect(skill, next)
    const upgraded = previous && previous.rank !== skill.rank
    const rank = upgraded ? `${previous.rank} → ${skill.rank}` : skill.rank
    const name = `${skill.name} ${rank}级`
    if (detail !== previous?.detail) changes.push({ name, detail })
    else if (upgraded) changes.push({ name })
  }
  if (member.form) {
    const name = member.form
    const detail = formEffect(member)
    const after = formEffect(fused)
    skills.push({ name, detail })
    if (detail !== after) changes.push({ name, detail: after })
  }
  modal.showRows(`${member.form ?? member.kind} #${member.id} · ${member.level}级`, [
    summary(material, label),
    attributes([
      ['等级', member.level, fused.level],
      ['生命', current.unit.hp, next.unit.hp],
      ['攻击', current.attack, next.attack],
      ['攻击间隔', current.interval, next.interval, '秒'],
      ['普攻减伤', Math.round(current.armor * 100), Math.round(next.armor * 100), '%'],
    ]),
    ...skillRows('技能变化', changes, green),
    ...skillRows('当前技能', skills, '#8a501b'),
  ])
}
