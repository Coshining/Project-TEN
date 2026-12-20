import { frame, ink } from '../../art/brush.js'
import { drawCreature, drawMeadow } from '../../art/index.js'
import { generate } from '../../game/growth.js'
import type { View } from '../../ui/kit.js'
import type { DailyConfig } from '../protocol.js'

export function dailyLineup(config: DailyConfig) {
  const animals = generate(config.seed)
  const split = config.rule.indexOf('，') + 1 || Math.ceil(config.rule.length / 2)
  return (view: View, left: number, top: number, width: number): void => {
    const center = left + width / 2
    view.text(config.rule.slice(0, split), center, top + 8, 15, ink, width)
    view.text(config.rule.slice(split), center, top + 28, 15, ink, width)
    frame(view.ctx, pen => {
      view.ctx.translate(left, top + 43)
      drawMeadow(view.ctx, width, 134, 0)
      pen.line(ink, 1.8, [0,0], [width / 2,13,width,0])
      const colors = ['#ff7960', '#ffdb45', '#64dcca']
      for (let index = 0; index < 9; index++) {
        const anchor = (index + 0.5) * width / 9
        const sag = 26 * anchor / width * (1 - anchor / width)
        pen.shape(colors[index % 3], 1.5, [anchor - 8,sag], [anchor + 8,sag], [anchor,sag + 12])
      }
      const step = width / 5
      animals.forEach((kind, index) => {
        const column = step * (index % 5 + 0.5)
        const middle = index < 5 ? 42 : 99
        drawCreature(view.ctx, kind, column, middle, 47)
        pen.oval('#fff7d6', column, middle + 23, 24, 8, 1.3)
        view.text(`${index + 1} ${kind}`, column, middle + 23, 12, ink, 42)
      })
    })
  }
}
