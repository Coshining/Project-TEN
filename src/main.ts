import { Ads } from './ads/index.js'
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
const ads = new Ads(modal, navigation.startParty)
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

function existingParty(): void {
  modal.show('已有狂欢进度', ['可以继续当前狂欢，或退出后再开始新的狂欢。'], [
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
  const menu: EndMenu = { settlement: village.settlementFor(game) }
  if (cloudEnabled) {
    menu.share = () => online.shareResult()
    menu.shareSetup = () => online.prepareShareResult()
    menu.shareNative = () => online.shareNameWaiting()
    menu.shareLayout = rect => online.layoutShareButton(rect)
    if (won) menu.board = () => online.victoryBoard()
  }
  menu.party = party.phase ? { label: '已有狂欢', run: existingParty } : ads.update(game, won, village.ready(game))
  return menu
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
