import { drawCreature } from '../../art/index.js'
import { enemyInfo } from '../../combat/index.js'
import { rulesV1 } from '../../combat/rules.js'
import { innateNames, preview } from '../../game/growth.js'
import type { Member, Species } from '../../game/model.js'
import type { Game } from '../../game/rules.js'
import type { View } from '../kit.js'
import type { Modal } from '../modal.js'
import { showEnemyProfile } from './profile.js'
import { drawProgress, type Progress } from './progress.js'
import { drawRoster, rosterHasOverflow, rosterSpace } from './roster.js'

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

type Draft = Progress & {
  team: Member[]
  current: Species
  next?: Species
  assign: (target: number) => void
  firstTutorial?: boolean
}

function newcomer(view: View, draft: Draft, top: number): void {
  const { width, bottom } = view
  const { team, current, next, assign } = draft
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
  view.button('＋ 加入队伍', 19, bottom - 63, width - 38, 48, () => assign(0), undefined, { scope: team, id: 0 })
}

export function drawDraftView(view: View, modal: Modal, draft: Draft): void {
  const start = view.top + 50
  const available = view.bottom - start
  const header = 98
  const footer = Math.max(124, Math.min(158, available - header - rosterSpace(draft.team)))
  const top = start + header
  const bottom = view.bottom - footer
  const assign = (member: Member) => {
    const sameKind = member.kind === draft.current
    if (draft.firstTutorial || draft.team.length >= 6 || sameKind) {
      modal.show('确认融合目标', [
        `融合给：${member.kind} #${member.id}`,
        `本次将${preview(member, draft.current)}。`,
      ], [
        { label: '确认融合', run: () => { modal.close(); draft.assign(member.id) } },
        { label: '返回队伍', run: () => modal.close() },
      ])
      return
    }
    draft.assign(member.id)
  }
  const rosterTop = top
  const rosterBottom = bottom
  const overflow = rosterHasOverflow(draft.team, rosterBottom - rosterTop)
  drawProgress(view, {
    ...draft,
    firstTutorial: draft.firstTutorial,
    teamCount: draft.team.length,
    overflow,
  }, start, header)
  drawRoster(view, modal, { team: draft.team, material: draft.current, assign, top: rosterTop, bottom: rosterBottom })
  newcomer(view, draft, bottom)
}

export function drawDraft(
  view: View, modal: Modal, game: Game, assign: (target: number) => void,
  history: (kind: 'log' | 'rank') => void, duelKind?: 'blind' | 'arena',
): void {
  const { count, deck, team } = game
  const stage = count < 3 ? 3 : count < 6 ? 6 : 10
  const enemy = enemyInfo(stage, game.seed)
  const duel = count === 9 ? duelKind : undefined
  const blind = duel === 'blind'
  const hasHistory = game.events.some(event => event.action === '试炼')
  drawDraftView(view, modal, {
    team, current: deck[count], next: deck[count + 1], assign,
    count, total: deck.length, encounterAt: stage, enemyName: enemy.name, duelKind: duel,
    teamCount: team.length,
    firstTutorial: game.tutorial && count === 1,
    inspect: () => showEnemyProfile(modal, enemy, [], duel),
    explain: () => modal.show('招募进度', [
      `已分配 ${count} 只，队伍有 ${team.length} 名队员。`,
      '第 3、6 只后试炼，第 10 只后决战。',
      '两次试炼结束后，队伍都会回满血。',
      '点怪名看情报，点等级看融合对比。',
      '点队员融合，点加入组队。',
    ]),
    tools: hasHistory ? middle => {
      view.button('日志', view.width - 149, middle - 16, 57, 32, () => history('log'), '#ffedb9')
      view.button('伤害榜', view.width - 84, middle - 16, 68, 32, () => history('rank'), '#ffedb9')
    } : undefined,
  })
}
