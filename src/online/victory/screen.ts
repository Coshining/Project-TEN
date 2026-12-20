import type { Game } from '../../game/rules.js'
import { reserveRunId } from '../../session/index.js'
import type { Modal } from '../../ui/modal.js'
import { call, enabled } from '../client.js'
import { boardRows, canPreviewBonus, inspectTeam, showResult, type Tab } from './board.js'
import { friendCodes } from './friends.js'
import { confirmPublish } from './lineup.js'
import type { VictoryBoard, VictoryEntry } from './protocol.js'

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
): void {
  if (!enabled) return modal.show('挑战榜', ['云服务未启用，暂时无法查看挑战榜。'])
  if (game.phase !== 'result' || !game.team.length) {
    return modal.show('挑战榜', ['请先通关普通冒险。'])
  }
  let board: VictoryBoard
  let tab: Tab = 'world'
  let page = 0
  const prepare = () => save(game)

  function show(): void {
    modal.showRows(tab === 'world' ? '对战大厅 · 世界榜' : '对战大厅 · 擂友榜', boardRows(board, tab, page, {
      invitations: options.invitations,
      switchTab: next => {
        tab = next
        page = 0
        show()
      },
      turn: next => {
        page = next
        show()
      },
      inspect, publish, refresh,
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

  function publish(): void {
    confirmPublish(modal, game.team, () => void request(modal, {
      title: '正在发布守擂队伍', prepare,
      send: () => call<'victoryPublish'>({ action: 'victoryPublish', game }),
      accept: result => {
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
      `对方擂友码：${code}`, '仅添加到游戏内擂友榜，不会添加微信好友。',
    ], [cancel, { label: '确认添加', run: add }])
  }

  function inspect(entry: VictoryEntry): void {
    inspectTeam(modal, board, entry, {
      back: show, publish,
      add: () => confirmFriend(entry.code, () => inspect(entry)),
      fight: () => {
        if (entry.mine || entry.code === board.myCode) return
        if (board.remaining < 1) return unlock(entry)
        const { code, revision } = entry
        const requestId = reserveRunId()
        void request(modal, {
          title: '本局通关队伍出战', prepare,
          send: () => call<'victoryFight'>({ action: 'victoryFight', game, code, revision, requestId }),
          accept: result => {
            board.remaining = result.remaining
            showResult(modal, result, refresh)
          },
          back: refresh,
        })
      },
    })
  }

  function unlock(entry: VictoryEntry): void {
    const back = { label: '返回', run: () => inspect(entry) }
    if (!canPreviewBonus(board)) {
      modal.show('今日次数已用完', [
        '世界榜与擂友榜每天共用 1 次免费挑战。', '额外挑战暂未开放，明天再来吧。',
      ], [back, { label: '刷新榜单', run: refresh }])
      return
    }
    const finish = () => {
      const requestId = reserveRunId()
      void request(modal, {
        title: '确认模拟完播',
        send: () => call<'victoryBonus'>({ action: 'victoryBonus', requestId, isEnded: true }),
        accept: result => {
          board = result
          const current = board[tab].find(item => item.code === entry.code)
          if (current) inspect(current)
          else show()
        },
        back: refresh,
      })
    }
    modal.show('测试 · 模拟完播', [
      '两榜共用的每日免费次数已用完。', '仅模拟，不播放广告。每次完播解锁 1 次挑战，中途退出不加次。',
    ], [{ label: '中途退出', run: back.run }, { label: '模拟完播', run: finish }])
  }

  refresh()
}
