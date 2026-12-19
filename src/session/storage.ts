import { restoreGame } from '../game/replay.js'
import { version, type Game } from '../game/rules.js'

declare const wx: {
  getStorageSync(key: string): unknown
  setStorageSync(key: string, value: Game): void
}

const key = 'project-ten:session'

type LoadResult = { game: Game; warning?: never } | { game?: never; warning?: string }

export function load(): LoadResult {
  try {
    const saved = wx.getStorageSync(key)
    if (saved === '' || saved === undefined || saved === null) return {}
    if (typeof saved === 'object' && 'version' in saved && saved.version !== version) {
      return { warning: '旧存档的规则版本与当前版本不兼容，已重新开局。' }
    }
    const game = restoreGame(saved)
    return game ? { game } : { warning: '本地存档损坏，无法重演对局，已重新开局。' }
  } catch {
    return { warning: '无法读取本地进度，已重新开局。' }
  }
}

export function save(game: Game): boolean {
  try {
    wx.setStorageSync(key, game)
    return true
  } catch {
    return false
  }
}
