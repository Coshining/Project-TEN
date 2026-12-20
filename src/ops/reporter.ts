type Launch = { scene?: number; query?: { challengeId?: string; challenge?: string } }
type Source = '自然' | '好友' | '未知'
type Visitor = '新用户' | '老用户' | '未知'
type RunLog = { id: string; source: Source; marks: string[] }
type Ledger = { firstDay: string; runs: RunLog[] }
type Report = {
  action: string
  run_id: string
  mode: string
  version: string
  position: number
  source: Source
  visitor: Visitor
}

declare const wx: {
  reportEvent?(name: string, data: Report): void
  getLaunchOptionsSync?(): Launch
  onShow?(handler: (launch: Launch) => void): void
  getStorageSync?(key: string): Ledger | '' | undefined
  setStorageSync?(key: string, data: Ledger): void
}

const storageKey = 'project-ten:observations'
let ledger: Ledger | undefined
let source: Source = '未知'

function identify(launch: Launch): void {
  const friend = launch.query?.challengeId || launch.query?.challenge || [1007, 1008, 1044].includes(launch.scene ?? 0)
  source = friend ? '好友' : '自然'
}

function load(day: string): Ledger {
  try {
    const launch = wx.getLaunchOptionsSync?.()
    if (launch) identify(launch)
    wx.onShow?.(identify)
  } catch {
    source = '未知'
  }
  try {
    const saved = wx.getStorageSync?.(storageKey)
    if (saved && typeof saved.firstDay === 'string' && Array.isArray(saved.runs)) {
      const runs = saved.runs.filter(run => run && typeof run.id === 'string' && Array.isArray(run.marks))
      return { firstDay: saved.firstDay, runs: runs.slice(-32) }
    }
    if (wx.getStorageSync && wx.setStorageSync) return { firstDay: day, runs: [] }
  } catch {
    return { firstDay: '', runs: [] }
  }
  return { firstDay: '', runs: [] }
}

export function report(action: string, runId: string, mode: string, version: string, position: number): void {
  if (!action || !runId || !mode || typeof wx === 'undefined' || typeof wx.reportEvent !== 'function') return
  try {
    const day = new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10)
    const log = ledger ??= load(day)
    const existing = log.runs.find(run => run.id === runId)
    const run: RunLog = existing ?? {
      id: runId, source: action !== '分享发起' && ['blind', 'arena', 'rescue'].includes(mode) ? '好友' : source, marks: [],
    }
    const mark = `${version}:${mode}:${position}:${action}`
    if (run.marks.includes(mark)) return
    const visitor = !log.firstDay ? '未知' : log.firstDay === day ? '新用户' : '老用户'
    wx.reportEvent('ten_action', { action, run_id: runId, mode, version, position, source: run.source, visitor })
    run.marks.push(mark)
    log.runs = [...log.runs.filter(item => item !== run).slice(-31), run]
    wx.setStorageSync?.(storageKey, log)
  } catch {
    return
  }
}
