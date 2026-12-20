import type { VictoryBoard, VictoryEntry } from './protocol.js'

export type Player = Pick<VictoryEntry, 'code' | 'displayName'>

const places = ['晨曦', '星河', '竹林', '山谷', '浮云', '落霞', '月湾', '霜原', '松风', '麦田', '晴岚', '花溪']
const roles = ['骑士', '守卫', '猎手', '游侠', '领队', '勇士', '剑客', '使者', '向导', '先锋', '队长']

function playerTitle(code: string): string {
  const number = Number.parseInt(code, 16) || 0
  return places[number % places.length] + roles[Math.floor(number / places.length) % roles.length]
}

export function nickname(value?: string): string | undefined {
  if (typeof value !== 'string') return
  const name = value.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 20).replace(/[\ud800-\udbff]$/, '').trim()
  if (!name || name === '微信用户' || name === 'WeChat User') return
  return name
}

export function playerName(board: VictoryBoard, entry?: Player): string {
  const code = entry?.code ?? board.myCode
  if (code === board.myCode) {
    const ownName = nickname(board.displayName) || nickname(board.mine?.displayName)
    if (ownName) return ownName
  }
  return nickname(entry?.displayName) || playerTitle(code)
}
