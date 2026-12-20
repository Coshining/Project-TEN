import { frame, ink, type Brush } from '../../art/brush.js'
import type { View } from '../../ui/kit.js'
import type { Modal, ModalRow } from '../../ui/modal.js'
import type { Match } from '../protocol.js'
import { outcome, playerResult } from './labels.js'

const colors = {
  胜利: { paper: '#e3f6d5', badge: '#18704b' },
  失败: { paper: '#ffe0cf', badge: '#ac392b' },
  平局: { paper: '#ede5fa', badge: '#674694' },
  未通关: { paper: '#f4e5cb', badge: '#785126' },
}

function sword(pen: Brush): void {
  pen.oval('#ffb459', 0, 0, 21, 21, 2)
  pen.line(ink, 6, [-13, 13], [-5, 5])
  pen.shape('#fffbee', 2, [-9, 3], [6, -12], [15, -15], [12, -6], [-3, 9])
  pen.shape('#8dcced', 0, [-6, 6], [13, -13], [11, -6], [-3, 8])
  pen.line(ink, 6, [-13, -1], [1, 13])
  pen.line('#ffdc48', 3, [-13, -1], [1, 13])
  pen.oval('#ffe775', -13, 13, 3, 3, 2)
}

function shield(pen: Brush): void {
  pen.oval('#aaddff', 0, 0, 21, 21, 2)
  pen.shape('#ffdf69', 2, [0, -16], [14, -10], [14, 10, 0, 17], [-14, 10, -14, -10])
  pen.shape('#276bb1', 1.5, [0, -11], [10, -7], [10, 7, 0, 12], [-10, 7, -10, -7])
  pen.shape('#62b7f8', 0, [0, -10], [0, 11], [-9, 6, -9, -7])
}

function resultBadge(view: View, center: number, middle: number, match: Match): void {
  const result = playerResult(match)
  view.panel(center - 40, middle - 13, 80, 26, colors[result].badge, 13)
  frame(view.ctx, pen => {
    pen.layer(center - 24, middle, 1, mark => {
      if (result === '胜利') {
        mark.line('#ffea7c', 4, [-6, 0], [-2, 5], [7, -6])
      } else if (result === '平局') {
        mark.line('#fff', 3, [-6, -3], [6, -3])
        mark.line('#fff', 3, [-6, 3], [6, 3])
      } else {
        mark.line('#fff', 3.5, [-5, -5], [5, 5])
        mark.line('#fff', 3.5, [5, -5], [-5, 5])
      }
    })
  })
  view.text(result, center + 9, middle + 1, 17, '#fff', 46)
}

function recordRow(match: Match, open: () => void): ModalRow {
  const defending = match.role === 'defender'
  const description = outcome(match)
  const date = new Date(match.settledAt).toLocaleString()
  const palette = colors[playerResult(match)]
  return {
    height: 88,
    draw(view, left, top, width) {
      const center = left + width / 2 - 10
      view.panel(left + 2, top + 4, width - 4, 80, palette.paper, 14)
      frame(view.ctx, pen => pen.layer(left + 31, top + 33, 1, defending ? shield : sword))
      view.text(defending ? '守擂' : '攻方', left + 31, top + 67, 15, defending ? '#174f84' : '#903915')
      resultBadge(view, center, top + 23, match)
      view.text(description, center, top + 50, 14, undefined, width - 136)
      view.text(date, center, top + 69, 12, '#70401e', width - 136)
      view.hit(left, top + 4, width, 80, open)
      view.button('战报', left + width - 70, top + 22, 60, 44, open)
    },
  }
}

export function showRecords(modal: Modal, matches: Match[], select: (match: Match, back: () => void) => void): void {
  if (!matches.length) return modal.show('对战记录', ['尚无已确认的对战。'])
  modal.showRows('对战记录', matches.map(match => recordRow(match, () => select(match, modal.bookmark()))))
}
