import type { Battle } from '../../combat/index.js'
import { preview } from '../../game/growth.js'
import type { Member, Species } from '../../game/model.js'

export type Review = {
  status: string
  remaining?: number
  closeLoss: boolean
  suggestion: string
}

function alternative(team: Member[], attack: boolean): string {
  const front = team[0]
  if (!front) return '下次试试让第二只独立上场，增加攻击人数'
  const total = team.reduce((sum, member) => sum + member.level, 0)
  const joined = new Set(team.map(member => member.id))
  let fused = total
  while (fused > 1 && joined.has(fused)) fused--

  const materials: Species[] = attack ? ['蜂', '猫', '狐狸', '狼', '兔'] : ['猪', '龟', '水牛']
  const spare = team.filter(member => member.id > front.id && member.level === 1)
  for (const kind of materials) {
    const source = spare.find(member => member.kind === kind)
    if (!source) continue
    const target = attack && kind === '猫'
      ? team.find(member => member.kind === '蜂' && member.id < source.id) ?? front
      : front
    const change = preview(target, kind)
    if (change === '仅加属性') continue
    return `试把${kind}#${source.id}融给${target.kind}#${target.id}，${change}`
  }
  if (fused > 1 && (attack || team.length <= 3 || !spare.length)) {
    return `试让第${fused}只加入队伍而不融合，多一只出手`
  }
  const source = spare[spare.length - 1]
  if (source) return `试把${source.kind}#${source.id}融给${front.kind}#${front.id}，提高前排生命`
  return '下次试试把第二只融给第一只，提高前排生命'
}

export function review(team: Member[], battle: Battle): Review {
  const last = battle.frames[battle.frames.length - 1]
  const enemies = last?.units.filter(unit => unit.side === 'enemy') ?? []
  const health = enemies.reduce((sum, unit) => sum + unit.hp, 0)
  const maximum = enemies.reduce((sum, unit) => sum + unit.maxHp, 0)
  const remaining = maximum > 0 ? health / maximum : undefined
  const timeout = battle.result === '未通关' || (battle.result === '平局' && health > 0 && last.time >= battle.limit)
  const lowHealth = remaining !== undefined && remaining > 0 && remaining <= 0.15
  const closeLoss = lowHealth && (battle.result === '失败' || battle.result === '未通关')
  const suggestion = alternative(team, timeout || lowHealth)
  if (battle.result === '平局' && remaining === 0 && !last.units.some(unit => unit.hp > 0)) {
    return { status: `第 ${last.time} 秒，双方同时倒下`, closeLoss, suggestion }
  }
  const name = enemies.length === 1 ? enemies[0].name : '敌方合计'
  const outcome = timeout ? `${battle.limit} 秒已到` : battle.result === '失败' ? '本局未通关' : ''
  const life = remaining === undefined ? '未记录敌方生命' : `${name} 剩余生命 ${health} / ${maximum}`
  const status = outcome ? `${outcome} · ${life}` : life
  return { status, remaining, closeLoss, suggestion }
}
