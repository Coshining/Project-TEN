import type { View } from '../../ui/kit.js'
import type { Modal, ModalRow } from '../../ui/modal.js'
import { call } from '../client.js'
import { dailyLineup } from '../daily/lineup.js'
import { dailyTeamRows } from '../daily/team.js'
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
  const step = (width - 64 + gap) / segments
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

function scoreRow(modal: Modal, date: string, entry: Standing, tied: boolean, outside = false): ModalRow {
  const personal = outside || entry.mine
  const { team } = entry
  const percent = remainingLife(entry)
  const select = team?.length ? () => {
    modal.showRows(`${date} · 第${entry.rank}名阵容`, [
      notice(scoreLine(entry)), notice('按通关时的前后排顺序展示'), ...dailyTeamRows(team),
    ], { actions: [{ label: '返回榜单', run: modal.bookmark() }] })
  } : undefined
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
      view.text(select ? '看阵容 ›' : '未留阵容', left + width - 39, top + 41, 13, select ? '#246348' : muted, 58)
      if (select) view.hit(left, top, width, 60, select)
    },
  }
}

function notice(text: string | (() => string)): ModalRow {
  return {
    height: 38,
    draw(view, left, top, width) {
      view.text(typeof text === 'string' ? text : text(), left + width / 2, top + 19, 15, muted, width)
    },
  }
}

function sameScore(entry: Standing, best: Standing): boolean {
  return entry.seconds === best.seconds && entry.hp === best.hp && entry.maxHp === best.maxHp
}

function standingRows(modal: Modal, { date, leaders, best }: DailyBoard): ModalRow[] {
  const rows: ModalRow[] = []
  const mine = leaders.find(entry => entry.mine)
  const outside = best && (!mine || !sameScore(mine, best)) ? best : null
  if (outside) {
    rows.push(scoreRow(modal, date, outside, leaders.some(entry => entry.rank === outside.rank), true))
  } else if (!mine) {
    rows.push(notice('尚无个人通关记录'))
  }
  if (!leaders.length) rows.push(notice('尚无人通关'))
  leaders.forEach((entry, index) => {
    const tied = entry.rank === leaders[index - 1]?.rank || entry.rank === leaders[index + 1]?.rank ||
      entry.rank === outside?.rank
    const row = entry === mine && !outside && !entry.team?.length && best?.team?.length
      ? { ...entry, team: best.team } : entry
    rows.push(scoreRow(modal, date, row, tied))
  })
  return rows
}

async function ranking({ date, version }: Pick<DailyBoard, 'date' | 'version'>): Promise<DailyBoard | undefined> {
  try {
    const board = await call<'ranking'>({ action: 'ranking', date })
    return board.date === date && board.version === version && Array.isArray(board.leaders) ? board : undefined
  } catch {
    return undefined
  }
}

export function showStandings(modal: Modal, board: DailyBoard, updated?: (latest: DailyBoard) => void): void {
  const title = `${board.date} 榜单`
  let pending = true
  modal.showRows(title, standingRows(modal, board), {
    fixedRows: [notice(() => pending && active() ? '正在更新榜单…' : '榜单未更新，显示上次结果')],
  })
  const active = modal.currentPage()
  void ranking(board).then(latest => {
    if (!active()) return
    pending = false
    if (!latest) return
    updated?.(latest)
    modal.showRows(title, standingRows(modal, latest))
  })
}

export function showDaily(modal: Modal, config: DailyConfig, start: () => void): void {
  const lineupRow = dailyLineup(config)
  const fixed: ModalRow[] = [
    {
      height: 202,
      draw(view, left, top, width) {
        lineupRow(view, left, top, width)
        view.text('北京零点换题 · 按开局日计分', left + width / 2, top + 190, 13, muted, width)
      },
    },
  ]
  function render(board?: DailyBoard, failed = false): void {
    const rows = [notice('今日榜单')]
    if (board) {
      rows.push(...standingRows(modal, board))
    } else {
      rows.push(notice(failed ? '榜单暂不可用，仍可挑战' : '榜单加载中，可以先开局'))
    }
    modal.showRows(`每日挑战 · ${config.date}`, rows, {
      actions: [
        { label: '一起挑战', run: start },
        ...(failed ? [{ label: '重试榜单', run: load }] : []),
      ],
      fixedRows: fixed,
    })
  }
  function load(): void {
    render()
    const active = modal.currentPage()
    void ranking(config).then(board => {
      if (active()) render(board, !board)
    })
  }
  load()
}
