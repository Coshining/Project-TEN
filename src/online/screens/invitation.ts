import { track } from '../../ops/index.js'
import type { View } from '../../ui/kit.js'
import type { Modal, ModalRow } from '../../ui/modal.js'
import { copyCode, share } from '../platform/wechat.js'
import type { Challenge } from '../protocol.js'
import { cardLines } from './labels.js'
import { arenaCode, arenaRows, codeCard, sectionTitle } from '../share/card-art.js'

const titles = { blind: '同题盲战邀请', arena: '好友攻擂邀请', rescue: '好友破局邀请' }

export function showInvitation(
  modal: Modal, card: Challenge, runId: string, direct: boolean, current: () => boolean,
): void {
  let revision = 0
  let lastAttempt = -Infinity
  let active: () => boolean

  function feedback(token: number, message: string): void {
    if (token !== revision || !active() || !current()) return
    revision++
    display(message)
  }

  function copy(): void {
    const token = ++revision
    void copyCode(card.code).then(
      () => feedback(token, '短码已复制。'),
      () => feedback(token, '复制失败，请手动转告好友。'),
    )
  }

  function send(): void {
    const now = Date.now()
    if (!current() || !active() || now - lastAttempt < 1000) return
    lastAttempt = now
    const token = ++revision
    const fail = () => feedback(token, '未能分享卡片，请复制短码发给好友。')
    const valid = () => token === revision && active() && current()
    void share(card, fail, valid).then(invoked => {
      if (invoked) track('分享发起', runId, card.kind)
    })
  }

  function display(notice: string): void {
    if (card.kind === 'arena') {
      const rows = arenaRows(card)
      if (direct) rows.unshift({
        height: 42,
        draw(view, left, top, width) {
          view.panel(left, top + 2, width, 34, '#d9f0c4', 10)
          view.text('通关队伍已上榜 · 分享只用于邀请好友攻擂', left + width / 2, top + 19, 13, '#216240', width - 16)
        },
      })
      modal.showRows(titles.arena, rows, {
        fixedRows: [arenaCode(card.code, notice)],
        actions: [{ label: '复制短码', run: copy }, { label: '分享给好友', run: send }],
      })
    } else {
      modal.showRows(titles[card.kind], invitationRows(card, notice))
    }
    active = modal.currentPage()
  }

  function invitationRows(card: Exclude<Challenge, { kind: 'arena' }>, notice: string): ModalRow[] {
    const rows: ModalRow[] = [{
      height: 36,
      draw(view: View, left: number, top: number, width: number) {
      sectionTitle(view, card.kind === 'blind' ? '同题盲战邀请' : '好友破局邀请', left, top, width)
      },
    }]
    if (card.kind === 'blind') rows.push({
      height: 88,
      draw(view: View, left: number, top: number, width: number) {
        view.panel(left, top, width, 76, '#fff1c9', 16)
        view.text('阵容暂不公开', left + width / 2, top + 27, 18, '#8a501b')
        view.text('进入挑战后，再揭晓对手的十只动物', left + width / 2, top + 56, 14, '#79533c', width - 18)
      },
    })
    if (card.kind === 'rescue') rows.push({
      height: 88,
      draw(view: View, left: number, top: number, width: number) {
        view.panel(left, top, width, 76, '#ffe0c4', 16)
        view.text('好友破局', left + width / 2, top + 27, 18, '#a03f23')
        view.text('重新分配这十只动物，挑战同一个首领', left + width / 2, top + 56, 14, '#79533c', width - 18)
      },
    })
    const details = cardLines(card).slice(1)
    details.forEach(line => rows.push({
      height: 24,
      draw(view: View, left: number, top: number, width: number) {
        view.text(line, left + width / 2, top + 12, 14, undefined, width)
      },
    }))
    rows.push({
      height: 110,
      draw(view: View, left: number, top: number, width: number) {
        codeCard(view, card.code, left, top, width)
        view.text(notice, left + width / 2, top + 101, 13, '#216240', width)
      },
    })
    rows.push({
      height: 58,
      draw(view: View, left: number, top: number, width: number) {
        view.button('复制短码', left, top + 5, (width - 10) / 2, 44, copy, '#ffe6ad')
        view.button('分享给好友', left + (width + 10) / 2, top + 5, (width - 10) / 2, 44, send)
      },
    })
    return rows
  }

  display('若未打开微信分享，可复制短码发给好友。')
  if (direct) send()
}
