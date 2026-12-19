import { type Brush, frame } from './brush.js'

function cloud(pen: Brush): void {
  pen.shape('#fffefa', 0, [-57,0], [-65,-14,-44,-16], [-37,-33,-20,-28], [-9,-67,36,-50,35,-26],
    [55,-31,61,-15], [79,-13,75,-2], [57,7,-57,0])
  pen.shape('#e6f9ff', 0, [-54,-3], [-31,-1,-21,-8], [2,3,33,-7], [47,-2,72,-5], [62,5,-54,-3])
  pen.line('#fffefa', 4, [-43,10], [-20,10])
  pen.line('#fffefa', 4, [-14,10], [-7,10])
}

function sky(pen: Brush, horizon: number, timeMs: number): void {
  const drift = Math.sin(timeMs / 11300) * 13
  pen.shape(pen.wash(0, horizon, '#6dceff', '#a8e8ff', '#edfff4'), 0,
    [0,0], [360,0], [360,horizon], [0,horizon])
  pen.layer(36 + drift, horizon * 0.41, 0.93, cloud)
  pen.layer(276 + drift * 0.65, horizon * 0.29, 0.63, cloud)
  pen.layer(156 + drift * 0.4, horizon * 0.58, 0.38, cloud)
  pen.layer(334 + drift, horizon * 0.69, 0.98, cloud)
  pen.layer(0, 0, 1, () => {
    pen.shape('#f0fffa', 0, [0,201], [19,184,47,193], [69,149,102,190], [133,169,154,199],
      [174,182,193,194], [214,155,250,176], [281,143,302,183], [333,168,360,182], [360,260], [0,260])
    pen.shape('#ace6d4', 0, [0,179], [39,125,94,208], [134,140,188,216], [260,119,311,185],
      [342,148,360,164], [360,260], [0,260])
    pen.shape('#92ddba', 0, [0,206], [73,126,139,220], [178,185,234,217], [298,157,360,202], [360,260], [0,260])
    pen.shape('#94df89', 0, [0,212], [47,195,103,221], [160,196,209,231], [305,195,360,212], [360,260], [0,260])
    pen.shape('#7dd17e', 0, [0,227], [108,207,173,250], [265,201,360,223], [360,260], [0,260])
  }, horizon / 260)
}

function tree(pen: Brush): void {
  pen.oval('rgba(84,166,75,0.28)', 0, 0, 29, 5)
  pen.shape('#ba8355', 0, [-6,0], [-4,-41], [5,-41], [6,0])
  pen.line('#825d3b', 2, [-6,0], [-4,-41], [5,-41], [6,0])
  pen.line('#f9c87a', 2, [-2,-15], [-3,-5])
  pen.shape('#54bd79', 0, [-21,-57], [-22,-87,0,-87], [22,-87,22,-56],
    [48,-27,20,-7,0,-20], [-24,-7,-45,-33,-21,-57])
  pen.shape('#87da62', 0, [-20,-56], [-18,-85,2,-85], [20,-84,25,-35,7,-33],
    [-10,-28,-14,-38], [-42,-32,-20,-56])
  pen.line('#3b9c68', 2.2, [-21,-57], [-22,-87,0,-87], [22,-87,22,-56],
    [48,-27,20,-7,0,-20], [-24,-7,-45,-33,-21,-57])
  pen.line('#cbf784', 4, [-11,-65], [-8,-73,-4,-74])
  pen.line('#cbf784', 4, [-21,-46], [-19,-49])
  pen.oval('#bee95f', 8, -49, 3.2, 4)
}

function bush(pen: Brush): void {
  pen.shape('#5dbf5e', 0, [-45,0], [-48,-19,-25,-19], [-20,-54,28,-50,26,-21], [45,-25,47,0])
  pen.shape('#a4e752', 0, [-42,-5], [-40,-19,-23,-17], [-20,-49,23,-44,24,-20],
    [16,-28,3,-15], [-14,-25,-23,-9])
  pen.line('#499e53', 1.8, [-45,0], [-48,-19,-25,-19], [-20,-54,28,-50,26,-21], [45,-25,47,0])
  pen.line('#d7fa7a', 3.6, [-15,-26], [-11,-32,-6,-32])
  pen.oval('#c9f96f', 6, -29, 2.3)
}

