import { drawCreature } from '../../art/index.js'
import type { Battle } from '../../combat/index.js'
import type { Member } from '../../game/model.js'
import type { View } from '../kit.js'

export { drawResultBanner } from './celebration.js'

const results: Record<Battle['result'], string> = {
  胜利: '挑战成功！', 失败: '挑战失败', 平局: '平局', 未通关: '未通关',
}

function portrait(view: View, member: Member, center: number, middle: number, size: number): void {
  drawCreature(view.ctx, member.kind, center, middle, size, Object.keys(member.traits), member.form)
}

export function drawTeam(view: View, team: Member[], top: number, bottom: number): void {
  const rows = Math.ceil(team.length / 5)
  const columns = Math.min(5, team.length)
  const stride = Math.min(136, (view.width - 20) / columns)
  const height = Math.min(142, (bottom - top) / rows)
  const start = (top + bottom - rows * height) / 2
  const size = Math.min(stride - 4, height - 20)
  team.forEach((member, index) => {
    const row = Math.floor(index / 5)
    const count = Math.min(5, team.length - 5 * row)
    const center = view.width / 2 + (index % 5 - (count - 1) / 2) * stride
    const middle = start + (row + 0.5) * height
    portrait(view, member, center, middle - 10, size)
    const label = `${member.kind}#${member.id} ${member.level}级`
    const width = Math.min(102, stride - 4)
    const caption = middle + size / 2
    view.panel(center - width / 2, caption - 9, width, 18, '#fff6dc', 9)
    view.text(label, center, caption, columns === 5 ? 12 : 14, undefined, width - 6)
  })
}

export function drawSummary(view: View, team: Member[], battle: Battle, top: number, bottom: number): void {
  const star = team.find(member => member.id === battle.star)
  const height = Math.min(148, (bottom - top) * (team.length > 5 ? 0.45 : 0.56))
  const size = Math.min(106, height * 0.76)
  const center = (view.width + size) / 2
  const width = view.width - size - 54
  const success = battle.result === '胜利'
  view.panel(12, top, view.width - 24, height, '#fff6dc', 22)
  if (star) {
    const name = star.form ?? star.kind
    portrait(view, star, 24 + size / 2, top + height / 2, size)
    view.text(`代表 · ${name}#${star.id} ${star.level}级`, center, top + height * 0.52, 16, undefined, width)
  }
  view.text(results[battle.result], center, top + height * 0.23, Math.min(29, height * 0.27),
    success ? '#287347' : '#a54224', width)
  view.text(battle.fact, center, top + height * 0.78, 15, '#80451d', width)
  drawTeam(view, team, top + height + 4, bottom)
}
