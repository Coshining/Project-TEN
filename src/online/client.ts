import { cloudFunction, type Action, type ErrorCode, type TenData, type TenRequest, type TenResponse } from './protocol.js'

declare const __WX_ENV__: string
declare const wx: {
  cloud?: {
    init(options: { env: string }): void
    callFunction<Kind extends Action>(options: {
      name: string
      data: TenRequest<Kind>
    }): Promise<{ result: TenResponse<Kind> }>
  }
}

const environment = typeof __WX_ENV__ === 'string' ? __WX_ENV__.trim() : ''
export const enabled: boolean = Boolean(environment && typeof wx !== 'undefined' && wx.cloud)
let initialized = false

const reasons: Record<ErrorCode, string> = {
  INVALID: '提交内容无效', UNAVAILABLE: '服务暂不可用', EXPIRED: '题目或挑战已过期',
  NOT_FOUND: '记录不存在', CONFLICT: '记录已经更新，请重新获取', VERSION: '规则版本不兼容',
  LIMIT: '请求过于频繁，请稍后重试', FORBIDDEN: '无权进行此操作',
}
const requestTimeoutMs = 15_000

export async function call<Kind extends Action>(request: TenRequest<Kind>): Promise<TenData<Kind>> {
  if (!enabled || !wx.cloud) throw new Error('微信云服务未启用，可继续普通冒险。')
  let response: TenResponse<Kind>
  try {
    if (!initialized) {
      wx.cloud.init({ env: environment })
      initialized = true
    }
    let timeout: ReturnType<typeof setTimeout> | undefined
    try {
      const reply = await Promise.race([
        wx.cloud.callFunction<Kind>({ name: cloudFunction, data: request }),
        new Promise<never>((_, reject) => {
          timeout = setTimeout(() => reject(new Error('timeout')), requestTimeoutMs)
        }),
      ])
      response = reply.result
    } finally {
      if (timeout) clearTimeout(timeout)
    }
  } catch {
    throw new Error('无法连接微信云服务，请检查网络后重试。')
  }
  if (!response || typeof response.ok !== 'boolean') throw new Error('云端响应异常，请稍后重试。')
  if (!response.ok) throw new Error(response.message || reasons[response.code] || '云端没有接受本次请求。')
  if (response.data === undefined) throw new Error('云端未返回结果，请稍后重试。')
  return response.data
}
