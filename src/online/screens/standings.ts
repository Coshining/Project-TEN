import type { View } from '../../ui/kit.js'
import type { Modal, ModalRow } from '../../ui/modal.js'
import { call } from '../client.js'
import { dailyLineup } from '../daily/lineup.js'
import type { DailyBoard, DailyConfig, Standing } from '../protocol.js'
import { remainingLife, scoreLine } from './labels.js'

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

export function showDaily(modal: Modal, config: DailyConfig, start: () => void): void {
  const lineup = dailyLineup(config)
  const perPage = 3
  let page = 0
  let board: DailyBoard | undefined
  let failed = false
  const draw: ModalRow['draw'] = (view, left, top, width) => {
    lineup(view, left, top, width)
    const center = left + width / 2
    const pages = Math.ceil((board?.leaders.length ?? 0) / perPage)
    const heading = pages > 1 ? `今日榜单  ${page + 1}/${pages}` : '今日榜单'
    view.text(heading, left + 58, top + 194, 16, '#235d40', 116)
    view.text('北京零点换题 · 按开局日计分', left + 207, top + 194, 12, muted, width - 122)
    if (board) {
      const { best, leaders } = board
      const personal = best ? `我的最佳 · 第 ${best.rank} 名 · ${scoreLine(best)}` : '通关后只保留你的最佳成绩'
      view.text(personal, center, top + 217, 14, muted, width)
      if (!leaders.length) view.text('今天的第一名，会是你吗？', center, top + 270, 17, ink, width)
      const offset = page * perPage
      leaders.slice(offset, offset + perPage).forEach((entry, index) => {
        const place = offset + index
        const tied = entry.rank === leaders[place - 1]?.rank || entry.rank === leaders[place + 1]?.rank
        const middle = top + 244 + index * 28
        const medal = medals[entry.rank - 1]
        view.ctx.fillStyle = entry.mine ? '#ffe59a' : '#fff1cf'
        view.ctx.fillRect(left, middle - 12, width, 24)
        view.text(`${tied ? '并列' : ''}第${entry.rank}名`, left + 35, middle, 14, medal?.rim ?? ink, 66)
        if (entry.mine) view.text('我', left + 82, middle, 14, '#235d40')
        view.text(scoreLine(entry), left + 194, middle, 14, ink, width - 98)
      })
    } else {
      view.text(failed ? '榜单暂不可用，仍可挑战' : '榜单加载中，可以先开局', center, top + 249, 16, muted, width)
      if (failed) view.button('重试榜单', center - 57, top + 269, 114, 44, load, '#fff1cf')
    }
    const footer = top + 322
    if (pages > 1) {
      if (page > 0) view.button('上页', left, footer, 62, 46, () => page--, '#ffe6ad')
      if (page + 1 < pages) view.button('下页', left + width - 62, footer, 62, 46, () => page++, '#ffe6ad')
    }
    view.button('一起挑战', center - 79, footer, 158, 46, start)
  }
  modal.showRows(`每日挑战 · ${config.date}`, [{ height: 370, draw }])
  const current = modal.currentPage()
  function load(): void {
    failed = false
    void call<'ranking'>({ action: 'ranking', date: config.date }).then(result => {
      if (!current()) return
      if (result.date !== config.date || result.version !== config.version) {
        failed = true
        return
      }
      board = result
    }).catch(() => {
      if (current()) failed = true
    })
  }
  load()
}
