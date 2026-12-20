import type { Modal, ModalRow } from '../../ui/modal.js'
import type { Challenge } from '../protocol.js'
import { cardLines } from '../screens/labels.js'

type Action = { label: string; run: () => void }

function detailRows(card: Challenge): ModalRow[] {
  return cardLines(card).map(line => ({
    height: 24,
    draw(view, left, top, width) {
      view.text(line, left + width / 2, top + 12, 15, undefined, width)
    },
  }))
}

function offerActions(card: Challenge, resume: () => void, enter: () => void): Action[] {
  const actions: Action[] = [{ label: '返回大厅', run: resume }]
  if (card.kind !== 'rescue') actions.unshift({ label: '查看队伍', run: enter })
  else actions.unshift({ label: '开始破局', run: enter })
  return actions
}

export function showOffer(modal: Modal, card: Challenge, resume: () => void, enter: () => void): void {
  modal.showRows(card.kind === 'arena' ? '公开擂台' : card.kind === 'blind' ? '同题盲战' : '好友破局', [
    ...detailRows(card),
    {
      height: 24,
      draw(view, left, top, width) {
        const text = card.kind === 'blind' ? '进入后再揭晓对手阵容。' : '确认后才会开始挑战，不会替换当前普通冒险。'
        view.text(text, left + width / 2, top + 12, 14, '#216240', width)
      },
    },
    {
      height: 54,
      draw(view, left, top, width) {
        const actions = offerActions(card, resume, enter)
        const span = (width - 10) / 2
        view.button(actions[1]!.label, left, top + 5, span, 44, actions[1]!.run)
        view.button(actions[0]!.label, left + span + 10, top + 5, span, 44, actions[0]!.run, '#ffe6ad')
      },
    },
  ])
}

export function showFriends(
  modal: Modal, input: () => void, blind?: () => void, arena?: () => void,
): void {
  const rows: ModalRow[] = [
    {
      height: 54,
      draw(view, left, top, width) {
        view.text('输入好友发来的短码，查看邀请内容。', left + width / 2, top + 12, 15, undefined, width)
        view.text('微信分享不会公开你的微信身份。', left + width / 2, top + 36, 14, '#216240', width)
      },
    },
    {
      height: 54,
      draw(view, left, top, width) {
        view.button('输入短码', left, top + 5, width, 44, input)
      },
    },
  ]
  if (blind || arena) {
    rows.push({
      height: 78,
      draw(view, left, top, width) {
        view.text('发起好友约战', left + width / 2, top + 12, 15, undefined, width)
        const span = blind && arena ? (width - 10) / 2 : width
        if (blind) view.button('同题盲战', left, top + 29, span, 44, blind, '#fff2c6')
        if (arena) view.button('公开擂台', left + (blind ? span + 10 : 0), top + 29, span, 44, arena, '#aee8bd')
      },
    })
  }
  modal.showRows('好友约战', rows)
}
