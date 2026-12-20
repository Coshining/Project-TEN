import { View } from '../src/ui/kit.js'
import { Modal } from '../src/ui/modal.js'

type Point = { identifier: number; clientX: number; clientY: number }
type Touch = { touches: Point[]; changedTouches: Point[] }
type Handler = (event: Touch) => void
const handlers: Partial<Record<'start' | 'move' | 'end', Handler>> = {}
const context = new Proxy({ measureText: (text: string) => ({ width: text.length * 9 }) }, {
  get(target, key) {
    return key in target ? Reflect.get(target, key) : () => undefined
  },
})
Object.assign(globalThis, { wx: {
  createCanvas: () => ({ width: 360, height: 740, getContext: () => context }),
  getWindowInfo: () => ({ windowWidth: 360, windowHeight: 740, pixelRatio: 1 }),
  onTouchStart: (handler: Handler) => { handlers.start = handler },
  onTouchMove: (handler: Handler) => { handlers.move = handler },
  onTouchEnd: (handler: Handler) => { handlers.end = handler },
  onTouchCancel: () => undefined,
} })

const view = new View()
const modal = new Modal(() => view.block())
let selected = 0
let action = 0
let visible: number[] = []
modal.showRows('滚动检查', Array.from({ length: 30 }, (_, index) => ({
  height: 48,
  draw(current, left, top, width) {
    visible.push(index)
    current.hit(left, top, width, 48, () => { selected++ })
  },
})), { actions: [{ label: '固定按钮', run: () => { action++ } }] })
function draw(): void {
  visible = []
  view.begin()
  view.overlay()
  modal.draw(view)
}
function touch(kind: 'start' | 'move' | 'end', horizontal: number, vertical: number): void {
  const point = { identifier: 1, clientX: horizontal, clientY: vertical }
  handlers[kind]?.({ touches: kind === 'end' ? [] : [point], changedTouches: [point] })
}
function check(condition: boolean, message: string): void {
  if (!condition) throw new Error(message)
}
draw()
const first = visible[0]
touch('start', 180, 400)
draw()
touch('move', 180, 250)
draw()
touch('move', 180, 180)
touch('end', 180, 180)
draw()
check(visible[0] > first, '跨帧手势未滚动')
check(selected === 0, '滚动误触列表行')
touch('start', 180, 200)
draw()
touch('end', 180, 200)
check(selected === 1, '重绘后列表轻点失效')
draw()
touch('start', 180, 686)
touch('end', 180, 686)
check(action === 1, '固定按钮不可点击')
console.log('界面交互检查通过，跨帧滚动、轻点、固定操作均有效')
