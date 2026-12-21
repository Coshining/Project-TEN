import { drawBoss, drawCreature } from '../art/index.js'
import type { Battle } from '../combat/types.js'
import { drawDraftView } from '../ui/draft/index.js'
import { draftToolLeft } from '../ui/draft/progress.js'
import { drawResultBanner } from '../ui/end/team.js'
import type { View } from '../ui/kit.js'
import type { Modal } from '../ui/modal.js'
import { lion, total, type Round } from './round.js'

type DraftActions = {
  assign: (target: number) => void
  inspect: () => void
  quit: () => void
}

export function draft(view: View, modal: Modal, round: Round, actions: DraftActions): void {
  const { team, count, extras } = round
  const [current, next] = extras
  if (!current) return
  drawDraftView(view, modal, {
    team, current, next, assign: actions.assign,
    count, total, encounterAt: total, enemyName: lion.name,
    inspect: actions.inspect,
    explain: () => modal.show('十五只狂欢 · 招募进度', [
      `已分配 ${count} 只，队伍有 ${team.length} 名队员。`,
      `第 ${total} 只分配后挑战隐藏首领${lion.name}。`,
      '点怪名看情报，点等级看融合对比。',
      '点队员融合，点「加入队伍」单独上场。',
      '额外五只 · 不计正式成绩与排名；关闭游戏或进程被回收后不保留进度。',
    ]),
    tools: middle => {
      const buttonLeft = view.width - 84
      const messageLeft = draftToolLeft(view.width)
      const messageWidth = buttonLeft - messageLeft - 8
      const messageCenter = messageLeft + messageWidth / 2
      view.text(round.message, messageCenter, middle - 9, 13, '#704631', messageWidth)
      view.text('额外五只 · 不计正式成绩', messageCenter, middle + 9, 12, '#704631', messageWidth)
      view.button('退出狂欢', buttonLeft, middle - 16, 68, 32, actions.quit, '#ffedb9')
    },
  })
}

function resultRoster(view: View, round: Round, top: number, bottom: number): void {
  const { team } = round
  const rows = Math.ceil(team.length / 5)
  const step = Math.min(140, (bottom - top) / rows)
  const pitch = Math.min(130, (view.width - 16) / Math.min(5, team.length))
  const first = (bottom + top - rows * step) / 2
  const size = Math.min(98, pitch - 9, step - 27)
  team.forEach((member, index) => {
    const row = Math.floor(index / 5)
    const columns = Math.min(5, team.length - row * 5)
    const center = view.width / 2 + (index % 5 - (columns - 1) / 2) * pitch
    const middle = first + step * (row + 0.5)
    const left = center - pitch / 2 + 3
    view.panel(left, middle - size / 2 - 11, pitch - 6, size + 22, '#fff8df', 12)
    drawCreature(view.ctx, member.kind, center, middle - 8, size, Object.keys(member.traits), member.form)
    view.panel(left, middle - size / 2 - 11, 23, 16, '#ffdc60', 7)
    view.text(`${member.level}级`, left + 11.5, middle - size / 2 - 3, 11, undefined, 20)
    view.text(member.form ?? member.kind, center, middle + size / 2, 12, '#245a39', pitch - 10)
  })
}

export function settlement(
  view: View, round: Round, battle: Battle, time: number, report: () => void, exit: () => void,
): void {
  const top = view.top + 52
  const { width, bottom } = view
  const rows = Math.ceil(round.team.length / 5)
  const compact = bottom - top < 250 + rows * 76
  const header = compact ? 76 : 94
  const teamBottom = bottom - 90
  const banner = Math.max(90, Math.min(174, teamBottom - top - header - rows * 82))
  const stats = top + banner
  const final = battle.frames[battle.frames.length - 1]!
  const remaining = final.units.find(unit => unit.side === 'enemy')!.hp
  const damage = battle.damages.reduce((sum, entry) => sum + entry.damage, 0)
  const won = battle.result === '平局' ? null : battle.result === '胜利'
  const timeout = battle.result === '未通关'
  const title = timeout ? '狂欢超时' : `狂欢${battle.result}`
  drawResultBanner(view, title, won, top, stats, time)

  const height = header - 28
  const middle = stats + height / 2 + 2
  view.panel(12, stats + 2, width - 24, height, '#fff3d8', 16)
  drawBoss(view.ctx, lion.name, 50, middle, height - 4)
  view.text(`${lion.name} · 剩余生命 ${remaining}`, 210, middle - 10, 15, undefined, 243)
  view.text(`用时 ${final.time} 秒 · 实伤 ${damage}`, 210, middle + 11, 14, '#774121', 243)
  view.text(`十五只最终阵容 · ${round.team.length} 名队员`, width / 2, stats + header - 12, 15)
  resultRoster(view, round, stats + header, teamBottom)
  const advice = timeout ? '看看伤害排行，下次试着强化主攻队员' : '下次试着给前排多融合一次，提升生命'
  view.text(won ? '狂欢不计入正式成绩和排名' : advice, width / 2, bottom - 75, 15, '#48291c', width - 24)
  view.button('查看战报', 16, bottom - 60, 138, 50, report, '#fff3c6')
  view.button('退出狂欢', 166, bottom - 60, width - 182, 50, exit)
}
