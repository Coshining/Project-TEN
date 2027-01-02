import { drawCreature } from './animals/fusion.js'
import { frame, type Brush } from './brush.js'

const chalk = 'rgba(255,255,221,0.78)'
const crowd = ['兔', '狼', '猫', '龟', '猪', '狐狸', '鸡', '刺猬', '蜂', '水牛']

export function paw(pen: Brush): void {
  const fill = '#ffffe0'
  pen.shape(fill, 0, [-11,7], [-5,-3,0,-2], [6,-3,11,7], [15,14,8,16,3,14], [0,13,-3,14], [-8,16,-15,14,-11,7])
  for (const side of [-1, 1]) {
    pen.layer(side * 5, -10, 1, p => p.oval(fill, 0, 0, 4, 5.5), 1, side * 0.2)
    pen.layer(side * 14, -3, 1, p => p.oval(fill, 0, 0, 3.7, 5), 1, side * 0.46)
  }
}

function canopy(pen: Brush): void {
  pen.shape('#329a69', 0, [-34,20], [-42,-5,-22,-13], [-18,-42,5,-31], [17,-29,20,-17], [41,-13,35,20])
  pen.line('#237666', 2, [-34,20], [-42,-5,-22,-13], [-18,-42,5,-31], [17,-29,20,-17], [41,-13,35,20])
  pen.shape('#76cf5a', 0, [-34,7], [-34,-7,-20,-11], [-18,-35,4,-30], [15,-28,19,-14],
    [34,-10,33,2], [21,-5,17,1], [5,10,-4,1], [-16,10,-23,2])
  pen.line('#caf579', 4, [-13,-14], [-12,-23,-4,-24])
  pen.line('#caf579', 4, [-23,-5], [-20,-7])
  pen.oval('#c3ed64', 4, -24, 2.4)
}

function skyline(ctx: CanvasRenderingContext2D, pen: Brush, top: number): void {
  pen.box(pen.wash(0, top, '#54c5fa', '#8cdeff', '#c9f7ff'), 0, 0, 360, top, 0)
  for (const [x, y, s] of [[-8,30,1], [230,45,0.64], [340,16,0.78], [92,47,0.38]]) {
    pen.layer(x, y, s, p => {
      p.shape('rgba(255,255,255,0.86)', 0, [-55,9], [-52,-6,-35,0], [-30,-14,-14,-8],
        [-5,-32,25,-30,29,-8], [45,-11,49,2], [65,2,69,9])
      p.line('#effffe', 3, [-18,14], [15,14])
    })
  }
  pen.layer(0, top - 34, 1, p => {
    p.shape('#6ecace', 0, [0,0], [43,-57,92,0], [144,-65,182,0], [249,-66,290,0], [320,-52,360,-12], [360,40], [0,40])
    p.shape('#68bd88', 0, [0,0], [34,-40,85,0], [115,-38,151,0], [189,-30,222,7], [260,-29,302,-6], [353,-48,360,0], [360,40], [0,40])
    for (let i = 0; i < 11; i++) p.layer(36 * i, 5, 0.5 + i % 3 * 0.1, canopy)
    for (const side of [1, -1]) p.layer(side === 1 ? 0 : 360, 0, side, edge => {
      edge.line('#4a7984', 1.6, [-5,-87], [40,-27,146,-28])
      for (let j = 0; j < 7; j++) edge.layer(7 + 18*j, -74 + 12*j - 0.82*j*j, 0.9, flag => {
        flag.box(['#ff6447', '#ffdb52', '#46a4f3'][j % 3], -4, 0, 8, 12, 1)
        flag.box('#fffdec', -4, 8, 8, 2, 0)
      }, 0.9, 0.77 - 0.09*j)
      edge.layer(1, 0, 1.44, canopy)
      edge.layer(35, 6, 0.85, canopy)
    }, 1)
  })
  for (const row of [0, 1]) {
    const pitch = row ? 29 : 21
    for (let i = 0; i * pitch < 375; i++) {
      drawCreature(ctx, crowd[(i * 7 + row) % 10], i * pitch + (row ? 9 : -2),
        top - 34 + row * 13 + Math.sin(i * 7.1) * 2, pitch + 1)
    }
  }
}

