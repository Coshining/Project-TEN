import { type Brush, type Painter, cream, ink, portrait } from './brush.js'
import { fangs, mittens, paws } from './animals/parts.js'

function glare(pen: Brush, height: number, iris: string, spacing = 15): void {
  pen.layer(0, height, 1, () => {
    pen.pair(() => {
      const eye = 50 - spacing
      pen.oval(cream, eye, 0, 8, 8.6, 2.5)
      pen.oval(iris, eye + 1, 1, 5, 6)
      pen.oval('#301c30', eye + 2, 1, 3.2, 5)
      pen.oval('#fff', eye, -1, 1.8)
      pen.line(ink, 4.5, [eye - 9,-10], [eye + 8,-4])
    })
  })
}

function grin(pen: Brush, height: number): void {
  pen.layer(0, height, 1, () => {
    pen.shape('#681f43', 2.7, [36,0], [50,4,64,0], [50,25,36,0])
    pen.shape('#ff7992', 0, [43,8], [50,4,57,8], [50,14,43,8])
    fangs(pen, 1)
  })
}

function sprout(pen: Brush): void {
  pen.shape('#9ad93f', 3, [49,27], [28,25,29,8], [45,7,49,21], [51,3,72,5], [69,23,49,27])
  pen.line('#45934a', 2, [38,15], [49,25], [61,13])
}

function bramble(pen: Brush): void {
  paws(pen, '#704284', '#452858')
  pen.pair(() => {
    pen.shape('#ffc84c', 3.3, [31,35], [14,12], [15,43], [3,40], [13,60], [3,75], [26,76])
    pen.line('#fff5b4', 2.8, [18,25], [19,32])
  })
  pen.oval('#6c3287', 50, 54, 39, 38, 3.6)
  pen.oval('#a354c6', 47, 49, 34, 31)
  pen.shape('#5bca62', 3, [23,32], [34,20,45,24], [65,14,77,32], [60,28], [50,37], [42,28])
  sprout(pen)
  pen.pair(() => {
    pen.shape('#ffd250', 2.6, [22,59], [13,67], [27,68])
    pen.oval('#da95e5', 22, 39, 3.2)
    pen.oval('#602b72', 33, 75, 3, 2)
  })
  glare(pen, 50, '#f08031')
  grin(pen, 61)
}

function mud(pen: Brush): void {
  pen.oval('#895033', 50, 84, 45, 10, 3.4)
  sprout(pen)
  pen.shape('#a05d41', 3.6, [11,84], [0,70,19,65,21,51], [21,18,40,18,51,24], [71,15,84,38,81,56],
    [82,68,99,66,92,81], [88,88,77,82], [68,98,53,85], [34,96,26,84], [19,91,11,84])
  pen.shape('#cb8051', 0, [24,51], [26,18,52,27], [70,20,78,43], [65,30,61,40], [51,46,46,36], [32,37,24,51])
  pen.line('#ffe5a7', 4, [33,34], [37,30,43,31])
  pen.oval('#ed9d60', 19, 73, 4)
  pen.oval('#69382e', 73, 76, 5, 3)
  pen.oval('#b77847', 11, 55, 5, 6, 2.5)
  glare(pen, 53, '#97c440')
  pen.line(ink, 3.6, [39,69], [47,62,54,68], [59,71,63,65])
}

function stone(pen: Brush): void {
  paws(pen, '#777596', '#565775')
  pen.shape('#8586a9', 3.6, [11,66], [17,32], [39,15], [68,20], [88,45], [84,77], [56,90], [26,83])
  pen.shape('#becade', 0, [19,33], [40,17], [66,22], [56,32], [31,41])
  pen.shape('#595f86', 0, [57,88], [74,69], [86,46], [82,76])
  pen.line('#525176', 3, [61,27], [52,33], [56,38], [49,43])
  pen.line('#f5fcff', 3.5, [29,29], [40,22])
  pen.shape('#76bc51', 2.8, [20,30], [16,17,30,17], [34,5,45,12], [58,8,59,19], [49,19,41,26], [35,22,32,28])
  glare(pen, 54, '#4bd8e6')
  pen.line(ink, 3.5, [39,72], [44,68], [57,69], [61,73])
}

function ironHorn(pen: Brush): void {
  paws(pen, '#466287', '#35406e')
  pen.pair(() => pen.shape('#5e79a8', 3.6, [29,36], [5,14], [6,44,21,50]))
  pen.oval('#49668d', 50, 57, 39, 35, 3.6)
  pen.oval('#7ca3c8', 48, 52, 34, 29)
  pen.shape('#98bfda', 3.4, [11,43], [14,16,50,16], [86,16,89,43], [66,37], [50,44], [34,37])
  pen.shape('#fff5d8', 3.5, [38,32], [46,19,48,4], [61,13,62,32], [50,39])
  pen.shape('#b4cae4', 0, [50,10], [60,21,60,31], [49,36])
  pen.pair(() => {
    pen.oval('#ffca48', 25, 30, 3.4, 3.4, 2)
    pen.shape(cream, 2.7, [23,76], [16,71,19,59], [26,68,34,68])
  })
  glare(pen, 50, '#fa7748', 17)
  pen.oval('#3e4460', 50, 71, 22, 13, 3)
  pen.pair(() => pen.oval('#231d2e', 41, 69, 3.4, 4.2))
  pen.line('#9bb4dc', 2.6, [42,78], [50,75,58,78])
}

