import { duel } from '../../src/combat/index.js'
import { version } from '../../src/game/rules.js'
import type { TenRequest, VictoryResult } from '../../src/online/protocol.js'
import { requireThat, runId } from '../core/check.js'
import { digest, type Store } from '../core/store.js'
import { beijing } from '../daily.js'
import { friendCode, winningTeam } from './board.js'
import { boardKey, lifetime, order, scoped, type Allowance } from './records.js'
import { unlimited } from './runtime.js'

export async function allowance(store: Store): Promise<Allowance> {
  const date = beijing(store.now)
  const current = await store.read('victoryAllowance', scoped(store.owner))
  return current?.date === date ? current : { date, remaining: 1 }
}

export async function bonus(store: Store, request: TenRequest<'victoryBonus'>, enabled: boolean): Promise<void> {
  requireThat(enabled && request.isEnded === true, 'FORBIDDEN', '仅开发测试包允许模拟完播加次')
  const key = scoped(store.personal(runId(request.requestId)))
  if (await store.read('victoryBonus', key)) return
  const { date, remaining } = await allowance(store)
  requireThat(remaining === 0, 'CONFLICT', '请先用完已有挑战次数')
  await store.write('victoryAllowance', scoped(store.owner), { date, remaining: remaining + 1 })
  await store.write('victoryBonus', key, { date }, store.now + lifetime)
}

export async function fight(store: Store, request: TenRequest<'victoryFight'>): Promise<VictoryResult> {
  const key = scoped(store.personal(runId(request.requestId)))
  const code = friendCode(request.code)
  const { revision } = request
  requireThat(Number.isSafeInteger(revision) && revision > 0, 'INVALID', '阵容版本无效')
  const fingerprint = digest(JSON.stringify([code, revision, request.game]))
  const previous = await store.read('victoryReceipt', key)
  if (previous) {
    requireThat(previous.fingerprint === fingerprint, 'CONFLICT', '请求编号已用于其他挑战')
    requireThat(previous.version === version, 'VERSION', '对局规则版本已更新')
    const { team, opponent, defenses, remaining } = previous
    return { team, opponent, defenses, remaining, battle: duel(team, opponent) }
  }

  const player = await store.read('victoryProfile', scoped(store.owner))
  requireThat(player?.code !== code, 'FORBIDDEN', '不能挑战自己的阵容')
  const defense = await store.read('victoryDefense', scoped(code))
  requireThat(defense && defense.expiresAt > store.now, 'EXPIRED', '防守阵容已过期，请刷新榜单')
  requireThat(defense.owner !== store.owner, 'FORBIDDEN', '不能挑战自己的阵容')
  requireThat(defense.board === boardKey && defense.revision === revision, 'CONFLICT', '防守阵容已更新，请刷新榜单')
  const quota = await allowance(store)
  requireThat(unlimited || quota.remaining > 0, 'LIMIT', '今日挑战次数已用完')
  const team = await winningTeam(store, player, request.game)
  const opponent = defense.team
  const battle = duel(team, opponent)
  const remaining = unlimited ? quota.remaining : quota.remaining - 1
  let defenses = defense.defenses
  if (battle.result === '失败') {
    defenses++
    await store.write('victoryDefense', scoped(code), {
      ...defense, defenses, order: order(code, defenses),
    }, defense.expiresAt)
  }
  if (!unlimited) await store.write('victoryAllowance', scoped(store.owner), { date: quota.date, remaining })
  await store.write('victoryReceipt', key, {
    fingerprint, version, team, opponent, defenses, remaining,
  }, store.now + lifetime)
  return { team, opponent, battle, defenses, remaining }
}
