import type { View } from '../../ui/kit.js'
import type { Modal, ModalRow } from '../../ui/modal.js'
import type { DailyBoard, Standing } from '../protocol.js'
import { remainingLife } from './labels.js'

const ink = '#48291c'
const muted = '#815535'
const medals = [
  { face: '#ffcf42', rim: '#aa611c' },
  { face: '#e1e7eb', rim: '#697786' },
  { face: '#eda571', rim: '#964c2b' },
]

function drawRank(view: View, center: number, top: number, rank: number, tied: boolean): void {
  const middle = top + (tied ? 21 : 30)
  const medal = medals[rank - 1]
  if (medal) {
    const { ctx } = view
    ctx.save()
    ctx.beginPath()
    ctx.arc(center, middle, 14, 0, Math.PI * 2)
    ctx.fillStyle = medal.face
    ctx.fill()
    ctx.lineWidth = 2
    ctx.strokeStyle = medal.rim
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(center, middle, 11, Math.PI * 1.1, Math.PI * 1.8)
    ctx.strokeStyle = '#fff6dc'
    ctx.stroke()
    ctx.restore()
    view.text(String(rank), center, middle + 1, 18)
  } else {
    view.text(`第 ${rank} 名`, center, middle, 15, ink, 56)
  }
  if (tied) view.text('并列', center, top + 46, 12, muted)
}

function drawLife(ctx: CanvasRenderingContext2D, left: number, top: number, width: number, percent: number): void {
  const segments = 10
  const gap = 2
  const step = (width + gap) / segments
  const color = percent <= 20 ? '#cb5433' : percent <= 50 ? '#df8c21' : '#6a963c'
  ctx.save()
  ctx.fillStyle = ink
  ctx.textAlign = 'right'
  ctx.textBaseline = 'middle'
  ctx.font = 'bold 16px sans-serif'
  ctx.fillText(`${percent.toFixed(2)}%`, left + width, top + 19, width - 58)
  const barTop = top + 35
  for (let index = 0; index < segments; index++) {
    const start = left + index * step
    const fraction = Math.min(1, Math.max(0, percent / 100 * segments - index))
    const fill = (step - gap) * fraction
    ctx.fillStyle = '#e6c99c'
    ctx.fillRect(start, barTop, step - gap, 11)
    if (!fill) continue
    ctx.fillStyle = color
    ctx.fillRect(start, barTop, fill, 11)
    ctx.fillStyle = 'rgba(255,255,220,0.42)'
    ctx.fillRect(start, barTop + 1, fill, 3)
    ctx.fillStyle = 'rgba(72,41,28,0.22)'
    ctx.fillRect(start, barTop + 9, fill, 2)
  }
  ctx.restore()
}

function scoreRow(entry: Standing, tied: boolean, outside = false): ModalRow {
  const personal = outside || entry.mine
  const percent = remainingLife(entry)
  return {
    height: 60,
    draw(view, left, top, width) {
      const { ctx } = view
      ctx.save()
      ctx.fillStyle = personal ? '#ffe59a' : '#fff1cf'
      ctx.fillRect(left, top + 2, width, 56)
      if (personal) {
        ctx.fillStyle = '#cc7919'
        ctx.fillRect(left, top + 2, 4, 56)
        ctx.fillStyle = '#ffcb47'
        ctx.fillRect(left + 72, top + 8, 64, 21)
      }
      ctx.restore()
      drawRank(view, left + 35, top, entry.rank, tied)
      const label = outside ? '我的最佳' : entry.mine ? '我的用时' : '通关用时'
      view.text(label, left + 104, top + 19, 13, personal ? ink : muted)
      view.text(`${entry.seconds} 秒`, left + 104, top + 41, 17, ink, 72)
      view.text('剩余生命', left + 175, top + 19, 13, muted)
      drawLife(ctx, left + 149, top, width - 161, percent)
    },
  }
}

function notice(text: string): ModalRow {
  return {
    height: 38,
    draw(view, left, top, width) {
      view.text(text, left + width / 2, top + 19, 15, muted, width)
    },
  }
}

export function showStandings(modal: Modal, { date, leaders, best }: DailyBoard): void {
  const rows: ModalRow[] = []
  const onBoard = leaders.some(entry => entry.mine)
  const outside = onBoard ? null : best
  if (outside) {
    rows.push(scoreRow(outside, leaders.some(entry => entry.rank === outside.rank), true))
  } else if (!onBoard) {
    rows.push(notice('尚无个人通关记录'))
  }
  if (!leaders.length) rows.push(notice('尚无人通关'))
  leaders.forEach((entry, index) => {
    const tied = entry.rank === leaders[index - 1]?.rank || entry.rank === leaders[index + 1]?.rank ||
      entry.rank === outside?.rank
    rows.push(scoreRow(entry, tied))
  })
  modal.showRows(`${date} 榜单`, rows)
}
