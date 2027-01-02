import { View } from '../src/ui/kit.js'
import { Modal } from '../src/ui/modal.js'
import { Settings } from '../src/ui/settings.js'
import { ShareName } from '../src/online/platform/share-name.js'
import { checkWechatFriends } from './wechat-friends.js'
import { allocate, begin, settle } from '../src/game/rules.js'
import { submit } from '../src/online/screens/finals.js'
import { duelScreenSide } from '../src/online/duel.js'
import { drawDuelGround } from '../src/art/index.js'
import type { DailyConfig, DailyResult } from '../src/online/protocol.js'

type Point = { identifier: number; clientX: number; clientY: number }
type Touch = { touches: Point[]; changedTouches: Point[] }
type Handler = (event: Touch) => void
const handlers: Partial<Record<'start' | 'move' | 'end', Handler>> = {}
const labels: string[] = []
const context = new Proxy({
  measureText: (text: string) => ({ width: text.length * 9 }),
  createLinearGradient: () => ({ addColorStop: () => undefined }),
  fillText: (text: string) => { labels.push(text) },
  strokeText: (text: string) => { labels.push(text) },
}, {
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
labels.length = 0
drawDuelGround(context as unknown as CanvasRenderingContext2D, 360, 48, 560)
check(labels.length === 0, '互战背景不应承载阵营文字')
console.log('互战背景检查通过：阵营文字由独立计分牌呈现')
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

async function checkSettings(): Promise<void> {
  const preferences = new Map<string, boolean>()
  Object.assign(globalThis, { wx: {
    getStorageSync: (key: string) => preferences.get(key),
    setStorageSync: (key: string, value: boolean) => preferences.set(key, value),
  } })
  // 音频模块在加载时读取微信接口。
  const { AudioBus } = await import('../src/audio/index.js')
  const audio = new AudioBus()
  const settings = new Settings(modal, audio)
  const y = view.top + 24
  let homes = 0
  let timer = 0
  const render = (atHome = false) => {
    labels.length = 0
    view.begin()
    view.hit(110, view.top, 140, 48, () => { timer++ })
    settings.draw(view, atHome ? undefined : () => { homes++ })
    modal.draw(view)
  }
  const tap = (x: number, top: number) => {
    touch('start', x, top)
    touch('end', x, top)
    render()
  }
  modal.close()
  render()
  check(!labels.length, '常驻按钮不应显示设置项文字')
  tap(110, y)
  tap(28, y)
  check(timer === 1 && homes === 1 && !modal.visible, '倒计时和返回首页点击区应独立')
  render(true)
  tap(74, y)
  check(modal.visible && ['设置', '音乐', '音效', '减弱动效'].every(label => labels.includes(label)), '首页齿轮应打开统一设置')
  const current = modal.currentPage()
  tap(28, y)
  tap(74, y)
  check(homes === 1 && current(), '弹窗期间不得触发顶部按钮')
  tap(280, 364)
  check(!audio.music && audio.sound && !settings.reducedMotion, '音乐开关应独立生效')
  tap(100, 424)
  check(!audio.music && !audio.sound && !settings.reducedMotion, '音效整行应可点击')
  tap(280, 484)
  check(settings.reducedMotion && current(), '切换减弱动效应保留弹窗')
  tap(302, 292)
  check(!modal.visible, '设置应可关闭')
  const restored = new AudioBus()
  check(!restored.music && !restored.sound && new Settings(modal, restored).reducedMotion, '三项偏好应跨实例保存')
  tap(95, y + 21)
  check(modal.visible, '齿轮点击区应覆盖 44 × 44')
  modal.close()
  console.log('统一设置检查通过，入口、独立开关、弹窗隔离与偏好恢复均有效')
}

type Profile = { errMsg?: string; userInfo?: { nickName: string } }
type Read = { success: (result: Profile) => void; fail: () => void; withCredentials: boolean }

function mockNameWechat(granted: boolean, buttonAvailable = true) {
  const reads: Read[] = []
  const buttons: { text: string; style: { left: number; top: number; width: number; height: number; backgroundColor: string } }[] = []
  let tap: ((result: Profile) => void) | undefined
  Object.assign(globalThis, { wx: {
    getWindowInfo: () => ({ windowWidth: 360, windowHeight: 740, pixelRatio: 1 }),
    getSetting({ success }: { success: (result: { authSetting: { 'scope.userInfo': boolean } }) => void }) {
      success({ authSetting: { 'scope.userInfo': granted } })
    },
    createUserInfoButton: (options: typeof buttons[number]) => {
      buttons.push(options)
      if (!buttonAvailable) return undefined
      return {
        onTap(listener: (result: Profile) => void) { tap = listener },
        destroy() { tap = undefined },
      }
    },
    getUserInfo(options: Read) { reads.push(options) },
  } })
  return { reads, buttons, get tap() { return tap } }
}

async function checkShareName(): Promise<void> {
  const settle = () => new Promise<void>(resolve => setTimeout(resolve, 0))
  const make = async () => {
    modal.close()
    let shares = 0
    const saved: string[] = []
    const shareName = new ShareName(async displayName => { saved.push(displayName); return { displayName } })
    const request = () => shareName.request(modal, () => true, () => { shares++ })
    await request()
    draw()
    draw()
    return { request, saved, get shares() { return shares } }
  }

  {
    const mock = mockNameWechat(true)
    const item = await make()
    touch('start', 95, 460)
    await settle()
    check(mock.reads.length === 1 && !mock.tap, '已授权时应直接读取昵称，不再弹原生按钮')
    check(!mock.reads[0].withCredentials, '昵称读取不应请求登录态')
    mock.reads[0].success({ userInfo: { nickName: ' 测试昵称 ' } })
    await settle()
    check(item.shares === 1 && !modal.visible, '读取有效昵称后应继续分享')
  }

  {
    const mock = mockNameWechat(false)
    const item = await make()
    check(Boolean(mock.tap) && item.shares === 0 && mock.buttons.length === 1, '跨帧只挂载一次授权入口')
    const { text, style } = mock.buttons[0]
    check(text === '' && style.backgroundColor === 'rgba(0,0,0,0)', '不能另画蓝底昵称按钮')
    check(style.left === 32 && style.width === 142 && style.height === 44 &&
      style.top < 460 && style.top + style.height > 460, '原生点击区必须与说明框左侧操作重合')
    mock.tap?.({ errMsg: 'getUserInfo:ok', userInfo: { nickName: '按钮昵称' } })
    await settle()
    check(item.shares === 1 && !modal.visible && !mock.tap, '授权后应移除点击区并继续分享')
    await item.request()
    check(item.saved.length === 1 && item.saved[0] === '按钮昵称' && item.shares === 2 && !modal.visible,
      '云端确认后不应重复授权或保存')
  }

  {
    const mock = mockNameWechat(false)
    const item = await make()
    mock.tap?.({ errMsg: 'getUserInfo:fail auth deny', userInfo: { nickName: '不可使用' } })
    check(item.shares === 1 && !item.saved.length && !mock.tap, '微信拒绝时不应保存昵称或残留按钮')
  }

  {
    const mock = mockNameWechat(false)
    const item = await make()
    touch('start', 240, 460)
    check(!mock.tap && item.shares === 1 && !mock.reads.length, '暂不授权应直接分享且不取名')
    await item.request()
    check(!modal.visible && item.shares === 2, '选择跳过后不应再次询问')
  }

  {
    mockNameWechat(false, false)
    const item = await make()
    check(!item.shares, '无原生按钮时也不可自动分享')
    touch('start', 95, 460)
    check(item.shares === 1 && !modal.visible, '无原生按钮时点击后应直接分享')
  }

  {
    const mock = mockNameWechat(false)
    const item = await make()
    const late = mock.tap
    modal.show('公开擂台', [])
    late?.({ errMsg: 'getUserInfo:ok' })
    check(!mock.tap && !mock.reads.length && !item.shares, '切换弹窗后必须清理原生入口并忽略迟到回调')
    modal.close()
  }
}

function play(targets: number[]) {
  let game = begin({ id: 'daily-check', seed: 2, startedAt: 1, start: '换十只' })
  for (const target of targets) {
    game = allocate(game, game.count, target)
    if (game.phase === 'battle') game = settle(game, '')
  }
  return game
}
const ticket: DailyConfig = { date: '2026-12-23', version: '0.3.0', seed: 2, rule: '' }

async function checkDailySync(): Promise<void> {
  await checkSettings()
  await checkShareName()
  console.log('分享挑战昵称检查通过：原生按钮、昵称读取、拒绝与降级')
  await checkWechatFriends()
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
