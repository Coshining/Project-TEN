import { type Brush, cream, frame, ink, sparkle } from '../../art/brush.js'
import type { View } from '../kit.js'

type Outcome = boolean | null

function crown(pen: Brush): void {
  const gold = pen.wash(9, 53, '#fffba0', '#ffcf32', '#f37a17')
  pen.shape(gold, 3.8, [16,54], [5,17], [30,30], [50,7], [70,30], [95,17], [84,54], [50,47,16,54])
  pen.pair(() => {
    pen.shape('#ed7a17', 0, [11,25], [30,35], [35,45], [19,47])
    pen.shape('#fff58c', 0, [15,30], [26,36], [28,42], [20,43])
    pen.line('#fffbd1', 2.8, [33,32], [46,17])
    pen.oval('#ffbe2d', 6, 17, 5, 5, 3)
    pen.oval('#fffde4', 5, 15, 1.8)
  })
  pen.oval('#ffcc32', 50, 7, 5.5, 5.5, 3)
  pen.oval('#fff', 48, 5, 2)
  pen.shape('#ffae24', 3.4, [15,47], [50,39,85,47], [89,49,85,58], [50,51,15,58], [11,49,15,47])
  pen.line('#fff994', 3.4, [18,50], [50,43,82,50])
  pen.shape('#ffeb69', 2.8, [50,21], [65,40], [50,56], [35,40])
  pen.shape('#cd2448', 2, [50,27], [60,40], [50,51], [40,40])
  pen.shape('#ff6370', 0, [50,29], [58,40], [43,40])
  pen.line('#fff', 2.8, [46,39], [50,34])
}

function rays(ctx: CanvasRenderingContext2D, pen: Brush, height: number, time: number): void {
  pen.layer(0, height / 2, 1, () => {
    const glow = ctx.createRadialGradient(0, 0, 8, 0, 0, 178)
    glow.addColorStop(0, '#fff9a4')
    glow.addColorStop(0.6, 'rgba(255,215,73,0.65)')
    glow.addColorStop(1, 'rgba(255,226,76,0)')
    pen.oval(glow, 0, 0, 178)
    const light = ctx.createRadialGradient(0, 0, 20, 0, 0, 176)
    light.addColorStop(0, '#fffef0')
    light.addColorStop(0.75, 'rgba(255,250,184,0.8)')
    light.addColorStop(1, 'rgba(255,247,182,0)')
    ctx.rotate(time / 9600)
    for (let index = 0; index < 18; index++) {
      pen.shape(light, 0, [0,0], [176,-13], [176,18])
      ctx.rotate(Math.PI / 9)
    }
  }, height / 360)
}

function ribbon(pen: Brush): void {
  pen.pair(() => {
    pen.shape('#e83c39', 3, [-68,0], [-95,8,-117,-5], [-110,15], [-120,28], [-92,40,-66,26])
    pen.shape('#a32a39', 2.5, [-70,30], [-89,24], [-66,10])
    pen.line('#ffd44e', 2.6, [-110,26], [-99,30,-91,28])
  })
  pen.shape(pen.wash(-24, 21, '#ff9261', '#ff4d35', '#cd263d'), 3,
    [-89,-10], [50,-45,189,-10], [188,25], [50,-9,-88,25])
  pen.line('#ffcb5c', 3, [-84,19], [50,-14,184,19])
}

const confetti: [number, number, string][] = [
  [-145, 0.39, '#ff634a'], [-104, 0.16, '#41d8ba'], [-68, 0.29, '#ffbb25'],
  [87, 0.16, '#ff645c'], [125, 0.37, '#ffcc21'], [153, 0.23, '#53e6dc'],
]

function festoon(pen: Brush, height: number, time: number): void {
  const beat = Math.sin(time / 360)
  const scale = Math.min(1.42, height * 0.0068)
  pen.layer(-50 * scale, height * (0.046 + beat * 0.012), scale, crown)
  sparkle(pen, -126, height * 0.22, 1.13 + beat * 0.2)
  sparkle(pen, 105, height * 0.29, 1.3 - beat * 0.2)
  sparkle(pen, 44 * scale, height * 0.16, 0.77 + beat * 0.18)
  confetti.forEach(([left, fraction, color], index) => {
    const wave = time / 480 + index * 2
    const middle = height * (fraction + 0.04 * Math.sin(wave))
    pen.layer(left + Math.cos(wave) * 4, middle, 1, () => {
      pen.shape(color, 1.5, [-3,-5], [3,-4], [2,1,4,5], [-2,4], [-4,1,-3,-5])
    }, 1, wave)
  })
}

function sprout(pen: Brush, draw: boolean): void {
  pen.line(ink, 4, [0,16], [-15,8,-12,-6])
  pen.shape(draw ? '#7bd5cd' : '#9bce68', 2.5, [-12,0], [-27,-3,-25,-19], [-9,-17,-12,0])
  pen.shape(draw ? '#bbf1dc' : '#d7ef80', 2.5, [-9,7], [-8,-8,5,-10], [6,4,-9,7])
  pen.line(cream, 2.2, [-21,-13], [-20,-9,-18,-8])
  pen.oval('#fff6b8', -22, 10, 3, 3, 1.6)
}

function lettering(ctx: CanvasRenderingContext2D, pen: Brush, title: string, won: Outcome, size: number): void {
  const letters = [...title]
  const half = (letters.length - 1) / 2
  const fill = won ? pen.wash(-size / 2, size / 2, '#fff783', '#ffcf34', '#ff871c')
    : won === null ? '#aef2df' : '#ffe3bd'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = `900 ${size}px sans-serif`
  function coat(color: string | CanvasGradient, width: number, depth: number): void {
    ctx.lineWidth = size * width
    ctx.strokeStyle = ctx.fillStyle = color
    letters.forEach((letter, index) => {
      const offset = index - half
      const bend = offset / Math.max(1, half)
      const drop = won ? bend * bend * 0.16 : 0
      ctx.save()
      ctx.translate(offset * size * 1.07, size * (depth + drop))
      if (won) ctx.rotate(bend * 0.14 + (index % 2 ? -0.035 : 0.035))
      ctx.strokeText(letter, 0, 0)
      ctx.fillText(letter, 0, 0)
      ctx.restore()
    })
  }
  coat(cream, 0.32, 0.045)
  coat(ink, 0.23, 0.085)
  coat(ink, 0.21, 0)
  if (won) coat('#e76019', 0.035, 0.055)
  coat(fill, 0.018, 0)
}

export function drawResultBanner(
  view: View, title: string, won: Outcome, top: number, bottom: number, time: number,
): void {
  if (bottom <= top || !title) return
  const { ctx, width } = view
  const height = Math.min(210, bottom - top)
  const count = [...title].length
  const size = Math.min(won ? 62 : 46, height * (won ? 0.39 : 0.55), (width - 100) / (count * 1.07))
  frame(ctx, pen => {
    ctx.beginPath()
    ctx.rect(0, top, width, bottom - top)
    ctx.clip()
    ctx.translate(width / 2, (top + bottom - height) / 2)
    if (won) {
      rays(ctx, pen, height, time)
      festoon(pen, height, time)
      ctx.translate(0, height * 0.64)
      pen.layer(-50, 0, 1, ribbon, Math.min(1.5, height / 105))
    } else {
      ctx.translate(0, height * 0.48)
      const distance = count * size * 1.07 / 2 + 19
      const scale = Math.min(1, height / 74)
      for (const side of [-1, 1]) {
        pen.layer(side * distance, 2, -side * scale, () => sprout(pen, won === null), scale)
      }
    }
    lettering(ctx, pen, title, won, size)
  })
}
