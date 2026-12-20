import type { Modal, ModalRow } from '../../ui/modal.js'
import { reportLines } from '../../ui/battle/reports.js'
import { caption, controls, lineup, playerTitle, portrait } from './lineup.js'
import type { VictoryBoard, VictoryEntry, VictoryResult } from './protocol.js'

export type Tab = 'world' | 'wechat' | 'friends'
const tabs: Tab[] = ['world', 'wechat', 'friends']
export const tabNames: Record<Tab, string> = { world: '世界榜', wechat: '微信好友', friends: '擂友' }
const hints: Record<Tab, string> = {
  world: '普通冒险通关自动上榜，不公开微信身份',
  wechat: '仅显示正在守擂的微信同玩互动好友',
  friends: '擂友在游戏内添加，不是微信好友榜',
}
const empty: Record<Tab, string> = {
  world: '暂时没有擂主，通关普通冒险来守擂吧',
  wechat: '暂时没有微信同玩互动好友在守擂',
  friends: '暂无擂友守擂，可从世界榜或用擂友码添加',
}
type BoardActions = {
  invitations?: () => void
  switchTab: (tab: Tab) => void
  turn: (page: number) => void
  inspect: (entry: VictoryEntry) => void
  publish?: () => void
  codes: () => void
  refresh: () => void
}

function entryRow(entry: VictoryEntry, rank: number, tab: Tab, inspect: () => void): ModalRow {
  const star = entry.team.reduce((best, member) => member.level > best.level ? member : best)
  const title = playerTitle(entry.code)
  const relation = entry.mine ? '我' : tab === 'wechat' ? '同玩' : entry.friend ? '擂友' : `${entry.team.length}只`
  return {
    height: 56,
    draw(view, left, top, width) {
      view.ctx.fillStyle = entry.mine ? '#ffe89c' : '#ffedca'
      view.ctx.fillRect(left, top + 2, width, 52)
      const medal = ['#ffcf42', '#d2e3ed', '#efa36b'][rank - 1]
      if (medal) view.panel(left + 3, top + 14, 28, 28, medal, 14)
      view.text(String(rank), left + 17, top + 28, 16)
      portrait(view, star, left + 58, top + 28, 42)
      view.text(`${title} · ${relation}`, left + 143, top + 12, 15, undefined, 120)
      view.text(`擂友码 ${entry.code}`, left + 143, top + 29, 13, '#805027', 120)
      view.text(`守擂 ${entry.defenses} 次`, left + 143, top + 45, 13, '#216240', 120)
      view.button('看队伍', left + width - 84, top + 6, 82, 44, inspect, '#ffe29a')
      view.hit(left, top + 2, width - 86, 52, inspect)
    },
  }
}

function navigation(page: number, pages: number, actions: BoardActions): ModalRow[] {
  return [{
    height: 52,
    draw(view, left, top, width) {
      if (page > 0) view.button('上一页', left, top + 4, 86, 44, () => actions.turn(page - 1), '#ffedca')
      if (page + 1 < pages) view.button('下一页', left + width - 86, top + 4, 86, 44,
        () => actions.turn(page + 1), '#ffedca')
      view.text(`${page + 1} / ${pages}`, left + width / 2, top + 26, 15, '#805027', 80)
    },
  }, {
    height: 52,
    draw(view, left, top, width) {
      view.button('更新榜单', left + 48, top + 4, width - 96, 44, actions.refresh, '#ffedca')
    },
  }]
}

type BoardPage = { tab: Tab; index: number; entries: VictoryEntry[]; error?: string; settings?: () => void }

