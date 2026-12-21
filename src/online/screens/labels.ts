import { duelRuleText } from '../../combat/duel.js'
import type { Battle } from '../../combat/types.js'
import type { Member } from '../../game/model.js'
import type { Challenge, Match, Score } from '../protocol.js'

export const blindTitle = '同题盲战'

export function roster(team: Member[]): string {
  return team.map(member => `${member.form ?? member.kind} ${member.level}级`).join('、')
}

export function cardLines(card: Challenge): string[] {
  const lines = [`挑战短码：${card.code}`]
  if (card.kind === 'rescue') {
    return [...lines, '重新分配好友的十只动物，挑战同一个首领。', '仅本地结算，不发材料、不计排名。']
  }
  if (card.kind === 'blind') {
    lines.push('同样的十只动物，分配完成后同时开战，再揭晓双方阵容。')
    lines.push('胜负按战斗结果，不发材料、不计排名。')
  } else {
    lines.push(`擂主代表：${card.star.form ?? card.star.kind} · 守擂 ${card.defenses} 次`, roster(card.team))
    lines.push('攻方获胜即可接管好友擂台；失败或平局由原擂主守住。')
    lines.push('好友擂台独立结算，不发材料、不计每日排名。')
  }
  lines.push(duelRuleText)
  return lines
}

export function remainingLife({ hp, maxHp }: Score): number {
  return maxHp > 0 ? Math.min(100, Math.max(0, 100 * hp / maxHp)) : 0
}

export function scoreLine(score: Score): string {
  return `${score.seconds} 秒 · 剩余生命 ${remainingLife(score).toFixed(2)}%`
}

export const outcomes: Record<Match['outcome'], string> = {
  blind: blindTitle, captured: '攻擂成功，已接管好友擂台', defended: '擂主守擂成功',
  draw: '平局，擂主不变', stale: '擂主已更换，本场仅作历史',
}

export function playerResult(match: Match): Battle['result'] {
  const defending = match.role === 'defender'
  switch (match.result.replace('守方 · 攻方', '')) {
    case '胜利': return defending ? '失败' : '胜利'
    case '失败': return defending ? '胜利' : '失败'
    case '平局': return '平局'
    default: return '未通关'
  }
}

export function verdict(match: Match): string {
  return `${match.role === 'defender' ? '守方' : '攻方'} · ${playerResult(match)}`
}

export function outcome(match: Match): string {
  if (match.leaderboard) return match.role === 'defender' ? '榜单守擂' : '榜单攻擂'
  if (match.role === 'defender' && match.outcome === 'captured') return '擂台已被攻方接管'
  return outcomes[match.outcome]
}
