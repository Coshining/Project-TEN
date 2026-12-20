import { type Brush, cream, frame, ink, sparkle } from '../../art/brush.js'
import { drawBoss, drawBox, drawCreature, drawMeadow } from '../../art/index.js'
import { encounter } from '../../combat/rules.js'
import type { Member } from '../../game/model.js'
import { swords, trophy } from '../../home/icons.js'
import { drawLogo } from '../../ui/draft/box.js'
import type { Challenge, ChallengeKind } from '../protocol.js'

const width = 1000
const height = 800
const center = width / 2
const invitations: Record<ChallengeKind, string> = {
  arena: '点卡片，来攻擂！',
  rescue: '点卡片，帮我破局！',
  blind: '点卡片，同题盲战！',
}

function backdrop(ctx: CanvasRenderingContext2D, pen: Brush): void {
  drawMeadow(ctx, width, height, 0)
  const light = ctx.createRadialGradient(center, 425, 90, center, 425, 430)
  light.addColorStop(0, '#fffac1')
  light.addColorStop(1, 'rgba(255,249,179,0)')
  ctx.fillStyle = light
  ctx.fillRect(0, 0, width, height)
  pen.oval('rgba(81,89,38,0.13)', center, 616, 397, 39)
}

function heading(ctx: CanvasRenderingContext2D, pen: Brush, kind: ChallengeKind): void {
  pen.layer(center, 92, 1.15, () => drawLogo(ctx))
  sparkle(pen, 286, 104, 2.5)
  sparkle(pen, 714, 89, 2)
  const title = invitations[kind]
  ctx.font = '900 86px sans-serif'
  ctx.strokeStyle = cream
  ctx.lineWidth = 26
  ctx.strokeText(title, center, 207)
  ctx.strokeStyle = ink
  ctx.lineWidth = 16
  ctx.strokeText(title, center, 211)
  ctx.strokeText(title, center, 205)
  ctx.fillStyle = pen.wash(167, 247, '#ffffff', cream, '#ffda74')
  ctx.fillText(title, center, 205)
}

function pennant(pen: Brush): void {
  pen.shape(pen.wash(0, 205, '#ff9358', '#ff5541', '#ca2842'), 8,
    [-85,0], [85,0], [85,154], [0,206], [-85,154])
  pen.line('#ffda61', 7, [-70,18], [-70,144], [0,186], [70,144], [70,18])
  pen.line(ink, 24, [-96,0], [96,0])
  pen.line('#ffcb55', 10, [-96,0], [96,0])
  pen.layer(0, 83, 3, trophy)
}

function arena(ctx: CanvasRenderingContext2D, pen: Brush, star: Member): void {
  for (const side of [-1, 1]) {
    pen.layer(center + side * 302, 327, 1, pennant, 1, side * 0.17)
    sparkle(pen, center + side * 235, 560, 3)
  }
  drawCreature(ctx, star.kind, center, 459, 396, Object.keys(star.traits), star.form)
}

function rescue(ctx: CanvasRenderingContext2D, pen: Brush, seed: number): void {
  drawBoss(ctx, encounter(10, seed).name, 718, 454, 388)
  drawCreature(ctx, '兔', 261, 461, 361)
  drawCreature(ctx, '鸡', 393, 550, 202)
  pen.layer(center, 381, 3.5, swords)
  sparkle(pen, 422, 299, 2.4)
  sparkle(pen, 576, 321, 1.8)
}

function blind(ctx: CanvasRenderingContext2D, pen: Brush): void {
  pen.layer(249, 450, 1, () => drawCreature(ctx, '狐狸', 0, 0, 346), 1, -0.13)
  pen.layer(751, 450, 1, () => drawCreature(ctx, '狼', 0, 0, 346), 1, 0.13)
  drawBox(ctx, center, 481, 360, 0)
  ctx.font = '900 134px sans-serif'
  ctx.lineWidth = 16
  ctx.strokeStyle = ink
  ctx.strokeText('?', center, 352)
  ctx.fillStyle = cream
  ctx.fillText('?', center, 352)
  sparkle(pen, 416, 333, 3)
  sparkle(pen, 578, 373, 2.3)
}

function shortCode(ctx: CanvasRenderingContext2D, pen: Brush, code: string): void {
  pen.shape(cream, 6, [101,665], [899,665], [866,709], [899,753], [101,753], [134,709])
  ctx.fillStyle = ink
  ctx.font = 'bold 48px sans-serif'
  ctx.fillText('备用短码', 295, 710)
  pen.line('#d79c52', 5, [422,685], [422,733])
  ctx.font = 'bold 68px monospace'
  ctx.fillText(`${code.slice(0, 4)} ${code.slice(4)}`, 640, 710, 388)
}

export function drawShareCard(ctx: CanvasRenderingContext2D, card: Challenge): void {
  if (!/^[0-9A-F]{8}$/i.test(card.code)) throw new Error('挑战短码无效，无法绘制分享卡。')
  frame(ctx, pen => {
    ctx.beginPath()
    ctx.rect(0, 0, width, height)
    ctx.clip()
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    backdrop(ctx, pen)
    if (card.kind === 'arena') arena(ctx, pen, card.star)
    else if (card.kind === 'rescue') rescue(ctx, pen, card.seed)
    else blind(ctx, pen)
    heading(ctx, pen, card.kind)
    shortCode(ctx, pen, card.code)
  })
}
