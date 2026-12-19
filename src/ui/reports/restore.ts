import { simulate, type Battle } from '../../combat'
import type { Stage } from '../../game/model'
import { allocate, begin, settle, type Game } from '../../game/rules'

export type BattleReportData = { stage: Stage; battle: Battle }

export function restoreReports(game: Game): BattleReportData[] {
  const { id, seed, start, startedAt, events } = game
  let replay = begin({ id, seed, start, startedAt })
  const reports: BattleReportData[] = []

  for (const event of events) {
    if ('index' in event) {
      const target = event.action === '加入' ? 0 : event.target
      const next = allocate(replay, event.index, target)
      if (next === replay) break
      replay = next
      continue
    }

    const { stage, action, summary } = event
    if (action !== '试炼' || stage === 10 || stage !== replay.count) break
    const next = settle(replay, summary)
    if (next === replay) break
    reports.push({ stage, battle: simulate(replay.team, stage, seed) })
    if (stage === 6) break
    replay = next
  }
  return reports
}
