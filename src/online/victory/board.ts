import { adPreview } from '../../ads/preview.js'
import type { Modal, ModalRow } from '../../ui/modal.js'
import { reportLines } from '../../ui/battle/reports.js'
import { caption, controls, lineup, portrait } from './lineup.js'
import type { VictoryBoard, VictoryEntry, VictoryResult } from './protocol.js'

export type Tab = 'world' | 'friends'
type BoardActions = {
  invitations?: () => void
  switchTab: (tab: Tab) => void
  turn: (page: number) => void
  inspect: (entry: VictoryEntry) => void
  publish: () => void
  codes: () => void
  refresh: () => void
}

function entryRow(entry: VictoryEntry, rank: number, inspect: () => void): ModalRow {
  const star = entry.team.reduce((best, member) => member.level > best.level ? member : best)
  const relation = entry.mine ? '我' : entry.friend ? '擂友' : `${entry.team.length}只`
  return {
    height: 56,
    draw(view, left, top, width) {
      view.ctx.fillStyle = entry.mine ? '#ffe89c' : '#ffedca'
      view.ctx.fillRect(left, top + 2, width, 52)
      const medal = ['#ffcf42', '#d2e3ed', '#efa36b'][rank - 1]
      if (medal) view.panel(left + 3, top + 14, 28, 28, medal, 14)
      view.text(String(rank), left + 17, top + 28, 16)
      portrait(view, star, left + 58, top + 28, 42)
      view.text(entry.code, left + 143, top + 18, 16, undefined, 120)
      view.text(`${relation} · 守擂 ${entry.defenses} 次`, left + 143, top + 39, 14, '#805027', 120)
      view.button('看队伍', left + width - 84, top + 6, 82, 44, inspect, '#ffe29a')
      view.hit(left, top + 2, width - 86, 52, inspect)
    },
  }
}

function navigation(page: number, pages: number, actions: BoardActions): ModalRow {
  return {
    height: 52,
    draw(view, left, top, width) {
      const right = left + width - 86
      if (page > 0) view.button('上一页', left, top + 4, 86, 44, () => actions.turn(page - 1), '#ffedca')
      if (page + 1 < pages) view.button('下一页', right, top + 4, 86, 44, () => actions.turn(page + 1), '#ffedca')
      view.button(`刷新 ${page + 1}/${pages}`, left + 94, top + 4, width - 188, 44, actions.refresh, '#ffedca')
    },
  }
}

export function boardRows(board: VictoryBoard, tab: Tab, index: number, actions: BoardActions): ModalRow[] {
  const friends = tab === 'friends'
  const entries = board[tab]
  const pages = Math.max(1, Math.ceil(entries.length / 3))
  const page = Math.min(index, pages - 1)
  const start = page * 3
  const { invitations } = actions
  const rows: ModalRow[] = [
    {
      height: 52,
      draw(view, left, top, width) {
        const span = (width - (invitations ? 112 : 8)) / 2
        view.button('世界榜', left, top + 4, span, 44, () => actions.switchTab('world'), friends ? '#ffedca' : '#ffcf42')
        view.button('擂友榜', left + span + 8, top + 4, span, 44, () => actions.switchTab('friends'), friends ? '#ffcf42' : '#ffedca')
        if (invitations) view.button('好友约战', left + width - 96, top + 4, 96, 44, invitations, '#aee8bd')
      },
    },
    caption('擂友在游戏内添加，不是微信好友榜'),
    caption(`两榜每日共用 1 次免费 · 剩余 ${board.remaining} 次`, '#216240'),
  ]
  entries.slice(start, start + 3).forEach((entry, offset) => {
    rows.push(entryRow(entry, start + offset + 1, () => actions.inspect(entry)))
  })
  if (!entries.length) {
    rows.push(caption(friends ? '还没有擂友在守擂' : '暂时无人守擂'))
    rows.push(caption(friends ? '从世界榜看队伍，或用好友码添加' : '发布通关队伍，等其他玩家来挑战'))
  }
  rows.push(navigation(page, pages, actions))
  const mine = board.mine
  rows.push(controls(
    mine ? { label: '我的擂台', run: () => actions.inspect(mine) } : { label: '上榜守擂', run: actions.publish },
    { label: '擂友码添加', run: actions.codes },
  ))
  return rows
}

type Selection = { source?: string; back: () => void; add: () => void; publish: () => void; fight: () => void }

export function canPreviewBonus(board: VictoryBoard): boolean {
  return adPreview && board.testEnabled
}

export function inspectTeam(modal: Modal, board: VictoryBoard, entry: VictoryEntry, actions: Selection): void {
  const rows = [caption(`${entry.team.length} 只 · 守擂 ${entry.defenses} 次`), lineup(entry.team)]
  const back = { label: '返回榜单', run: actions.back }
  if (entry.mine) {
    rows.push(controls({ label: '发布通关队伍', run: actions.publish }, back))
  } else {
    const label = !actions.source || board.remaining > 0 ? '直接挑战' : canPreviewBonus(board) ? '模拟解锁' : '次数已用完'
    const source = actions.source ? `出战：${actions.source}` : '通关普通冒险后可出战'
    rows.push(caption(`${source} · 剩余 ${board.remaining} 次`, '#216240'))
    if (!entry.friend) rows.push(controls({ label: '加游戏内擂友', run: actions.add }, back))
    rows.push(controls({ label, run: actions.fight }, entry.friend ? back : undefined))
  }
  modal.showRows(entry.mine ? '我的守擂队伍' : `擂主 ${entry.code}`, rows)
}

export function showResult(modal: Modal, result: VictoryResult, refresh: () => void): void {
  const { battle, team, opponent, defenses, remaining } = result
  const last = battle.frames[battle.frames.length - 1]
  const summary: ModalRow = {
    height: 114,
    draw(view, left, top, width) {
      const middle = left + width / 2
      view.text('对', middle, top + 48, 18)
      for (const side of ['ally', 'enemy'] as const) {
        const mine = side === 'ally'
        const members = mine ? team : opponent
        const center = middle + (mine ? -82 : 82)
        const living = last.units.filter(unit => unit.side === side && unit.hp > 0)
        const health = living.reduce((total, unit) => total + unit.hp, 0)
        view.panel(center - 64, top + 3, 128, 104, mine ? '#dcf4be' : '#ffdcc0')
        view.text(mine ? '我方' : '守擂方', center, top + 18, 15)
        members.forEach((member, index) => {
          const row = Math.floor(index / 5)
          const count = Math.min(5, members.length - row * 5)
          const pitch = Math.min(members.length > 5 ? 23 : 42, 116 / count)
          const horizontal = center + (index % 5 - (count - 1) / 2) * pitch
          portrait(view, member, horizontal, top + (members.length > 5 ? 42 + row * 24 : 54), pitch)
        })
        view.text(`剩余生命 ${health}`, center, top + 92, 14)
      }
    },
  }
  const report = () => modal.show('挑战战报', reportLines(battle), [
    { label: '返回战果', run: () => showResult(modal, result, refresh) },
  ])
  modal.showRows(`挑战结果 · ${battle.result}`, [
    summary, caption(`对战 ${last.time} 秒 · 对方守擂 ${defenses} 次`),
    caption(battle.fact), caption(`今日两榜剩余 ${remaining} 次`, '#216240'),
    controls({ label: '返回榜单', run: refresh }, { label: '查看战报', run: report }),
  ])
}
