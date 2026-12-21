import { drawCreature } from '../art/index.js'
import { rulesV1 } from '../combat/rules.js'
import { preview } from '../game/growth.js'
import type { Member } from '../game/model.js'
import type { Game } from '../game/rules.js'
import type { View } from '../ui/kit.js'

export type Feedback = {
  member: Member
  cue: 'join' | 'fuse' | 'evolve'
  label: string
  detail: string
  startedAt: number
  duration: number
}

function describeForm(member: Member): string {
  const { combo, rage, clone } = rulesV1
  switch (member.form) {
    case '飞天铁甲鸡':
      return `连击获得 ${combo.shield + member.level * combo.shieldPerLevel} 点护盾，持续 ${combo.duration} 秒`
    case '万鸡之王':
      return `自己的召唤物阵亡时额外加 ${rage.kingBonus} 攻击，不计狂暴上限`
    case '双生甲猪':
      return `开场分身获得 ${clone.shield} 点护盾`
    default:
      return ''
  }
}

export function growthFeedback(before: Game, after: Game): Feedback {
  const event = after.events[before.events.length]
  if (!event || !('target' in event)) throw new Error('缺少分配记录')
  const member = after.team.find(ally => ally.id === event.target)
  if (!member) throw new Error('缺少成长队员')
  const previous = before.team.find(ally => ally.id === member.id)
  const first = event.form && !before.events.some(entry => 'form' in entry && entry.form === event.form)
  const change = previous ? preview(previous, before.deck[event.index]) : '加入队伍'
  return {
    member,
    cue: first ? 'evolve' : previous ? 'fuse' : 'join',
    label: first ? '发现新形态！' : change,
    detail: event.form ? describeForm(member) : '',
    startedAt: Date.now(),
    duration: first ? 2400 : event.form ? 1200 : 680,
  }
}

function rays(view: View, centerY: number, progress: number): void {
  const { ctx } = view
  ctx.save()
  ctx.translate(view.width / 2, centerY)
  ctx.rotate(progress * 0.6)
  ctx.fillStyle = '#ffdb69'
  for (let index = 0; index < 12; index++) {
    ctx.rotate(Math.PI / 6)
    ctx.beginPath()
    ctx.moveTo(46, -9)
    ctx.lineTo(index % 2 ? 88 : 105, 0)
    ctx.lineTo(46, 9)
    ctx.closePath()
    ctx.fill()
  }
  ctx.restore()
}

export function paintFeedback(view: View, feedback: Feedback, elapsed: number, skip: () => void): void {
  const { member, cue, label, detail, duration } = feedback
  const centerX = view.width / 2
  const centerY = (view.top + view.bottom) / 2
  const progress = Math.min(1, elapsed / duration)
  const discovery = cue === 'evolve'
  const lift = Math.sin(Math.PI * Math.min(1, elapsed / 350))
  const size = (discovery ? 132 : 108) + lift * 12
  const { ctx } = view
  ctx.save()
  ctx.fillStyle = 'rgba(43, 35, 18, 0.52)'
  ctx.fillRect(0, 0, view.width, view.height)
  ctx.restore()
  view.panel(22, centerY - 184, view.width - 44, 368, undefined, 24)
  view.text(label, centerX, centerY - 151, 22, '#9d4b14')
  if (discovery) rays(view, centerY - 32, progress)
  drawCreature(ctx, member.kind, centerX, centerY - 32 - lift * 5, size, Object.keys(member.traits), member.form)
  const name = member.form ?? member.kind
  view.text(`${name}  ·  ${member.level} 级`, centerX, centerY + 75, 23)
  if (detail) view.text(detail, centerX, centerY + 107, 15, '#77492c', view.width - 74)
  view.button('跳过 →', centerX - 58, centerY + 124, 116, 42, skip, '#ffe6ad')
}
