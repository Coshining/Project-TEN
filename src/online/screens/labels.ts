import { duelRuleText } from '../../combat/duel.js'
import type { Member } from '../../game/model.js'
import type { Challenge, DailyBoard, Match, Score } from '../protocol.js'

export function roster(team: Member[]): string {
  return team.map(member => `${member.form ?? member.kind} ${member.level}级`).join('、')
}

export function cardLines(card: Challenge): string[] {
  const lines = [`挑战短码：${card.code}`]
  if (card.kind === 'blind') lines.push('同样的十只动物。双方完成分配后才揭晓对手阵容。')
  else lines.push(`擂主代表：${card.star.form ?? card.star.kind} · 守擂 ${card.defenses} 次`, roster(card.team))
  lines.push(duelRuleText)
  return lines
}

export function remainingLife({ hp, maxHp }: Score): number {
  return maxHp > 0 ? Math.min(100, Math.max(0, 100 * hp / maxHp)) : 0
}

export function scoreLine(score: Score): string {
  return `${score.seconds} 秒 · 剩余生命 ${remainingLife(score).toFixed(2)}%`
}

export function standings(board: DailyBoard): string[] {
  const { leaders, best } = board
  return [
    best ? `我的最佳：第 ${best.rank} 名 · ${scoreLine(best)}` : '尚无个人通关记录',
    ...leaders.map(row => `第 ${row.rank} 名${row.mine ? '（我）' : ''} · ${scoreLine(row)}`),
    ...(!leaders.length ? ['尚无人通关'] : []),
  ]
}

export const outcomes: Record<Match['outcome'], string> = {
  blind: '好友盲战', captured: '攻擂成功，已接擂', defended: '擂主守擂成功',
  draw: '平局，擂主不变', stale: '擂主已更换，本场仅作历史',
}

export function verdict(match: Match): string {
  if (match.role !== 'defender') return `攻方 · ${match.result}`
  const attack = match.result.replace('守方 · 攻方', '')
  if (attack === '胜利') return '守方 · 失败'
  if (attack === '失败') return '守方 · 胜利'
  return attack === '平局' ? '守方 · 平局' : `守方 · 攻方${attack}`
}

export function outcome(match: Match): string {
  if (match.role === 'defender' && match.outcome === 'captured') return '擂台已被攻方接管'
  return outcomes[match.outcome]
}
