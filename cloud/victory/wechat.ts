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

type OpenItem = { cloudID?: string; data: RelationData } | RelationData
type OpenData = { errCode?: number; list: OpenItem[] }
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

const invalidData = '微信未返回有效的互动好友数据，请重新获取。'
const invalidId = '微信好友凭据无效，请刷新好友榜。'
const batchSize = 20
const parallelism = 4

function openFailure(error: unknown): Refusal {
  const code = error && typeof error === 'object' && 'errCode' in error ? Number(error.errCode) : undefined
  switch (code) {
    case -601004: return new Refusal('FORBIDDEN', '小游戏暂无微信开放数据读取权限，请联系开发者。')
    case -601005: return new Refusal('INVALID', invalidId)
    case -601006: return new Refusal('EXPIRED', '微信好友凭据已过期，请刷新好友榜。')
    case -601007: return new Refusal('FORBIDDEN', '微信好友凭据与当前账号不符，请重新获取。')
    default: return new Refusal('UNAVAILABLE', '微信开放数据读取失败，请稍后刷新好友榜。')
  }
}

async function readRelations(cloudID: string): Promise<RelationData> {
  requireThat(typeof cloudID === 'string' && /^\S+$/.test(cloudID), 'INVALID', invalidId)
  requireThat(typeof cloud.getOpenData === 'function', 'VERSION', '云端暂不支持微信开放数据，请联系开发者。')
  let response: OpenData
  try {
    response = await cloud.getOpenData({ list: [cloudID] })
  } catch (error) {
    throw openFailure(error)
  }
  if (response?.errCode) throw openFailure(response)
  requireThat(Array.isArray(response?.list) && response.list.length === 1, 'UNAVAILABLE', invalidData)
  const item = response.list[0]
  requireThat(item && typeof item === 'object', 'UNAVAILABLE', invalidData)
  if ('cloudID' in item) requireThat(item.cloudID === cloudID, 'FORBIDDEN', invalidId)
  const data = 'data' in item ? item.data : item
  requireThat(Array.isArray(data?.list), 'UNAVAILABLE', invalidData)
  return data
}

async function friendOwners(owner: string, cloudID: string): Promise<string[]> {
  const { list, watermark } = await readRelations(cloudID)
  if (watermark !== undefined) {
    requireThat(watermark?.appid && watermark.appid === cloud.getWXContext().APPID, 'FORBIDDEN', invalidId)
  }
  const owners = new Set<string>()
  for (const friend of list) {
    requireThat(typeof friend?.openid === 'string' && /^\S+$/.test(friend.openid), 'UNAVAILABLE', invalidData)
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
