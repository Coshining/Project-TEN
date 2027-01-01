import { call } from '../client.js'
import { privacyError, requireWechatPrivacy, type WechatFailure } from '../platform/privacy.js'
import type { VictoryEntry } from './protocol.js'

type FriendFailure = WechatFailure & { err_code?: string | number }
type SessionOptions = { success(): void; fail(error?: WechatFailure): void }

declare const wx: {
  canIUse?(feature: string): boolean
  checkSession?(options: SessionOptions): void
  login?(options: SessionOptions): void
  getRelationFriendList?(options: {
    success: (result: { cloudID?: string }) => void
    fail: (error: FriendFailure) => void
  }): void | Promise<{ cloudID?: string }>
  openSetting?(options: { fail: () => void }): void
  showToast?(options: { title: string; icon: 'none' }): void
}

const unsupported = '当前微信不支持同玩互动好友，请更新微信后重试。'
const unavailable = '暂时无法获取同玩互动好友，请稍后重试。'
const notEnabled = '小游戏「游戏互动信息」能力未开通，请联系开发者。'

function ensureSession(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (!wx.checkSession || !wx.login) return resolve()
    const fail = (error?: WechatFailure) => {
      console.warn('[ten:friends] login', error?.errno ?? 'failed')
      reject(new Error('微信登录状态失效，请重新进入游戏。'))
    }
    try {
      wx.checkSession({ success: () => resolve(), fail() {
        try { wx.login!({ success: () => resolve(), fail }) } catch { fail() }
      } })
    } catch { fail() }
  })
}

function friendReader() {
  try {
    if (typeof wx === 'undefined' || typeof wx.getRelationFriendList !== 'function' ||
        wx.canIUse?.('getRelationFriendList') === false) return undefined
    return wx.getRelationFriendList.bind(wx)
  } catch {
    throw new Error(unavailable)
  }
}

async function friendCloudID(): Promise<string> {
  const readFriends = friendReader()
  if (!readFriends) throw new Error(unsupported)
  await requireWechatPrivacy()
  await ensureSession()
  return new Promise((resolve, reject) => {
    const success = (result: { cloudID?: string }) => {
      const cloudID = result?.cloudID
      if (typeof cloudID !== 'string' || !cloudID.trim()) {
        return reject(new Error('微信未返回好友云凭据，请确认小游戏已开通云开发。'))
      }
      resolve(cloudID)
    }
    const fail = (error?: FriendFailure) => {
      const privacy = privacyError(error)
      const message = error?.errMsg ?? ''
      const code = [error?.err_code, error?.errno].find(value => /^-?[1-9]\d{0,8}$/.test(String(value)))
      const denied = String(code) === '-12006' || /deny|denied|cancel|拒绝|取消/i.test(message)
      const missing = /not support|not implement|unsupported|not available|不支持/i.test(message)
      const login = /session|login|登录/i.test(message)
      const disabled = String(code) === '1423001'
      console.warn('[ten:friends] getRelationFriendList', code ?? 'unknown',
        privacy ? 'privacy' : denied ? 'denied' : disabled ? 'not-enabled' : missing ? 'unsupported' : login ? 'login' : 'failed')
      if (privacy) return reject(privacy)
      if (denied) return reject(new Error('未授权游戏互动信息。可点「设置」开启授权后重试。'))
      if (disabled) return reject(new Error(notEnabled))
      if (missing) return reject(new Error(unsupported))
      if (login) return reject(new Error('微信登录状态异常，请重新进入游戏。'))
      reject(new Error(`微信未能读取同玩好友${code ? `（${code}）` : ''}，请稍后重试。`))
    }
    try {
      const task = readFriends({ success, fail })
      if (task && typeof task.then === 'function') void task.then(success, fail)
    } catch { fail() }
  })
}

export async function loadWechatBoard(
  fetchBoard: (cloudID: string) => Promise<VictoryEntry[]> = cloudID => call<'victoryWechat'>({ action: 'victoryWechat', cloudID }),
): Promise<VictoryEntry[]> {
  const cloudID = await friendCloudID()
  return fetchBoard(cloudID)
}

export function openWechatSettings(): void {
  if (typeof wx === 'undefined') return
  const fail = () => wx.showToast?.({ title: '无法打开设置，请更新微信后重试', icon: 'none' })
  try {
    if (typeof wx.openSetting !== 'function') return fail()
    wx.openSetting({ fail })
  } catch {
    fail()
  }
}
