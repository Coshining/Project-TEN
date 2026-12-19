import { type Brush, type Painter, ink, portrait, sparkle } from '../brush.js'
import { drawBoss } from '../enemies.js'
import { bee, chick, pig, turtle } from './farm.js'
import { ears, fangs, shell, snout, wings } from './parts.js'
import { buffalo, cat, fox, hedgehog, rabbit, wolf } from './woodland.js'

const animals = new Map<string, { draw: Painter; mouth: number }>([
  ['鸡', { draw: chick, mouth: 55 }], ['猪', { draw: pig, mouth: 52 }],
  ['龟', { draw: turtle, mouth: 50 }], ['蜂', { draw: bee, mouth: 52 }],
  ['狼', { draw: wolf, mouth: 53 }], ['兔', { draw: rabbit, mouth: 59 }],
  ['刺猬', { draw: hedgehog, mouth: 64 }], ['猫', { draw: cat, mouth: 56 }],
  ['狐狸', { draw: fox, mouth: 55 }], ['水牛', { draw: buffalo, mouth: 61 }],
])

const enamel = {
  leaf: { rim: '#ffe38a', base: '#218457', light: '#62cf68', gem: '#c5ff70' },
  steel: { rim: '#ffb72e', base: '#44668c', light: '#a4ddf5', gem: '#47f5ff' },
  jade: { rim: '#ffdb68', base: '#107773', light: '#42d8ac', gem: '#ff92aa' },
}

function armor(pen: Brush, material: keyof typeof enamel): void {
  const { rim, base, light, gem } = enamel[material]
  pen.shape(rim, 3.2, [17,67], [50,79,83,67], [82,90,50,94], [18,90,17,67])
  pen.shape(base, 2, [21,71], [50,81,79,71], [74,87,50,90], [26,87,21,71])
  pen.pair(() => {
    pen.shape(light, 0, [23,73], [39,76], [36,82], [28,79])
    pen.line(ink, 2, [36,85], [39,78], [34,74])
  })
  pen.shape(light, 2.6, [37,76], [50,71], [63,76], [60,86], [50,91], [40,86])
  pen.shape(base, 0, [40,80], [50,86], [60,80], [59,85], [50,89], [41,85])
  pen.shape(gem, 1.8, [50,74], [57,80], [50,87], [43,80])
  pen.line('#fff', 1.8, [47,80], [50,77])
}

function hatchling(pen: Brush): void {
  pen.shape('#ffdb30', 2.7, [6,84], [3,77,7,70,13,70], [12,65,17,69], [23,64,21,71], [30,74,27,85])
  pen.oval(ink, 11, 77, 1.6, 2.2)
  pen.oval(ink, 22, 77, 1.6, 2.2)
  pen.shape('#f07522', 0, [13,79], [17,77], [20,79], [17,81])
  pen.shape('#fffdf2', 2.7, [4,81], [10,85], [16,81], [21,85], [28,81], [30,101,4,102,4,81])
  pen.shape('#b9dfed', 0, [6,86], [14,95,26,87], [22,97,9,97,6,86])
}

function crown(pen: Brush): void {
  pen.shape('#ffb62a', 3.3, [33,27], [28,8], [41,15], [50,3], [59,15], [72,8], [67,27], [50,23,33,27])
  pen.shape('#ffe862', 0, [33,14], [41,19], [50,7], [60,18], [68,13], [66,19], [48,16,35,21])
  pen.line('#fff291', 2.5, [34,22], [50,18,66,22])
  pen.shape('#ee4058', 2.2, [50,12], [56,19], [50,26], [44,19])
  pen.oval('#fff', 49, 17, 1.5)
  pen.pair(() => pen.oval('#ffdc4b', 28, 8, 3.3, 3.3, 2.2))
}

function mantle(pen: Brush): void {
  pen.shape('#c83445', 3.5, [21,56], [4,87], [50,99,96,87], [79,56])
  pen.pair(() => {
    pen.shape('#ff6251', 0, [23,62], [9,85], [16,86])
    pen.line('#ffcf48', 3.3, [9,85], [27,88])
  })
}

