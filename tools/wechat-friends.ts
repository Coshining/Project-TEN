import assert from 'node:assert/strict'
import type { WechatFailure } from '../src/online/platform/privacy.js'
import { loadWechatBoard } from '../src/online/victory/wechat.js'

type Failure = WechatFailure & { err_code?: string | number }
type Options = { success(result: { cloudID?: string }): void; fail(error: Failure): void }
type Privacy = { success(): void; fail(error: Failure): void }

function install(authorize: (options: Privacy) => void, read: (options: Options) => void, canIUse?: () => boolean) {
  Object.assign(globalThis, { wx: { requirePrivacyAuthorize: authorize, getRelationFriendList: read, canIUse } })
}

async function checkOrder(): Promise<void> {
  const calls: string[] = []
  let pending: Privacy | undefined
  install(options => {
    calls.push('privacy')
    pending = options
  }, ({ success }) => {
    calls.push('friends')
    success({})
  })
  const result = assert.rejects(loadWechatBoard(), /未返回好友云凭据/)
  await Promise.resolve()
  assert.deepEqual(calls, ['privacy'], '隐私授权完成前不应读取同玩好友')
  assert(pending)
  pending.success()
  await result
  assert.deepEqual(calls, ['privacy', 'friends'])
}

async function checkDesktop(): Promise<void> {
  const calls: string[] = []
  Object.assign(globalThis, { wx: {
    getPrivacySetting({ success }: { success(value: { needAuthorization: boolean }): void }) {
      success({ needAuthorization: false })
    },
    requirePrivacyAuthorize({ fail }: Privacy) { fail({ errno: 1026 }) },
    checkSession({ fail }: Privacy) { calls.push('check'); fail({}) },
    login({ success }: Privacy) { calls.push('login'); success() },
    getRelationFriendList({ success }: Options) { calls.push('friends'); success({ cloudID: 'test-id' }) },
  } })
  const list = await loadWechatBoard(async id => { assert.equal(id, 'test-id'); return [] })
  assert.deepEqual(list, [])
  assert.deepEqual(calls, ['check', 'login', 'friends'])
}

async function checkPrivacyFailures(): Promise<void> {
  const cases: [Failure, RegExp][] = [
    [{ errno: 1026, errMsg: 'getRelationFriendList:fail please go to mp open official popup or use wx.onNeedPrivacyAuthorization to announce your privacy' }, /隐私配置/],
    [{ errno: 1025 }, /隐私配置/],
    [{ errno: 112 }, /隐私指引尚未声明/],
    [{ errno: 104, errMsg: 'getRelationFriendList:fail auth deny' }, /尚未同意微信隐私指引/],
  ]
  for (const [failure, expected] of cases) {
    let reads = 0
    install(({ fail }) => fail(failure), ({ success }) => {
      reads++
      success({})
    })
    await assert.rejects(loadWechatBoard(), expected)
    assert.equal(reads, 0, '拒绝隐私授权后不应读取同玩好友')
    install(({ success }) => success(), ({ fail }) => fail(failure))
    await assert.rejects(loadWechatBoard(), expected)
  }
}

async function checkDisabled(): Promise<void> {
  install(({ success }) => success(), ({ fail }) => fail({
    errno: 1423001, errMsg: 'getRelationFriendList:fail',
  }))
  await assert.rejects(loadWechatBoard(), /游戏互动信息.*未开通/)
}

async function checkCompatibility(): Promise<void> {
  let prompts = 0
  const authorize = ({ success }: Privacy) => { prompts++; success() }
  const read = ({ success }: Options) => success({})
  install(authorize, read, () => false)
  await assert.rejects(loadWechatBoard(), /不支持同玩互动好友/)
  install(authorize, read, () => { throw new Error('private detail') })
  await assert.rejects(loadWechatBoard(), { message: '暂时无法获取同玩互动好友，请稍后重试。' })
  assert.equal(prompts, 0)
}

export async function checkWechatFriends(): Promise<void> {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'wx')
  try {
    await checkOrder()
    await checkPrivacyFailures()
    install(({ success }) => success(), ({ fail }) => fail({ errno: 0, err_code: '-12006' }))
    await assert.rejects(loadWechatBoard(), /未授权游戏互动信息.*设置/)
    await checkCompatibility()
    await checkDesktop()
    await checkDisabled()
    console.log('微信好友榜检查通过：隐私授权顺序、两阶段隐私失败、同玩拒绝与版本兼容')
  } finally {
    if (original) Object.defineProperty(globalThis, 'wx', original)
    else Reflect.deleteProperty(globalThis, 'wx')
  }
}
