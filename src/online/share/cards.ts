import type { Modal, ModalRow } from '../../ui/modal.js'
import type { Challenge } from '../protocol.js'
import { cardLines } from '../screens/labels.js'
import { arenaCode, arenaRows, codeCard, sectionTitle } from './card-art.js'

function detailRows(card: Exclude<Challenge, { kind: 'arena' }>): ModalRow[] {
  const details = cardLines(card).slice(1)
  const rows: ModalRow[] = [{
    height: 36,
    draw(view, left, top, width) {
      sectionTitle(view, card.kind === 'blind' ? '同题盲战' : '好友破局', left, top, width)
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

function factRows(card: Challenge): ModalRow[] {
  const facts: Record<Challenge['kind'], string[]> = {
    blind: ['阵容公开性　提交后揭晓对手阵容', '排名　不计榜 · 材料　不发材料'],
    arena: ['阵容公开性　守擂阵容公开', '排名　不计每日排名 · 材料　不发材料'],
    rescue: ['阵容公开性　不公开对手阵容', '排名　不计排名 · 材料　不发材料'],
  }
  return facts[card.kind].map(text => ({
    height: 24,
    draw(view, left, top, width) {
      view.text(text, left + width / 2, top + 12, 14, '#70401e', width)
    },
  }))
}

export function showOffer(
  modal: Modal, card: Challenge, resume: () => void, enter: () => void, hasCompetitive = false,
): void {
  const rows: ModalRow[] = [
    ...(card.kind === 'arena' ? arenaRows(card) : detailRows(card)),
    ...factRows(card),
    {
      height: 24,
      draw(view, left, top, width) {
        const text = hasCompetitive
          ? '开始后会替换当前竞技进度，普通冒险仍已保留。'
          : '开始前已保留普通冒险进度，挑战不会覆盖它。'
        view.text(text, left + width / 2, top + 12, 14, '#216240', width)
      },
    },
  ]
  if (card.kind === 'arena') {
    modal.showRows('好友攻擂', rows, {
      fixedRows: [arenaCode(card.code)],
      actions: [{ label: '返回大厅', run: resume }, { label: '开始攻擂', run: enter }],
    })
    return
  }
  rows.push({
    height: 54,
    draw(view, left, top, width) {
      const span = (width - 10) / 2
      view.button('返回大厅', left, top + 5, span, 44, resume)
      view.button(card.kind === 'blind' ? '开始盲战' : '开始破局', left + span + 10, top + 5, span, 44, enter, '#ffe6ad')
    },
  })
  modal.showRows(card.kind === 'blind' ? '同题盲战' : '好友破局', rows)
}

export function showFriends(
  modal: Modal, input: () => void, blind?: () => void, arena?: () => void, rescue?: () => void,
): void {
  const rows: ModalRow[] = [
    {
      height: 76,
      draw(view, left, top, width) {
      sectionTitle(view, '好友挑战', left, top, width)
        view.text('输入好友发来的短码，查看邀请内容。', left + width / 2, top + 48, 14, undefined, width)
        view.text('选择同题盲战、好友攻擂或好友破局。', left + width / 2, top + 69, 13, '#216240', width)
      },
    },
    {
      height: 54,
      draw(view, left, top, width) {
        view.button('输入短码', left, top + 5, width, 44, input)
      },
    },
  ]
  if (blind || arena || rescue) {
    const three = Boolean(blind && arena && rescue)
    const choiceHeight = three ? 276 : 168
    rows.push({
      height: choiceHeight,
      draw(view, left, top, width) {
        sectionTitle(view, '选择赛制', left, top, width)
        const drawChoice = (
          callback: (() => void) | undefined, label: string, detail: string, cardLeft: number,
          cardTop: number, cardWidth: number, color: string, ink: string,
        ): void => {
          if (!callback) return
          view.panel(cardLeft, cardTop, cardWidth, 100, color, 14)
          view.text(label, cardLeft + cardWidth / 2, cardTop + 29, 17, ink, cardWidth - 12)
          view.text(detail, cardLeft + cardWidth / 2, cardTop + 64, 13, ink, cardWidth - 12)
          view.hit(cardLeft, cardTop, cardWidth, 100, callback)
        }
        if (three) {
          const span = (width - 10) / 2
          drawChoice(blind, '同题盲战', '提交后揭晓 · 不排名', left, top + 38, span, '#fff2c6', '#8a501b')
          drawChoice(arena, '好友攻擂', '阵容公开 · 胜利可换擂', left + span + 10, top + 38, span, '#d9f0c4', '#216240')
          drawChoice(rescue, '好友破局', '同首领重组 · 不发材料', left, top + 154, width, '#ffe0c4', '#a03f23')
          return
        }
        const callbacks = [
          blind && { callback: blind, label: '同题盲战', detail: '提交后揭晓 · 不排名', color: '#fff2c6', ink: '#8a501b' },
          arena && { callback: arena, label: '好友攻擂', detail: '阵容公开 · 胜利可换擂', color: '#d9f0c4', ink: '#216240' },
          rescue && { callback: rescue, label: '好友破局', detail: '同首领重组 · 不发材料', color: '#ffe0c4', ink: '#a03f23' },
        ].filter((choice): choice is {
          callback: () => void; label: string; detail: string; color: string; ink: string
        } => Boolean(choice))
        const span = callbacks.length === 2 ? (width - 10) / 2 : width
        callbacks.forEach((choice, index) => drawChoice(
          choice.callback, choice.label, choice.detail, left + index * (span + 10), top + 38,
          span, choice.color, choice.ink,
        ))
      },
    })
  }
  modal.showRows('好友挑战', rows)
}
