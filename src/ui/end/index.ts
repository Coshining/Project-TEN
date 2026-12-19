import type { Session } from '../../session/index.js'
import type { View } from '../kit.js'
import { Reports, title } from './reports.js'
import { drawSummary, drawTeam } from './team.js'

const menuHeight = 56

export class EndScreen {
  private current?: Session['game']
  private reports = new Reports()

  draw(view: View, session: Session): void {
    if (this.current !== session.game) {
      this.current = session.game
      this.reports = new Reports()
    }
    if (session.phase === 'trial') this.trial(view, session)
    else this.result(view, session)
  }

  private trial(view: View, session: Session): void {
    const { history, game } = session
    const report = history[history.length - 1]
    const center = view.width / 2
    const top = view.top + 58
    const controls = view.bottom - 64
    const bottom = controls - 10
    const expanded = this.reports.expanded
    const height = expanded ? 82 : 112
    const listTop = this.reports.listTop(1, top + height + 10, bottom)
    view.panel(12, top, view.width - 24, height, '#fff6dc', 20)
    view.text(title(report), center, top + 25, 22, '#904116', view.width - 42)
    view.text('全员已恢复满血，保留所有成长', center, top + 57, 17, '#2e6740')
    if (!expanded) {
      view.text(report.battle.fact, center, top + 87, 15, undefined, view.width - 48)
      drawTeam(view, game.team, top + height + 6, listTop - 6)
    }
    this.reports.draw(view, [report], listTop, bottom)
    view.button('继续招募', 12, controls, view.width - 24, 52, () => session.continueDraft())
  }

  private result(view: View, session: Session): void {
    const { history, game } = session
    const top = view.top + 54
    const controls = view.bottom - menuHeight - 52
    const bottom = controls - 4
    const listTop = this.reports.listTop(history.length, top, bottom)
    if (!this.reports.expanded) {
      const final = history[history.length - 1]
      drawSummary(view, game.team, final.battle, top, listTop - 5)
    }
    this.reports.draw(view, history, listTop, bottom)
    const width = (view.width - 36) / 2
    view.button('原班再试', 12, controls, width, 50, () => session.restart(true))
    view.button('换十只', 24 + width, controls, width, 50, () => session.restart(false), '#ffe6ad')
  }
}
