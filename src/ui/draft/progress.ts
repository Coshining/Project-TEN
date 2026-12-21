import { drawBoss } from '../../art/enemies.js'
import type { View } from '../kit.js'

const accent = '#a4391d'

export type Progress = {
  count: number
  teamCount?: number
  total: number
  encounterAt: number
  enemyName: string
  duelKind?: 'blind' | 'arena'
  overflow?: boolean
  firstTutorial?: boolean
  explain: () => void
  inspect: () => void
  tools?: (middle: number) => void
}

export function draftToolLeft(width: number): number {
  return Math.max(116, width - 210)
}

function encounterLabel(progress: Progress): string {
  const duel = progress.encounterAt === 10 && progress.count === 9 && progress.duelKind
  if (!duel) return progress.enemyName
  return duel === 'blind' ? '盲战 · 第10只揭晓' : '擂台 · 第10只揭晓'
}

function drawEncounter(view: View, progress: Progress, top: number): void {
  const { count, encounterAt, enemyName, duelKind } = progress
  const duel = encounterAt === 10 && count === 9 && duelKind
  const encounter = encounterLabel(progress)
  const center = view.width - 50
  const nameWidth = encounter.length * 16
  if (duel) {
    view.panel(center - 61, top + 2, 38, 38, '#fff5d3', 10)
    view.text('?', center - 42, top + 21, 22, '#a66d35')
  } else {
    drawBoss(view.ctx, enemyName, center - 61, top + 21, 38)
  }
  view.text(encounter, center + 8, top + 20, 13, accent, 102)
  view.ctx.save()
  view.ctx.fillStyle = accent
  view.ctx.fillRect(center + 8 - Math.min(nameWidth, 100) / 2, top + 31, Math.min(nameWidth, 100), 2)
  view.ctx.restore()
  view.hit(center - 61, top, 112, 44, progress.inspect)
}

export function drawProgress(view: View, progress: Progress, top: number, height: number): void {
  const { width } = view
  const { count, total, tools } = progress
  const remaining = `还需分配 ${Math.max(0, total - count)} 只`
  view.panel(8, top, width - 16, height - 4, '#fff6dc', 16)
  view.panel(16, top + 8, 80, 28, '#ffe090', 11)
  view.text(`第 ${count + 1}/${total} 只`, 56, top + 22, 14)
  view.hit(15, top, 82, 44, progress.explain)
  const statusLeft = 104
  const encounterArtLeft = width - 111
  const statusWidth = Math.max(72, encounterArtLeft - statusLeft - 8)
  view.text(remaining, statusLeft + statusWidth / 2, top + 15, 12, '#704631', statusWidth)
  view.text(`已上场 ${progress.teamCount ?? count} 人`, statusLeft + statusWidth / 2, top + 33, 12, '#704631', statusWidth)
  drawEncounter(view, progress, top)
  const stride = (width - 32) / total
  for (let index = 0; index < total; index++) {
    const fill = index < count ? '#83ce71' : index === count ? '#ffbe22' : '#f1dfbb'
    const size = index === count ? 10 : 6
    view.panel(18 + stride * index, top + 45 - size / 2, stride - 5, size, fill, 4)
  }
  const middle = top + (height + 46) / 2
  tools?.(middle)
  const toolLeft = tools ? draftToolLeft(width) : width
  const left = tools ? (16 + toolLeft - 8) / 2 : width / 2
  const leftWidth = tools ? toolLeft - 24 : width - 22
  view.text(progress.firstTutorial ? '点队员＝融合 · 加入队伍＝新成员'
    : '点队员融合',
  left, middle, progress.firstTutorial ? 14 : 15, undefined, leftWidth)
  const next = progress.overflow ? '上滑查看队尾' : `还需分配 ${Math.max(0, progress.total - progress.count)} 只开战`
  view.text(next, left, middle + 19, 12, '#704631', leftWidth)
}
