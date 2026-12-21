import { frame, ink, type Brush } from '../art/brush.js'
import type { Collection, Exhibit, Slot } from '../collection/protocol.js'
import type { View } from '../ui/kit.js'
import { drawExhibit } from './catalog.js'
import type { Clearing } from './landscape.js'

export const slots: readonly Slot[] = [0, 1, 2]
type Choose = (slot: Slot, guest?: Exhibit) => void

function letter(pen: Brush): void {
  pen.oval('rgba(87,66,34,0.16)', 0, 0, 34, 6)
  pen.shape('#b77540', 2.8, [-5,0], [-5,-29], [5,-29], [5,0])
  pen.shape('#ffeba5', 3, [-30,-53], [30,-53], [30,-14], [-30,-14])
  pen.line('#d29651', 2, [-28,-16], [0,-38], [28,-16])
  pen.shape('#fff9dc', 2.5, [-30,-53], [30,-53], [3,-32], [0,-30,-3,-32])
  pen.oval('#ff835a', 0, -31, 11, 11, 2.3)
  pen.line('#fff9dc', 3.8, [0,-36], [0,-26])
  pen.line('#fff9dc', 3.8, [-5,-31], [5,-31])
  pen.shape('#82c84a', 1.6, [-12,0], [-25,-9,-9,-5], [-8,-15,0,-1], [6,-13,9,-7], [25,-11,14,0])
}

function butterfly(pen: Brush, time: number): void {
  const flutter = time ? 0.75 + 0.25 * Math.sin(time / 95) : 1
  for (const side of [-1, 1]) {
    pen.layer(0, 0, side * flutter, wing => {
      wing.shape('#ffae52', 1.6, [0,1], [4,-16,16,-7,8,0], [13,8,4,10,0,3])
      wing.oval('#fff8d5', 7, -4, 2)
    }, 1)
  }
  pen.line(ink, 2.7, [0,-3], [0,4])
}

function animal(view: View, exhibit: Exhibit, slot: Slot, center: number, feet: number, size: number, time: number): void {
  const breath = time ? Math.sin(time / (530 + slot * 63) + slot * 2.2) : 0
  const beat = ((time + 8100 - slot * 760) % 8100) / 1180
  const greet = time && beat < 1 ? Math.sin(Math.PI * beat) ** 2 : 0
  const lean = (slot === 2 ? -1 : 1) * greet
  frame(view.ctx, pen => {
    pen.layer(center, feet, 1 - breath * 0.014, () => {
      drawExhibit(view, exhibit, 0, -size / 2, size)
    }, 1 + breath * 0.024 + greet * 0.04, lean * 0.075)
    if (greet > 0) {
      pen.layer(center + (slot === 2 ? -1 : 1) * size * 0.42, feet - size * 0.85 - greet * 9, greet, heart => {
        heart.shape('#ff736e', 2, [0,7], [-18,-4,-7,-13,0,-6], [7,-13,18,-4,0,7])
        heart.oval('#fff8dc', -5, -4, 1.8)
      })
    }
  })
}

export function drawResidents(
  view: View, area: Clearing, collection: Collection, choose?: Choose, interactive = true,
): void {
  const { top, bottom, time } = area
  const { display, forms, species } = collection
  const visitors = choose ? [...forms, ...species].filter(name => !display.includes(name)) : []
  const height = bottom - top
  const space = choose ? 53 : 7
  const size = Math.min(98, height * 0.5 - space - 24)
  const flight = time ? Math.sin(time / 2850) : -0.5
  frame(view.ctx, pen => {
    const hover = top + height * 0.54 + Math.sin(time / 470) * 5
    pen.layer(180 + flight * 123, hover, 0.87, wing => butterfly(wing, time), 0.87, flight * 0.36)
  })
  slots.forEach(slot => {
    const resident = display[slot]
    const guest = resident ? undefined : visitors.shift()
    const exhibit = resident ?? guest
    const center = view.width / 2 + (slot - 1) * 112
    const feet = bottom - space - (slot === 1 ? 0 : 7)
    if (exhibit) {
      animal(view, exhibit, slot, center, feet, resident ? size : size * 0.87, time)
    } else if (choose) {
      const angle = (slot - 1) * 0.07
      const zoom = Math.min(1.16, size / 60)
      frame(view.ctx, pen => pen.layer(center, feet, zoom, letter, zoom, angle))
    }
    if (!choose) return
    const color = resident ? '#fff7de' : guest ? '#ffda62' : '#ffe9b7'
    view.panel(center - 51, feet + 8, 102, 42, '#ad7345', 13)
    view.panel(center - 51, feet + 5, 102, 42, color, 13)
    const name = resident ? `居民 · ${resident}` : guest ? `访客 · ${guest}` : '空位'
    view.text(name, center, feet + 17, 14, undefined, 94)
    view.text(resident ? '查看 / 替换' : '＋ 邀请入住', center, feet + 35, 14, '#864221')
    if (interactive) view.hit(center - 53, feet - size, 106, size + 51, () => choose(slot, guest))
  })
}
