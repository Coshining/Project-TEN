import { cleared } from '../../collection/state.js'
import type { Game } from '../../game/rules.js'
import { reserveRunId } from '../../session/index.js'
import type { Modal } from '../../ui/modal.js'
import { call, enabled } from '../client.js'
import { boardRows, canFight, inspectTeam, showResult, tabNames, type Tab } from './board.js'
import { friendCodes } from './friends.js'
import { confirmPublish, playerTitle } from './lineup.js'
import type { VictoryBoard, VictoryEntry, VictoryResult } from './protocol.js'
import { loadWechatBoard, openWechatSettings } from './wechat.js'
import { requestWechatName } from '../platform/wechat.js'

type Request<Value> = {
  title: string
  prepare?: () => Promise<void>
  send: () => Promise<Value>
  accept: (result: Value) => void
  back: () => void
}

async function request<Value>(modal: Modal, task: Request<Value>): Promise<void> {
  modal.show(task.title, ['正在连接云端…', '关闭可停止等待，不会撤回已提交的操作。'])
  const current = modal.currentPage()
  try {
    if (task.prepare) await task.prepare()
    if (!current()) return
    const result = await task.send()
    if (current()) task.accept(result)
  } catch (error) {
    if (!current()) return
    const message = error instanceof Error ? error.message : '云端暂时无法确认，请重试。'
    modal.show('暂时无法确认', [message], [
      { label: '重试', run: () => void request(modal, task) },
      { label: '返回', run: task.back },
    ])
  }
}

type Options = { invitations?: () => void; adventure?: () => void }

export function showVictoryBoard(
  modal: Modal, game: Game, save: (game: Game) => Promise<void>, options: Options = {},
  play: (result: VictoryResult, done: () => void) => void,
): void {
  if (!enabled) return modal.show('挑战榜', ['云服务未启用，暂时无法查看挑战榜。'])
  let board: VictoryBoard
  let tab: Tab = 'world'
  let page = 0
  let wechat: VictoryEntry[] = []
  let wechatError = ''
  let published = false
  const local = cleared(game)
  const payload = local ? { game } : {}
  const prepare = local ? () => save(game) : undefined

  function attacker() {
    if (local) return { team: game.team, source: '本局通关阵容' }
    if (board.attackTeam?.length) return { team: board.attackTeam, source: '云端最近通关阵容' }
  }

  function needTeam(back: () => void): void {
    const actions = [{ label: '返回', run: back }]
    if (options.adventure) actions.push({ label: '继续冒险', run: options.adventure })
    modal.show('还没有通关阵容', [
      '在普通冒险中击败最终首领，通关阵容就能用于挑战和上榜守擂。',
      '本次没有消耗挑战次数。',
    ], actions)
  }

  function entries(): VictoryEntry[] {
    return tab === 'wechat' ? wechat : board[tab]
  }

  async function loadWechat(): Promise<void> {
    wechat = []
    wechatError = ''
    modal.show('微信好友', ['正在获取同玩互动好友的守擂队伍…'], [
      { label: '世界榜', run: () => switchTab('world') },
      { label: '擂友榜', run: () => switchTab('friends') },
    ])
    const current = modal.currentPage()
    try {
      const [list, latest] = await Promise.all([loadWechatBoard(), call<'victoryBoard'>({ action: 'victoryBoard' })])
      if (!current()) return
      wechat = list
      board = latest
    } catch (error) {
      if (!current()) return
      wechatError = error instanceof Error ? error.message : '微信好友榜暂时不可用，请手动刷新。'
    }
    show()
  }

  function switchTab(next: Tab): void {
    tab = next
    page = 0
    if (tab === 'wechat') void loadWechat()
    else show()
  }

  function show(): void {
    const error = tab === 'wechat' ? wechatError : ''
    const settings = error.includes('授权') ? openWechatSettings : undefined
    const state = { tab, index: page, entries: entries(), error, settings }
    modal.showRows(`对战大厅 · ${tabNames[tab]}`, boardRows(board, state, {
      invitations: options.invitations,
      switchTab,
      turn: next => {
        page = next
        show()
      },
      inspect, publish: !board.mine && !published && attacker() ? publish : undefined,
      name: board.displayName ? undefined : authorizeName,
      codes: () => friendCodes(modal, board.myCode, confirmFriend, show),
    }))
  }

  function refresh(): void {
    void request(modal, {
      title: '正在刷新挑战榜',
      send: () => call<'victoryBoard'>({ action: 'victoryBoard' }),
      accept: result => {
        board = result
        show()
      },
      back: board ? show : () => modal.close(),
    })
  }

  function authorizeName(): void {
    void requestWechatName().then(displayName => void request(modal, {
      title: '正在保存微信名',
      send: () => call<'victoryName'>({ action: 'victoryName', displayName }),
      accept: result => { board = result; show() },
      back: show,
    })).catch(error => modal.show('未使用微信名', [error instanceof Error ? error.message : '已保留游戏称号。'], [
      { label: '返回榜单', run: show },
    ]))
  }

  function publish(): void {
    if (board.mine || published) return show()
    const squad = attacker()
    if (!squad) return needTeam(show)
    confirmPublish(modal, board.myCode, squad, () => void request(modal, {
      title: '正在补发守擂队伍', prepare,
      send: () => call<'victoryPublish'>({ action: 'victoryPublish', ...payload }),
      accept: result => {
        published = true
        board = result
        if (board.mine) inspect(board.mine)
        else show()
      },
      back: show,
    }), show)
  }

  function confirmFriend(code: string, back: () => void): void {
    const cancel = { label: '返回', run: back }
    if (code === board.myCode) return modal.show('无法添加自己', ['请输入对方的擂友码。'], [cancel])
    const add = () => void request(modal, {
      title: '正在添加擂友',
      send: () => call<'victoryFriend'>({ action: 'victoryFriend', code }),
      accept: result => {
        board = result
        tab = 'friends'
        page = 0
        const entry = board.friends.find(friend => friend.code === code)
        if (entry) inspect(entry)
        else modal.show('已添加游戏内擂友', ['对方暂未守擂，发布队伍后会出现在擂友榜。'], [
          { label: '查看擂友榜', run: show },
        ])
      },
      back,
    })
    modal.show('添加游戏内擂友？', [
      `${playerTitle(code)} · 擂友码 ${code}`, '仅添加到游戏内擂友榜，不会添加微信好友。',
    ], [cancel, { label: '确认添加', run: add }])
  }

  function inspect(entry: VictoryEntry): void {
    const squad = attacker()
    inspectTeam(modal, board, entry, {
      back: show, source: squad?.source,
      add: () => confirmFriend(entry.code, () => inspect(entry)),
      fight: () => {
        if (entry.mine || entry.code === board.myCode) return
        if (!squad) return needTeam(() => inspect(entry))
        if (!canFight(board)) {
          modal.show('今日次数已用完', ['当前服务器仍有每日次数限制，请明天再来。'], [
            { label: '返回', run: () => inspect(entry) },
          ])
          return
        }
        const { code, revision } = entry
        const requestId = reserveRunId()
        void request(modal, {
          title: `${squad.source}出战`, prepare,
          send: () => call<'victoryFight'>({ action: 'victoryFight', ...payload, code, revision, requestId }),
          accept: result => {
            board.remaining = result.remaining
            for (const item of [...board.world, ...board.friends, ...wechat]) {
              if (item.code === code && item.revision === revision) item.defenses = result.defenses
            }
            modal.close()
            play(result, () => showResult(modal, result, refresh, board.unlimited))
          },
          back: refresh,
        })
      },
    })
  }

  refresh()
}
