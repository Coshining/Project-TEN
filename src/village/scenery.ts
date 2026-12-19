import { portrait, type Brush, type Painter } from '../art/brush.js'
import type { Decoration } from '../collection/protocol.js'
import type { View } from '../ui/kit.js'

function windmill(pen: Brush): void {
  pen.shape('#ffe3a8', 3, [27, 91], [36, 36], [64, 36], [73, 91])
  pen.shape('#e9683b', 3, [23, 40], [50, 11], [77, 40])
  pen.shape('#995333', 3, [42, 91], [42, 66, 58, 66, 58, 91])
  for (let blade = 0; blade < 4; blade++) {
    pen.layer(50, 39, 1, rotor => {
      rotor.shape('#fff9dc', 2.5, [0, 0], [2, -39], [15, -39], [9, -15])
    }, 1, blade * Math.PI / 2 + 0.48)
  }
  pen.oval('#ffcc4c', 50, 39, 7, 7, 3)
}

function garden(pen: Brush): void {
  pen.oval('#62933b', 50, 72, 45, 17, 3)
  for (const offset of [-27, 0, 27]) {
    const center = 50 + offset
    const middle = offset ? 49 : 29
    pen.line('#376433', 5, [center, 72], [center, middle])
    pen.oval('#aad445', center + 6, middle + 19, 8, 4, 2)
    for (let petal = 0; petal < 5; petal++) {
      const angle = petal * Math.PI * 0.4
      pen.oval(offset ? '#fff6d8' : '#ff816c', center + Math.sin(angle) * 10, middle + Math.cos(angle) * 10, 7, 7, 2)
    }
    pen.oval('#ffcb30', center, middle, 6, 6, 2)
  }
}

function fountain(pen: Brush): void {
  pen.oval('#759fb5', 50, 77, 45, 17, 3)
  pen.oval('#73e3ee', 50, 71, 45, 15, 3)
  pen.shape('#c3e3ed', 3, [36, 72], [46, 45], [54, 45], [64, 72])
  pen.oval('#8ab4c2', 50, 45, 24, 9, 3)
  pen.pair(side => {
    side.line('#359cca', 7, [50, 40], [46, 10, 25, 4, 22, 24])
    side.line('#affbff', 3, [50, 40], [46, 10, 25, 4, 22, 24])
    side.oval('#4bddfb', 18, 34, 3, 5, 1.5)
  })
}

const painters: Record<Decoration, Painter> = { 风车: windmill, 花圃: garden, 喷泉: fountain }

export function drawDecoration(view: View, name: Decoration, center: number, middle: number, size: number): void {
  portrait(view.ctx, center, middle, size, painters[name])
}
