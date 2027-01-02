import { drawDuelGround } from '../src/art/index.js'
import { duel } from '../src/combat/duel.js'
import { species, type Member } from '../src/game/model.js'
import { arenaLayout, duelScreenSide, lineupSpot } from '../src/online/duel-layout.js'
import { DuelPlayback } from '../src/online/playback.js'
import type { DuelResult } from '../src/online/protocol.js'
import type { View } from '../src/ui/kit.js'

function check(condition: boolean, reason: string): void {
  if (!condition) throw new Error(reason)
}

function checkGrid(): void {
  for (const [top, bottom] of [[60, 622], [72, 746], [88, 605], [0, 740], [60, 826]]) {
    const arena = arenaLayout({ width: 360, top, bottom })
    for (const capacity of [1, 3, 5, 6, 7, 10, 11, 12, 14, 15, 20]) {
      for (const end of ['top', 'bottom'] as const) {
        const slots = new Set<string>()
        const rows = new Map<number, number>()
        for (let slot = 0; slot < capacity; slot++) {
          const { centerX, centerY, size, pitch } = lineupSpot(arena, end, capacity, slot)
          const badgeTop = centerY - size / 2 - 18
          const nameBottom = centerY + size / 2 + 24
          const above = end === 'top'
          check(badgeTop >= (above ? arena.top + 27 : arena.middle + arena.circle), '状态徽章侵入计分牌或中圈')
          check(nameBottom <= (above ? arena.middle - arena.circle : arena.bottom - 27), '队员名字侵入计分牌或中圈')
          check(centerX - pitch / 2 >= 0 && centerX + pitch / 2 <= 360, '阵容越过屏幕边缘')
          for (const [otherY, otherSize] of rows) {
            if (otherY !== centerY) check(Math.abs(centerY - otherY) >= (size + otherSize) / 2 + 42, '前后排标签重叠')
          }
          rows.set(centerY, size)
          slots.add(`${centerX}/${centerY}`)
        }
        check(slots.size === capacity, '存活队员与召唤物不能共用站位')
        if (capacity <= 10) check(rows.size === Math.ceil(capacity / 5), '每排最多五只常规队员')
      }
    }
  }
}

export function checkArena(view: View, labels: string[]): void {
  checkGrid()
  labels.length = 0
  drawDuelGround(view.ctx, arenaLayout(view), view.height)
  check(labels.length === 0, '互战背景不应承载阵营文字')
  const team: Member[] = species.map((kind, i) => ({ kind, id: i + 1, level: 1, innate: 1, traits: {} }))
  const opponent = team.slice(0, 3)
  const battle = duel(team, opponent)
  for (const role of ['attacker', 'defender'] as const) {
    const defending = role === 'defender'
    check(duelScreenSide(role, 'ally') === (defending ? 'top' : 'bottom'), '攻方站位不符')
    check(duelScreenSide(role, 'enemy') === (defending ? 'bottom' : 'top'), '守方站位不符')
    const result: DuelResult = { role, team, opponent, battle, result: battle.result, challengeId: 'test',
      kind: 'arena', runId: 'test', outcome: 'defended', settledAt: 0, revision: 1 }
    const playback = new DuelPlayback(result, () => { throw new Error('设置期间不得自动结束') })
    const render = (time: number, paused = false) => {
      labels.length = 0
      view.begin()
      playback.draw(view, time, false, paused)
    }
    render(100)
    check(labels.includes(defending ? '对方攻擂' : '对方守擂') && labels.includes(defending ? '我方守擂' : '我方攻擂'),
      '计分牌与回放视角不符')
    check(labels.includes('11 只') && labels.includes('3 只'), '分身应独立计入存活数量')
    render(600)
    const clock = (battle.limit - 0.5).toFixed(1)
    check(labels.includes(clock), '倒计时未正常推进')
    render(30000, true)
    render(40000)
    check(labels.includes(clock), '恢复后应忽略设置期间经过的时间')
  }
  console.log('竞技场检查通过，含短屏、满编、召唤物、攻守回放、设置暂停')
}
