import type { View } from '../../ui/kit.js'
import type { Modal, ModalRow } from '../../ui/modal.js'
import type { Challenge } from '../protocol.js'
import { cardLines } from '../screens/labels.js'
import { codeCard, drawAnimalCard, lineupCards, sectionTitle } from './card-art.js'

type Action = { label: string; run: () => void }

function detailRows(card: Challenge): ModalRow[] {
  const lines = cardLines(card)
  const details = card.kind === 'arena' ? [lines[1], ...lines.slice(3)] : lines.slice(1)
  const rows: ModalRow[] = [{
    height: 36,
    draw(view, left, top, width) {
      sectionTitle(view, card.kind === 'arena' ? '公开擂台' : card.kind === 'blind' ? '同题盲战' : '好友破局', left, top, width)
    },
  }]
  rows.push({
    height: 100,
    draw(view, left, top, width) {
      codeCard(view, card.code, left, top, width)
    },
  })
  details.forEach(line => rows.push({
    height: 24,
    draw(view, left, top, width) {
      view.text(line, left + width / 2, top + 12, 14, undefined, width)
    },
  }))
  return rows
}

function offerActions(card: Challenge, resume: () => void, enter: () => void): Action[] {
  const actions: Action[] = [{ label: '返回大厅', run: resume }]
  if (card.kind === 'arena') actions.unshift({ label: '报名攻擂', run: enter })
  else if (card.kind === 'blind') actions.unshift({ label: '开始盲战', run: enter })
  else actions.unshift({ label: '开始破局', run: enter })
  return actions
}

export function showOffer(modal: Modal, card: Challenge, resume: () => void, enter: () => void): void {
  const rows: ModalRow[] = [
    ...detailRows(card),
    ...(card.kind === 'arena' ? [{
      height: 632,
      draw(view: View, left: number, top: number, width: number) {
        drawAnimalCard(view, card.star, left, top, width)
        lineupCards(view, card.team, left, top + 136, width)
      },
    }] : []),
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
  ]
  modal.showRows(card.kind === 'arena' ? '公开擂台' : card.kind === 'blind' ? '同题盲战' : '好友破局', rows)
}

export function showFriends(
  modal: Modal, input: () => void, blind?: () => void, arena?: () => void,
): void {
  const rows: ModalRow[] = [
    {
      height: 76,
      draw(view, left, top, width) {
        sectionTitle(view, '好友约战', left, top, width)
        view.text('输入好友发来的短码，查看邀请内容。', left + width / 2, top + 48, 14, undefined, width)
        view.text('微信分享不会公开你的微信身份。', left + width / 2, top + 69, 13, '#216240', width)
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
      height: 168,
      draw(view, left, top, width) {
        sectionTitle(view, '选择约战方式', left, top, width)
        const span = blind && arena ? (width - 10) / 2 : width
        if (blind) {
          view.panel(left, top + 38, span, 105, '#fff2c6', 14)
          view.text('?', left + span / 2, top + 72, 32, '#8a501b')
          view.text('同题盲战', left + span / 2, top + 116, 16)
          view.hit(left, top + 38, span, 105, blind)
        }
        if (arena) {
          const cardLeft = left + (blind ? span + 10 : 0)
          view.panel(cardLeft, top + 38, span, 105, '#d9f0c4', 14)
          view.text('公开擂台', cardLeft + span / 2, top + 70, 17, '#216240')
          view.text('展示阵容 · 邀请攻擂', cardLeft + span / 2, top + 105, 13, '#5e7448', span - 12)
          view.hit(cardLeft, top + 38, span, 105, arena)
        }
      },
    })
  }
  modal.showRows('好友约战', rows)
}
