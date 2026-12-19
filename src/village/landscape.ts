import { frame, ink, type Brush } from '../art/brush.js'
import type { Decoration } from '../collection/protocol.js'
import type { View } from '../ui/kit.js'
import { drawDecoration } from './scenery.js'

export type Clearing = { top: number; bottom: number; time: number }

function cottage(pen: Brush): void {
  pen.oval('#88bd55', 0, 0, 75, 10)
  pen.shape('#ce8550', 2.8, [16,-96], [16,-119], [33,-119], [33,-78])
  pen.shape('#ffa668', 2.5, [13,-115], [13,-123], [36,-123], [36,-115])
  pen.shape('#cd7f43', 3, [-61,-4], [-61,-62], [59,-62], [59,-4], [11,3,-61,-4])
  pen.shape('#ffda88', 2.5, [-28,0], [-28,-66], [16,-101], [59,-63], [59,-4], [19,1,-28,0])
  for (const height of [-12, -26, -40, -54]) {
    pen.line('#995030', 1.7, [-60,height - 2], [-29,height])
    pen.line('#edac5c', 1.6, [-26,height], [57,height - 2])
  }
  pen.shape('#c34132', 3, [-72,-58], [-47,-98,-29,-107], [14,-110], [-21,-55], [-66,-52,-72,-58])
  pen.shape('#fa7043', 0, [-68,-60], [-43,-97,-28,-105], [10,-107], [-31,-63], [-55,-60,-68,-60])
  for (const row of [0, 1, 2]) {
    pen.layer(-40 - row * 10, -95 + row * 14, 1, tile => {
      tile.line('#c54a30', 2.4, [0,0], [7,6,14,0], [21,6,28,0], [35,5,40,0])
      tile.line('#ffb666', 2.5, [4,-2], [9,-2])
    })
  }
  pen.shape('#ed5737', 3, [-40,-60], [-16,-94,8,-109], [16,-114,23,-108], [54,-87,71,-59],
    [74,-49,62,-51], [40,-80,16,-94], [-8,-77,-29,-51], [-44,-48,-40,-60])
  pen.line('#ffb964', 4, [-34,-60], [-5,-95,15,-105], [29,-97,38,-88])
  pen.oval('#ae6737', 16, -69, 13, 13, 2.5)
  pen.oval('#fff19c', 16, -69, 9)
  pen.line('#9a4f30', 2, [16,-78], [16,-60])
  pen.line('#9a4f30', 2, [7,-69], [25,-69])
  pen.shape('#fff2b3', 2.5, [-55,-41], [-36,-40], [-36,-21], [-55,-22])
  pen.line('#8c4928', 2, [-46,-40], [-46,-22])
  pen.line('#8c4928', 2, [-54,-32], [-37,-31])
  pen.line(ink, 6, [-56,-20], [-34,-19])
  pen.line('#ffd67d', 3, [-56,-20], [-34,-19])
  pen.shape('#a5562d', 3, [-5,0], [-5,-31], [-5,-58,36,-58,36,-31], [36,0])
  pen.shape('#61c5a5', 2, [0,0], [0,-30], [0,-51,31,-51,31,-30], [31,0])
  for (const plank of [8, 16, 24]) pen.line('#358d78', 1.5, [plank,-39], [plank,-2])
  pen.oval('#ffd84e', 24, -16, 3.3, 3.3, 1.8)
  pen.oval('#fff1aa', 15, -24, 5, 4, 1.3)
  for (const toe of [-1, 0, 1]) pen.oval('#fff1aa', 15 + toe * 6, -33 + Math.abs(toe) * 3, 2.4, 2.8, 1)
  pen.shape('#f0b879', 2.6, [-6,-2], [37,-2], [43,5], [-12,5])
}

function orchard(pen: Brush): void {
  pen.shape('#b7733d', 2.6, [-12,0], [-5,-15,-7,-54], [7,-54], [5,-17,13,0])
  pen.line('#f3b86e', 3, [-3,-22], [-4,-7])
  pen.shape('#4fa15a', 2.5, [-32,-64], [-37,-102,3,-101], [31,-102,31,-73],
    [56,-60,39,-22,13,-30], [0,-17,-17,-30], [-50,-24,-55,-56,-32,-64])
  pen.shape('#90d348', 0, [-30,-63], [-34,-100,4,-99], [27,-97,28,-71],
    [54,-47,20,-38,11,-46], [-2,-28,-20,-42], [-42,-30,-49,-56,-30,-63])
  pen.line('#dafa80', 5, [-20,-77], [-17,-88,-6,-89])
  for (const [left, top] of [[-25,-51], [9,-77], [22,-50]]) {
    pen.oval('#fc7450', left, top, 6, 6.5, 1.7)
    pen.oval('#fff6b8', left - 2, top - 2, 1.8)
    pen.line('#6c4729', 2, [left,top - 5], [left + 2,top - 10])
  }
}

