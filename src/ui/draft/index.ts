import { drawCreature } from '../../art/index.js'
import { rulesV1 } from '../../combat/rules.js'
import type { Species } from '../../game/model.js'
import type { Game } from '../../game/rules.js'
import type { View } from '../kit.js'
import type { Modal } from '../modal.js'
import { drawProgress } from './progress.js'
import { drawRoster } from './roster.js'

export { drawBoxScreen } from './box.js'

const skills: Record<Species, string> = {
  鸡: '孵化 · 阵亡孵出小鸡',
  猪: '生命 · 血厚能扛伤害',
  龟: '护盾 · 优先保护同伴',
  蜂: '攻速 · 快速普通攻击',
  狼: '狂暴 · 友方阵亡加攻',
  兔: '分身 · 开场召出分身',
}

function newcomer(view: View, game: Game, top: number, join: () => void): void {
  const { width, bottom } = view
  const current = game.deck[game.count]
  const next = game.deck[game.count + 1]
  const stats = rulesV1.animals[current]
  const height = bottom - top - 64
  const middle = top + height / 2
  const size = Math.min(height - 6, 74)
  const center = next ? 178 : 204
  const spacing = Math.min(24, (height - 18) / 2.5)
  view.panel(8, top, width - 16, bottom - top - 5, '#fff6dc', 19)
  drawCreature(view.ctx, current, 53, middle, size)
  view.text(`${current} · 1级单独上场`, center, middle - spacing, 16, '#974314')
  view.text(`生命 ${stats.hp}  攻击 ${stats.attack}  间隔 ${stats.interval}秒`, center, middle, 14, undefined, 176)
  view.text(skills[current], center, middle + spacing, 14, '#704631', 170)
  if (next) {
    const right = width - 50
    view.text(`下一只 ${next}`, right, top + 13, 13, '#704631')
    drawCreature(view.ctx, next, right, middle + 11, Math.min(52, height - 24))
  }
  view.button('＋ 加入队伍', 19, bottom - 63, width - 38, 48, join)
}

export function drawDraft(
  view: View, modal: Modal, game: Game, assign: (target: number) => void, history: (kind: 'log' | 'rank') => void,
): void {
  const available = view.bottom - view.top - 50
  const header = 98
  const footer = Math.max(126, Math.min(158, available - header - 258))
  const top = view.top + 50 + header
  const bottom = view.bottom - footer
  drawProgress(view, modal, game, history, header)
  drawRoster(view, modal, { team: game.team, material: game.deck[game.count], assign, top, bottom })
  newcomer(view, game, bottom, () => assign(0))
}
