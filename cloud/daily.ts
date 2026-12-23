import type { Battle } from '../src/combat/types.js'
import { version, type Game } from '../src/game/rules.js'
import type { DailyBoard, DailyConfig, DailyResult, Score, Standing, TenRequest } from '../src/online/protocol.js'
import { completed, extendsGame, requireThat, runId } from './core/check.js'
import { atomic, dailyRuns, digest, leaders, type Ranking, type Store } from './core/store.js'

const dayLength = 86400000

export function beijing(now: number): string {
  return new Date(now + dayLength / 3).toISOString().slice(0, 10)
}

function boardKey(date: string): string {
  return `${version}:${date}`
}

export async function daily(store: Store): Promise<DailyConfig> {
  const date = beijing(store.now)
  const key = boardKey(date)
  const existing = await store.read('config', key)
  if (existing) {
    requireThat(existing.date === date && existing.version === version, 'VERSION', '今日配置与规则不一致')
    return existing
  }
  const seed = 2 + Number.parseInt(digest(key).slice(0, 8), 16) % 0xfffffffe
  const config = { date, version, seed, rule: '同样的十只。通关后用时越短越好，同秒比永久队员剩余生命比例。' }
  await store.write('config', key, config)
  return config
}

export async function enroll(store: Store, request: TenRequest<'enroll'>): Promise<DailyConfig> {
  const key = store.personal(runId(request.runId))
  const binding = await store.read('run', key)
  if (binding) {
    requireThat(binding.kind === 'daily' && binding.config.date === request.date, 'CONFLICT', '局号已绑定其他题目')
    return binding.config
  }
  requireThat(request.date === beijing(store.now), 'EXPIRED', '已过北京时间零点，请刷新今日题目')
  const config = await daily(store)
  await store.write('run', key, { kind: 'daily', config })
  return config
}

function measure(battle: Battle): Score {
  const last = battle.frames[battle.frames.length - 1]
  const team = last.units.filter(unit => unit.side === 'ally' && !unit.summon)
  const hp = team.reduce((total, unit) => total + unit.hp, 0)
  const maxHp = team.reduce((total, unit) => total + unit.maxHp, 0)
  return { seconds: last.time, hp, maxHp }
}

function snapshot(team: Game['team']): Game['team'] {
  return team.map(member => ({ ...member, traits: { ...member.traits } }))
}

function scoreOrder(score: Score): number {
  return Math.round((score.seconds * 4 - score.hp / score.maxHp) * 1e9)
}

function matches(entry: Ranking, score: Score): boolean {
  return entry.seconds === score.seconds && entry.hp === score.hp && entry.maxHp === score.maxHp &&
    entry.order === scoreOrder(score)
}

async function recordBest(store: Store, date: string, score: Score, game: Game): Promise<DailyResult['progress']> {
  const board = boardKey(date)
  const key = store.personal(board)
  const best = await store.read('score', key)
  const order = scoreOrder(score)
  if (!best || order < best.order) {
    await store.write('score', key, { ...score, board, owner: store.owner, order, team: snapshot(game.team) })
    return 'improved'
  }
  if (order > best.order) return 'kept'
  if (!best.team?.length && matches(best, score)) {
    await store.write('score', key, { ...best, team: snapshot(game.team) })
  }
  return 'tied'
}

export async function submitDaily(store: Store, input: Game) {
  const { game, battle } = completed(input)
  const key = store.personal(game.id)
  const binding = await store.read('run', key)
  requireThat(binding?.kind === 'daily', 'FORBIDDEN', '未报名该局每日十只')
  const { config } = binding
  requireThat(config.version === game.version && config.seed === game.seed, 'CONFLICT', '与报名题目不一致')
  if (binding.game) {
    requireThat(extendsGame(game, binding.game), 'CONFLICT', '本局已提交其他选择')
  }
  const score = measure(battle)
  const cleared = battle.result === '胜利'
  const progress = cleared ? await recordBest(store, config.date, score, game) : undefined
  if (cleared && !binding.game) await store.write('run', key, { ...binding, game })
  return { date: config.date, cleared, score, progress }
}

async function recoverTeams(config: DailyConfig, entries: Ranking[]): Promise<boolean> {
  const missing = entries.filter(entry => !entry.team?.length)
  if (!missing.length) return false
  const recovered = new Map<Ranking, Game['team']>()
  for (const { _id, value } of await dailyRuns(config)) {
    const saved = value.game
    if (value.kind !== 'daily' || value.config?.date !== config.date || value.config.version !== version ||
      value.config.seed !== config.seed || saved?.version !== version || saved.seed !== config.seed) continue
    const entry = missing.find(row => !recovered.has(row) && digest(`run:${row.owner}:${saved.id}`) === _id)
    if (!entry) continue
    try {
      const { game, battle } = completed(saved)
      if (battle.result === '胜利' && matches(entry, measure(battle))) recovered.set(entry, snapshot(game.team))
    } catch { continue }
    if (recovered.size === missing.length) break
  }
  if (!recovered.size) return false
  const board = boardKey(config.date)
  await atomic(missing[0].owner, async store => {
    const updates: Ranking[] = []
    for (const [entry, team] of recovered) {
      const current = await store.read('score', `${entry.owner}:${board}`)
      if (current?.board === board && current.owner === entry.owner && !current.team?.length && matches(current, entry)) {
        updates.push({ ...current, team })
      }
    }
    for (const row of updates) await store.write('score', `${row.owner}:${board}`, row)
  })
  return true
}

export async function ranking(owner: string, date: string): Promise<DailyBoard> {
  requireThat(typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date), 'INVALID', '日期无效')
  const board = boardKey(date)
  const { config, personal } = await atomic(owner, async store => {
    const config = await store.read('config', board)
    requireThat(config, 'NOT_FOUND', '该日题目不存在')
    requireThat(config.date === date && config.version === version, 'VERSION', '该日配置与规则不一致')
    return { config, personal: await store.read('score', store.personal(board)) }
  })
  let result = await leaders(board, owner, personal)
  const visible = result.best && !result.entries.includes(result.best) ? [...result.entries, result.best] : result.entries
  if (await recoverTeams(config, visible).catch(() => false)) {
    const latest = await atomic(owner, store => store.read('score', store.personal(board)))
    result = await leaders(board, owner, latest)
  }
  const { entries, best, rank } = result
  const standing = (entry: Ranking, place: number): Standing => ({
    seconds: entry.seconds, hp: entry.hp, maxHp: entry.maxHp, mine: entry.owner === owner, rank: place,
    ...(entry.team ? { team: snapshot(entry.team) } : {}),
  })
  let place = 0
  const rows = entries.map((entry, index) => {
    if (entry.order !== entries[index - 1]?.order) place = index + 1
    return standing(entry, place)
  })
  return { date, version, leaders: rows, best: best ? standing(best, rank) : null }
}
