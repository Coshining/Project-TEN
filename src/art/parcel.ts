import { type Brush, cream, ink, portrait, sparkle } from './brush.js'

function pawPrint(pen: Brush): void {
  const stamp = '#99532e'
  pen.shape(stamp, 0, [-6,3], [-1,-8,6,2], [8,7,2,6], [-8,8,-6,3])
  for (const side of [-1, 1]) {
    pen.oval(stamp, side * 7, -2, 1.9, 2.5)
    pen.oval(stamp, side * 2.5, -5.3, 1.9, 2.6)
  }
}

function carton(pen: Brush): void {
  pen.shape('#ef9540', 2.4, [14,37], [15,80], [50,91], [85,80], [86,37], [50,47])
  pen.shape('#ffc370', 2.4, [14,37], [15,80], [50,91], [50,47])
  pen.shape('#fca34d', 0, [16,73], [49,84], [49,89], [16,79])
  pen.shape('#d97735', 0, [51,84], [84,73], [84,79], [51,89])
  pen.shape('rgba(145,64,28,0.42)', 0, [16,44], [45,51], [50,49], [55,51], [84,44],
    [84,59], [57,68], [50,55], [43,68], [16,60])
  pen.shape('#fff0b7', 1.4, [63,66], [79,61], [79,74], [63,79])
  pen.line(ink, 1.3, [67,69], [75,66.5])
  pen.line(ink, 1.3, [67,72], [71,70.8])
  pen.line(ink, 1.3, [67,75], [74,72.8])
  pen.layer(32, 73, 1, pawPrint, 1, 0.21)
  pen.line(cream, 1.7, [19,62], [19,72])
  pen.line('#ffc881', 1.5, [54,83], [59,81.5])
}

export function drawBox(context: CanvasRenderingContext2D, centerX: number, centerY: number, size: number, timeMs: number): void {
  const bob = Math.sin(timeMs / 390)
  portrait(context, centerX, centerY, size, pen => {
    pen.pair(() => {
      pen.shape('#ffbc5a', 2.3, [14,37], [6,23 + bob], [37,12 + bob], [50,24])
      pen.line('#ffeaa0', 1.7, [11,25 + bob], [36,16 + bob])
    })
    pen.shape(pen.wash(24, 47, '#96502d', '#da7932', '#ffd466'), 2.5, [14,37], [50,24], [86,37], [50,48])
    pen.line('#924322', 1.8, [50,25], [50,36])
    pen.oval('rgba(255,230,110,0.45)', 50, 37, 21, 6)
    pen.oval('#fff59f', 50, 39, 13, 4)
    carton(pen)
    const flap = 51 + bob * 1.4
    pen.shape('#ffde87', 2.4, [14,37], [2,flap], [1,flap + 2,5,flap + 3], [37,flap + 12], [39,flap + 13,41,flap + 10], [50,47])
    pen.shape('#ffb956', 2.4, [86,37], [98,flap], [99,flap + 2,95,flap + 3], [63,flap + 12], [61,flap + 13,59,flap + 10], [50,47])
    pen.line('#fff5c3', 2, [8,flap], [15,41], [37,47])
    pen.line('#ffe888', 1.9, [56,48], [84,41])
    sparkle(pen, 44, 27 + bob * 2, 0.76)
    sparkle(pen, 63, 16 - bob * 3, 0.54)
    pen.oval(cream, 56, 32 - bob, 1.6)
    pen.oval(cream, 32, 27 - bob, 1.4)
  })
}
