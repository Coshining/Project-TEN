import type { Challenge } from '../protocol.js'

type Launch = { query?: { challenge?: string; challengeId?: string }; scene?: number }
type Input = { confirm: boolean; content?: string }

declare const wx: {
  getLaunchOptionsSync?(): Launch
  onShow?(handler: (launch: Launch) => void): void
  onHide?(handler: () => void): void
  shareAppMessage?(card: { title: string; query: string }): void
  showModal?(options: {
    title: string; editable: true; placeholderText: string
    success: (input: Input) => void; fail: () => void
  }): void
}

export function onBackground(flush: () => void): void {
  if (typeof wx !== 'undefined') wx.onHide?.(flush)
}

export function invitations(open: (key: string) => void, current?: string): void {
  if (typeof wx === 'undefined') return
  let last = current
  const receive = (launch: Launch) => {
    const key = (launch.query?.challengeId ?? launch.query?.challenge)?.trim()
    if (!key || key === last) return
    last = key
    open(key)
  }
  wx.onShow?.(receive)
  const launch = wx.getLaunchOptionsSync?.()
  if (launch) receive(launch)
}

export function enterCode(): Promise<string> {
  return new Promise((resolve, reject) => {
    const fail = () => reject(new Error('当前微信版本无法输入短码，请从分享卡片进入。'))
    if (!wx.showModal) return fail()
    wx.showModal({
      title: '输入挑战短码', editable: true, placeholderText: '请好友提供卡片短码', fail,
      success: input => resolve(input.confirm ? input.content?.trim() ?? '' : ''),
    })
  })
}

export function share(card: Challenge): void {
  if (!wx.shareAppMessage) throw new Error('暂时无法分享卡片，请转告好友短码。')
  const title = card.kind === 'blind'
    ? '相同的十只动物，你会怎么分？来一场盲战！'
    : `${card.star.form ?? card.star.kind} 已守擂 ${card.defenses} 次，来攻擂！`
  wx.shareAppMessage({ title, query: `challengeId=${encodeURIComponent(card.id)}` })
}