function fence(pen: Brush, y: number): void {
  const wood = pen.wash(y, y + 48, '#a95a41', '#efac60', '#c87c43')
  for (let x = -9; x < 360; x += 38) {
    pen.box(wood, x, y, 38, 50, 3, '#744030', 1.8)
    pen.line('#ffd584', 2, [x+5,y+8], [x+5,y+43])
    pen.oval('#78462b', x + 19, y + 19, 3)
  }
  pen.box('#e99448', -6, y - 5, 372, 11, 5, '#60382e', 2)
  pen.box('#ffdc8b', -6, y - 4, 372, 4, 2)
}

function garden(pen: Brush, bottom: number, height: number): void {
  fence(pen, bottom)
  pen.box('#459768', 0, bottom + 35, 360, height - bottom, 0)
  for (let y = bottom + 68; y <= height + 42; y += 37) {
    for (let i = 0; i < 11; i++) pen.layer(i * 36, y + Math.sin(i + y) * 5, 1.25 + i % 3 * 0.25, canopy)
  }
  for (const [x, y] of [[9,39], [351,37], [32,101], [55,110], [318,109], [337,96]]) {
    for (let a = 0; a < 6; a++) {
      pen.oval(x % 2 ? '#fffdec' : '#ff9a91', x + Math.cos(a * 1.047) * 5, bottom + y + Math.sin(a * 1.047) * 5, 3.8)
    }
    pen.oval('#ffbd24', x, bottom + y, 3.6)
  }
}

function pitch(ctx: CanvasRenderingContext2D, pen: Brush, top: number, span: number, circle: number): void {
  const middle = top + span / 2
  const turf = ctx.createLinearGradient(0, top, 0, top + span)
  const shades = ['#62bd7e', '#aaea86', '#b5ed89', '#a7e884', '#5abd82']
  shades.forEach((color, i) => turf.addColorStop(i / 4, color))
  pen.box(turf, 0, top + 5, 360, span - 4, 0)
  for (let i = 0; i < 7; i++) pen.box('rgba(66,137,104,0.05)', 9, top + 8 + span*i/7, 342, span/14, 0)
  for (let i = 0; i < 245; i++) {
    pen.oval(i % 3 ? 'rgba(62,146,65,0.15)' : 'rgba(252,255,190,0.54)',
      i * 137.41 % 360, top + 18 + i * 19.91 % (span - 36), 1 + i % 4 * 0.36, 0.7)
  }
  pen.box(null, 5, top + 12, 350, span - 24, 33, 'rgba(60,155,113,0.27)', 12)
  pen.box(null, 8, top + 8, 344, span - 16, 35, chalk, 2.5)
  for (const side of [1, -1]) pen.layer(side === 1 ? 0 : 360, middle, side, p => {
    for (const y of [-span/3, span/3]) {
      p.line(chalk, 2.4, [8,y], [14,y])
      p.line(chalk, 2.4, [8,y+7], [11,y+7])
      p.line(chalk, 2.4, [8,y-7], [11,y-7])
    }
    p.shape(chalk, 0, [8,-14], [8,14], [19,0])
    p.line(chalk, 2.7, [17,0], [135,0])
    p.line(chalk, 2.7, [135,0], [135,-circle*1.33,225,-circle*1.33,225,0])
  }, side)
  pen.layer(180, middle, Math.min(0.95, circle / 21), paw)
}

type Ground = { width: number; top: number; bottom: number; circle: number }
declare const wx: { createCanvas(): HTMLCanvasElement }
let cached: { key: string; image: HTMLCanvasElement } | undefined

export function drawDuelGround(ctx: CanvasRenderingContext2D, ground: Ground, height: number): void {
  const { width, top, bottom, circle } = ground
  const paint = (target: CanvasRenderingContext2D) => frame(target, pen => {
    skyline(target, pen, top)
    fence(pen, top - 14)
    pitch(target, pen, top, bottom - top, circle)
    garden(pen, bottom, height)
  })
  // 观众和球场在整局中静止，仅在安全区或画布尺寸变化时重绘。
  const key = [width, top, bottom, height, circle].join('/')
  if (cached?.key !== key) {
    const image = typeof wx !== 'undefined' && wx.createCanvas?.()
    if (!image || image.getContext('2d') === ctx) return paint(ctx)
    image.width = width * 2
    image.height = Math.ceil(height * 2)
    const target = image.getContext('2d')
    if (!target) return paint(ctx)
    target.scale(2, 2)
    paint(target)
    cached = { key, image }
  }
  ctx.drawImage(cached.image, 0, 0, width, height)
}
