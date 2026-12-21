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
  return duel === 'blind' ? '盲战 · 10揭晓' : '擂台 · 10揭晓'
}

function drawEncounter(view: View, progress: Progress, top: number): void {
  const { count, encounterAt, enemyName, duelKind } = progress
  const duel = encounterAt === 10 && count === 9 && duelKind
  const encounter = encounterLabel(progress)
  const labelCenter = view.width - 45
  const artLeft = view.width - 124
  const labelWidth = Math.min(82, Math.max(34, encounter.length * 13))
  if (duel) {
    view.panel(artLeft, top + 2, 38, 38, '#fff5d3', 10)
    view.text('?', artLeft + 19, top + 21, 22, '#a66d35')
  } else {
    drawBoss(view.ctx, enemyName, artLeft, top + 21, 38)
  }
  view.text(encounter, labelCenter, top + 20, 13, accent, 82)
  view.ctx.save()
  view.ctx.fillStyle = accent
  view.ctx.fillRect(labelCenter - labelWidth / 2, top + 31, labelWidth, 2)
  view.ctx.restore()
  view.hit(artLeft, top, view.width - artLeft - 4, 44, progress.inspect)
}

export function drawProgress(view: View, progress: Progress, top: number, height: number): void {
  const { width } = view
  const { count, total, tools } = progress
  const remainingCount = Math.max(0, total - count)
  const teamCount = progress.teamCount ?? count
  view.panel(8, top, width - 16, height - 4, '#fff6dc', 16)
  view.panel(16, top + 8, 80, 28, '#ffe090', 11)
  view.text(`第 ${count + 1}/${total} 只`, 56, top + 22, 14)
  view.text(`余${remainingCount} · 上场${teamCount}人`, 56, top + 40, 10, '#704631', 76)
  view.hit(15, top, 82, 44, progress.explain)
  drawEncounter(view, progress, top)
  const stride = (width - 32) / total
  for (let index = 0; index < total; index++) {
    const fill = index < count ? '#83ce71' : index === count ? '#ffbe22' : '#f1dfbb'
    const size = index === count ? 10 : 6
    view.panel(18 + stride * index, top + 53 - size / 2, stride - 5, size, fill, 4)
  }
  const middle = top + (height + 46) / 2
  tools?.(middle)
  const toolLeft = tools ? draftToolLeft(width) : width
  const left = tools ? (16 + toolLeft - 8) / 2 : width / 2
  const leftWidth = tools ? toolLeft - 24 : width - 22
  if (progress.firstTutorial) {
    view.text('点队员融合', left, middle - 8, 13, undefined, leftWidth)
    view.text('入队＝新成员', left, middle + 10, 11, '#704631', leftWidth)
  } else {
    view.text('点队员融合', left, middle, 15, undefined, leftWidth)
    const next = progress.overflow ? '上滑查看队尾' : `还需 ${remainingCount} 只开战`
    view.text(next, left, middle + 19, 11, '#704631', leftWidth)
  }
}
