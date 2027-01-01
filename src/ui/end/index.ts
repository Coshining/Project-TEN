import type { Session } from '../../session/index.js'
import type { Settlement } from '../../village/index.js'
import type { View } from '../kit.js'
import type { Modal } from '../modal.js'
import { showReports, title } from './reports.js'
import { drawSummary, drawTeam } from './team.js'

type Rect = {
  left: number; top: number; width: number; height: number
  radius?: number; fontSize?: number; borderWidth?: number; scale?: number
}
type Action = { label: string; run: () => void; native?: boolean }
export type EndMenu = {
  share?: () => void
  shareSetup?: () => void
  shareLayout?: (rect: Rect) => void
  board?: () => void
  party?: Action
  settlement?: Settlement
}

function drawSettlement(view: View, settlement: Settlement, bottom: number): number {
  const height = 44
  const top = bottom - height
  const middle = top + height / 2
  const width = view.width - 24
  if (settlement.status === 'failed') {
    view.button('材料结算失败 · 点此重试', 12, top, width, height, settlement.retry, '#ffd59b')
    return top
  }
  view.panel(12, top, width, height, '#fff6dc', 14)
  if (settlement.status === 'pending') {
    view.text('本局材料结算中…', view.width / 2, middle, 16, '#80451d')
  } else if (!settlement.payout) {
    view.text('历史结算 · 材料已到账，暂无明细', view.width / 2, middle, 16, '#2e6740', width - 16)
  } else {
    const { base, bonus } = settlement.payout
    view.text(`本局材料 ${base + bonus}`, 67, middle, 17, '#904116', 96)
    view.text(`基础 ${base} + 首次发现 ${bonus}`, view.width / 2 + 18, middle, 15, undefined, width - 182)
    view.text('已到账', view.width - 48, middle, 16, '#2e6740', 56)
  }
  return top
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
    if (won && menu.share) {
      menu.shareSetup?.()
      shortcuts.push({ label: '分享挑战', run: menu.share, native: Boolean(menu.shareLayout) })
    }
    if (won && menu.board) shortcuts.push({ label: '挑战榜', run: menu.board })
    if (menu.party) shortcuts.push(menu.party)
    const first = shortcuts.length ? controls - height - 8 : controls
    const gap = 8
    const inner = view.width - 24
    let summaryBottom = first - gap
    if (won && menu.share) {
      const hintTop = summaryBottom - 24
      view.panel(12, hintTop, inner, 24, '#fff6dc', 10)
      view.text('通关队伍已自动上榜，分享挑战卡邀请好友来攻擂',
        view.width / 2, hintTop + 12, 14, undefined, inner - 12)
      summaryBottom = hintTop - gap
    }
    if (menu.settlement) summaryBottom = drawSettlement(view, menu.settlement, summaryBottom) - gap
    drawSummary(view, game.team, final.battle, view.top + 54, summaryBottom, time)

    shortcuts.forEach((action, index) => {
      const width = (inner + gap) / shortcuts.length - gap
      const color = action === menu.party ? '#ffd59b' : '#b6edda'
      const left = 12 + index * (width + gap)
      if (action.native) {
        const rect = view.screenRect(left, first, width, height)
        const depth = Math.min(5, height * 0.1)
        menu.shareLayout?.({
          ...rect,
          radius: 13 * rect.scale,
          fontSize: Math.min(19, (height - depth) * 0.43) * rect.scale,
          borderWidth: 2.5 * rect.scale,
        })
      } else {
        view.button(action.label, left, first, width, height, action.run, color)
      }
    })

    let left = 12
    if (!won && menu.share) {
      view.button('请好友破局', left, controls, 112, height, menu.share, '#b6edda')
      left += 112 + gap
    }
    const moreLeft = view.width - 12 - 68
    view.button(won ? '换十只' : '原班再试', left, controls, moreLeft - gap - left, height,
      () => session.restart(!won))
    view.button('更多', moreLeft, controls, 68, height, () => this.more(session, won), '#fff3cd')
  }

  private more(session: Session, won: boolean): void {
    const alternate = { label: won ? '原班再试' : '换十只', run: () => session.restart(won) }
    const report = { label: '战报', run: () => showReports(this.modal, session.history) }
    const hint = won ? '原班再试会保留出场顺序。' : '换十只会重新抽取一组动物。'
    this.modal.show('更多', [hint], [report, alternate])
  }
}
