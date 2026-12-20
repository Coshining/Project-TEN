import type { Battle, Frame } from '../../combat/index.js'
import type { Stage } from '../../game/model.js'
import type { Modal } from '../modal.js'

type Report = { stage: Stage; battle: Battle }

export function stageName(count: number): string {
  return count === 3 ? '第一次试炼' : count === 6 ? '第二次试炼' : '决战'
}

function ranking({ damages }: Battle): string[] {
  const total = damages.reduce((sum, entry) => sum + entry.damage, 0)
  const rows = damages.map(({ name, damage }, index) => {
    const share = total ? damage / total : 0
    const length = Math.round(share * 10)
    const bar = '▰'.repeat(length) + '▱'.repeat(10 - length)
    return `${index + 1}. ${name}  ${damage} 点  ${(share * 100).toFixed(1)}%\n${bar}`
  })
  return [`全队实伤 ${total} 点`, '分身和幼崽的实伤计入主人', ...rows]
}

function detail(frame: Frame): string[] {
  const lines: string[] = []
  const name = (id: number) => frame.units.find(unit => unit.id === id)?.name ?? `队员${id}`
  for (const effect of frame.effects) {
    const { source, target, damage, blocked, kind } = effect
    if (kind === 'attack' || kind === 'heavy') {
      const move = kind === 'heavy' ? '连击' : '攻击'
      lines.push(`${name(source)}${move}${name(target)}，实伤 ${damage}`)
    }
    if (blocked) lines.push(`${name(target)}护盾吸收 ${blocked} 点`)
  }
  return [...lines, ...frame.events].map(line => `${frame.time}秒 · ${line}`)
}

function logLines({ frames, result }: Battle): string[] {
  const lines: string[] = []
  for (const frame of frames) {
    for (const line of detail(frame)) lines.push(line)
  }
  lines.push(`${frames[frames.length - 1].time}秒 · ${result}`)
  return lines
}

export function reportLines(battle: Battle): string[] {
  return ['队员伤害排行', ...ranking(battle), '战斗日志', ...logLines(battle)]
}

export function showHistory(modal: Modal, reports: Report[], kind: 'log' | 'rank'): void {
  const trials = reports.filter(report => report.stage !== 10).reverse()
  if (!trials.length) return
  const log = kind === 'log'
  const lines: string[] = []
  for (const { stage, battle } of trials) {
    if (lines.length) lines.push('')
    lines.push(`【${stageName(stage)}】${battle.result}`)
    lines.push(...(log ? logLines(battle) : ranking(battle)))
  }
  modal.show(log ? '试炼 · 战斗日志' : '试炼 · 伤害排行', lines, [
    { label: log ? '查看伤害排行' : '查看战斗日志', run: () => showHistory(modal, reports, log ? 'rank' : 'log') },
  ])
}