function fence(pen: Brush): void {
  for (const height of [-18, -6]) {
    pen.line('#754224', 8, [-5,height], [121,height])
    pen.line('#efae5a', 5, [-5,height], [121,height])
  }
  for (let post = 4; post < 125; post += 23) {
    pen.layer(post, 0, 1, board => {
      board.shape('#ffdf9a', 2, [-5,1], [-5,-25], [0,-30], [5,-25], [5,1])
      board.line('#fff5cc', 2, [-2,-24], [-2,-10])
      board.oval('#986040', 0, -18, 1.6)
    }, 1, 0.06 * Math.sin(post))
  }
}

function daisies(pen: Brush): void {
  pen.shape('#66b844', 1.6, [-25,1], [-23,-14,-13,-9], [-11,-23,1,-14], [13,-22,13,-7], [24,-15,25,1])
  for (const offset of [-12, 0, 13]) {
    const height = offset ? -8 : -15
    for (let petal = 0; petal < 5; petal++) {
      const angle = petal * Math.PI * 0.4
      pen.oval(offset ? '#fff9dc' : '#ffabb2', offset + 4 * Math.sin(angle), height + 4 * Math.cos(angle), 3.1)
    }
    pen.oval('#ffbb18', offset, height, 2.8)
  }
}

function trail(pen: Brush): void {
  pen.shape('#e4b56c', 0, [115,-3], [112,45,256,43,120,105], [199,119,232,103], [314,33,160,29,151,-3])
  pen.shape('#ffe1a0', 0, [118,-3], [120,47,257,42,126,104], [197,116,227,102], [305,35,155,27,148,-3])
  for (const [left, top, size] of [[134,11,11], [149,18,8], [178,26,13], [200,37,8], [209,48,13], [199,61,17]]) {
    pen.oval('#d7995c', left, top + 1.5, size, 3.5)
    pen.oval('#fff0c1', left, top, size, 3.5)
  }
}

function bunting(pen: Brush): void {
  pen.line(ink, 1.8, [0,0], [70,43,142,-6])
  for (let index = 1; index < 8; index++) {
    const part = index / 8
    const height = 86 * part * (1 - part) - 6 * part * part
    pen.layer(142 * part, height, 1, flag => {
      flag.shape(index % 2 ? '#ff865d' : '#ffdf50', 1.5, [-7,0], [7,0], [0,12])
    }, 1, (0.5 - part) * 1.1)
  }
}

export function drawLandscape(view: View, clearing: Clearing, decoration: Decoration | null): void {
  const { top, bottom, time } = clearing
  const height = bottom - top
  const scale = Math.min(1.3, height / 268)
  const threshold = top + height * 0.5
  const size = 108 * scale
  frame(view.ctx, pen => {
    pen.layer(0, threshold, 1, ground => {
      ground.shape('#8cd65e', 0, [0,0], [46,-47,186,-23], [295,-44,360,-15], [360,82], [180,108,0,85])
      ground.shape(ground.wash(0, 105, '#b9eb6b', '#e4f78c', '#a8e265'), 0,
        [0,9], [76,-16,179,0], [307,-22,360,0], [360,95], [321,105,250,101], [109,113,0,96])
      trail(ground)
    }, (bottom - threshold) / 112)
    pen.layer(28, threshold - 8, scale, orchard)
    pen.layer(338, threshold - 17, scale * 0.87, orchard)
    const hook = 131 + 28 * scale
    pen.layer(hook, threshold - 76 * scale, (326 - hook) / 142, bunting, scale)
    pen.layer(-16, threshold + 6, 1, fence, scale, -0.07)
    pen.layer(219, threshold - 9, 1.24, fence, scale, 0.07)
    pen.layer(131 - 15 * scale, threshold, scale, cottage)
    pen.layer(31, threshold + 7, scale, daisies)
    pen.layer(182, threshold + 6, scale * 0.75, daisies)
    pen.layer(334, threshold + 13, scale, daisies)
    pen.layer(6, top + height * 0.86, 0.86, daisies)
    pen.layer(351, top + height * 0.83, 0.84, daisies)
    if (decoration) {
      drawDecoration(view, decoration, 264, threshold + 14 - size * 0.46, size, time)
    } else {
      pen.layer(257, threshold + 12, scale, daisies)
      pen.layer(289, threshold + 8, scale * 0.65, daisies)
    }
    for (const [left, fraction] of [[9,0.65], [102,0.59], [345,0.69], [120,0.79], [248,0.74], [36,0.91], [323,0.93]]) {
      pen.layer(left, top + fraction * height, 1, tuft => {
        tuft.shape('#74bc48', 0, [-10,-5], [-3,-3], [-3,-9], [2,-3], [10,-7], [4,0], [-4,0])
        tuft.oval('#fffcc2', 10, 2, 3, 1.6)
      })
    }
  })
}
