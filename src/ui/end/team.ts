import { frame, ink, sparkle } from '../../art/brush.js'
import { drawCreature } from '../../art/index.js'
import type { Battle } from '../../combat/index.js'
import type { Member } from '../../game/model.js'
import type { View } from '../kit.js'
import { review, type Review } from './advice.js'
import { drawResultBanner } from './celebration.js'

export { drawResultBanner }

const results: Record<Battle['result'], string> = {
  胜利: '战斗胜利', 失败: '再战一回！', 平局: '平局', 未通关: '挑战超时',
}

function portrait(view: View, member: Member, center: number, middle: number, size: number): void {
  drawCreature(view.ctx, member.kind, center, middle, size, Object.keys(member.traits), member.form)
}

export function drawTeam(view: View, team: Member[], top: number, bottom: number): void {
  if (!team.length || bottom <= top) return
  const roomy = bottom - top >= 198 && team.length >= 4
  const rows = Math.max(roomy ? 2 : 1, Math.ceil(team.length / 5))
  const columns = Math.ceil(team.length / rows)
  const stride = Math.min(152, (view.width - 20) / columns)
  const height = Math.min(168, stride + 36, (bottom - top) / rows)
  const start = (top + bottom - rows * height) / 2
  const labelHeight = Math.min(columns === 5 ? 18 : 21, height * 0.32)
  const size = Math.max(0, Math.min(stride - 5, height - labelHeight - 6))
  team.forEach((member, index) => {
    const row = Math.floor(index / columns)
    const count = Math.min(columns, team.length - columns * row)
    const center = view.width / 2 + (index % columns - (count - 1) / 2) * stride
    const middle = start + (row + 0.5) * height
    portrait(view, member, center, middle - labelHeight / 2, size)
    const label = `${member.kind}#${member.id} ${member.level}级`
    const width = Math.min(104, stride - 5)
    const caption = middle + size / 2
    view.panel(center - width / 2, caption - labelHeight / 2, width, labelHeight, '#fff6dc', 9)
    view.text(label, center, caption, labelHeight * 0.68, ink, width - 6)
  })
}

function spotlight(view: View, star: Member | undefined, battle: Battle, top: number, height: number): void {
  const success = battle.result === '胜利'
  const middle = top + height / 2
  const size = star ? Math.min(108, height * 0.82) : 0
  const avatar = 24 + size / 2
  const center = (view.width + size + 8) / 2
  const width = view.width - size - 54
  if (!star) {
    view.text(battle.fact, view.width / 2, middle, 15, ink, view.width - 48)
    return
  }
  frame(view.ctx, pen => {
    pen.oval(success ? '#ffcf42' : '#bbdbc1', avatar, middle, size * 0.54)
    pen.oval(success ? '#fff1aa' : '#e3f1cd', avatar, middle, size * 0.48)
    if (success) {
      sparkle(pen, avatar - size * 0.46, middle - size * 0.31, 0.78)
      sparkle(pen, avatar + size * 0.46, middle + size * 0.33, 0.64)
    }
  })
  portrait(view, star, avatar, middle, size)
  const name = `代表 · ${star.form ?? star.kind}#${star.id} ${star.level}级`
  const offset = Math.min(17, height * 0.18)
  view.text(name, center, middle - offset, Math.min(19, height * 0.28), ink, width)
  view.text(battle.fact, center, middle + offset, Math.min(16, height * 0.25), '#80451d', width)
}

function debrief(view: View, details: Review, top: number, height: number): void {
  const { ctx, width } = view
  const center = width / 2
  const left = 32
  const track = width - 2 * left
  const font = Math.min(16, height * 0.24)
  const { status, remaining, suggestion } = details
  view.text(status, center, top + height * 0.18, font, '#843d2d', width - 44)
  const middle = top + height * 0.46
  frame(ctx, pen => {
    if (remaining === undefined) {
      pen.line('#d3b88a', 1.5, [left,middle], [width - left,middle])
      return
    }
    pen.line(ink, 9, [left,middle], [width - left,middle])
    pen.line('#e6d6ba', 6, [left,middle], [width - left,middle])
    ctx.fillStyle = '#db5540'
    ctx.fillRect(left, middle - 3, track * remaining, 6)
  })
  view.text(suggestion, center, top + height * 0.74, font, '#24603d', width - 44)
}

export function drawSummary(
  view: View, team: Member[], battle: Battle, top: number, bottom: number, time: number,
): void {
  const height = bottom - top
  if (height <= 0) return
  const won = battle.result === '平局' ? null : battle.result === '胜利'
  const crowded = team.length > 5
  const compact = height < 440
  const banner = won ? Math.min(compact ? 126 : 210, height * (crowded ? 0.34 : 0.42))
    : Math.min(compact ? 68 : 116, height * (crowded ? 0.19 : 0.24))
  const cardTop = top + banner + 2
  const cardHeight = won ? Math.min(compact ? 74 : 138, height * (crowded ? 0.21 : 0.27))
    : Math.min(compact ? 132 : 192, height * (crowded ? 0.37 : 0.43))
  const starHeight = won ? cardHeight : cardHeight * 0.52
  const star = team.find(member => member.id === battle.star)
  const details = won ? undefined : review(team, battle)
  const title = details?.closeLoss ? '就差一点！' : results[battle.result]
  drawResultBanner(view, title, won, top, top + banner, time)
  view.panel(12, cardTop, view.width - 24, cardHeight, won ? '#fff4cc' : '#fff8e4', 22)
  spotlight(view, star, battle, cardTop, starHeight)
  if (details) debrief(view, details, cardTop + starHeight, cardHeight - starHeight)
  drawTeam(view, team, cardTop + cardHeight + 5, bottom - 2)
}