function crab(pen: Brush): void {
  pen.pair(() => {
    for (const offset of [0, 10, 20]) {
      pen.shape('#ef5031', 3, [28,54 + offset], [6 + offset / 2,59 + offset], [5 + offset / 2,73 + offset], [29,65 + offset])
    }
    pen.line(ink, 11, [19,36], [15,49], [30,60])
    pen.line('#ff7033', 5, [19,36], [15,49], [30,60])
  })
  pen.oval('#e44533', 50, 61, 34, 28, 3.5)
  pen.oval('#ff7a3d', 50, 56, 31, 21)
  pen.oval('#ffc78c', 50, 73, 19, 10)
  pen.pair(() => {
    pen.shape('#fa5733', 3.5, [27,18], [34,29,30,41,18,42], [1,43,0,18,13,6], [17,23])
    pen.line('#ffbf74', 3.6, [10,23], [8,31,14,35])
    pen.oval('#ffaf5e', 28, 65, 3)
  })
  glare(pen, 49, '#e63729', 13)
  grin(pen, 62)
}

function mountain(pen: Brush): void {
  paws(pen, '#977051', '#674a44')
  pen.shape('#987052', 3.8, [14,68], [18,28], [31,26], [38,8], [60,8], [66,24], [77,18], [90,64], [72,90], [31,90])
  pen.shape('#d7a162', 0, [23,41], [30,30], [42,15], [59,15], [57,32], [40,36], [45,41])
  pen.shape('#8fcf51', 2.9, [29,26], [36,6], [60,6], [67,24], [54,18], [43,23], [40,19])
  pen.line('#f7f19c', 3, [40,11], [52,11])
  pen.pair(() => {
    pen.shape('#b78662', 3.4, [5,57], [17,52], [29,63], [27,83], [13,89], [4,81])
    pen.shape('#e7b66a', 0, [7,59], [17,54], [26,63], [14,68])
    pen.line('#724638', 3, [11,78], [11,84])
    pen.line('#724638', 3, [18,76], [18,84])
  })
  glare(pen, 50, '#ffb829')
  pen.shape(ink, 2, [36,63], [64,63], [59,76], [41,76])
  pen.line('#ffb829', 3, [41,67], [49,71], [59,67])
}

function horns(pen: Brush, base: string, light: string): void {
  pen.pair(() => {
    pen.shape(base, 3.6, [12,7], [18,18,34,21], [31,36,18,34], [6,26,12,7])
    pen.shape(light, 0, [13,13], [20,22,31,23], [21,29,13,23])
    pen.line(ink, 2.4, [14,26], [18,26,22,20])
  })
}

function lava(pen: Brush): void {
  paws(pen, '#5e3541', '#322839')
  pen.shape('#653843', 3.7, [12,62], [16,34], [33,19], [68,19], [86,37], [90,67], [73,91], [32,91])
  pen.shape('#97433d', 0, [17,47], [34,23], [64,23], [82,38], [58,30], [49,42], [34,33])
  horns(pen, '#ff7632', '#ffd332')
  pen.shape('#ff6227', 3, [35,26], [28,20,37,11], [43,18], [50,10,49,3], [62,8,61,19], [66,14], [71,24,53,34])
  pen.shape('#fff479', 0, [42,24], [51,22,53,12], [61,26,53,31])
  pen.pair(() => {
    pen.shape('#61384d', 3.5, [3,60], [16,50], [30,62], [24,86], [10,87], [4,78])
    pen.line('#ff6520', 6, [8,63], [16,68], [22,64], [15,79])
    pen.line('#ffdc3c', 2.5, [8,63], [16,68], [22,64], [15,79])
    pen.line('#ff9325', 3.6, [32,77], [39,76], [46,87])
  })
  glare(pen, 47, '#ff561e', 16)
  grin(pen, 59)
}

function storm(pen: Brush): void {
  paws(pen, '#9063ce', '#664599')
  pen.pair(() => {
    pen.shape('#8350bc', 3.5, [27,57], [15,37,3,43], [10,52,5,67], [17,63,21,75])
    pen.shape('#f494b7', 0, [10,49], [16,54,21,65], [9,63])
  })
  pen.oval('#aa72ed', 50, 53, 37, 39, 3.6)
  pen.shape('#7547b3', 0, [16,62], [45,88,84,45], [86,95,24,103,16,62])
  pen.oval('#e7c0fa', 50, 78, 20, 10)
  horns(pen, '#ffb539', '#fff18b')
  pen.shape('#ffdc2f', 2.8, [50,4], [64,4], [54,17], [63,17], [44,36], [47,23], [37,23])
  pen.line('#fffbb6', 2.6, [53,9], [47,17])
  mittens(pen, '#ba8dfb', '#7e4eb9')
  glare(pen, 46, '#a546dc', 16)
  grin(pen, 57)
}

