import { portrait, type Brush } from '../art/brush.js'
import type { Decoration } from '../collection/protocol.js'
import type { View } from '../ui/kit.js'

function windmill(pen: Brush, time: number): void {
  pen.shape('#ffe3a8', 3, [27, 91], [36, 36], [64, 36], [73, 91])
  pen.shape('#edb472', 0, [54, 41], [63, 41], [71, 89], [59, 89])
  pen.shape('#e9683b', 3, [23, 40], [50, 11], [77, 40])
  pen.oval('#83e3f0', 50, 57, 6, 6, 2.4)
  pen.shape('#995333', 3, [42, 91], [42, 66, 58, 66, 58, 91])
  pen.oval('#ffd953', 53, 83, 1.8)
  for (let blade = 0; blade < 4; blade++) {
    pen.layer(50, 39, 1, rotor => {
      rotor.shape('#fff9dc', 2.5, [0, 0], [2, -39], [15, -39], [9, -15])
      rotor.shape('#fd8c52', 0, [3, -37], [13, -37], [11, -30], [3, -30])
      rotor.line('#b7885a', 1.4, [3, -23], [10, -23])
    }, 1, blade * Math.PI / 2 + 0.48 + time / 3200)
  }
  pen.oval('#ffcc4c', 50, 39, 7, 7, 3)
}

function garden(pen: Brush, time: number): void {
  pen.oval('#bf754b', 50, 78, 45, 17, 3)
  pen.oval('#62933b', 50, 72, 45, 17, 3)
  for (const offset of [0, -27, 27]) {
    const height = offset ? -25 : -47
    const swing = time ? Math.sin(time / 930 + offset) * 0.085 : 0
    pen.layer(50 + offset, 74, 1, stem => {
      stem.line('#376433', 5, [0, 0], [0, height])
      stem.oval('#aad445', 6, -6, 8, 4, 2)
      stem.oval('#8bdd65', -6, -4, 7, 4, 2)
      for (let petal = 0; petal < 5; petal++) {
        const angle = petal * Math.PI * 0.4
        stem.oval(offset ? '#fff6d8' : '#ff816c', Math.sin(angle) * 10, height + Math.cos(angle) * 10, 7, 7, 2)
      }
      stem.oval('#ffcb30', 0, height, 6, 6, 2)
      stem.oval('#fff8bb', -2, height - 2, 1.8)
    }, 1, swing)
  }
}

function fountain(pen: Brush, time: number): void {
  pen.oval('#759fb5', 50, 77, 45, 17, 3)
  pen.oval('#73e3ee', 50, 71, 45, 15, 3)
  pen.line('#e4ffff', 2, [13, 69], [18, 77, 31, 77])
  pen.shape('#c3e3ed', 3, [36, 72], [46, 45], [54, 45], [64, 72])
  pen.oval('#8ab4c2', 50, 45, 24, 9, 3)
  pen.oval('#75f8ff', 50, 41, 23, 6, 2)
  const fall = time ? (time % 1150) / 1150 : 0.38
  pen.pair(side => {
    side.line('#359cca', 7, [50, 40], [46, 10, 25, 4, 22, 24])
    side.line('#affbff', 3, [50, 40], [46, 10, 25, 4, 22, 24])
    side.oval('#4bddfb', 22, 29 + 36 * fall * fall, 3, 5, 1.5)
    side.oval('#ecffff', 21, 28 + 36 * fall * fall, 1.2)
    side.line('#eeffff', 2, [20 - 6 * fall, 68], [22, 69 + 5 * fall, 24 + 6 * fall, 68])
  })
}

const painters: Record<Decoration, (pen: Brush, time: number) => void> = { 风车: windmill, 花圃: garden, 喷泉: fountain }

export function drawDecoration(view: View, name: Decoration, center: number, middle: number, size: number, time = 0): void {
  portrait(view.ctx, center, middle, size, pen => painters[name](pen, time))
}
