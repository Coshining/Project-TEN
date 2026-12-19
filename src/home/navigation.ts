import type { PartyEntry } from '../collection/protocol.js'
import { enabled } from '../online/client.js'
import type { Online } from '../online/index.js'
import type { Party } from '../party/index.js'
import type { Session } from '../session/index.js'
import { reportLines } from '../ui/battle/index.js'
import { stageName } from '../ui/battle/reports.js'
import { instructions } from '../ui/draft/box.js'
import type { Modal } from '../ui/modal.js'
import type { Village } from '../village/index.js'
import type { HomeActions, HomeState } from './screen.js'

type Destination = 'home' | 'game' | 'party'
type Adventure = Pick<HomeState, 'primary' | 'secondary' | 'progress'>

export class Navigation {
  private destination: Destination = 'home'
  readonly actions: HomeActions

  constructor(
    private readonly session: Session,
    private readonly modal: Modal,
    private readonly online: Online,
    private readonly village: Village,
    private readonly party: Party,
  ) {
    online.onEnter = () => this.enterGame()
    const verified = (action: () => void) => () => {
      if (online.available()) action()
    }
    this.actions = {
      play: verified(() => this.play()),
      alternate: verified(() => this.alternate()),
      daily: verified(() => online.daily()),
      friends: verified(() => online.friends()),
      history: verified(() => enabled ? online.history() : this.localHistory()),
      village: verified(() => village.open()),
      book: verified(() => village.open(true)),
      help: () => instructions(modal),
      menu: verified(() => this.menu()),
    }
    if (!online.competitive && session.phase === 'result') village.commit(session.game)
    else village.refresh()
  }

  get home(): boolean {
    return this.destination === 'home' && !this.village.visible && !this.online.replaying
  }

  get showingParty(): boolean {
    return this.destination === 'party' && Boolean(this.party.phase)
  }

  get state(): HomeState {
    return { ...this.adventure(), online: enabled, collection: this.village.snapshot }
  }

  readonly goHome = (): void => {
    this.modal.close()
    this.village.close()
    this.session.pause()
    this.party.pause()
    this.online.pause()
    this.destination = 'home'
  }

  readonly startParty = (entry: PartyEntry): void => {
    this.party.start(entry)
    if (this.destination === 'game' && !this.online.competitive && !this.village.visible &&
      !this.online.replaying && !this.modal.visible && this.session.phase === 'result') {
      this.destination = 'party'
    }
  }

  private enterGame(): void {
    this.village.close()
    this.party.pause()
    this.destination = 'game'
  }

  private adventure(): Adventure {
    const { phase, game } = this.session
    const challenge = this.online.challenge
    if (this.online.competitive && !challenge) return { primary: '检查存档' }
    if (this.party.phase && !challenge) {
      const primary = this.party.phase === 'result' ? '狂欢结算' : '继续狂欢'
      return { primary, secondary: '退出狂欢' }
    }
    const progress = `${challenge ?? '普通冒险'} · ${game.count}/10`
    if (challenge) {
      const primary = phase === 'box' ? '挑战开箱' : phase === 'result' ? '查看结算' : '继续挑战'
      return { primary, secondary: '返回原局', progress }
    }
    if (phase === 'box') return { primary: '开始冒险' }
    if (phase === 'result') return { primary: '查看结算', secondary: '开新局', progress }
    const primary = phase === 'trial' ? '试炼结算' : phase === 'battle' ? '继续战斗' : '继续冒险'
    return { primary, secondary: '重新开始', progress }
  }

  private play(): void {
    if (this.party.phase && !this.online.competitive) {
      this.destination = 'party'
      return
    }
    this.enterGame()
    if (this.session.phase === 'box') this.session.assign(0)
  }

  private alternate(): void {
    if (this.online.competitive) {
      this.modal.show('返回普通冒险？', ['将退出当前竞技局，恢复进入挑战前的普通进度。'], [
        { label: '确认返回', run: () => this.online.leave() },
      ])
      return
    }
    if (this.party.phase) return this.party.confirmExit()
    const restart = () => {
      this.session.restart(false)
      this.play()
    }
    if (this.session.phase === 'result') return restart()
    this.modal.show('重新开始？', ['将换一组十只动物，本局进度无法找回。'], [
      { label: '确认重开', run: restart },
    ])
  }

  private localHistory(): void {
    const { history } = this.session
    const lines = history.map(({ stage, battle }) => `${stageName(stage)} · ${battle.result} · ${battle.fact}`)
    if (!lines.length) lines.push('完成第一次试炼后，可在这里查看战报。')
    this.modal.show('本局战绩', lines, history.map(({ stage, battle }) => ({
      label: stageName(stage), run: () => this.modal.show(stageName(stage), reportLines(battle)),
    })))
  }

  private menu(): void {
    if (enabled || this.online.competitive) return this.online.menu()
    this.modal.show('普通冒险', [
      `本地进度：${this.session.game.count} / 10`,
      '当前使用本地存档，未启用云存档与联网对战。',
    ], [
      { label: '本局战绩', run: this.actions.history },
      { label: '玩法说明', run: this.actions.help },
    ])
  }
}
