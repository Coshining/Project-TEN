import { View } from '../src/ui/kit.js'
import { Modal } from '../src/ui/modal.js'
import { requestWechatName } from '../src/online/platform/wechat.js'
import { ShareName } from '../src/online/platform/share-name.js'
import { allocate, begin, settle } from '../src/game/rules.js'
import { submit } from '../src/online/screens/finals.js'
import { duelScreenSide } from '../src/online/duel.js'
import type { DailyConfig, DailyResult } from '../src/online/protocol.js'

type Point = { identifier: number; clientX: number; clientY: number }
type Touch = { touches: Point[]; changedTouches: Point[] }
type Handler = (event: Touch) => void
const handlers: Partial<Record<'start' | 'move' | 'end', Handler>> = {}
const context = new Proxy({ measureText: (text: string) => ({ width: text.length * 9 }) }, {
  get(target, key) {
    return key in target ? Reflect.get(target, key) : () => undefined
  },
})
Object.assign(globalThis, { wx: {
  createCanvas: () => ({ width: 360, height: 740, getContext: () => context }),
  getWindowInfo: () => ({ windowWidth: 360, windowHeight: 740, pixelRatio: 1 }),
  onTouchStart: (handler: Handler) => { handlers.start = handler },
  onTouchMove: (handler: Handler) => { handlers.move = handler },
  onTouchEnd: (handler: Handler) => { handlers.end = handler },
  onTouchCancel: () => undefined,
} })

const view = new View()
const modal = new Modal(() => view.block())
let selected = 0
let action = 0
let visible: number[] = []
modal.showRows('滚动检查', Array.from({ length: 30 }, (_, index) => ({
  height: 48,
  draw(current, left, top, width) {
    visible.push(index)
    current.hit(left, top, width, 48, () => { selected++ })
  },
})), { actions: [{ label: '固定按钮', run: () => { action++ } }] })
function draw(): void {
  visible = []
  view.begin()
  view.overlay()
  modal.draw(view)
}
function touch(kind: 'start' | 'move' | 'end', horizontal: number, vertical: number): void {
  const point = { identifier: 1, clientX: horizontal, clientY: vertical }
  handlers[kind]?.({ touches: kind === 'end' ? [] : [point], changedTouches: [point] })
}
function check(condition: boolean, message: string): void {
  if (!condition) throw new Error(message)
}
draw()
const first = visible[0]
touch('start', 180, 400)
draw()
touch('move', 180, 250)
draw()
touch('move', 180, 180)
touch('end', 180, 180)
draw()
check(visible[0] > first, '跨帧手势未滚动')
check(selected === 0, '滚动误触列表行')
touch('start', 180, 200)
draw()
touch('end', 180, 200)
check(selected === 1, '重绘后列表轻点失效')
draw()
touch('start', 180, 686)
touch('end', 180, 686)
check(action === 1, '固定按钮不可点击')
console.log('界面交互检查通过，跨帧滚动、轻点、固定操作均有效')

type Profile = { errMsg?: string; userInfo?: { nickName: string } }
type Read = { success: (result: Profile) => void; fail: () => void; withCredentials: boolean }
type Setting = { success: (result: { authSetting: { 'scope.userInfo': boolean } }) => void }

function mockWechat(granted: boolean, privacy: boolean) {
  const reads: Read[] = []
  let tap: ((result: Profile) => void) | undefined
  Object.assign(globalThis, { wx: {
    requirePrivacyAuthorize({ success, fail }: { success: () => void; fail: () => void }) {
      if (privacy) success()
      else fail()
    },
    getSetting({ success }: Setting) { success({ authSetting: { 'scope.userInfo': granted } }) },
    createUserInfoButton: () => ({ onTap(listener: (result: Profile) => void) { tap = listener } }),
    getUserInfo(options: Read) { reads.push(options) },
  } })
  return { reads, get tap() { return tap } }
}

function promptName(granted = false, privacy = true) {
  const names: (string | undefined)[] = []
  let publish: (() => void) | undefined
  const wx = mockWechat(granted, privacy)
  const cancel = requestWechatName(name => names.push(name), read => { publish = read })
  check(!wx.reads.length, '玩家确认公开前不应读取昵称')
  return { ...wx, publish, cancel, names }
}