function fence(pen: Brush): void {
  pen.line('#b88149', 9, [0,-15], [106,-15])
  pen.line('#f9cf81', 6, [0,-15], [106,-15])
  for (let post = 4; post < 106; post += 24) {
    pen.shape('#ffdf9a', 0, [post - 5,0], [post - 5,-24], [post,-28], [post + 5,-24], [post + 5,0])
    pen.line('#b88149', 1.8, [post - 5,0], [post - 5,-24], [post,-28], [post + 5,-24], [post + 5,0])
    pen.oval('#b88149', post, -15, 1.5)
  }
}

function border(pen: Brush, tall: boolean): void {
  pen.layer(63, -8, tall ? 0.6 : 0.84, tree)
  pen.layer(14, -3, tall ? 1.26 : 1.02, tree)
  pen.layer(87, 0, 0.58, bush)
  pen.layer(1, 4, 1, fence, 1, 0.055)
  pen.layer(37, 10, 0.66, bush)
  pen.layer(0, 12, 0.87, bush)
}

function flower(pen: Brush, color: string): void {
  pen.shape('#54ad56', 0, [-8,5], [0,3,0,9], [2,2,9,3], [4,12,0,10], [-5,11,-8,5])
  pen.shape(color, 0, [0,-3], [-6,-13,-12,-2,-5,-1], [-15,0,-8,11,-3,4], [-3,13,9,10,6,3],
    [15,6,13,-7,5,-3], [10,-12,-2,-13,0,-3])
  pen.oval('#ffb825', 0, 0, 3.7)
  pen.oval('#fff19b', -1, -1, 1.4)
}

function grass(pen: Brush, horizon: number, bottom: number, timeMs: number): void {
  const depth = bottom - horizon
  pen.shape(pen.wash(horizon, bottom, '#b8ee7c', '#dff79a', '#8bdc65'), 0,
    [0,horizon - 10], [170,horizon + 6,360,horizon - 12], [360,bottom], [0,bottom])
  pen.layer(0, horizon, 1, () => {
    pen.shape('#dbf890', 0, [0,59], [81,26,219,43], [289,50,360,33], [360,52], [275,73,203,60], [110,42,0,59])
    pen.shape('#edfaa5', 0, [28,129], [136,86,334,126], [223,112,162,124], [95,117,28,129])
    pen.shape('#c7ee83', 0, [0,284], [100,238,252,268], [308,273,360,255], [360,270], [305,289,222,279])
  }, depth / 360)
  pen.layer(0, horizon, 1, () => border(pen, true))
  pen.layer(360, horizon, -1, () => border(pen, false), 1)
  for (let index = 0; index < 57; index++) {
    const left = (index * 137 + 5) % 359
    const distance = ((index * 73 + 36) % 211) / 211
    const top = horizon + 16 + distance * (depth - 16)
    const size = 0.35 + distance * 0.59
    const margin = Math.min(left, 360 - left)
    if (margin < 85 && index % 3 === 0) {
      const gust = Math.sin(timeMs / 1150 + index) * 0.12
      pen.layer(left, top, size, () => flower(pen, index % 2 ? '#fffdf1' : '#ffadb4'), size, gust)
    } else if (margin < 110 || index % 4 === 1) {
      pen.layer(left, top, size, () => {
        pen.shape(margin < 96 ? '#88cc56' : '#b4e372', 0, [-8,-3], [-3,-1], [-2,-6], [1,-1], [7,-4], [3,2], [-4,2])
        pen.oval('#eefaa2', 8, 2, 2, 1.5)
      })
    }
  }
  pen.layer(15, bottom + 12, 1.8, bush)
  pen.layer(74, bottom + 11, 0.93, bush)
  pen.layer(298, bottom + 10, 1.17, bush)
  pen.layer(356, bottom + 20, 2.3, bush)
  pen.layer(35, bottom - 36, 1.25, () => flower(pen, '#fffdf2'))
  pen.layer(62, bottom - 20, 0.95, () => flower(pen, '#ffadb4'))
  pen.layer(317, bottom - 32, 1.23, () => flower(pen, '#fffdf2'))
  pen.layer(340, bottom - 46, 1, () => flower(pen, '#ffad96'))
}

export function drawMeadow(context: CanvasRenderingContext2D, width: number, height: number, timeMs: number): void {
  if (!(width > 0 && height > 0)) return
  frame(context, pen => {
    context.beginPath()
    context.rect(0, 0, width, height)
    context.clip()
    const scale = width / 360
    const bottom = height / scale
    const horizon = bottom * 0.39
    context.scale(scale, scale)
    sky(pen, horizon, timeMs)
    grass(pen, horizon, bottom, timeMs)
  })
}
