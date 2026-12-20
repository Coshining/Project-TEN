import type { Challenge } from '../protocol.js'
import { exportShareImage } from './share-image.js'

type Launch = { query?: { challenge?: string; challengeId?: string }; scene?: number }

declare const wx: {
  getLaunchOptionsSync?(): Launch
  onShow?(handler: (launch: Launch) => void): void
  onHide?(handler: () => void): void
  shareAppMessage?(card: { title: string; query: string; imageUrl: string; fail: () => void }): void | Promise<void>
  getClipboardData?(options: { success: (result: { data: string }) => void; fail: () => void }): void
  setClipboardData?(options: { data: string; success: () => void; fail: () => void }): void
}

let hidden = false
let shareRevision = 0

export function onBackground(flush: () => void): void {
  if (typeof wx === 'undefined') return
  wx.onHide?.(() => {
    hidden = true
    shareRevision++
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

const titles: Record<Challenge['kind'], string> = {
  arena: '同样的十只，你能打赢我的队伍吗？',
  rescue: '这关我没过，换你来搭配这十只？',
  blind: '同题盲战！一样的十只，看谁更会搭配',
}

export async function share(card: Challenge, fail: () => void, current: () => boolean): Promise<boolean> {
  const revision = ++shareRevision
  try {
    if (hidden || typeof wx === 'undefined' || !wx.shareAppMessage) throw new Error('暂时无法分享卡片。')
    const title = titles[card.kind]
    const query = `challengeId=${encodeURIComponent(card.id)}`
    const image = exportShareImage(card)
    const imageUrl = typeof image === 'string' ? image : await image
    if (hidden || revision !== shareRevision || !current()) return false
    const pending = wx.shareAppMessage({ title, query, imageUrl, fail })
    if (pending) void pending.catch(fail)
    return true
  } catch {
    if (revision === shareRevision && current()) fail()
    return false
  }
}