for (const nickName of [undefined, '', '微信用户', 'WeChat User']) {
  const first = promptName()
  first.tap?.({ errMsg: 'getUserInfo:ok', userInfo: nickName === undefined ? undefined : { nickName } })
  check(first.reads.length === 1, '分享挑战：原生按钮授权成功后未通过 wx.getUserInfo 读取昵称')
  check(!first.reads[0].withCredentials, '昵称读取不应请求登录态')
  first.reads[0].success({ userInfo: { nickName: ' 测试昵称 ' } })
  check(first.names.length === 1 && first.names[0] === '测试昵称', '未使用有效微信昵称')
}
const direct = promptName()
direct.tap?.({ userInfo: { nickName: '按钮昵称' } })
check(direct.names[0] === '按钮昵称' && !direct.reads.length, '按钮已返回昵称时无需重复读取')
const denied = promptName()
denied.tap?.({ errMsg: 'getUserInfo:fail auth deny', userInfo: { nickName: '不可使用' } })
check(!denied.reads.length && denied.names.length === 1 && !denied.names[0], '拒绝后应保留原名并继续分享')
const blocked = promptName(false, false)
check(!blocked.tap && !blocked.publish && blocked.names.length === 1 && !blocked.names[0], '拒绝隐私授权后仍请求昵称')
const granted = promptName(true)
check(!granted.tap && !!granted.publish, '已授权时应单独确认是否公开')
granted.publish?.()
granted.publish?.()
check(granted.reads.length === 1, '重复点击不应重复读取')
granted.cancel()
granted.reads[0].success({ userInfo: { nickName: '已取消' } })
check(!granted.names.length, '取消后不应处理迟到昵称')
const failed = promptName(true)
failed.publish?.()
failed.reads[0].fail()
check(failed.names.length === 1 && !failed.names[0], '获取失败不应阻止分享')

function clickNameChoice(x: number, y: number) {
  const { reads } = mockWechat(true, true)
  let shares = 0
  new ShareName().start(modal, () => true, () => { shares++ })
  draw()
  check(!reads.length && !shares && modal.visible, '已授权时仍需等待玩家选择是否公开')
  touch('start', x, y)
  touch('end', x, y)
  return { reads, get shares() { return shares } }
}
const publish = clickNameChoice(180, 370)
check(publish.reads.length === 1 && !publish.shares, '点击允许公开应先读取昵称')
publish.reads[0].fail()
check(publish.shares === 1 && !modal.visible, '读取失败仍应完成本次分享')
const skip = clickNameChoice(254, 497)
check(!skip.reads.length && skip.shares === 1 && !modal.visible, '跳过应直接分享且不读昵称')
const cancel = clickNameChoice(105, 497)
check(!cancel.reads.length && !cancel.shares && !modal.visible, '取消不应触发分享或读取')

function play(targets: number[]) {
  let game = begin({ id: 'daily-check', seed: 2, startedAt: 1, start: '换十只' })
  for (const target of targets) {
    game = allocate(game, game.count, target)
    if (game.phase === 'battle') game = settle(game, '')
  }
  return game
}
const ticket: DailyConfig = { date: '2026-12-23', version: '0.3.0', seed: 2, rule: '' }
console.log('分享挑战昵称检查通过：首次授权、已授权确认、拒绝、取消及失败降级')

async function checkDailySync(): Promise<void> {
  let cloudCalls = 0
  const failedDaily = await submit(play([0, 1, 1, 0, 1, 0, 6, 4, 4, 6]), { kind: 'daily', config: ticket }, async () => {
    cloudCalls++
    throw new Error('失败局不应请求云端')
  })
  check(cloudCalls === 0 && !failedDaily.cleared && failedDaily.board.best === null, '每日失败局不应同步云端或产生榜单记录')
  const cloudResult: DailyResult = {
    cleared: true, score: { seconds: 15, hp: 1, maxHp: 1 },
    board: { date: ticket.date, version: ticket.version, leaders: [], best: null },
  }
  const wonDaily = await submit(play(Array<number>(10).fill(0)), { kind: 'daily', config: ticket }, async () => {
    cloudCalls++
    return cloudResult
  })
  check(cloudCalls === 1 && wonDaily.cleared, '每日通关局应同步云端')
check(duelScreenSide('attacker', 'ally') === 'bottom', '攻方回放应把当前用户队伍放在下方')
check(duelScreenSide('attacker', 'enemy') === 'top', '攻方回放应把对手队伍放在上方')
check(duelScreenSide('defender', 'enemy') === 'bottom', '守方回放应把当前用户队伍放在下方')
check(duelScreenSide('defender', 'ally') === 'top', '守方回放应把对手队伍放在上方')
  console.log('每日挑战同步检查通过：失败本地结算，通关提交云端')
console.log('对战阵营显示检查通过：当前用户队伍固定在下方')
}

void checkDailySync().catch(error => {
  console.error(error)
  process.exitCode = 1
})
