import { drawBoss, drawCreature } from '../art/index.js'
import { rulesV1 } from '../combat/rules.js'
import type { Battle } from '../combat/types.js'
import { innateNames, preview } from '../game/growth.js'
import type { View } from '../ui/kit.js'
import { lion, total, type Round } from './round.js'

type DraftActions = {
  assign: (target: number) => void
  inspect: () => void
  quit: () => void
}

function roster(view: View, round: Round, top: number, bottom: number, assign?: DraftActions['assign']): void {
  const { team, extras } = round
  const rows = Math.ceil(team.length / 5)
  const step = Math.min(140, (bottom - top) / rows)
  const pitch = Math.min(130, (view.width - 16) / Math.min(5, team.length))
  const first = (bottom + top - rows * step) / 2
  const material = extras[0]
  const size = Math.min(98, pitch - 9, step - 27)
  team.forEach((member, index) => {
    const row = Math.floor(index / 5)
    const columns = Math.min(5, team.length - row * 5)
    const center = view.width / 2 + (index % 5 - (columns - 1) / 2) * pitch
    const middle = first + step * (row + 0.5)
    const left = center - pitch / 2 + 3
    const label = material ? preview(member, material) : member.form ?? member.kind
    const limited = label === '仅加属性'
    view.panel(left, middle - size / 2 - 11, pitch - 6, size + 22, limited ? '#f5e9cf' : '#fff8df', 12)
    drawCreature(view.ctx, member.kind, center, middle - 8, size, Object.keys(member.traits), member.form)
    view.panel(left, middle - size / 2 - 11, 23, 16, '#ffdc60', 7)
    view.text(`${member.level}级`, left + 11.5, middle - size / 2 - 3, 11, undefined, 20)
    view.text(label, center, middle + size / 2, 12, limited ? '#945636' : '#245a39', pitch - 10)
    if (assign) view.hit(left, middle - step / 2, pitch - 6, step, () => assign(member.id))
  })
}

export function draft(view: View, round: Round, actions: DraftActions): void {
  const { width, bottom } = view
  const top = view.top + 52
  const [kind, next] = round.extras
  if (!kind) return
  const stats = rulesV1.animals[kind]
  view.panel(10, top, width - 20, 66, '#fff3ce')
  drawBoss(view.ctx, lion.name, 46, top + 33, 60)
  view.text(`十五只狂欢 · ${round.count + 1}/${total}`, 173, top + 20, 18)
  view.text(`隐藏首领 · ${lion.name}  ›`, 173, top + 45, 15, '#923d22')
  view.hit(10, top, width - 116, 66, actions.inspect)
  view.button('退出', width - 86, top + 10, 64, 46, actions.quit, '#ffe4aa')
  view.text(round.message, width / 2, top + 85, 15, '#4e301e', width - 30)
  const card = bottom - 157
  roster(view, round, top + 102, card - 8, actions.assign)
  view.panel(12, card, width - 24, 86)
  drawCreature(view.ctx, kind, 53, card + 43, 68)
  view.text(`${kind} · ${innateNames[kind]}`, 177, card + 19, 18)
  view.text(`生命 ${stats.hp}   攻击 ${stats.attack} / ${stats.interval}秒`, 177, card + 44, 13, '#79432b', 164)
  view.text('点上方队员融合', 177, card + 66, 14, '#266337')
  view.text(next ? '下一只' : '接下来', width - 54, card + 17, 13)
  if (next) drawCreature(view.ctx, next, width - 54, card + 52, 48)
  else drawBoss(view.ctx, lion.name, width - 54, card + 52, 48)
  view.button('单独加入', 15, bottom - 60, 170, 52, () => actions.assign(0))
  view.text('独立娱乐局', width - 86, bottom - 44, 15)
  view.text('不影响十只成绩', width - 86, bottom - 23, 13)
}

export function settlement(view: View, round: Round, battle: Battle, report: () => void, exit: () => void): void {
  const top = view.top + 52
  const { width, bottom } = view
  const final = battle.frames[battle.frames.length - 1]!
  const remaining = final.units.find(unit => unit.side === 'enemy')!.hp
  const damage = battle.damages.reduce((sum, entry) => sum + entry.damage, 0)
  const cleared = battle.result === '胜利'
  view.panel(12, top, width - 24, 106, cleared ? '#fff1aa' : '#fff3d8')
  drawBoss(view.ctx, lion.name, 66, top + 53, 89)
  view.text(`狂欢${battle.result}`, 226, top + 23, 22, cleared ? '#9b4119' : '#66362a')
  view.text(`${lion.name}  剩余生命 ${remaining}`, 226, top + 53, 15)
  view.text(`用时 ${final.time} 秒 · 实伤 ${damage}`, 226, top + 80, 15)
  view.text(`十五只最终阵容 · ${round.team.length} 名队员`, width / 2, top + 126, 16)
  roster(view, round, top + 144, bottom - 105)
  view.text('本局仅供娱乐，不改变正式成绩和排名', width / 2, bottom - 84, 14)
  view.button('查看战报', 16, bottom - 60, 138, 50, report, '#fff3c6')
  view.button('退出狂欢', 166, bottom - 60, width - 182, 50, exit)
}
