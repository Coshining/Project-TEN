import type { RewardAction } from '../../ads/index.js'
import type { Session } from '../../session/index.js'
import type { View } from '../kit.js'
import type { Modal } from '../modal.js'
import { showReports, title } from './reports.js'
import { drawSummary, drawTeam } from './team.js'

type Action = { label: string; run: () => void }
export type EndMenu = {
  destinations?: Action[]
  share?: () => void
  board?: () => void
  party?: Action
  reward?: RewardAction
  hint?: string
}

export class EndScreen {
  constructor(private readonly modal: Modal) {}

  draw(view: View, session: Session, time: number, menu: EndMenu = {}): void {
    if (session.phase === 'trial') this.trial(view, session)
    else this.result(view, session, time, menu)
  }

  private trial(view: View, session: Session): void {
    const { history, game } = session
    const report = history[history.length - 1]
    const center = view.width / 2
    const top = view.top + 58
    const controls = view.bottom - 64
    const height = 112
    view.panel(12, top, view.width - 24, height, '#fff6dc', 20)
    view.text(title(report), center, top + 25, 22, '#904116', view.width - 42)
    view.text('全员已恢复满血，保留所有成长', center, top + 57, 17, '#2e6740')
    view.text(report.battle.fact, center, top + 87, 15, undefined, view.width - 48)
    drawTeam(view, game.team, top + height + 6, controls - 10)
    view.button('继续招募', 12, controls, view.width - 24, 52, () => session.continueDraft())
  }

  private result(view: View, session: Session, time: number, menu: EndMenu): void {
    const { history, game } = session
    const final = history[history.length - 1]
    const won = final.battle.result === '胜利'
    const height = view.bottom - view.top < 590 ? 46 : 52
    const controls = view.bottom - height - 10
    const shortcuts: Action[] = []
    if (won && menu.share) shortcuts.push({ label: '分享并上榜', run: menu.share })
    if (won && menu.board) shortcuts.push({ label: '挑战榜', run: menu.board })
    if (won && menu.party) shortcuts.push(menu.party)
    const first = shortcuts.length ? controls - height - 8 : controls
    const gap = 8
    const inner = view.width - 24
    let summaryBottom = first - gap
    if (won && menu.share) {
      const hintTop = summaryBottom - 24
      view.panel(12, hintTop, inner, 24, '#fff6dc', 10)
      view.text('点分享即匿名发布并打开微信面板，取消发送不撤榜',
        view.width / 2, hintTop + 12, 14, undefined, inner - 12)
      summaryBottom = hintTop - gap
    }
    drawSummary(view, game.team, final.battle, view.top + 54, summaryBottom, time)

    shortcuts.forEach((action, index) => {
      const width = (inner + gap) / shortcuts.length - gap
      const color = action === menu.party ? '#ffd59b' : '#b6edda'
      view.button(action.label, 12 + index * (width + gap), first, width, height, action.run, color)
    })

    let left = 12
    if (!won && menu.share) {
      view.button('请好友破局', left, controls, 112, height, menu.share, '#b6edda')
      left += 112 + gap
    }
    const moreLeft = view.width - 12 - 68
    view.button(won ? '免费换十只' : '原班再试·免费', left, controls, moreLeft - gap - left, height,
      () => session.restart(!won))
    view.button('更多', moreLeft, controls, 68, height, () => this.more(session, won, menu), '#fff3cd')
  }

  private more(session: Session, won: boolean, menu: EndMenu): void {
    const alternate = { label: won ? '原班再试·免费' : '免费换十只', run: () => session.restart(won) }
    const report = { label: '战报', run: () => showReports(this.modal, session.history) }
    const actions = [report, alternate, ...(menu.destinations ?? [])]
    const reward = menu.reward
    if (reward) actions.push({ label: reward.label, run: () => {
      this.modal.close()
      reward.run()
    } })
    const hint = won ? '原班再试会保留这十只的出场顺序。' : '换十只会重新抽取一组小怪兽。'
    this.modal.show('更多', menu.hint ? [hint, menu.hint] : [hint], actions)
  }
}
