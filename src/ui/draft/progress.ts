import { drawCreature } from '../../art/index.js'
import { enemyInfo } from '../../combat/index.js'
import type { Stage } from '../../game/model.js'
import type { Game } from '../../game/rules.js'
import type { View } from '../kit.js'
import type { Modal } from '../modal.js'

const stageNames: Record<Stage, string> = { 3: '第一次试炼', 6: '第二次试炼', 10: '最终决战' }
const accent = '#a4391d'

function showProgress(modal: Modal, game: Game): void {
  modal.show('招募进度', [
    `已分配 ${game.count} 只，队伍有 ${game.team.length} 名队员。`,
    '第 3、6 只后试炼，第 10 只后决战。',
    '两次试炼结束后，队伍都会回满血。',
    '点怪名看情报，点等级看融合对比。',
    '点队员融合，点加入组队。',
  ])
}

function drawEncounter(view: View, modal: Modal, game: Game, top: number): void {
  const { count, seed } = game
  const stage = count < 3 ? 3 : count < 6 ? 6 : 10
  const enemy = enemyInfo(stage, seed)
  const remaining = stage - count - 1
  const timing = remaining ? `本只分配后还剩 ${remaining} 只` : '本只分配后'
  const center = view.width - 50
  const nameWidth = enemy.name.length * 16
  view.text(timing, 162, top + 21, 13, '#704631', 124)
  drawCreature(view.ctx, enemy.name, center - 61, top + 21, 38)
  view.text(enemy.name, center, top + 20, 16, accent)
  view.ctx.save()
  view.ctx.fillStyle = accent
  view.ctx.fillRect(center - nameWidth / 2, top + 31, nameWidth, 2)
  view.ctx.restore()
  view.hit(center - nameWidth / 2, top, nameWidth, 44, () => {
    modal.show(`${enemy.name} · 情报`, [
      stageNames[stage],
      `生命 ${enemy.hp}　攻击 ${enemy.attack}`,
      `攻击间隔 ${enemy.interval} 秒　上限 ${enemy.limit} 秒`,
      enemy.ability,
    ])
  })
}

export function drawProgress(
  view: View, modal: Modal, game: Game, history: (kind: 'log' | 'rank') => void, height: number,
): void {
  const top = view.top + 50
  const { width } = view
  const { count, deck } = game
  view.panel(8, top, width - 16, height - 4, '#fff6dc', 16)
  view.panel(16, top + 8, 80, 28, '#ffe090', 11)
  view.text(`第 ${count + 1}/${deck.length} 只`, 56, top + 22, 14)
  view.hit(15, top, 82, 44, () => showProgress(modal, game))
  drawEncounter(view, modal, game, top)
  const stride = (width - 32) / deck.length
  for (let index = 0; index < deck.length; index++) {
    const fill = index < count ? '#83ce71' : index === count ? '#ffbe22' : '#f1dfbb'
    const size = index === count ? 10 : 6
    view.panel(18 + stride * index, top + 45 - size / 2, stride - 5, size, fill, 4)
  }
  const tools = top + (height + 46) / 2
  const hasHistory = game.events.some(event => event.action === '试炼')
  if (hasHistory) {
    view.button('日志', width - 149, tools - 16, 57, 32, () => history('log'), '#ffedb9')
    view.button('伤害榜', width - 84, tools - 16, 68, 32, () => history('rank'), '#ffedb9')
  }
  view.text('点队员融合', hasHistory ? 106 : width / 2, tools, 18)
}
