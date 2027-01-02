import sdk from 'wx-server-sdk'
import type { Collection, RunLedger, VideoKind, VideoTicket } from '../../src/collection/protocol.js'
import { requireThat } from '../core/check.js'
import { consumeUsage, digest, type Usage } from '../core/store.js'

type Records = { collection: Collection; ledger: RunLedger; ticket: VideoTicket; quota: Usage }
type Document<Value> = {
  get(): Promise<{ data: { value: Value } | null }>
  set(input: { data: { value: Value } }): Promise<unknown>
}
type Transaction = { collection(name: string): { doc<Value>(id: string): Document<Value> } }
export type RewardReference = Transaction
type Database = {
  runTransaction<Result>(perform: (transaction: Transaction) => Promise<Result>): Promise<Result>
  collection(name: string): { doc<Value>(id: string): Document<Value> }
}

function record<Name extends keyof Records>(transaction: Transaction, name: Name, key: string) {
  const document = transaction.collection('ten').doc<Records[Name]>(digest(`${name}:${key}`))
  return {
    read: async () => (await document.get()).data?.value,
    write: async (value: Records[Name]) => { await document.set({ data: { value } }) },
  }
}

function records(transaction: Transaction, owner: string) {
  return {
    collection: record(transaction, 'collection', owner),
    ledger: (id: string) => record(transaction, 'ledger', `${owner}:${id}`),
    ticket: (id: string, kind: VideoKind) => record(transaction, 'ticket', `${owner}:${id}:${kind}`),
    quota: record(transaction, 'quota', owner),
  }
}

export type RewardStore = ReturnType<typeof records>

export function rewardRecords(reference: RewardReference, owner: string): RewardStore {
  return records(reference, owner)
}

export function withRewards<Result>(openid: string, perform: (store: RewardStore) => Promise<Result>): Promise<Result> {
  const owner = digest(openid)
  const database = (sdk as { database(): Database }).database()
  return database.runTransaction(async transaction => {
    const store = records(transaction, owner)
    await limitUsage(store)
    return perform(store)
  })
}

async function limitUsage(store: RewardStore): Promise<void> {
  const current = await store.quota.read()
  await store.quota.write(consumeUsage(current, Date.now()))
}

export async function readRewardCollection(openid: string): Promise<Collection | undefined> {
  const owner = digest(openid)
  const database = (sdk as { database(): Database }).database()
  const document = database.collection('ten').doc<Collection>(digest(`collection:${owner}`))
  return (await document.get()).data?.value
}
