import { ChartColumnIncreasing, createElement, NotebookText } from 'lucide'
import { creature } from '../../art/creatures'
import type { Battle } from '../../combat'
import { logEntries } from './journal'
import type { BattleReportData } from './restore'

type Mode = 'log' | 'rank'

function tool(mode: Mode, label: string): string {
  const icon = createElement(mode === 'log' ? NotebookText : ChartColumnIncreasing)
  icon.setAttribute('aria-hidden', 'true')
  return `<button type="button" data-history="${mode}" aria-label="${label}" title="${label}"
    aria-haspopup="dialog">${icon.outerHTML}</button>`
}

export function reportTools(reports: BattleReportData[]): string {
  if (!reports.some(report => report.stage !== 10)) return ''
  return `<div class="history-tools">${tool('log', '战斗日志')}${tool('rank', '队员伤害榜')}</div>`
}

function ranking(battle: Battle): string {
  const total = battle.damages.reduce((sum, item) => sum + item.damage, 0)
  const rows = battle.damages.map((item, index) => {
    const share = total ? 100 * item.damage / total : 0
    const percent = `${Number(share.toFixed(1))}%`
    return `<li><span class="history-place">${index + 1}</span>${creature(item.kind)}
      <div class="history-score"><div><b>${item.name}</b><strong>${item.damage} 点</strong><span>${percent}</span></div>
        <div class="history-track" aria-hidden="true"><i style="width:${percent}"></i></div>
      </div></li>`
  })
  return `<ol class="history-rank">${rows.join('')}</ol>
    <p class="history-note">全队伤害 ${total} 点，召唤物伤害计入主人。</p>`
}

export function reportBody(reports: BattleReportData[], mode: Mode, stage?: number): string {
  const trials = reports.filter(report => report.stage !== 10).sort((left, right) => left.stage - right.stage)
  const current = trials.find(report => report.stage === stage) ?? trials.at(-1)
  if (!current) return '<p>还没有完成的试炼</p>'

  const buttons = trials.map(report => `<button type="button" data-history="${mode}" data-stage="${report.stage}"
    aria-pressed="${report === current}">${report.stage === 3 ? '第一次试炼' : '第二次试炼'}</button>`)
  const { battle } = current
  const content = mode === 'log' ? `<div class="history-log">${logEntries(battle)}</div>` : ranking(battle)
  return `<div class="history-panel">
    <div class="history-stages" role="group" aria-label="选择试炼">${buttons.join('')}</div>
    <div class="history-content" tabindex="0">${content}</div>
  </div>`
}