export function boardRows(board: VictoryBoard, state: BoardPage, actions: BoardActions): ModalRow[] {
  const { tab, index, entries, error, settings } = state
  const perPage = 2
  const pages = Math.max(1, Math.ceil(entries.length / perPage))
  const page = Math.min(index, pages - 1)
  const start = page * perPage
  const { invitations } = actions
  const rows: ModalRow[] = [
    {
      height: 52,
      draw(view, left, top, width) {
        const span = (width - 16) / tabs.length
        tabs.forEach((key, position) => {
          view.button(tabNames[key], left + position * (span + 8), top + 4, span, 44,
            () => actions.switchTab(key), key === tab ? '#ffcf42' : '#ffedca')
        })
      },
    },
    caption(hints[tab]),
    caption(board.unlimited === true ? '挑战不限次数' : `今日各榜共剩 ${board.remaining} 次`, '#216240'),
  ]
  entries.slice(start, start + perPage).forEach((entry, offset) => {
    rows.push(entryRow(entry, start + offset + 1, tab, () => actions.inspect(entry)))
  })
  if (error) {
    for (const line of error.match(/.{1,18}/gu) ?? []) rows.push(caption(line, '#9a3319'))
    if (settings) rows.push(controls({ label: '设置', run: settings }))
  } else if (!entries.length) {
    rows.push(caption(empty[tab]))
  }
  rows.push(...navigation(page, pages, actions))
  const mine = board.mine
  const buttons = [{ label: '擂友码', run: actions.codes, color: '#ffe6ad' }]
  if (mine) buttons.push({ label: '我的擂台', run: () => actions.inspect(mine), color: '#ffcf42' })
  else if (actions.publish) buttons.push({ label: '补发上榜', run: actions.publish, color: '#ffcf42' })
  if (invitations) buttons.push({ label: '好友约战', run: invitations, color: '#aee8bd' })
  rows.push({
    height: 52,
    draw(view, left, top, width) {
      const span = (width + 8) / buttons.length - 8
      buttons.forEach(({ label, run, color }, index) => {
        view.button(label, left + index * (span + 8), top + 4, span, 44, run, color)
      })
    },
  })
  return rows
}

type Selection = { source?: string; back: () => void; add: () => void; fight: () => void }

export function canFight(board: VictoryBoard): boolean {
  return board.unlimited === true || board.remaining > 0
}

export function inspectTeam(modal: Modal, board: VictoryBoard, entry: VictoryEntry, actions: Selection): void {
  const mine = entry.mine || entry.code === board.myCode
  const rows = [caption(`擂友码 ${entry.code} · ${entry.team.length} 只 · 守擂 ${entry.defenses} 次`), lineup(entry.team)]
  const back = { label: '返回榜单', run: actions.back }
  if (mine) {
    rows.push(caption('普通冒险通关自动上榜，不公开微信身份'), controls(back))
  } else {
    const label = !actions.source ? '如何出战' : canFight(board) ? '直接挑战' : '查看次数'
    const source = actions.source ? `出战：${actions.source}` : '通关普通冒险后可出战'
    const quota = board.unlimited === true ? '不限次数' : `剩余 ${board.remaining} 次`
    rows.push(caption(`${source} · ${quota}`, '#216240'))
    if (!entry.friend) rows.push(controls({ label: '加游戏内擂友', run: actions.add }, back))
    rows.push(controls({ label, run: actions.fight }, entry.friend ? back : undefined))
  }
  modal.showRows(`${mine ? '我' : '擂主'} · ${playerTitle(entry.code)}`, rows)
}

export function showResult(modal: Modal, result: VictoryResult, refresh: () => void, unlimited = false): void {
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
    { label: '返回战果', run: () => showResult(modal, result, refresh, unlimited) },
  ])
  modal.showRows(`挑战结果 · ${battle.result}`, [
    summary, caption(`对战 ${last.time} 秒 · 对方守擂 ${defenses} 次`),
    caption(battle.fact), caption(unlimited ? '挑战不限次数' : `今日各榜共剩 ${remaining} 次`, '#216240'),
    controls({ label: '返回榜单', run: refresh }, { label: '查看战报', run: report }),
  ])
}
