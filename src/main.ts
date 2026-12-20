import { Ads } from './ads/index.js'
import { adPreview, partyPreview } from './ads/preview.js'
import { drawMeadow } from './art/index.js'
import { AudioBus } from './audio/index.js'
import { wechat } from './audio/wechat.js'
import { Navigation } from './home/navigation.js'
import { drawHome } from './home/screen.js'
import { enabled as cloudEnabled } from './online/client.js'
import { Online } from './online/index.js'
import { trackGame } from './ops/index.js'
import { Party } from './party/index.js'
import { Session } from './session/index.js'
import { showHistory } from './ui/battle/index.js'
import { drawBoxScreen, drawDraft } from './ui/draft/index.js'
import { EndScreen, type EndMenu } from './ui/end/index.js'
import { View } from './ui/kit.js'
import { Modal } from './ui/modal.js'
import { Settings } from './ui/settings.js'
import { Village } from './village/index.js'

const audio = new AudioBus()
const view = new View()
const modal = new Modal(() => view.block())
const session = new Session(audio, modal)
const settings = new Settings()
const endScreen = new EndScreen(modal)
const online = new Online(session, modal, audio)
const village = new Village(modal, online.save)
const party = new Party(audio, modal)
const navigation = new Navigation(session, modal, online, village, party)
const ads = new Ads(modal, navigation.startParty, () => village.refresh())
let hiddenAt: number | undefined
let backgroundMs = 0
let framePending = false

session.onCommit = game => {
  online.commit(game)
  if (online.competitive) return
  village.commit(game)
  trackGame(game, game.mode)
}

if (session.phase === 'box' && !online.competitive) trackGame(session.game, session.game.mode)

const destinations = [{ label: '动物村', run: () => {
  modal.close()
  village.open()
} }]
if (cloudEnabled) destinations.push({ label: '联网菜单', run: () => online.menu() })

function existingParty(): void {
  modal.show('已有狂欢进度', ['不会替换已有队伍。退出已有狂欢后，才能用本局阵容开始新测试。'], [
    { label: '继续已有狂欢', run: () => {
      modal.close()
      navigation.actions.play()
    } },
    { label: '退出已有狂欢', run: party.confirmExit },
  ])
}

function resultMenu(): EndMenu {
  const { game, history } = session
  if (online.competitive || session.phase !== 'result') return {}
  const won = history[history.length - 1].battle.result === '胜利'
  const ready = village.ready(game)
  const menu: EndMenu = { destinations }
  if (cloudEnabled) {
    menu.share = () => online.shareResult()
    if (won) menu.board = () => online.victoryBoard()
  }
  if (!ready) menu.hint = '基础材料尚未确认，可到动物村查看同步状态。'
  else if (village.snapshot) menu.hint = `动物村现有 ${village.snapshot.materials} 份材料。`
  if (adPreview) {
    if (won) {
      menu.party = party.phase ? { label: '已有狂欢', run: existingParty }
        : partyPreview(modal, game, navigation.startParty)
    }
    if (!game.tutorial && !party.phase) {
      menu.reward = { label: '广告测试', badge: '测试', run: navigation.previewAds }
    }
  } else if (!game.tutorial && cloudEnabled && ready && !party.phase) {
    const rewards = ads.update(game, won)
    menu.party = rewards?.party
    menu.reward = rewards?.more
  }
  return menu
}

function drawBoxMenu(): void {
  if (online.competitive) {
    view.button('竞技菜单', 90, view.bottom - 50, 180, 44, () => online.menu())
    return
  }
  if (!cloudEnabled) return village.button(view, 99, view.bottom - 50, 162)
  view.button('更多', 110, view.bottom - 50, 140, 44,
    () => modal.show('更多', ['开箱前也可以先逛逛动物村。'], destinations), '#fff3cd')
}

function assign(target: number): void {
  session.assign(target)
}

function history(kind: 'log' | 'rank'): void {
  showHistory(modal, session.history, kind)
}

function drawScene(timeMs: number): void {
  const { phase, game } = session
  const { reducedMotion } = settings
  const sceneryTime = reducedMotion ? 0 : timeMs - backgroundMs
  drawMeadow(view.ctx, view.width, view.height, sceneryTime)
  online.checkClosed()
  if (online.replaying) {
    audio.scene('draft')
    online.draw(view, timeMs, reducedMotion)
    return
  }
  if (village.visible) {
    audio.scene('draft')
    village.draw(view, online.original, sceneryTime)
    return
  }
  if (navigation.home) {
    audio.scene('draft')
    drawHome(view, sceneryTime, navigation.state, navigation.actions)
    return
  }
  if (navigation.showingParty && party.draw(view, timeMs, reducedMotion)) return
  if (online.draw(view, timeMs, reducedMotion)) {
    audio.scene('draft')
    return
  }
  if (!online.competitive) village.commit(game)
  if (phase === 'battle') {
    audio.scene(game.count === 10 ? 'boss' : 'trial')
    session.drawBattle(view, timeMs, reducedMotion)
    if (session.game === game) return
    if (online.competitive && online.draw(view, timeMs, reducedMotion)) {
      audio.scene('draft')
      return
    }
  }

  audio.scene('draft')
  switch (session.phase) {
    case 'box':
      drawBoxScreen(view, sceneryTime, () => assign(0))
      drawBoxMenu()
      break
    case 'draft':
      drawDraft(view, modal, session.game, assign, history)
      break
    case 'feedback':
      session.drawFeedback(view, timeMs)
      break
    case 'trial':
    case 'result':
      endScreen.draw(view, session, sceneryTime, resultMenu())
      break
  }
}

function scheduleFrame(): void {
  if (framePending || hiddenAt !== undefined) return
  framePending = true
  requestAnimationFrame(frame)
}

function frame(): void {
  framePending = false
  if (hiddenAt !== undefined) return
  view.begin()
  drawScene(Date.now())
  modal.draw(view)
  settings.draw(view, audio, navigation.home && !modal.visible ? undefined : navigation.goHome)
  scheduleFrame()
}

wechat?.onHide?.(() => {
  if (hiddenAt !== undefined) return
  hiddenAt = Date.now()
  view.block()
  session.pause()
  party.pause()
  online.pausePlayback()
})

wechat?.onShow?.(() => {
  if (hiddenAt === undefined) return
  backgroundMs += Math.max(0, Date.now() - hiddenAt)
  hiddenAt = undefined
  scheduleFrame()
})

scheduleFrame()
