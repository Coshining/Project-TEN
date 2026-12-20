import { drawBox, drawCreature } from '../../art/index.js'
import type { Species } from '../../game/model.js'
import type { View } from '../kit.js'
import type { Modal } from '../modal.js'

const ink = '#48291c'
const vanilla = '#fff8da'
const gold = '#ffcf42'
const boxSize = 184
const boxY = 40
const jump = 18

const cast: [Species, number, number, number][] = [
  ['狼', -111, -44, 90], ['兔', -40, -74, 90],
  ['鸡', 40, -70, 85], ['蜂', 117, -43, 76],
  ['龟', -123, 58, 86], ['猪', 122, 60, 90],
]

export function drawLogo(ctx: CanvasRenderingContext2D): void {
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.lineJoin = 'round'
  const letters = [...'十只小怪兽']
  const tilt = [-0.16, 0.06, -0.07, 0.08, 0.15]
  const paint = (color: string, thickness: number, drop: number) => {
    letters.forEach((letter, index) => {
      const offset = index - 2
      ctx.save()
      ctx.translate(offset * 59, drop + offset * offset * 3)
      ctx.rotate(tilt[index])
      ctx.font = `900 ${offset === 0 ? 64 : 56}px sans-serif`
      ctx.fillStyle = color
      ctx.strokeStyle = color
      ctx.lineWidth = thickness
      ctx.strokeText(letter, 0, 0)
      ctx.fillText(letter, 0, 0)
      ctx.restore()
    })
  }
  paint(vanilla, 17, 3)
  paint(ink, 12, 6)
  paint(ink, 12, 0)
  paint('#ef872c', 2, 3)
  paint(gold, 1.5, 0)
}

export function glint(ctx: CanvasRenderingContext2D, centerX: number, centerY: number, radius: number): void {
  ctx.save()
  ctx.translate(centerX, centerY)
  ctx.beginPath()
  ctx.moveTo(0, -radius)
  for (let point = 0; point < 4; point++) {
    ctx.quadraticCurveTo(0, 0, radius, 0)
    ctx.rotate(Math.PI / 2)
  }
  ctx.closePath()
  ctx.lineJoin = 'round'
  ctx.lineWidth = 2
  ctx.strokeStyle = ink
  ctx.fillStyle = '#fff588'
  ctx.fill()
  ctx.stroke()
  ctx.restore()
}

function showcase(ctx: CanvasRenderingContext2D, time: number): void {
  const glow = ctx.createRadialGradient(0, 0, 30, 0, 0, 132)
  glow.addColorStop(0, '#fff8ad')
  glow.addColorStop(1, 'rgba(255,248,173,0)')
  ctx.fillStyle = glow
  ctx.fillRect(-132, -132, 264, 264)
  for (const [kind, centerX, centerY, size] of cast) {
    drawCreature(ctx, kind, centerX, centerY, size)
  }
  const lift = jump * Math.max(0, Math.sin(time / 195))
  ctx.save()
  ctx.translate(0, boxY + 79)
  ctx.scale(1 - lift / 75, 0.18)
  ctx.fillStyle = 'rgba(90,48,17,0.26)'
  ctx.beginPath()
  ctx.arc(0, 0, 67, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
  drawBox(ctx, 0, boxY - lift, boxSize, time)
  const pulse = Math.sin(time / 300) * 2
  glint(ctx, -91, 5, 12 + pulse)
  glint(ctx, 89, -2, 10 - pulse)
  glint(ctx, 108, -96, 7 + pulse)
  glint(ctx, -78, 105, 8 - pulse)
}

export function instructions(modal: Modal): void {
  modal.show('玩法说明', [
    '开箱后，第一只自动加入队伍。',
    '接下来的九只，每只选一次：',
    '点「加入队伍」，让它独立上场。',
    '点队员或预告，把它融合给该队员。',
    '点等级可先比较融合前后的变化。',
    '同种强化天生技能，异种带来特性。',
    '特性最多三种，重复获得可升级。',
    '第 3、6 只后试炼，输赢都回满血。',
    '第 10 只后决战，限时内击败首领！',
  ])
}

export function drawBoxScreen(view: View, time: number, open: () => void, party = false): void {
  const { ctx, width, top, bottom } = view
  const center = width / 2
  const start = top + 48
  const space = bottom - 64 - start
  const scale = Math.min(1, (space - 70) / 384)
  const gap = (space - 70 - 384 * scale) / 3
  const middle = start + gap * 2 + 246 * scale
  ctx.save()
  ctx.translate(center, start + gap + 44 * scale)
  ctx.scale(scale, scale)
  drawLogo(ctx)
  ctx.restore()
  ctx.save()
  ctx.translate(center, middle)
  ctx.scale(scale, scale)
  showcase(ctx, time)
  ctx.restore()
  const size = boxSize * scale
  view.hit(center - size / 2, middle + (boxY - jump) * scale - size / 2, size, size + jump * scale, () => {
    view.guardTransition()
    open()
  })
  const hint = middle + 138 * scale + 16
  view.text(party ? '轻点宝箱，再招募五只' : '轻点宝箱，迎接第一只', center, hint, 21, ink)
  view.text(party ? '十五只狂欢 · 保留原阵容和普通进度' : '点队员融合，点加入组队', center, hint + 30, 16, ink)
}
