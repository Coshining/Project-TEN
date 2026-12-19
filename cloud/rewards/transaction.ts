import sdk from 'wx-server-sdk'
import type { Collection, RunLedger, VideoKind, VideoTicket } from '../../src/collection/protocol.js'
import { digest } from '../core/store.js'

type Records = { collection: Collection; ledger: RunLedger; ticket: VideoTicket }
type Document<Value> = {
  get(): Promise<{ data: { value: Value } | null }>
  set(input: { data: { value: Value } }): Promise<unknown>
}
type Transaction = { collection(name: string): { doc<Value>(id: string): Document<Value> } }
type Database = {
  runTransaction<Result>(perform: (transaction: Transaction) => Promise<Result>): Promise<Result>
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
  }
}

export type RewardStore = ReturnType<typeof records>

export function withRewards<Result>(openid: string, perform: (store: RewardStore) => Promise<Result>): Promise<Result> {
  const owner = digest(openid)
  const database = (sdk as { database(): Database }).database()
  return database.runTransaction(transaction => perform(records(transaction, owner)))
}
