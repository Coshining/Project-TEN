import sdk from 'wx-server-sdk'
import { createHash } from 'node:crypto'
import type { Game } from '../../src/game/rules.js'
import type { Member } from '../../src/game/model.js'
import type { Challenge, CloudSave, DailyConfig, Match, Score } from '../../src/online/protocol.js'
import type { Defense, VictoryRecords } from '../victory/records.js'
import { requireThat } from './check.js'

export type Host = { card: Challenge; owner: string; game: Game }
export type Binding =
  | { kind: 'retired' }
  | { kind: 'ordinary'; save: CloudSave }
  | { kind: 'daily'; config: DailyConfig; game?: Game }
  | { kind: 'duel'; host: Host; game?: Game; match?: Match }

export type Ranking = Score & { board: string; owner: string; order: number; team?: Member[] }
export type Usage = { minute: number; count: number; day: number; total: number }
type Records = VictoryRecords & {
  quota: Usage
  run: Binding
  latest: { runId: string }
  latestVictory: { runId: string }
  challenge: Host
  code: { id: string }
  published: { id: string }
  replay: { key: string }
  history: { matches: Match[] }
  config: DailyConfig
  score: Ranking
}

type Stored = { value: Records[keyof Records]; purgeAt?: number; category?: keyof Records }
type DocumentRef = {
  get(): Promise<{ data: Stored | null }>
  set(input: { data: Stored }): Promise<unknown>
  remove(): Promise<unknown>
}
type Reference = { collection(name: string): { doc(id: string): DocumentRef } }
type DailyRun = { _id: string; value: Extract<Binding, { kind: 'daily' }> }
type DailyFilter = {
  _id?: unknown
  'value.kind': 'daily'
  'value.config.date': string
  'value.config.version': string
  'value.config.seed': number
  'value.game.phase': 'result'
}
type ScoreQuery<Row> = {
  orderBy(field: string, direction: 'asc'): ScoreQuery<Row>
  limit(count: number): ScoreQuery<Row>
  get(): Promise<{ data: { value: Row }[] }>
  count(): Promise<{ total: number }>
}
type Database = {
  runTransaction<Result>(callback: (transaction: Reference) => Promise<Result>): Promise<Result>
  command: { lt(order: number): unknown; gt(value: number | string): unknown; in(values: string[]): unknown }
  collection(name: string): {
    doc(id: string): DocumentRef
    where(filter: DailyFilter): {
      orderBy(field: '_id', direction: 'asc'): { limit(count: number): { get(): Promise<{ data: DailyRun[] }> } }
    }
    where(filter: { 'value.board': string; purgeAt: unknown; _id?: unknown }): ScoreQuery<Defense>
    where(filter: { 'value.board': string; 'value.order'?: unknown }): ScoreQuery<Ranking>
    where(filter: { purgeAt: unknown }): { limit(count: number): { get(): Promise<{ data: { _id: string }[] }> } }
  }
}
const cloud = sdk as {
  DYNAMIC_CURRENT_ENV: string
  init(config: { env: string; throwOnNotFound: boolean }): void
  getWXContext(): { OPENID?: string }
  database(): Database
}

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV, throwOnNotFound: false })
const database = cloud.database()

export function currentUser(): string {
  const openid = cloud.getWXContext().OPENID
  requireThat(typeof openid === 'string' && openid.length > 0, 'FORBIDDEN', '请使用微信身份访问')
  return openid
}

export function digest(value: string): string {
  return createHash('sha256').update(value).digest('hex').slice(0, 32)
}

function documentId(name: keyof Records, key: string): string {
  return digest(`${name}:${key}`)
}

export async function defenses(board: string, limit: number, keys?: string[]): Promise<Defense[]> {
  if (keys && !keys.length) return []
  const ids = keys?.map(key => documentId('victoryDefense', key))
  const query = database.collection('ten').where({
    'value.board': board, purgeAt: database.command.gt(Date.now()),
    ...(ids ? { _id: database.command.in(ids) } : {}),
  })
  const { data } = await query.orderBy('value.order', 'asc').limit(limit).get()
  return data.map(row => row.value)
}

export class Store {
  constructor(private readonly reference: Reference, readonly owner: string, readonly now: number) {}

  private doc(name: keyof Records, key: string): DocumentRef {
    return this.reference.collection('ten').doc(documentId(name, key))
  }

