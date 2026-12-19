import { type Brush, cream, ink } from '../art/brush.js'

function star(pen: Brush): void {
  pen.shape('#ffca30', 1.8, [0,-9], [3,-3], [9,-2], [5,3], [6,9], [0,6], [-6,9], [-5,3], [-9,-2], [-3,-3])
  pen.line('#fff798', 2, [-3,-1], [-1,-2], [0,-4])
}

export function calendar(pen: Brush): void {
  pen.shape('#ff8360', 2.6, [-17,-10], [-17,-15,-12,-15], [12,-15], [17,-15,17,-10], [17,11],
    [17,17,11,17], [-11,17], [-17,17,-17,11])
  pen.shape(cream, 2, [-17,-5], [17,-5], [17,9], [17,14,12,14], [-12,14], [-17,14,-17,9])
  for (const side of [-9, 9]) {
    pen.line(ink, 6, [side,-18], [side,-11])
    pen.line('#ffe58e', 2.6, [side,-18], [side,-11])
  }
  pen.layer(0, 4, 0.88, star)
}

function sword(pen: Brush): void {
  pen.shape('#a8dcf5', 2.3, [-4,6], [-4,-15], [0,-22], [4,-15], [4,6])
  pen.shape('#ffffff', 0, [-3,4], [-3,-14], [0,-19], [0,4])
  pen.line(ink, 8, [0,8], [0,19])
  pen.line('#d66539', 3.8, [0,9], [0,19])
  pen.shape('#ffcf42', 2, [-9,5], [9,5], [8,10], [-8,10])
  pen.oval('#ffed87', 0, 19, 3.7, 3.7, 2)
}

export function swords(pen: Brush): void {
  pen.layer(0, 0, 1, sword, 1, -0.78)
  pen.layer(0, 0, 1, sword, 1, 0.78)
}

export function book(pen: Brush): void {
  pen.shape('#8c4c30', 2.5, [-15,-12], [-9,-16], [15,-16], [15,14], [-10,19], [-15,16])
  pen.shape(cream, 2, [-15,11], [13,8], [13,14], [-10,18], [-15,18,-15,11])
  pen.shape('#ed7050', 2.4, [-15,13], [-15,-9], [-15,-14,-10,-14], [15,-18], [15,9], [-10,13], [-14,13,-15,15])
  pen.line('#ffb776', 3, [-10,-11], [-10,9])
  pen.shape('#77dacc', 1.5, [3,12], [9,11], [9,19], [6,17], [3,20])
  pen.oval(cream, 3, 1, 5, 3.7)
  for (const toe of [-3, 2, 7]) pen.oval(cream, toe, toe === 2 ? -7 : -5, 1.9, 2.4)
}

export function cottage(pen: Brush): void {
  pen.shape('#ffda85', 2.5, [-14,-3], [0,-13], [14,-3], [14,15], [-14,15])
  pen.shape('#79d877', 2.5, [-19,-3], [-3,-17,0,-17], [4,-17,19,-3], [20,1,15,2], [0,-8], [-15,2], [-20,1,-19,-3])
  pen.line('#dbff90', 2.6, [-11,-6], [-2,-13])
  pen.shape('#ba6541', 2, [-9,15], [-9,7], [-9,0,0,0,0,7], [0,15])
  pen.oval(cream, -3, 9, 1.2)
  pen.oval('#80e5fd', 7, 6, 3.5, 3.5, 1.9)
  pen.line('#4d973f', 3, [8,15], [17,15])
}

export function trophy(pen: Brush): void {
  for (const side of [-1, 1]) {
    pen.layer(0, 0, side, () => {
      pen.line(ink, 6, [10,-11], [24,-15,16,2,9,2])
      pen.line('#ffcc42', 2.3, [10,-11], [24,-15,16,2,9,2])
    }, 1)
  }
  pen.shape('#ffb524', 2.3, [-3,5], [3,5], [4,11], [10,13], [10,17], [-10,17], [-10,13], [-4,11])
  pen.shape(pen.wash(-16, 8, '#fff188', '#ffce32', '#ee871c'), 2.5,
    [-13,-16], [13,-16], [13,0,8,7,0,7], [-8,7,-13,0,-13,-16])
  pen.line(cream, 2.4, [-9,-12], [-8,-6])
  pen.layer(0, -5, 0.65, star)
  pen.line('#924730', 2, [-8,14], [8,14])
}

export function help(pen: Brush): void {
  pen.shape('#6dcffe', 2.5, [-17,-2], [-17,-23,18,-23,18,-2], [18,9,7,12], [8,18], [-2,13], [-16,13,-17,-2])
  pen.line('#bfedff', 2.6, [-13,-5], [-12,-10,-7,-12])
  pen.line(ink, 5, [-5,-6], [-4,-13,7,-12,6,-6], [6,-2,0,-3,0,1])
  pen.oval(ink, 0, 7, 2.5)
}

export function menu(pen: Brush): void {
  pen.shape('#d68645', 2.5, [-17,-8], [-17,-15,-10,-15], [10,-15], [17,-15,17,-8],
    [17,8], [17,15,10,15], [-10,15], [-17,15,-17,8])
  pen.shape('#ffdc95', 2, [-17,-9], [-17,-16,-10,-16], [10,-16], [17,-16,17,-9],
    [17,5], [17,11,11,11], [-11,11], [-17,11,-17,5])
  pen.line(cream, 2.5, [-12,-10], [-11,-12,-8,-12], [-3,-12])
  for (const left of [-9, 0, 9]) pen.oval(ink, left, -2, 2.7)
}
