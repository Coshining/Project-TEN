export type WechatFailure = { errno?: number; errMsg?: string }

declare const wx: {
  getPrivacySetting?(options: { success(value: { needAuthorization: boolean }): void; fail(): void }): void
  requirePrivacyAuthorize?(options: { success(): void; fail(error?: WechatFailure): void }): void | Promise<void>
}

export function privacyError(error?: WechatFailure): Error | undefined {
  const { errno, errMsg = '' } = error ?? {}
  if (errno === 112 || /not declared/i.test(errMsg)) {
    return new Error('小游戏隐私指引尚未声明此项信息，请联系开发者。')
  }
  if (errno === 1025 || errno === 1026 || /official popup|announce your privacy|privacy pop-up/i.test(errMsg)) {
    return new Error('小游戏隐私配置未完成，请联系开发者。')
  }
  if (errno === 104 || /privacy permission is not authorized/i.test(errMsg)) {
    return new Error('尚未同意微信隐私指引，请稍后重试。')
  }
}

export function requireWechatPrivacy(): Promise<void> {
  return new Promise((resolve, reject) => {
    // 旧基础库由各原生接口自行处理权限，不模拟授权结果。
    if (typeof wx === 'undefined' || !wx.requirePrivacyAuthorize) return resolve()
    const fail = (error?: WechatFailure) => {
      console.warn('[ten:privacy] requirePrivacyAuthorize', error?.errno ?? 'failed')
      reject(privacyError(error) ?? new Error('微信隐私确认未完成，请稍后重试。'))
    }
    const confirm = () => {
      try {
        const task = wx.requirePrivacyAuthorize!({ success: () => resolve(), fail })
        if (task && typeof task.then === 'function') void task.then(() => resolve(), fail)
      } catch { fail() }
    }
    try {
      if (!wx.getPrivacySetting) return confirm()
      wx.getPrivacySetting({
        success: result => result?.needAuthorization === false ? resolve() : confirm(),
        fail: confirm,
      })
    } catch { confirm() }
  })
}