  async read<Name extends keyof Records>(name: Name, key: string): Promise<Records[Name] | undefined> {
    const { data } = await this.doc(name, key).get()
    return data?.value as Records[Name] | undefined
  }

  async write<Name extends keyof Records>(name: Name, key: string, value: Records[Name], purgeAt?: number): Promise<void> {
    const data = purgeAt === undefined ? { value } : { value, purgeAt, category: name }
    await this.doc(name, key).set({ data })
  }

  personal(key: string): string {
    return `${this.owner}:${key}`
  }
}

export function reader(owner: string): Store {
  return new Store(database as Reference, owner, Date.now())
}

let nextSweep = 0

export async function sweepExpired(): Promise<void> {
  const now = Date.now()
  if (now < nextSweep) return
  nextSweep = now + 60000
  const { data } = await database.collection('ten').where({ purgeAt: database.command.lt(now) }).limit(12).get()
  if (!data.length) return
  await database.runTransaction(async transaction => {
    const expired: { ref: DocumentRef; category: keyof Records }[] = []
    for (const row of data) {
      const ref = transaction.collection('ten').doc(row._id)
      const latest = (await ref.get()).data
      if (latest?.purgeAt && latest.purgeAt <= now && latest.category) {
        expired.push({ ref, category: latest.category })
      }
    }
    for (const { ref, category } of expired) {
      if (category === 'run') await ref.set({ data: { value: { kind: 'retired' } } })
      else if (['challenge', 'code', 'published', 'replay', 'history', 'victoryDefense',
        'victoryPublished', 'victoryReceipt', 'victoryReplay', 'victoryBonus'].includes(category)) await ref.remove()
    }
  })
  if (data.length === 12) nextSweep = now + 1000
}

export function atomic<Result>(owner: string, perform: (store: Store) => Promise<Result>): Promise<Result> {
  const now = Date.now()
  return database.runTransaction(transaction => perform(new Store(transaction, owner, now)))
}

export function transaction<Result>(perform: (reference: Reference) => Promise<Result>): Promise<Result> {
  return database.runTransaction(perform)
}

export function atomicLimited<Result>(owner: string, perform: (store: Store) => Promise<Result>): Promise<Result> {
  return atomic(owner, async store => {
    await limitUsage(store)
    return perform(store)
  })
}

export const minuteLimit = 80
export const dailyLimit = 1500

export function consumeUsage(current: Usage | undefined, now: number): Usage {
  const minute = Math.floor(now / 60000)
  const day = Math.floor((now + 28800000) / 86400000)
  const count = current?.minute === minute ? current.count + 1 : 1
  const total = current?.day === day ? current.total + 1 : 1
  requireThat(count <= minuteLimit && total <= dailyLimit, 'LIMIT', '请求次数过多，请稍后再试')
  return { minute, count, day, total }
}

export async function limitUsage(store: Store): Promise<void> {
  const quota = await store.read('quota', store.owner)
  await store.write('quota', store.owner, consumeUsage(quota, store.now))
}

const runCursors = new Map<string, string>()
const runBatch = 64

export async function dailyRuns(config: DailyConfig): Promise<DailyRun[]> {
  const key = `${config.version}:${config.date}:${config.seed}`
  const cursor = runCursors.get(key)
  const { data } = await database.collection('ten').where({
    'value.kind': 'daily', 'value.config.date': config.date, 'value.config.version': config.version,
    'value.config.seed': config.seed, 'value.game.phase': 'result',
    ...(cursor ? { _id: database.command.gt(cursor) } : {}),
  }).orderBy('_id', 'asc').limit(runBatch).get()
  runCursors.delete(key)
  if (data.length === runBatch) {
    if (runCursors.size >= 8) runCursors.delete(runCursors.keys().next().value ?? key)
    runCursors.set(key, data[data.length - 1]._id)
  }
  return data
}

export async function leaders(board: string, owner: string, personal?: Ranking) {
  const { data } = await database.collection('ten').where({ 'value.board': board })
    .orderBy('value.order', 'asc').limit(20).get()
  const entries = data.map(row => row.value)
  const best = entries.find(entry => entry.owner === owner) ?? personal
  if (!best) return { entries, best, rank: 0 }
  const index = entries.findIndex(entry => entry.order === best.order)
  if (index >= 0) return { entries, best, rank: index + 1 }
  const ahead = await database.collection('ten').where({
    'value.board': board, 'value.order': database.command.lt(best.order),
  }).count()
  return { entries, best, rank: ahead.total + 1 }
}
