import type { Challenge } from '../protocol.js'
import { nickname } from '../victory/name.js'
import { exportShareImage } from './share-image.js'

type Launch = { query?: { challenge?: string; challengeId?: string }; scene?: number }
type ClipboardResult = { data?: string; errMsg?: string; errno?: number }
type ClipboardCallbacks = {
  success: (result?: ClipboardResult) => void
  fail: (result?: ClipboardResult) => void
  complete: (result?: ClipboardResult) => void
}
type ClipboardTask = void | Promise<ClipboardResult | void>
type UserProfileResult = { errMsg?: string; userInfo?: { nickName?: string } }
type WindowSize = { windowWidth: number; windowHeight: number; safeArea?: { top: number; bottom: number } }
type UserInfoButton = {
  onTap(listener: (result: UserProfileResult) => void): void
  hide?(): void
  destroy?(): void
}

declare const wx: {
  getWindowInfo?(): WindowSize
  getSystemInfoSync?(): WindowSize
  getMenuButtonBoundingClientRect?(): { bottom: number }
  getLaunchOptionsSync?(): Launch
  onShow?(handler: (launch: Launch) => void): void
  onHide?(handler: () => void): void
  shareAppMessage?(card: { title: string; query: string; imageUrl: string; fail: () => void }): void | Promise<void>
  getClipboardData?(options: ClipboardCallbacks): ClipboardTask
  setClipboardData?(options: ClipboardCallbacks & { data: string }): ClipboardTask
  createUserInfoButton?(options: {
    type: 'text'
    text: string
    lang: 'zh_CN'
    withCredentials: boolean
    style: {
      left: number
      top: number
      width: number
      height: number
      backgroundColor: string
      color: string
      textAlign: 'center'
      fontSize: number
      borderRadius: number
    }
  }): UserInfoButton
  getUserProfile?(options: {
    desc: string
    success: (result: UserProfileResult) => void
    fail: () => void
  }): void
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

function clipboardError(result?: ClipboardResult): Error {
  const reason = result?.errMsg ?? ''
  if (result?.errno === 112 || /not declared/i.test(reason)) return new Error('微信未开放剪贴板，请手动转录')
  if (/privacy|denied|auth|cancel/i.test(reason)) return new Error('剪贴板未获授权，请手动转录')
  if (/frequen|limit/i.test(reason)) return new Error('操作太快，请稍后再试')
  return new Error('剪贴板不可用，请手动转录')
}

function clipboard(invoke: (callbacks: ClipboardCallbacks) => ClipboardTask): Promise<ClipboardResult | undefined> {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('微信未响应，请重试或手动转录')), 6000)
    const fail = (result?: ClipboardResult) => {
      clearTimeout(timeout)
      reject(clipboardError(result))
    }
    const success = (result?: ClipboardResult) => {
      clearTimeout(timeout)
      resolve(result)
    }
    const complete = (result?: ClipboardResult) => {
      if (/:ok\b/i.test(result?.errMsg ?? '')) success(result)
      else fail(result)
    }
    try {
      const task = invoke({ success, fail, complete })
      if (task && typeof task.then === 'function') void task.then(value => success(value || undefined), fail)
    } catch {
      fail()
    }
  })
}

export async function pasteCode(): Promise<string> {
  if (typeof wx === 'undefined' || !wx.getClipboardData) throw clipboardError()
  const result = await clipboard(callbacks => wx.getClipboardData!(callbacks))
  if (typeof result?.data !== 'string') throw clipboardError()
  return result.data
}

let copying: { code: string; task: Promise<void> } | undefined

export function copyCode(code: string): Promise<void> {
  if (typeof wx === 'undefined' || !wx.setClipboardData) return Promise.reject(clipboardError())
  if (copying?.code === code) return copying.task
  const task = clipboard(callbacks => wx.setClipboardData!({ data: code, ...callbacks })).then(() => undefined)
  copying = { code, task }
  const clear = () => { if (copying?.task === task) copying = undefined }
  void task.then(clear, clear)
  return task
}

export function requestWechatName(choose: (name?: string) => void): () => void {
  let button: UserInfoButton | undefined
  let active = true
  function destroy(): void {
    const current = button
    button = undefined
    try { current?.hide?.() } catch {}
    try { current?.destroy?.() } catch {}
  }
  function cancel(): void {
    active = false
    destroy()
  }
  function finish(result?: UserProfileResult): void {
    if (!active) return
    cancel()
    const denied = result?.errMsg && !/:ok\b/i.test(result.errMsg)
    choose(denied ? undefined : nickname(result?.userInfo?.nickName))
  }
  if (typeof wx !== 'undefined' && wx.createUserInfoButton) {
    try {
      const size = wx.getWindowInfo?.() ?? wx.getSystemInfoSync?.()
      const safeTop = Math.max(size?.safeArea?.top ?? 0, wx.getMenuButtonBoundingClientRect?.().bottom ?? 0)
      const safeBottom = size?.safeArea?.bottom ?? size?.windowHeight ?? 640
      const left = Math.max(0, Math.round(((size?.windowWidth ?? 360) - 216) / 2))
      const top = Math.max(0, Math.round((safeTop + safeBottom) / 2) - 24)
      button = wx.createUserInfoButton({
        type: 'text', text: '允许在挑战榜公开微信昵称', lang: 'zh_CN', withCredentials: false,
        style: {
          left, top, width: 216, height: 48,
          backgroundColor: '#ffcf42', color: '#65351b', textAlign: 'center', fontSize: 16, borderRadius: 24,
        },
      })
      button.onTap(finish)
      return cancel
    } catch {
      destroy()
    }
  }
  try {
    if (typeof wx === 'undefined' || !wx.getUserProfile) finish()
    else wx.getUserProfile({
      desc: '仅在挑战榜和擂主名片公开微信昵称，不影响上榜或分享',
      success: finish, fail: () => finish(),
    })
  } catch {
    finish()
  }
  return cancel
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
