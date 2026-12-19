import sdk from 'wx-server-sdk'
import { createHash } from 'node:crypto'
import type { Game } from '../../src/game/rules.js'
import type { Challenge, CloudSave, DailyConfig, Match, Score } from '../../src/online/protocol.js'
import { requireThat } from './check.js'

export type Host = { card: Challenge; owner: string; game: Game }
export type Binding =
  | { kind: 'ordinary'; save: CloudSave }
  | { kind: 'daily'; config: DailyConfig; game?: Game }
  | { kind: 'duel'; host: Host; game?: Game; match?: Match }

export type Ranking = Score & { board: string; owner: string; order: number }
type Records = {
  quota: { minute: number; count: number; day: number; total: number }
  run: Binding
  latest: { runId: string }
  challenge: Host
  code: { id: string }
  published: { id: string }
  replay: { key: string }
  history: { matches: Match[] }
  config: DailyConfig
  score: Ranking
}

type DocumentRef = {
  get(): Promise<{ data: { value: unknown } | null }>
  set(input: { data: { value: Records[keyof Records] } }): Promise<unknown>
}
type Reference = { collection(name: string): { doc(id: string): DocumentRef } }
type ScoreQuery = {
  orderBy(field: string, direction: 'asc'): ScoreQuery
  limit(count: number): ScoreQuery
  get(): Promise<{ data: { value: Ranking }[] }>
  count(): Promise<{ total: number }>
}
type Database = {
  runTransaction<Result>(callback: (transaction: Reference) => Promise<Result>): Promise<Result>
  command: { lt(order: number): unknown }
  collection(name: string): { where(filter: { 'value.board': string; 'value.order'?: unknown }): ScoreQuery }
}
const cloud = sdk as {
  DYNAMIC_CURRENT_ENV: string
  init(config: { env: string }): void
  getWXContext(): { OPENID?: string }
  database(): Database
}

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const database = cloud.database()

export function currentUser(): string {
  const openid = cloud.getWXContext().OPENID
  requireThat(typeof openid === 'string' && openid.length > 0, 'FORBIDDEN', '请使用微信身份访问')
  return openid
}

export function digest(value: string): string {
  return createHash('sha256').update(value).digest('hex').slice(0, 32)
}

export class Store {
  constructor(private readonly reference: Reference, readonly owner: string, readonly now: number) {}

  private doc(name: keyof Records, key: string): DocumentRef {
    return this.reference.collection('ten').doc(digest(`${name}:${key}`))
  }

  async read<Name extends keyof Records>(name: Name, key: string): Promise<Records[Name] | undefined> {
    const { data } = await this.doc(name, key).get()
    return data?.value as Records[Name] | undefined
  }

  async write<Name extends keyof Records>(name: Name, key: string, value: Records[Name]): Promise<void> {
    await this.doc(name, key).set({ data: { value } })
  }

  personal(key: string): string {
    return `${this.owner}:${key}`
  }
}

export function atomic<Result>(owner: string, perform: (store: Store) => Promise<Result>): Promise<Result> {
  const now = Date.now()
  return database.runTransaction(transaction => perform(new Store(transaction, owner, now)))
}

export async function limitUsage(store: Store): Promise<void> {
  const quota = await store.read('quota', store.owner)
  const minute = Math.floor(store.now / 60000)
  const day = Math.floor((store.now + 28800000) / 86400000)
  const count = quota?.minute === minute ? quota.count + 1 : 1
  const total = quota?.day === day ? quota.total + 1 : 1
  requireThat(count <= 80 && total <= 1500, 'LIMIT', '请求次数过多，请稍后再试')
  await store.write('quota', store.owner, { minute, count, day, total })
}

export async function leaders(board: string, best?: Ranking) {
  const scores = database.collection('ten')
  const { data } = await scores.where({ 'value.board': board }).orderBy('value.order', 'asc').limit(20).get()
  const ahead = best ? await scores.where({ 'value.board': board, 'value.order': database.command.lt(best.order) }).count() : null
  return { entries: data.map(row => row.value), rank: ahead ? ahead.total + 1 : 0 }
}
