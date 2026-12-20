import { drawCreature } from '../../art/index.js'
import { rulesV1 } from '../../combat/rules.js'
import { innateNames } from '../../game/growth.js'
import type { Species } from '../../game/model.js'
import type { Game } from '../../game/rules.js'
import type { View } from '../kit.js'
import type { Modal } from '../modal.js'
import { drawProgress } from './progress.js'
import { drawRoster } from './roster.js'

export { drawBoxScreen } from './box.js'

const { animals, turtle, rage, clone, thorns, claw, pursuit, guard } = rulesV1
const descriptions: Record<Species, string> = {
  鸡: '阵亡孵出小鸡',
  猪: `同种融合另加${rulesV1.growth.pigHp}血`,
  龟: `优先给同伴${turtle.shield}盾`,
  蜂: `每${animals.蜂.interval}秒攻击`,
  狼: `友方阵亡加${rage.attack}攻`,
  兔: `开场分身${clone.duration}秒`,
  刺猬: `被普攻扣血反击${thorns.damage}点`,
  猫: `每${claw.every}击追加${claw.damage}点`,
  狐狸: `敌血≤${pursuit.threshold * 100}%加${pursuit.damage}伤`,
  水牛: `开场自带${guard.shield}盾`,
}

function newcomer(view: View, game: Game, top: number, join: () => void): void {
  const { width, bottom } = view
  const current = game.deck[game.count]
  const next = game.deck[game.count + 1]
  const stats = animals[current]
  const height = bottom - top - 64
  const middle = top + height / 2
  const size = Math.min(height - 6, 74)
  const center = next ? 178 : 204
  const spacing = Math.min(24, (height - 18) / 2.5)
  view.panel(8, top, width - 16, bottom - top - 5, '#fff6dc', 19)
  drawCreature(view.ctx, current, 53, middle, size)
  view.text(`${current} · 1级单独上场`, center, middle - spacing, 16, '#974314')
  view.text(`生命 ${stats.hp}  攻击 ${stats.attack}  间隔 ${stats.interval}秒`, center, middle, 14, undefined, 176)
  view.text(`${innateNames[current]} · ${descriptions[current]}`, center, middle + spacing, 14, '#704631', 170)
  if (next) {
    const right = width - 50
    view.text(`下一只 ${next}`, right, top + 13, 13, '#704631')
    drawCreature(view.ctx, next, right, middle + 11, Math.min(52, height - 24))
  }
  view.button('＋ 加入队伍', 19, bottom - 63, width - 38, 48, join, undefined, { scope: game.team, id: 0 })
}

export function drawDraft(
  view: View, modal: Modal, game: Game, assign: (target: number) => void, history: (kind: 'log' | 'rank') => void,
): void {
  const available = view.bottom - view.top - 50
  const header = 98
  const footer = Math.max(124, Math.min(158, available - header - 272))
  const top = view.top + 50 + header
  const bottom = view.bottom - footer
  drawProgress(view, modal, game, history, header)
  drawRoster(view, modal, { team: game.team, material: game.deck[game.count], assign, top, bottom })
  newcomer(view, game, bottom, () => assign(0))
}
