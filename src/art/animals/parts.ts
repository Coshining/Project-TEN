import { type Brush, cream, ink } from '../brush.js'

export function face(pen: Brush, height: number, spacing: number): void {
  for (const side of [-1, 1]) {
    const cheek = 50 + side * (spacing + 8)
    const eye = 50 + side * spacing
    pen.oval('#ff9282', cheek, height + 8, 6.4, 3.8)
    pen.line('#ffd3b4', 1.5, [cheek - 2,height + 9], [cheek - 1,height + 7])
    pen.line('#ffd3b4', 1.5, [cheek + 1,height + 9], [cheek + 2,height + 7])
    pen.oval('#281821', eye, height, 5.4, 6.9)
    pen.oval('#995038', eye, height + 3.5, 3.6, 2.1)
    pen.oval('#fff', eye - 1.5, height - 2.4, 2.1)
    pen.oval('#fff1bf', eye + 1.8, height + 2.8, 1)
  }
}

export function paws(pen: Brush, base: string, shade: string): void {
  pen.pair(() => {
    pen.shape(base, 3.4, [25,80], [14,94,27,96], [42,99,42,85], [40,80])
    pen.shape(shade, 0, [23,90], [32,95,40,88], [39,96,28,94], [24,94,23,90])
    pen.line(ink, 1.7, [28,95], [29,92])
    pen.line(ink, 1.7, [34,95], [34,92])
  })
}

export function mittens(pen: Brush, base: string, shade: string): void {
  pen.pair(() => {
    pen.shape(base, 3, [20,62], [8,76,20,89,31,81], [39,74,30,67], [25,64,20,62])
    pen.shape(shade, 0, [16,72], [24,83,33,74], [32,85,16,84,16,72])
    pen.line(cream, 2.5, [20,70], [22,67])
  })
}

export function torso(pen: Brush, base: string, shade: string): void {
  paws(pen, base, shade)
  pen.shape(base, 3.5, [28,56], [10,82,28,92,50,92], [72,92,90,82,72,56])
  pen.shape(shade, 0, [24,66], [76,66], [74,79,67,85], [50,70,30,84])
  pen.oval(cream, 50, 81, 16, 8)
  mittens(pen, base, shade)
}

export function snout(pen: Brush, height: number): void {
  pen.oval('#eb7075', 50, height + 1, 13, 9.2, 2.9)
  pen.oval('#ffacaa', 50, height - 0.6, 11.4, 6.5)
  pen.line('#ffe1ce', 2, [43,height - 4], [47,height - 7,53,height - 5])
  pen.pair(() => pen.oval('#782e36', 45, height + 1, 2.35, 3.4))
}

export function fangs(pen: Brush, height: number): void {
  pen.pair(() => pen.shape('#fffef3', 2, [38,height], [46,height + 1], [43,height + 17,38,height]))
}

export function ears(pen: Brush): void {
  pen.pair(() => {
    pen.shape('#fffdf8', 3.6, [29,41], [20,32,8,7,20,4], [32,0,43,22,43,37])
    pen.shape('#e6d9eb', 0, [22,28], [30,33,40,26], [41,36], [30,39])
    pen.shape('#ff96a2', 0, [29,34], [18,15,20,9,23,10], [29,9,36,28,36,34])
    pen.line('#ffd9c5', 2.3, [23,14], [24,19,27,23])
  })
}

export function wings(pen: Brush): void {
  pen.pair(() => {
    pen.shape('#8adcef', 3.1, [31,55], [8,45,0,60,8,67], [18,74,31,63])
    pen.shape('#e6ffff', 0, [7,61], [10,53,24,57], [13,58,11,64], [8,65,7,61])
    pen.shape('#ccf8ff', 3.4, [31,58], [14,57,1,44,4,30], [8,15,28,25,33,52])
    pen.shape('#7dd0ed', 0, [6,36], [12,49,26,47], [29,56], [10,52,6,36])
    pen.line('#fff', 3.5, [9,34], [9,27,15,29])
    pen.oval('#fff', 11, 40, 1.7)
    pen.line('#60b2cf', 2, [16,37], [21,44,28,48])
    pen.line('#60b2cf', 2, [14,63], [25,59])
  })
}

export function shell(pen: Brush): void {
  pen.shape('#126e5e', 3.6, [4,61], [4,35,25,20,50,20], [75,20,96,35,96,61],
    [96,82,73,89,50,89], [27,89,4,82,4,61])
  pen.shape('#38bf6c', 0, [6,60], [10,20,53,22], [83,23,93,50], [65,84,6,60])
  pen.pair(() => {
    pen.line(ink, 2.6, [6,59], [15,64], [26,54], [20,40], [12,41])
    pen.line(ink, 2.6, [15,64], [12,77])
    pen.line('#b8f776', 3, [10,55], [11,49,14,46])
  })
}
