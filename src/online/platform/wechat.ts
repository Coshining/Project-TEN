import type { Challenge } from '../protocol.js'

type Launch = { query?: { challenge?: string; challengeId?: string }; scene?: number }

declare const wx: {
  getLaunchOptionsSync?(): Launch
  onShow?(handler: (launch: Launch) => void): void
  onHide?(handler: () => void): void
  shareAppMessage?(card: { title: string; query: string; fail: () => void }): void | Promise<void>
  getClipboardData?(options: { success: (result: { data: string }) => void; fail: () => void }): void
  setClipboardData?(options: { data: string; success: () => void; fail: () => void }): void
}

let hidden = false

export function onBackground(flush: () => void): void {
  if (typeof wx === 'undefined') return
  wx.onHide?.(() => {
    hidden = true
    flush()
  })
  wx.onShow?.(() => { hidden = false })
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

export function pasteCode(): Promise<string> {
  return new Promise((resolve, reject) => {
    const fail = () => reject(new Error('无法粘贴，请手动输入短码。'))
    if (!wx.getClipboardData) return fail()
    wx.getClipboardData({ success: result => resolve(result.data), fail })
  })
}

export function copyCode(code: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const fail = () => reject(new Error('无法复制，请手动转告好友。'))
    if (!wx.setClipboardData) return fail()
    wx.setClipboardData({ data: code, success: () => resolve(), fail })
  })
}

function shareTitle(card: Challenge): string {
  if (card.kind === 'rescue') return '这关我没过！同样的十只动物，你能帮我打败首领吗？'
  if (card.kind === 'blind') return '相同的十只动物，你会怎么分？来一场盲战！'
  return `${card.star.form ?? card.star.kind} 已守擂 ${card.defenses} 次，来攻擂！`
}

export function share(card: Challenge, fail: () => void): void {
  if (hidden || typeof wx === 'undefined' || !wx.shareAppMessage) throw new Error('暂时无法分享卡片。')
  const query = `challengeId=${encodeURIComponent(card.id)}`
  const pending = wx.shareAppMessage({ title: shareTitle(card), query, fail })
  if (pending) void pending.catch(fail)
}
