import { track } from '../../ops/index.js'
import type { Modal } from '../../ui/modal.js'
import { copyCode, share } from '../platform/wechat.js'
import type { Challenge } from '../protocol.js'
import { cardLines } from './labels.js'

const titles = { blind: '盲战邀请', arena: '公开擂台', rescue: '邀请好友破局' }

export function showInvitation(
  modal: Modal, card: Challenge, runId: string, direct: boolean, current: () => boolean,
): void {
  let revision = 0
  let lastAttempt = -Infinity

  function feedback(token: number, message: string): void {
    if (token !== revision || !modal.visible || !current()) return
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
    if (!current() || !modal.visible || now - lastAttempt < 1000) return
    lastAttempt = now
    const token = ++revision
    const fail = () => feedback(token, '无法分享卡片，请复制短码发给好友。')
    try {
      share(card, fail)
      track('分享发起', runId, card.kind)
    } catch {
      fail()
    }
  }

  function display(notice: string): void {
    const [code, ...details] = cardLines(card)
    modal.show(titles[card.kind], [code, notice, ...details], [
      { label: '复制短码', run: copy },
      { label: '分享给好友', run: send },
    ])
  }

  display('若未打开微信分享，可复制短码发给好友。')
  if (direct) send()
}
