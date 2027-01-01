import { call } from '../client.js'
import { privacyError, requireWechatPrivacy, type WechatFailure } from '../platform/privacy.js'
import type { VictoryEntry } from './protocol.js'

type FriendFailure = WechatFailure & { err_code?: string | number }

declare const wx: {
  canIUse?(feature: string): boolean
  getRelationFriendList?(options: {
    success: (result: { cloudID?: string }) => void
    fail: (error: FriendFailure) => void
  }): void
  openSetting?(options: { fail: () => void }): void
  showToast?(options: { title: string; icon: 'none' }): void
}

const unsupported = '当前微信不支持同玩互动好友，请更新微信后重试。'
const unavailable = '暂时无法获取同玩互动好友，请稍后重试。'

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
  return new Promise((resolve, reject) => {
    try {
      readFriends({
        success(result) {
          const cloudID = result?.cloudID
          if (typeof cloudID !== 'string' || !cloudID.trim()) {
            reject(new Error('微信未返回好友云凭据，请确认小游戏已开通云开发。'))
            return
          }
          resolve(cloudID)
        },
        fail(error) {
          const privacy = privacyError(error)
          if (privacy) {
            console.warn('[ten:privacy] getRelationFriendList', typeof error.errno === 'number' ? error.errno : 'failed')
            return reject(privacy)
          }
          const message = error?.errMsg ?? ''
          const denied = String(error?.err_code) === '-12006' || /deny|denied|cancel|拒绝|取消/i.test(message)
          if (denied) reject(new Error('未授权游戏互动信息。可点「设置」开启授权后重试。'))
          else if (/not supported|not support|不支持/i.test(message)) reject(new Error(unsupported))
          else reject(new Error(unavailable))
        },
      })
    } catch {
      reject(new Error(unavailable))
    }
  })
}

export async function loadWechatBoard(): Promise<VictoryEntry[]> {
  const cloudID = await friendCloudID()
  try {
    return await call<'victoryWechat'>({ action: 'victoryWechat', cloudID })
  } catch {
    throw new Error('微信好友榜加载失败，请检查网络后重试。')
  }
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
