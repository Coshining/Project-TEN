import { Ads } from './ads/index.js'
import { adPreview } from './ads/preview.js'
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
import { EndScreen } from './ui/end/index.js'
import { View } from './ui/kit.js'
import { Modal } from './ui/modal.js'
import { Settings } from './ui/settings.js'
import { Village } from './village/index.js'

const audio = new AudioBus()
const view = new View()
const modal = new Modal(() => view.block())
const session = new Session(audio, modal)
const settings = new Settings()
const endScreen = new EndScreen()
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

function drawMenu(): void {
  const { game, history } = session
  const top = view.bottom - 50
  const preview = adPreview && !online.competitive && game.phase === 'result' && !game.tutorial
  if (preview) {
    const left = cloudEnabled ? 202 : 186
    view.button('广告测试', left, top, view.width - left - 12, 44, navigation.previewAds)
  }
  if (!cloudEnabled) {
    const width = 162
    village.button(view, preview ? 12 : (view.width - width) / 2, top, width)
    return
  }
  const won = history[history.length - 1]?.battle.result === '胜利'
  const reward = !preview && !party.phase && game.phase === 'result' && village.ready(game)
    ? ads.update(game, won) : undefined
  if (reward) view.button(reward.label, 202, top, 146, 44, reward.run, '#ffefab')
  const offer = preview || reward
  const width = offer ? 89 : 162
  village.button(view, 12, top, width)
  view.button(offer ? '联网' : '联网菜单', offer ? 107 : 186, top, width, 44, () => online.menu(), '#ffe6ad')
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
      if (online.competitive) view.button('竞技菜单', 90, view.bottom - 50, 180, 44, () => online.menu())
      else drawMenu()
      break
    case 'draft':
      drawDraft(view, modal, session.game, assign, history)
      break
    case 'feedback':
      session.drawFeedback(view, timeMs)
      break
    case 'trial':
    case 'result':
      endScreen.draw(view, session)
      if (session.phase === 'result' && !online.competitive) drawMenu()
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
