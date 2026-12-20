import { drawBoss } from '../../art/enemies.js'
import type { View } from '../kit.js'

const accent = '#a4391d'

export type Progress = {
  count: number
  total: number
  encounterAt: number
  enemyName: string
  explain: () => void
  inspect: () => void
  tools?: (middle: number) => void
}

function drawEncounter(view: View, progress: Progress, top: number): void {
  const { count, encounterAt, enemyName } = progress
  const remaining = encounterAt - count - 1
  const timing = remaining ? `本只分配后还剩 ${remaining} 只` : '本只分配后'
  const center = view.width - 50
  const nameWidth = enemyName.length * 16
  view.text(timing, 162, top + 21, 13, '#704631', 124)
  drawBoss(view.ctx, enemyName, center - 61, top + 21, 38)
  view.text(enemyName, center, top + 20, 16, accent)
  view.ctx.save()
  view.ctx.fillStyle = accent
  view.ctx.fillRect(center - nameWidth / 2, top + 31, nameWidth, 2)
  view.ctx.restore()
  view.hit(center - nameWidth / 2, top, nameWidth, 44, progress.inspect)
}

export function drawProgress(view: View, progress: Progress, top: number, height: number): void {
  const { width } = view
  const { count, total, tools } = progress
  view.panel(8, top, width - 16, height - 4, '#fff6dc', 16)
  view.panel(16, top + 8, 80, 28, '#ffe090', 11)
  view.text(`第 ${count + 1}/${total} 只`, 56, top + 22, 14)
  view.hit(15, top, 82, 44, progress.explain)
  drawEncounter(view, progress, top)
  const stride = (width - 32) / total
  for (let index = 0; index < total; index++) {
    const fill = index < count ? '#83ce71' : index === count ? '#ffbe22' : '#f1dfbb'
    const size = index === count ? 10 : 6
    view.panel(18 + stride * index, top + 45 - size / 2, stride - 5, size, fill, 4)
  }
  const middle = top + (height + 46) / 2
  tools?.(middle)
  view.text('点队员融合', tools ? 106 : width / 2, middle, 18)
}
