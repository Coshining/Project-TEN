import { Ads } from './ads/index.js'
import { drawMeadow } from './art/index.js'
import { AudioBus } from './audio/index.js'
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
const modal = new Modal()
const session = new Session(audio, modal)
const settings = new Settings()
const endScreen = new EndScreen()
const online = new Online(session, modal, audio)
const village = new Village(modal, online.save)
const party = new Party(audio, modal)
const ads = new Ads(modal, entry => party.start(entry), () => village.refresh())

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
  if (!cloudEnabled) {
    const width = 162
    village.button(view, (view.width - width) / 2, top, width)
    return
  }
  const won = history[history.length - 1]?.battle.result === '胜利'
  const offer = game.phase === 'result' && village.ready(game) && !game.tutorial
    && ads.draw(view, game, won, 202, top, 146)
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
  const sceneryTime = reducedMotion ? 0 : timeMs
  drawMeadow(view.ctx, view.width, view.height, sceneryTime)
  if (party.draw(view, timeMs, reducedMotion)) return
  if (online.draw(view, timeMs, reducedMotion)) {
    audio.scene('draft')
    return
  }
  if (!online.competitive && village.draw(view, game)) {
    audio.scene('draft')
    return
  }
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
      drawBoxScreen(view, modal, sceneryTime, () => assign(0))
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

function frame(): void {
  view.begin()
  drawScene(Date.now())
  settings.draw(view, audio)
  modal.draw(view)
  requestAnimationFrame(frame)
}

requestAnimationFrame(frame)