function flightGear(pen: Brush): void {
  pen.pair(() => {
    pen.shape('#83bbdf', 3, [8,61], [20,55], [33,65], [26,75], [9,72])
    pen.shape('#e5fcff', 0, [11,62], [20,57], [29,65], [19,62], [11,68])
    pen.line('#ffd54f', 2.6, [12,69], [24,71], [29,66])
    pen.oval('#ffce45', 19, 65, 2.4, 2.4, 1.5)
  })
  pen.shape('#607da6', 3, [21,33], [29,14,50,20], [71,14,79,33], [57,29], [50,36], [43,29])
  pen.line('#c9f8ff', 3, [28,28], [35,21,44,23])
  pen.shape('#62ffff', 2, [43,24], [50,19], [57,24], [50,32])
}

function twinShields(pen: Brush): void {
  pen.pair(() => {
    pen.shape('#67ebde', 3, [3,69], [15,63], [27,69], [27,85,15,91], [3,85,3,69])
    pen.shape('#268ab0', 1.7, [7,72], [15,68], [23,72], [22,82,15,86], [8,82,7,72])
    pen.shape('#ecffff', 0, [15,70], [17,75], [21,77], [17,78], [15,84], [13,78], [9,77], [13,75])
    pen.line('#bafffb', 2.6, [6,64], [14,60])
  })
}

export function drawCreature(
  context: CanvasRenderingContext2D, kind: string, centerX: number, centerY: number,
  size: number, traits: string[] = [], form?: string,
): void {
  const animal = animals.get(kind)
  if (!animal) return drawBoss(context, kind, centerX, centerY, size)
  const has = (source: string) => kind !== source && traits.includes(source)
  const flight = form === '飞天铁甲鸡'
  const royal = form === '万鸡之王'
  const twins = form === '双生甲猪'
  const armored = flight || twins || has('龟')
  const winged = flight || has('蜂')
  const longEars = royal || twins || has('兔')
  const nose = has('猪')
  const scale = longEars ? 0.78 : winged || armored ? 0.84 : 1
  const height = nose ? scale * 0.93 : scale
  portrait(context, centerX, centerY, size, pen => {
    if (royal) mantle(pen)
    if (armored) shell(pen)
    if (winged) pen.layer(0, -11, 1, wings)
    if (longEars) {
      ears(pen)
      pen.pair(() => {
        pen.line('#57cad9', 3, [10,8], [9,17,14,24])
        pen.line('#b1ffff', 2.5, [5,13], [7,21])
      })
    }
    pen.layer(50 * (1 - scale), 98 * (1 - height), scale, () => {
      animal.draw(pen)
      if (armored) armor(pen, flight ? 'steel' : twins ? 'jade' : 'leaf')
      if (flight) flightGear(pen)
      if (royal) {
        pen.shape('#ffcf3f', 2.6, [36,74], [50,69], [64,74], [50,87])
        pen.oval('#ef3d4d', 50, 76, 4.5)
      }
      if (nose) snout(pen, animal.mouth)
      if (royal || has('狼')) {
        for (const left of [61, 67, 73]) pen.line('#e3313b', 3.3, [left,37], [left + 5,30])
        fangs(pen, animal.mouth + (nose || kind === '猪' ? 8 : 3))
      }
    }, height)
    if (winged || royal) {
      sparkle(pen, 91, 13, 0.85)
      sparkle(pen, 8, 48, 0.62)
    }
    if (royal) pen.layer(0, 10, 1, crown)
    if (twins) {
      twinShields(pen)
      sparkle(pen, 12, 49, 0.82)
      sparkle(pen, 88, 49, 0.82)
    }
    if (has('鸡')) {
      if (twins) pen.layer(21, 17, 0.84, hatchling)
      else hatchling(pen)
    }
  })
}
