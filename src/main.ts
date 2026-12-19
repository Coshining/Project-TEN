import { drawMeadow } from './art/index.js'
import { AudioBus } from './audio/index.js'
import { Session } from './session/index.js'
import { showHistory } from './ui/battle/index.js'
import { drawBoxScreen, drawDraft } from './ui/draft/index.js'
import { EndScreen } from './ui/end/index.js'
import { View } from './ui/kit.js'
import { Modal } from './ui/modal.js'
import { Settings } from './ui/settings.js'

const audio = new AudioBus()
const view = new View()
const modal = new Modal()
const session = new Session(audio, modal)
const settings = new Settings()
const endScreen = new EndScreen()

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
  if (phase === 'battle') {
    audio.scene(game.count === 10 ? 'boss' : 'trial')
    session.drawBattle(view, timeMs, reducedMotion)
    if (session.game === game) return
  }

  audio.scene('draft')
  switch (session.phase) {
    case 'box':
      drawBoxScreen(view, modal, sceneryTime, () => assign(0))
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
