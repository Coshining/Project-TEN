import type { Session } from '../../session/index.js'
import { showReports } from '../../ui/end/reports.js'
import { drawSummary } from '../../ui/end/team.js'
import type { View } from '../../ui/kit.js'
import type { Modal } from '../../ui/modal.js'

type RescueControls = {
  retry: () => void
  leave: () => void
}

export function drawRescue(
  view: View, session: Session, modal: Modal, time: number, controls: RescueControls,
): void {
  view.overlay()
  const { history, game } = session
  const final = history[history.length - 1]
  const footer = view.bottom - 64
  const title = final?.battle.result === '胜利' ? '好友破局成功' : '好友破局未通关'
  view.text(`${title} · 本地结算，不发材料、不计排名`, view.width / 2, view.top + 68, 16, '#48291c', view.width - 24)
  if (final?.stage === 10) drawSummary(view, game.team, final.battle, view.top + 86, footer - 10, time)
  view.button('战报', 12, footer + 4, 76, 46, () => showReports(modal, history), '#fff3cd')
  view.button('再试本题', 96, footer, view.width - 220, 54, controls.retry)
  view.button('返回普通冒险', view.width - 116, footer + 4, 104, 46, controls.leave, '#fff3cd')
}
