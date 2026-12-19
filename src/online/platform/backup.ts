import { restoreGame } from '../../game/replay.js'
import type { Game } from '../../game/rules.js'
import type { Challenge, DailyConfig } from '../protocol.js'

export type Ticket = { kind: 'daily'; config: DailyConfig } | Challenge
export type Entry = { runId: string; ticket: Ticket; original: Game }

declare const wx: {
  getStorageSync(key: string): Entry | '' | undefined
  setStorageSync(key: string, value: Entry): void
}

const key = 'project-ten:competition'

export function readEntry(game: Game): Entry | undefined {
  const saved = wx.getStorageSync(key)
  if (!saved || saved.runId !== game.id) return
  const original = restoreGame(saved.original)
  const ticket = saved.ticket
  const config = ticket.kind === 'daily' ? ticket.config : ticket
  if (!original || config.version !== game.version || config.seed !== game.seed) {
    throw new Error('竞技记录已损坏或版本不一致，请勿提交。')
  }
  return { runId: saved.runId, ticket, original }
}

export function preserve(entry: Entry): void {
  try {
    wx.setStorageSync(key, entry)
  } catch {
    throw new Error('无法在本地保留原局，请清理存储空间后重试。')
  }
}
