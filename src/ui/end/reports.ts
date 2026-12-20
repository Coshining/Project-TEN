import type { Session } from '../../session/index.js'
import { reportLines } from '../battle/index.js'
import { stageName } from '../battle/reports.js'
import type { Modal } from '../modal.js'

type Report = Session['history'][number]
type Section = '伤害排行' | '战斗日志'

export function title({ stage, battle }: Report): string {
  const last = battle.frames[battle.frames.length - 1]
  return `${stageName(stage)} · ${battle.result} · ${last.time}秒`
}

export function showReports(modal: Modal, history: readonly Report[]): void {
  function show(current: Report, section: Section): void {
    const lines = reportLines(current.battle)
    const split = lines.indexOf('战斗日志')
    const ranking = section === '伤害排行'
    const body = ranking ? lines.slice(1, split) : lines.slice(split + 1)
    const other = ranking ? '战斗日志' : '伤害排行'
    const stages = history.filter(report => report !== current).map(report => ({
      label: `${stageName(report.stage)} · ${report.battle.result}`,
      run: () => show(report, section),
    }))
    modal.show(`${stageName(current.stage)} · ${section}`, [title(current), ...body], [
      ...stages,
      { label: `查看${other}`, run: () => show(current, other) },
    ])
  }

  if (history.length) show(history[history.length - 1], '伤害排行')
}
