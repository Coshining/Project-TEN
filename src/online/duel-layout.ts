import type { Unit } from '../combat/types.js'
import type { Pose } from '../ui/battle/motion.js'
import type { View } from '../ui/kit.js'
import type { DuelResult } from './protocol.js'

type End = 'top' | 'bottom'

export function duelScreenSide(role: DuelResult['role'] | undefined, side: Unit['side']): End {
  const mine = role === 'defender' ? 'enemy' : 'ally'
  return side === mine ? 'bottom' : 'top'
}

export function arenaLayout(view: Pick<View, 'width' | 'top' | 'bottom'>) {
  const available = view.bottom - view.top
  const top = view.top + Math.min(92, Math.max(82, available - 510))
  const bottom = view.bottom - 94
  const middle = (top + bottom) / 2
  const circle = Math.max(13, Math.min(25, (bottom - top - 320) / 6))
  // 两端各留出徽章半径，中线留出爪印和运动余量。
  const half = middle - top - 31 - circle - 3
  return { width: view.width, top, bottom, middle, circle, half }
}

export type Arena = ReturnType<typeof arenaLayout>
export type DuelPose = Pose & { home: ReturnType<typeof lineupSpot> }

export function lineupSpot(arena: Arena, end: End, capacity: number, slot: number) {
  // 常规阵容每排五只。战斗快照还可能同时包含分身和幼崽。
  const maxRows = arena.half < 178 ? 2 : 3
  const columns = capacity <= 10 ? 5 : Math.ceil(capacity / (capacity <= 14 ? 2 : maxRows))
  const rows = Math.ceil(capacity / columns)
  const row = Math.floor(slot / columns)
  const count = Math.min(columns, capacity - row * columns)
  const pitch = Math.min(rows === 1 ? 116 : 80, (arena.width - 28) / count)
  const rowHeight = arena.half / rows
  const distance = arena.circle + 3 + (row + 0.5) * rowHeight
  const centerX = arena.width / 2 + (slot % columns - (count - 1) / 2) * pitch
  const centerY = arena.middle + (end === 'top' ? -distance : distance) - 4
  const size = Math.max(12, Math.min(rows === 1 ? 90 : 55, pitch * 0.8, rowHeight - 44))
  const front = row === 0
  // 前排可借用中圈和单排多出的空白，后排须给前排状态留位。
  const slack = Math.max(0, (rowHeight - size - 44) / 2)
  const reach = front ? Math.min(arena.circle + slack, size * 0.85) : Math.min(10 + slack, size * 0.32)
  return { centerX, centerY, size, pitch, reach, front }
}