function abyss(pen: Brush): void {
  pen.pair(() => {
    pen.shape('#29b5ba', 3.5, [28,53], [5,22], [11,43], [3,46], [19,61])
    pen.line(ink, 17, [40,70], [26,102,5,83,14,70])
    pen.line('#458cca', 10, [40,70], [26,102,5,83,14,70])
    pen.line(ink, 16, [44,72], [30,94,42,90])
    pen.line('#66e0d1', 9, [44,72], [30,94,42,90])
    pen.oval('#b8fff0', 17, 81, 3)
    pen.oval('#b8fff0', 25, 83, 2)
  })
  pen.line(ink, 5, [41,33], [32,7,57,4,60,13])
  pen.oval('#ffda37', 61, 14, 8, 8, 3)
  pen.oval('#fff8bb', 59, 12, 3)
  pen.oval('#3c68a9', 50, 52, 34, 29, 3.7)
  pen.shape('#4eabe2', 0, [18,51], [24,18,70,16,81,46], [66,25,52,43], [35,30,18,51])
  pen.line('#a6fafd', 3.6, [31,34], [38,29,44,29])
  glare(pen, 50, '#10d9cc')
  grin(pen, 61)
}

export const lionName = '星鼓狮王'

function starLion(pen: Brush): void {
  paws(pen, '#ffb63b', '#d96329')
  pen.pair(() => {
    pen.oval('#d32e50', 22, 21, 12, 12, 3.5)
    pen.oval('#ffbb48', 22, 21, 7)
    pen.line(ink, 3, [19,20], [23,15,25,22])
  })
  pen.shape('#b82950', 3.7, [50,10], [66,4,73,19], [92,16,88,36], [103,45,87,56],
    [97,74,75,77], [67,92,50,82], [33,92,25,77], [3,74,13,56], [0,45,12,36],
    [8,16,27,19], [34,4,50,10])
  pen.pair(() => {
    pen.shape('#ff5938', 0, [48,15], [33,8,29,25], [13,17,14,39], [6,43,13,51],
      [15,43,24,44], [17,56,30,62], [44,28])
    pen.line('#ffb344', 3.5, [20,32], [23,26,28,30])
  })
  pen.shape('#ffb32f', 3.5, [50,24], [17,5,8,64,33,65], [50,78,67,65], [92,64,83,5,50,24])
  pen.pair(() => {
    pen.oval('#fff9dc', 33, 40, 12, 13, 3)
    pen.oval('#126276', 35, 41, 8, 9)
    pen.oval('#2a1c30', 36, 42, 5, 7)
    pen.oval('#fff', 33, 38, 2.8)
    pen.line(ink, 6, [18,31], [27,18,42,32])
    pen.line('#fff5b4', 3, [18,28], [27,15,42,29])
    pen.oval(cream, 40, 56, 12, 7, 2.5)
  })
  pen.shape('#164d65', 2.4, [42,48], [50,44,58,48], [50,62,42,48])
  pen.line('#60f1dc', 2.5, [47,49], [51,48])
  pen.oval('#12b9bc', 50, 16, 12, 12, 3.2)
  pen.shape('#ffed62', 1.8, [50,6], [53,13], [60,14], [54,19], [56,26], [50,22], [44,26], [46,19], [40,14], [47,13])
  pen.shape('#d92945', 3.1, [26,71], [74,71], [72,87], [50,99,28,87])
  pen.line('#ffce37', 3.4, [31,85], [50,95,69,85])
  pen.oval('#ffad35', 50, 71, 25, 9, 3)
  pen.oval('#fff1aa', 50, 70, 21, 6)
  pen.pair(() => {
    pen.line(ink, 8, [16,81], [33,64])
    pen.line('#ffc850', 3.5, [16,81], [33,64])
    pen.oval('#12c9bc', 34, 63, 5, 5, 2.5)
    pen.oval('#ffb949', 19, 77, 9, 8, 3)
    pen.line('#ffe7a4', 2.5, [14,75], [17,73])
    pen.oval('#ffec87', 40, 84, 2)
  })
}

const enemies = new Map<string, Painter>([
  [lionName, starLion],
  ['荆棘球', bramble], ['泥团怪', mud], ['石头精', stone],
  ['铁角兽', ironHorn], ['巨钳蟹', crab], ['山岩怪', mountain],
  ['熔岩巨兽', lava], ['雷暴魔王', storm], ['深海巨怪', abyss],
])

export function drawBoss(context: CanvasRenderingContext2D, name: string, centerX: number, centerY: number, size: number): void {
  portrait(context, centerX, centerY, size, enemies.get(name) ?? storm)
}
