import sdk from 'wx-server-sdk'
import type { VictoryEntry } from '../../src/online/victory/protocol.js'
import { Refusal, requireThat } from '../core/check.js'
import { digest } from '../core/store.js'
import { publicEntry } from './board.js'
import { boardKey, capacity, type Defense } from './records.js'

type RelationData = {
  list: { openid: string }[]
  watermark?: { appid: string }
}

type OpenData = { list: { cloudID: string; data?: RelationData }[] }
type DefenseQuery = {
  limit(count: number): DefenseQuery
  get(): Promise<{ data: { value: Defense }[] }>
}
type Database = {
  command: { in(values: string[]): unknown; gt(value: number): unknown }
  collection(name: 'ten'): {
    where(filter: { 'value.board': string; 'value.owner': unknown; purgeAt: unknown }): DefenseQuery
  }
}

const cloud = sdk as {
  getOpenData(input: { list: string[] }): Promise<OpenData>
  getWXContext(): { APPID?: string }
  database(): Database
}

const authorization = '无法验证微信互动好友，请确认已授权后重新获取好友榜'
const batchSize = 20
const parallelism = 4

async function friendOwners(owner: string, cloudID: string): Promise<string[]> {
  requireThat(typeof cloudID === 'string' && cloudID.length > 0 && cloudID.trim() === cloudID,
    'INVALID', '请通过微信授权获取互动好友')
  let response: OpenData
  try {
    response = await cloud.getOpenData({ list: [cloudID] })
  } catch {
    throw new Refusal('FORBIDDEN', authorization)
  }
  requireThat(Array.isArray(response?.list) && response.list.length === 1, 'FORBIDDEN', authorization)
  const item = response.list[0]
  requireThat(item?.cloudID === cloudID && item.data && Array.isArray(item.data.list), 'FORBIDDEN', authorization)
  const { list, watermark } = item.data
  if (watermark !== undefined) {
    requireThat(watermark?.appid && watermark.appid === cloud.getWXContext().APPID, 'FORBIDDEN', authorization)
  }
  const owners = new Set<string>()
  for (const friend of list) {
    requireThat(typeof friend?.openid === 'string' && /^\S+$/.test(friend.openid), 'FORBIDDEN', authorization)
    owners.add(digest(friend.openid))
  }
  owners.delete(owner)
  return [...owners]
}

async function batch(database: Database, owners: string[], now: number): Promise<Defense[]> {
  const { data } = await database.collection('ten').where({
    'value.board': boardKey,
    'value.owner': database.command.in(owners),
    purgeAt: database.command.gt(now),
  }).limit(owners.length).get()
  return data.map(row => row.value).filter(row => row.board === boardKey && owners.includes(row.owner))
}

export async function wechatBoard(owner: string, cloudID: string): Promise<VictoryEntry[]> {
  const owners = await friendOwners(owner, cloudID)
  if (!owners.length) return []
  const database = cloud.database()
  const started = Date.now()
  const rows: Defense[] = []
  for (let offset = 0; offset < owners.length;) {
    const requests: Promise<Defense[]>[] = []
    while (requests.length < parallelism && offset < owners.length) {
      requests.push(batch(database, owners.slice(offset, offset + batchSize), started))
      offset += batchSize
    }
    for (const group of await Promise.all(requests)) rows.push(...group)
  }
  const now = Date.now()
  return rows.filter(row => row.expiresAt > now)
    .sort((left, right) => left.order - right.order)
    .slice(0, capacity)
    .map(row => publicEntry({ ...row, mine: false, friend: false }))
}
