import { adPreview, showAdPreview } from '../ads/preview.js'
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

type Destination = 'home' | 'game' | 'party' | 'homeParty'
type Adventure = Pick<HomeState, 'primary' | 'secondary' | 'progress'>

export class Navigation {
  private destination: Destination = 'home'
  private previewRequest = 0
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
      hall: () => online.victoryBoard(() => this.hallAdventure()),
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
    const atHome = this.destination === 'home' || (this.destination === 'homeParty' && !this.party.phase)
    return atHome && !this.village.visible && !this.online.replaying
  }

  get showingParty(): boolean {
    return (this.destination === 'party' || this.destination === 'homeParty') && Boolean(this.party.phase)
  }

  get state(): HomeState {
    return { ...this.adventure(), online: enabled, collection: this.village.snapshot }
  }

  readonly goHome = (): void => {
    this.previewRequest++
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

  private canPreview(): boolean {
    if (!adPreview) return false
    if (this.online.competitive || this.online.replaying) {
      this.modal.show('暂时无法试玩', ['请先退出竞技或回放，返回普通冒险后再试。'])
      return false
    }
    if (this.party.phase) {
      this.modal.show('已有狂欢进度', ['请先在首页继续或退出当前狂欢，再开始新的试玩。'])
      return false
    }
    return this.home || (!this.village.visible && this.session.phase === 'result' && !this.session.game.tutorial)
  }

  readonly previewAds = (): void => {
    if (!this.canPreview()) return
    const request = ++this.previewRequest
    const { game } = this.session
    const fromHome = this.home
    showAdPreview(this.modal, game, entry => {
      if (request !== this.previewRequest || game !== this.session.game || fromHome !== this.home) return
      if (!this.canPreview()) return
      this.previewRequest++
      this.modal.close()
      this.session.pause()
      this.party.start(entry)
      this.destination = fromHome ? 'homeParty' : 'party'
    })
  }

  private enterGame(): void {
    this.previewRequest++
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
      this.destination = adPreview ? 'homeParty' : 'party'
      return
    }
    this.continueSession()
  }

  private hallAdventure(): void {
    if (!this.online.available()) return
    if (this.online.competitive) return this.alternate()
    this.modal.close()
    this.continueSession()
  }

  private continueSession(): void {
    this.enterGame()
    if (this.session.phase === 'box') this.session.assign(0)
  }

  private alternate(): void {
    if (this.online.competitive) {
      this.modal.show('返回普通冒险？', [
        `${this.online.challenge} · ${this.session.game.count}/10`,
        '退出后无法继续本次挑战，将恢复挑战前的普通冒险进度。',
      ], [
        { label: '保留挑战', run: () => this.modal.close() },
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
    if (enabled || this.online.competitive) {
      if (!adPreview) return this.online.menu()
      const competitive = this.online.competitive
      const hint = competitive ? '竞技进度已保留。请先返回原局，再进行广告试玩。' : '联网菜单可查看云存档和对战选项。'
      this.modal.show('更多', [hint], [
        { label: competitive ? '竞技菜单' : '联网菜单', run: () => this.online.menu() },
        ...(competitive ? [] : [{ label: '广告测试', run: this.previewAds }]),
      ])
      return
    }
    this.modal.show('普通冒险', [
      `本地进度：${this.session.game.count} / 10`,
      '当前使用本地存档，未启用云存档与联网对战。',
    ], [
      { label: '本局战绩', run: this.actions.history },
      ...(adPreview ? [{ label: '广告测试', run: this.previewAds }] : []),
    ])
  }
}
